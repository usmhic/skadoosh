#!/usr/bin/env node
// Manage skaddosh on Osas Cloud through its REST API (/api/v1). Usage and setup: docs/osascloud.md.
//
//   OSASCLOUD_URL        platform address, e.g. https://osascloud.com or http://localhost:3000
//   OSASCLOUD_TOKEN      workspace API token (apk_…), made by a project admin
//   OSASCLOUD_WORKSPACE  workspace slug
//   OSASCLOUD_PROJECT    project slug (defaults to the manifest's)
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv, parseArgs } from 'node:util';

const MANIFEST = fileURLToPath(new URL('../deploy/osascloud/skaddosh.json', import.meta.url));
const TERMINAL = new Set(['live', 'failed', 'cancelled', 'superseded', 'stopped']);
const FOLLOW_TIMEOUT_MS = 30 * 60_000;

const USAGE = `Usage: pnpm osascloud <command> [options]

  plan                                  show what apply would change
  apply                                 create or update the project to match deploy/osascloud/skaddosh.json
  status [env]                          services, their latest deployment and URL
  deploy <env> [service]                redeploy the current configuration (default service: web)
  release <env> --image <ref>           record an image in the registry and deploy it to web
          [--digest sha256:…] [--service web]
  rollback <env> <service> <deployment> redeploy the image of an earlier live deployment
  logs <env> [service]                  recent runtime logs
  run <workflow>                        start a workflow run and wait for it
  secrets list <env>                    secret keys (never values)
  secrets import <env> <file>           import a dotenv file as environment secrets

Options: --no-follow (don't wait for deployments), --dry-run (secrets import: print keys only)`;

export class OsasCloudError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function loadManifest(path = MANIFEST) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Which manifest entries apply to an environment: every one, or those that list it. */
export function forEnvironment(entries, environment) {
  return entries.filter((entry) => !entry.environments || entry.environments.includes(environment));
}

/** Shared variables with values resolved; `fromEnv` entries are left out while that variable is unset. */
export function resolveSharedVariables(entries, env = process.env) {
  const resolved = [];
  const skipped = [];
  for (const entry of entries) {
    const value = entry.fromEnv ? env[entry.fromEnv] : entry.value;
    if (value === undefined || value === '') skipped.push(`${entry.key} (set ${entry.fromEnv})`);
    else resolved.push({ key: entry.key, value, environments: entry.environments ?? [] });
  }
  return { resolved, skipped };
}

/** Turn a dotenv file into the secrets to import: empty values and skipped keys are dropped. */
export function secretsFromDotenv(text, skip = []) {
  const values = parseEnv(text);
  const keep = {};
  const dropped = [];
  for (const [key, value] of Object.entries(values)) {
    if (skip.includes(key) || value === '') dropped.push(key);
    else keep[key] = value;
  }
  const dotenv = Object.entries(keep)
    .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
    .join('\n');
  return { keys: Object.keys(keep), dropped, dotenv };
}

/** Same key set and values, order ignored. */
export function sameVariables(current, wanted) {
  const sort = (list) => [...list].map(({ key, value }) => `${key}=${value}`).sort();
  return JSON.stringify(sort(current)) === JSON.stringify(sort(wanted));
}

export function client({ url, token, fetchImpl = fetch }) {
  const base = `${url.replace(/\/$/, '')}/api/v1`;
  return async function api(method, path, body) {
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const payload = await response.json().catch(() => null);
    if (!payload || !('data' in payload || 'error' in payload)) {
      throw new OsasCloudError(
        response.status,
        'NOT_OSASCLOUD',
        `${method} ${path} returned ${response.status} without an Osas Cloud response. Is OSASCLOUD_URL (${url}) the platform?`,
      );
    }
    if (!response.ok) {
      const error = payload.error ?? {};
      throw new OsasCloudError(
        response.status,
        error.code ?? 'HTTP_ERROR',
        error.message ?? `${method} ${path} returned ${response.status}`,
      );
    }
    return payload.data;
  };
}

async function orNull(promise) {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof OsasCloudError && error.code === 'NOT_FOUND') return null;
    throw error;
  }
}

function settings() {
  const missing = ['OSASCLOUD_URL', 'OSASCLOUD_TOKEN', 'OSASCLOUD_WORKSPACE'].filter(
    (key) => !process.env[key],
  );
  if (missing.length) throw new Error(`Set ${missing.join(', ')} (see docs/osascloud.md)`);
  const manifest = loadManifest();
  const project = process.env.OSASCLOUD_PROJECT || manifest.project.slug;
  const api = client({ url: process.env.OSASCLOUD_URL, token: process.env.OSASCLOUD_TOKEN });
  const P = `/workspaces/${process.env.OSASCLOUD_WORKSPACE}/projects/${project}`;
  return {
    manifest,
    project,
    api,
    P,
    E: (env) => `${P}/environments/${env}`,
    S: (env, svc) => `${P}/environments/${env}/services/${svc}`,
  };
}

/** Make Osas Cloud match the manifest. Adds and updates only: nothing is deleted. */
export async function apply(ctx, { dryRun = false, log = console.log } = {}) {
  const { manifest, api, P, E, S } = ctx;
  const act = async (label, fn) => {
    log(`${dryRun ? 'would ' : ''}${label}`);
    return dryRun ? null : fn();
  };

  let project = await orNull(api('GET', P));
  if (!project) {
    await act(`create project ${manifest.project.slug}`, () =>
      api('POST', P.replace(/\/projects\/[^/]+$/, '/projects'), {
        name: manifest.project.name,
        slug: ctx.project,
        description: manifest.project.description,
        visibility: manifest.project.visibility,
        environments: manifest.environments.map((env) => env.kind),
      }),
    );
    project = dryRun ? { environments: [] } : await api('GET', P);
  }

  for (const env of manifest.environments) {
    const existing = project.environments.find((candidate) => candidate.slug === env.slug);
    if (!existing) {
      await act(`create environment ${env.slug}`, () => api('POST', `${P}/environments`, env));
    } else if (existing.protected !== env.protected || existing.kind !== env.kind) {
      await act(
        `update environment ${env.slug} (kind ${env.kind}, protected ${env.protected})`,
        () => api('PATCH', E(env.slug), { kind: env.kind, protected: env.protected }),
      );
    }
  }
  if (dryRun && !project.environments.length) {
    log('(the project does not exist yet; run apply to see the rest)');
    return;
  }

  const shared = await api('GET', `${P}/variables`);
  const envId = Object.fromEntries(shared.environments.map((env) => [env.slug, env.id]));
  const { resolved, skipped } = resolveSharedVariables(manifest.sharedVariables);
  for (const key of skipped) log(`skip shared variable ${key}`);
  for (const variable of resolved) {
    const environmentIds = variable.environments.map((slug) => envId[slug]).filter(Boolean);
    const target = [...environmentIds].sort().join(',');
    const existing = shared.variables.find(
      (v) => v.key === variable.key && [...(v.environmentIds ?? [])].sort().join(',') === target,
    );
    const where = variable.environments.length
      ? variable.environments.join(', ')
      : 'all environments';
    if (!existing) {
      await act(`add shared variable ${variable.key} for ${where}`, () =>
        api('POST', `${P}/variables`, { key: variable.key, value: variable.value, environmentIds }),
      );
    } else if (existing.value !== variable.value) {
      await act(`update shared variable ${variable.key} for ${where}`, () =>
        api('PATCH', `${P}/variables/${existing.id}`, {
          key: variable.key,
          value: variable.value,
          environmentIds,
        }),
      );
    }
  }

  for (const env of manifest.environments) {
    const databases =
      dryRun && !envId[env.slug] ? [] : await api('GET', `${E(env.slug)}/databases`);
    for (const database of forEnvironment(manifest.databases, env.slug)) {
      if (databases.some((existing) => existing.slug === database.slug)) continue;
      await act(
        `create ${database.engine} ${database.version} database ${database.slug} in ${env.slug}`,
        () =>
          api('POST', `${E(env.slug)}/databases`, {
            engine: database.engine,
            slug: database.slug,
            name: database.slug,
            version: database.version,
          }),
      );
    }

    for (const service of forEnvironment(manifest.services, env.slug)) {
      const runtime = {
        port: service.port ?? null,
        command: service.command ?? null,
        healthcheckPath: service.healthcheckPath ?? null,
      };
      const current = await orNull(api('GET', S(env.slug, service.slug)));
      if (!current) {
        // Created without deploying: CI's `release` sets the image and starts the first deploy.
        await act(`create service ${service.slug} in ${env.slug}`, () =>
          api('POST', `${E(env.slug)}/services`, {
            name: service.name,
            slug: service.slug,
            source: { type: 'image', image: service.image },
            ...runtime,
            variables: service.variables,
            deploy: false,
          }),
        );
        continue;
      }
      const drift = Object.entries(runtime).filter(
        ([key, value]) => (current.service[key] ?? null) !== value,
      );
      if (drift.length) {
        await act(
          `update ${service.slug} in ${env.slug}: ${drift.map(([key]) => key).join(', ')}`,
          () => api('PATCH', S(env.slug, service.slug), runtime),
        );
      }
      if (!sameVariables(current.variables, service.variables)) {
        await act(`set variables of ${service.slug} in ${env.slug}`, () =>
          api('PUT', `${S(env.slug, service.slug)}/variables`, { variables: service.variables }),
        );
      }
    }
  }

  const { workflows } = await api('GET', `${P}/workflows`);
  for (const workflow of manifest.workflows) {
    if (workflows.some((existing) => existing.slug === workflow.slug)) continue;
    const created = await act(`create workflow ${workflow.slug}`, () =>
      api('POST', `${P}/workflows`, workflow),
    );
    if (created?.webhookToken)
      log(`  webhook token for ${workflow.slug} (shown once): ${created.webhookToken}`);
  }
  log(
    dryRun
      ? 'Plan complete.'
      : 'Osas Cloud matches the manifest. Changed settings apply on the next deploy.',
  );
}

async function follow(ctx, env, service, id, { log = console.log } = {}) {
  const D = `${ctx.S(env, service)}/deployments/${id}`;
  const deadline = Date.now() + FOLLOW_TIMEOUT_MS;
  let after = 0;
  let status = 'queued';
  while (Date.now() < deadline) {
    const page = await ctx.api('GET', `${D}/logs?after=${after}`);
    for (const line of page.lines) {
      log(`[${line.stream}] ${line.message}`);
      after = Math.max(after, line.id);
    }
    status = page.status;
    if (TERMINAL.has(status)) break;
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  const deployment = await ctx.api('GET', D);
  log(
    `${service} #${deployment.number} in ${env}: ${deployment.status}${deployment.url ? ` at ${deployment.url}` : ''}`,
  );
  if (deployment.status !== 'live') throw new Error(`Deployment ended ${deployment.status}`);
  return deployment;
}

async function status(ctx, only) {
  const project = await ctx.api('GET', ctx.P);
  for (const env of project.environments.filter((e) => !only || e.slug === only)) {
    console.log(`\n${env.name} (${env.slug})${env.protected ? ' · protected' : ''}`);
    for (const service of await ctx.api('GET', `${ctx.E(env.slug)}/services`)) {
      const latest = service.latestDeployment;
      const deployed = latest ? `#${latest.number} ${latest.status}` : 'never deployed';
      console.log(
        `  ${service.slug.padEnd(14)} ${deployed.padEnd(20)} ${service.image ?? service.repoUrl ?? ''} ${service.url ?? ''}`,
      );
    }
    for (const database of await ctx.api('GET', `${ctx.E(env.slug)}/databases`)) {
      console.log(
        `  ${database.slug.padEnd(14)} ${database.engine} ${database.version} · ${database.status}`,
      );
    }
  }
}

async function runWorkflow(ctx, workflow) {
  const W = `${ctx.P}/workflows/${workflow}`;
  const run = await ctx.api('POST', `${W}/runs`);
  console.log(`Started run #${run.number} of ${workflow}`);
  const deadline = Date.now() + FOLLOW_TIMEOUT_MS;
  let current = run;
  while (current.status === 'running' && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    current = await ctx.api('GET', `${W}/runs/${run.number}`);
  }
  for (const step of current.steps)
    console.log(`  ${step.status.padEnd(10)} ${step.label}${step.error ? ` — ${step.error}` : ''}`);
  console.log(`Run #${current.number}: ${current.status}`);
  if (current.status !== 'succeeded') throw new Error(`Workflow run ${current.status}`);
}

async function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      image: { type: 'string' },
      digest: { type: 'string' },
      service: { type: 'string', default: 'web' },
      'no-follow': { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  const [command, ...args] = positionals;
  if (!command || values.help) return console.log(USAGE);
  const ctx = settings();
  const followUnless = (env, service, id) =>
    values['no-follow'] ? console.log(`Queued deployment ${id}`) : follow(ctx, env, service, id);

  switch (command) {
    case 'plan':
      return apply(ctx, { dryRun: true });
    case 'apply':
      return apply(ctx);
    case 'status':
      return status(ctx, args[0]);
    case 'deploy': {
      const [env, service = values.service] = args;
      if (!env) throw new Error('Usage: deploy <env> [service]');
      const deployment = await ctx.api('POST', `${ctx.S(env, service)}/deployments`);
      return followUnless(env, service, deployment.id);
    }
    case 'release': {
      const [env] = args;
      if (!env || !values.image)
        throw new Error('Usage: release <env> --image <ref> [--digest sha256:…]');
      const result = await ctx.api('POST', `${ctx.E(env)}/images`, {
        image: values.image,
        ...(values.digest ? { digest: values.digest } : {}),
        service: values.service,
        deploy: true,
      });
      console.log(`Recorded ${result.image.ref} in ${env}`);
      return followUnless(env, values.service, result.deploymentId);
    }
    case 'rollback': {
      const [env, service, deployment] = args;
      if (!deployment) throw new Error('Usage: rollback <env> <service> <deployment id>');
      const next = await ctx.api(
        'POST',
        `${ctx.S(env, service)}/deployments/${deployment}/rollback`,
      );
      return followUnless(env, service, next.id);
    }
    case 'logs': {
      const [env, service = values.service] = args;
      if (!env) throw new Error('Usage: logs <env> [service]');
      const page = await ctx.api('GET', `${ctx.S(env, service)}/logs?after=0`);
      for (const line of page.lines) console.log(line.message);
      return;
    }
    case 'run':
      if (!args[0]) throw new Error('Usage: run <workflow>');
      return runWorkflow(ctx, args[0]);
    case 'secrets': {
      const [action, env, file] = args;
      if (action === 'list' && env) {
        const { secrets } = await ctx.api('GET', `${ctx.E(env)}/secrets`);
        for (const secret of secrets)
          console.log(
            `${secret.key}${secret.managedBy ? ` (managed by ${secret.managedBy})` : ''}`,
          );
        return;
      }
      if (action !== 'import' || !env || !file)
        throw new Error('Usage: secrets import <env> <file> | secrets list <env>');
      const { keys, dropped, dotenv } = secretsFromDotenv(
        readFileSync(file, 'utf8'),
        ctx.manifest.secrets.skip,
      );
      console.log(
        `${values['dry-run'] ? 'Would import' : 'Importing'} ${keys.length} secrets into ${env}: ${keys.join(', ')}`,
      );
      if (dropped.length)
        console.log(`Left out (empty or managed elsewhere): ${dropped.join(', ')}`);
      if (values['dry-run'] || !keys.length) return;
      await ctx.api('POST', `${ctx.E(env)}/secrets/import`, { dotenv });
      console.log(`Done. Run \`pnpm osascloud run redeploy-${env}\` to apply them.`);
      return;
    }
    default:
      throw new Error(`Unknown command "${command}"\n\n${USAGE}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(
      error instanceof OsasCloudError
        ? `Osas Cloud ${error.status} ${error.code}: ${error.message}`
        : error.message,
    );
    process.exitCode = 1;
  });
}

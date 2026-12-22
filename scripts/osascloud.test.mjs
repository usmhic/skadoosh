import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  OsasCloudError,
  apply,
  client,
  forEnvironment,
  loadManifest,
  resolveSharedVariables,
  sameVariables,
  secretsFromDotenv,
} from './osascloud.mjs';

const manifest = loadManifest();

/** A tiny in-memory Osas Cloud holding one workspace, enough for apply(). */
function fakePlatform() {
  const state = {
    project: null,
    environments: [],
    variables: [],
    databases: {},
    services: {},
    workflows: [],
  };
  const calls = [];
  const notFound = () => {
    throw new OsasCloudError(404, 'NOT_FOUND', 'Not found');
  };
  async function api(method, path, body) {
    calls.push(`${method} ${path}`);
    const parts = path.split('/').filter(Boolean); // workspaces w projects p environments e services s …
    const [, , , , section, env, kind, slug, tail] = parts;
    if (method === 'POST' && parts.length === 3) {
      state.project = { slug: body.slug };
      state.environments = body.environments.map((k) => ({
        id: `id-${k}`,
        slug: k,
        kind: k,
        protected: k === 'production',
      }));
      return state.project;
    }
    if (!state.project) return notFound();
    if (parts.length === 4) return { project: state.project, environments: state.environments };
    if (section === 'variables') {
      if (method === 'GET') return { variables: state.variables, environments: state.environments };
      state.variables.push({ id: `v${state.variables.length}`, ...body });
      return {};
    }
    if (section === 'workflows') {
      if (method === 'GET') return { workflows: state.workflows };
      state.workflows.push({ slug: body.slug });
      return { workflow: body, webhookToken: null };
    }
    if (section === 'environments' && !env) {
      state.environments.push({ id: `id-${body.slug}`, ...body });
      return {};
    }
    if (kind === 'databases') {
      state.databases[env] ??= [];
      if (method === 'GET') return state.databases[env];
      state.databases[env].push({ slug: body.slug });
      return {};
    }
    if (kind === 'services') {
      state.services[env] ??= {};
      if (method === 'POST') {
        state.services[env][body.slug] = {
          service: {
            port: body.port,
            command: body.command,
            healthcheckPath: body.healthcheckPath,
          },
          variables: body.variables,
        };
        return {};
      }
      const current = state.services[env][slug] ?? notFound();
      if (method === 'GET') return current;
      if (method === 'PUT' && tail === 'variables') current.variables = body.variables;
      if (method === 'PATCH') Object.assign(current.service, body);
      return {};
    }
    throw new Error(`fake platform has no ${method} ${path}`);
  }
  return { api, calls, state };
}

function context(api) {
  const P = '/workspaces/acme/projects/skaddosh';
  return {
    manifest,
    project: 'skaddosh',
    api,
    P,
    E: (e) => `${P}/environments/${e}`,
    S: (e, s) => `${P}/environments/${e}/services/${s}`,
  };
}

test('manifest entries target environments that exist', () => {
  const slugs = new Set(manifest.environments.map((env) => env.slug));
  for (const entry of [...manifest.databases, ...manifest.services, ...manifest.sharedVariables]) {
    for (const env of entry.environments ?? [])
      assert.ok(slugs.has(env), `${entry.slug ?? entry.key} targets unknown ${env}`);
  }
  assert.deepEqual(
    forEnvironment(manifest.services, 'staging').map((s) => s.slug),
    ['web'],
  );
  assert.ok(
    manifest.environments.find((env) => env.slug === 'production').protected,
    'production stays protected',
  );
});

test('shared variables from the environment are skipped while unset', () => {
  const entries = [
    { key: 'A', value: '1' },
    { key: 'B', fromEnv: 'B_SOURCE', environments: ['staging'] },
  ];
  assert.deepEqual(
    resolveSharedVariables(entries, {}).resolved.map((v) => v.key),
    ['A'],
  );
  assert.deepEqual(resolveSharedVariables(entries, { B_SOURCE: 'x' }).resolved[1], {
    key: 'B',
    value: 'x',
    environments: ['staging'],
  });
});

test('secret import drops skipped and empty keys and quotes values', () => {
  const { keys, dropped, dotenv } = secretsFromDotenv(
    'AUTH_SECRET=abc\nDATABASE_URL=postgres://x\nRESEND_API_KEY=\nEMAIL_FROM="a b <c@d>"\n',
    ['DATABASE_URL'],
  );
  assert.deepEqual(keys, ['AUTH_SECRET', 'EMAIL_FROM']);
  assert.deepEqual(dropped.sort(), ['DATABASE_URL', 'RESEND_API_KEY']);
  assert.equal(dotenv, 'AUTH_SECRET="abc"\nEMAIL_FROM="a b <c@d>"');
});

test('variable comparison ignores order and extra fields', () => {
  assert.ok(
    sameVariables(
      [
        { key: 'B', value: '2', updatedAt: 1 },
        { key: 'A', value: '1' },
      ],
      [
        { key: 'A', value: '1' },
        { key: 'B', value: '2' },
      ],
    ),
  );
  assert.ok(!sameVariables([{ key: 'A', value: '1' }], [{ key: 'A', value: '2' }]));
});

test('apply builds the project from nothing, then changes nothing on a second run', async () => {
  const platform = fakePlatform();
  const ctx = context(platform.api);
  await apply(ctx, { log: () => {} });

  assert.deepEqual(
    platform.state.environments.map((env) => env.slug),
    ['production', 'staging'],
  );
  assert.deepEqual(Object.keys(platform.state.services.production), ['web', 'chain-cron']);
  assert.deepEqual(Object.keys(platform.state.services.staging), ['web']);
  assert.deepEqual(platform.state.databases.staging, [{ slug: 'postgres' }]);
  assert.equal(platform.state.workflows.length, manifest.workflows.length);
  assert.equal(platform.state.services.production.web.variables[0].value, '${{POSTGRES_URL}}');

  const writes = () => platform.calls.filter((call) => !call.startsWith('GET')).length;
  const before = writes();
  const lines = [];
  await apply(ctx, { log: (line) => lines.push(line) });
  assert.equal(writes(), before, `second apply wrote: ${lines.join('; ')}`);
});

test('plan reports changes without writing', async () => {
  const platform = fakePlatform();
  const lines = [];
  await apply(context(platform.api), { dryRun: true, log: (line) => lines.push(line) });
  assert.ok(lines.some((line) => line.startsWith('would create project')));
  assert.equal(platform.calls.filter((call) => !call.startsWith('GET')).length, 0);
});

test('client unwraps data and raises API errors', async () => {
  const responses = [
    { ok: true, status: 200, json: async () => ({ data: { id: 1 } }) },
    {
      ok: false,
      status: 403,
      json: async () => ({ error: { code: 'FORBIDDEN', message: 'Project admins only' } }),
    },
  ];
  const seen = [];
  const api = client({
    url: 'https://osas.test/',
    token: 'apk_x',
    fetchImpl: async (url, init) => (seen.push([url, init]), responses.shift()),
  });
  assert.deepEqual(await api('GET', '/me'), { id: 1 });
  assert.equal(seen[0][0], 'https://osas.test/api/v1/me');
  assert.equal(seen[0][1].headers.Authorization, 'Bearer apk_x');
  await assert.rejects(
    api('POST', '/x', {}),
    (err) => err instanceof OsasCloudError && err.code === 'FORBIDDEN',
  );
});

// pnpm install --frozen-lockfile inside an image needs every workspace manifest, so each
// Dockerfile copies them one by one. This check fails when a new app or package is missing.
//   node scripts/check-docker-manifests.mjs
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dockerfiles = ['Dockerfile', 'apps/play/Dockerfile'];

const manifests = ['apps', 'packages', 'examples'].flatMap((dir) =>
  readdirSync(join(root, dir), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `${dir}/${entry.name}/package.json`)
    .filter((path) => existsSync(join(root, path))),
);

let missing = 0;
for (const dockerfile of dockerfiles) {
  const text = readFileSync(join(root, dockerfile), 'utf8');
  for (const manifest of manifests) {
    if (!new RegExp(`^COPY\\s+${manifest.replaceAll('.', '\\.')}\\s`, 'm').test(text)) {
      console.error(`${dockerfile}: add "COPY ${manifest} ${manifest}"`);
      missing++;
    }
  }
}
if (missing) process.exit(1);
console.log(`${dockerfiles.length} Dockerfiles copy all ${manifests.length} workspace manifests`);

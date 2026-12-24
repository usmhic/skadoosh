// pnpm install --frozen-lockfile inside an image needs every workspace manifest, so the
// Dockerfile copies them one by one. This check fails when a new app or package is missing,
// or a removed one is still copied.
//   node scripts/check-docker-manifests.mjs
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dockerfiles = ['apps/play/Dockerfile'];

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
  // A COPY of something that was removed breaks the image build.
  for (const [, source] of text.matchAll(/^COPY\s+((?:apps|packages|examples)\/\S+)\s/gm)) {
    if (!existsSync(join(root, source))) {
      console.error(`${dockerfile}: remove the COPY of ${source}, which no longer exists`);
      missing++;
    }
  }
}
if (missing) process.exit(1);
console.log(`The Dockerfile copies all ${manifests.length} workspace manifests`);

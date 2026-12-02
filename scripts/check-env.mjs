// Checks that .env.example, .env and .env.prod share one layout. Shared by skadoosh,
// expenn and freesolo: keep the three copies identical.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8').split(/\r?\n/);
function keys(lines) {
  const entries = lines.map((line, index) => ({ line: index + 1, key: line.match(/^([A-Za-z_][A-Za-z0-9_]*)=/)?.[1] })).filter(entry => entry.key);
  if (new Set(entries.map(entry => entry.key)).size !== entries.length) throw new Error('Duplicate environment key');
  return entries;
}
const example = read('.env.example');
const expected = keys(example);
const values = parseEnv(example.join('\n'));
for (const [key, value] of Object.entries(values)) {
  if (/SECRET|PASSWORD|API_KEY|PRIVATE_KEY|DATABASE_URL/.test(key) && value) throw new Error(`Keep the template secret ${key} empty`);
}
// Every service needs these; optional integrations may stay empty.
const required = ['APP_URL', 'DATABASE_URL', 'AUTH_SECRET', 'MINIO_ENDPOINT', 'MINIO_ACCESS_KEY', 'MINIO_SECRET_KEY'];
for (const name of ['.env', '.env.prod']) {
  if (!existsSync(new URL(name, root))) continue;
  const lines = read(name);
  if (JSON.stringify(keys(lines)) !== JSON.stringify(expected) || lines.length !== example.length)
    throw new Error(`${name} and .env.example must have identical keys on identical lines`);
  const set = parseEnv(lines.join('\n'));
  for (const key of required) if (!set[key]) throw new Error(`Set ${key} in ${name}`);
}
console.log(`${fileURLToPath(root)}: ${expected.length} environment keys checked`);

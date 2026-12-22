import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { readEnv } from './env';

// Bundled, this file sits in dist/ next to the migrations folder; run with tsx it sits in src/.
const here = dirname(fileURLToPath(import.meta.url));
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const env = readEnv(process.env, {
  distDir: arg('dist') ?? join(here, '..', '..', 'play', 'dist'),
});
const app = await createApp(env, {
  migrationsFolder: process.env.MIGRATIONS_DIR ?? join(here, '..', 'drizzle'),
});
app.server.listen(env.port, () => {
  const sign = [env.google && 'Google', env.apple && 'Apple'].filter(Boolean);
  console.log(
    `skadoosh is on ${env.publicUrl} (port ${env.port}; sign-in: guest${sign.length ? `, ${sign.join(', ')}` : ' only'})`,
  );
});
const stop = () => app.close().then(() => process.exit(0));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);

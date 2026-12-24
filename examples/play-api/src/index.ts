/**
 * Plays one round as a guest against a running skadoosh play server, using only fetch:
 * sign in anonymously, pick a name, post a run, then read the leaderboard.
 *
 *   PLAY_URL=http://localhost:8080 pnpm --filter @skaddosh/example-play-api start
 *
 * No dependencies: Node 24 runs this TypeScript file directly. The server's routes live in
 * apps/play-server/src/app.ts; this is the same flow the web app uses.
 */
const base = (process.env.PLAY_URL ?? 'http://localhost:8080').replace(/\/$/, '');
let cookie = '';

/** Calls the API like a browser would: same-origin, with the session cookie. */
async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      Origin: base,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookies = res.headers.getSetCookie();
  if (setCookies.length) cookie = setCookies.map((c) => c.split(';')[0]).join('; ');
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

type Row = { place: number; name: string; country: string; value: number };

// 1. A guest session: an anonymous Better Auth user, kept in a cookie.
await call('POST', '/api/auth/sign-in/anonymous', {});

// 2. Runs only count once the player has a name and a country (ISO 3166-1 alpha-2).
const name = `Example ${Math.floor(Math.random() * 1000)}`;
await call('PUT', '/api/me', { name, country: 'MA' });

// 3. One run of Night Flock. The server clamps points and rate-limits runs per player.
const run = await call<{ ok: boolean; best: number }>('POST', '/api/runs', {
  game: 'flock',
  score: 1200,
  level: 3,
  points: 40,
});
console.log(`Posted a run as "${name}"; best score in Night Flock: ${run.best}`);

// 4. The board for that game, best score per player.
const board = await call<{ rows: Row[]; total: number }>('GET', '/api/leaderboard?game=flock');
console.log(`\nNight Flock leaderboard (${board.total} players):`);
for (const row of board.rows.slice(0, 10)) {
  console.log(`${String(row.place).padStart(3)}. ${row.name} (${row.country}) ${row.value}`);
}
if (!board.rows.some((row) => row.name === name)) {
  console.error('Expected the new run on the board.');
  process.exit(1);
}

// 5. Guests can delete themselves and their runs.
await call('DELETE', '/api/me');
console.log('\nDeleted the guest player again.');

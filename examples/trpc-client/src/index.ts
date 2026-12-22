/**
 * Reads the public gallery of a running skaddosh web app with the typed tRPC client.
 *
 *   SKADDOSH_URL=http://localhost:3000 pnpm --filter @skaddosh/example-trpc-client start
 *
 * Every call is checked against the server's own router types (`AppRouter` from @skaddosh/api),
 * so a renamed procedure or field fails `pnpm typecheck` here instead of at runtime.
 */
import { createTRPCClient, httpBatchLink } from '@trpc/client';
import type { AppRouter } from '@skaddosh/api';
import superjson from 'superjson';

const baseUrl = (process.env.SKADDOSH_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const client = createTRPCClient<AppRouter>({
  links: [httpBatchLink({ url: `${baseUrl}/api/trpc`, transformer: superjson })],
});

/** Titles are a plain string for projects and one string per language for works. */
function titleOf(title: string | Record<string, string>): string {
  if (typeof title === 'string') return title;
  return title.en ?? Object.values(title)[0] ?? '(untitled)';
}

const mediums = await client.discover.mediums.query();
console.log(`Mediums on ${baseUrl}:`);
console.log(mediums);

const { items } = await client.discover.feed.query({ mode: 'rising', limit: 5 });
console.log(`\nRising now (${items.length}):`);
for (const item of items) {
  console.log(`- [${item.kind}] ${titleOf(item.title)} by ${item.creator.name} (${item.medium})`);
}

if (process.env.EXPECT_ITEMS === 'true' && items.length === 0) {
  console.error('Expected the seeded demo content to show up in the feed.');
  process.exit(1);
}

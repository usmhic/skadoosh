# Quest 3: Your first procedure

**Goal:** add an API procedure, check its input, protect it with a session, and test it without
starting a server.

This quest works in `packages/api`, the creator platform's backend. You'll add a small `tutorial`
router, test it, call it over HTTP, and then remove it again.

## 1. Write the router

Create `packages/api/src/routers/tutorial.ts`:

```ts
import { z } from 'zod';
import { protectedProcedure, publicProcedure, router } from '../trpc';

export const tutorialRouter = router({
  hello: publicProcedure
    .input(z.object({ name: z.string().trim().min(1).max(40) }))
    .query(({ input }) => ({ greeting: `Hi ${input.name}, welcome to skaddosh!` })),

  whoami: protectedProcedure.query(({ ctx }) => ({ name: ctx.session.user.name })),
});
```

Three building blocks are at work:

- `publicProcedure` anyone can call; `protectedProcedure` needs a signed-in session (it's the one
  `sendKudos` used in Quest 2).
- `.input(...)` is a [Zod](https://zod.dev) schema. tRPC checks every request against it, so the
  function body only ever sees a clean, typed `input`.
- `.query` is for reads; changes use `.mutation`.

## 2. Test it

Create `packages/api/src/routers/tutorial.test.ts`:

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tutorialRouter } from './tutorial';

const asGuest = tutorialRouter.createCaller({ session: null });

test('hello greets by name', async () => {
  const result = await asGuest.hello({ name: 'Ada' });
  assert.equal(result.greeting, 'Hi Ada, welcome to skaddosh!');
});

test('hello refuses an empty name', async () => {
  await assert.rejects(() => asGuest.hello({ name: '   ' }), /too_small|at least/i);
});

test('whoami needs a session', async () => {
  await assert.rejects(() => asGuest.whoami(), /UNAUTHORIZED/);
});
```

`createCaller` runs procedures directly, with whatever context you give it, so the test needs no
server or database. Run the package's tests:

```bash
pnpm --filter @skaddosh/api test
```

## 3. Call it over HTTP

Register the router in `packages/api/src/index.ts`: import `tutorialRouter` and add
`tutorial: tutorialRouter,` to `appRouter`. Then start the web app on its own
(`pnpm dev:web`, which needs `.env` and a database; see [development.md](../development.md)) and
call it:

```bash
curl -s -G localhost:3000/api/trpc/tutorial.hello --data-urlencode 'input={"json":{"name":"Ada"}}'
curl -s localhost:3000/api/trpc/tutorial.whoami
```

The first answers with your greeting; the second with an `UNAUTHORIZED` error. Notice that you
never wrote a route, a JSON parser or a type for the client: `apps/web` and `apps/mobile` can call
`trpc.tutorial.hello` with full types straight away, because they share `AppRouter`.

## Checkpoint

- `pnpm --filter @skaddosh/api test` passes, including your three tests.
- `pnpm typecheck` passes.

## Side quest

Add the number of published works to `hello`'s answer. Import `db` and `work` from
`@skaddosh/db` and `count`, `eq` from `drizzle-orm`, make the query function `async`, and add:

```ts
const [row] = await db.select({ n: count() }).from(work).where(eq(work.published, true));
return { greeting: `Hi ${input.name}, welcome to skaddosh!`, works: row?.n ?? 0 };
```

The unit test now needs a database, which is why the real routers keep their rules in pure
functions (`kudos-economy.ts`) and test those instead.

## Tidy up

This router was for learning, so don't ship it:

```bash
git checkout packages/api/src/index.ts
rm packages/api/src/routers/tutorial.ts packages/api/src/routers/tutorial.test.ts
```

Next: [Build a tiny game](04-build-a-tiny-game.md).

# Example: typed tRPC client

A small script that reads the public gallery of a running skaddosh web app with
`@trpc/client`. It imports the server's `AppRouter` type, so procedure names, inputs and
results are type-checked against the real API.

## Run it

Start the web app first (`docker compose up --build` or `pnpm dev`), then from the
repository root:

```bash
pnpm install
SKADDOSH_URL=http://localhost:3000 pnpm --filter @skaddosh/example-trpc-client start
```

It prints the medium counts and the five "rising" items. With the seeded demo data you see
fictional works and projects; all demo content is made up.

## What it shows

- Creating a vanilla tRPC client with the same `superjson` transformer the apps use.
- Calling public procedures (`discover.mediums`, `discover.feed`). Signed-in procedures
  need the Better Auth session cookie in a `cookie` header, as the phone app does in
  `apps/mobile/src/lib/trpc.ts`.

CI type-checks this example and runs it against the web Docker image.

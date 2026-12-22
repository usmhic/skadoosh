# The skadoosh tutorial

Welcome! This is a guided tour of the repository in five short quests. By the end you'll have run
both products, followed a Kudo from a button press to a database row, added your own API
procedure, built a tiny game engine with tests, and watched the app survive losing a server.

Each quest takes 15 to 30 minutes, ends with a **checkpoint** you can verify, and has an optional
**side quest** for the curious. Nothing here changes anything you'd commit: every quest tells you
how to tidy up.

| Quest                                                 | You'll learn                                                          |
| ----------------------------------------------------- | --------------------------------------------------------------------- |
| [1. Boot the world](01-run-it.md)                     | Run both products with one command, and find your way around          |
| [2. Follow a Kudo](02-follow-a-kudo.md)               | How a request travels: tRPC, auth, a transaction and the Kudos ledger |
| [3. Your first procedure](03-your-first-procedure.md) | Add an API procedure with input checks and a test                     |
| [4. Build a tiny game](04-build-a-tiny-game.md)       | How the game engines work: pure TypeScript, seeded randomness, tests  |
| [5. Scale it out](05-scale-it-out.md)                 | Run two web servers behind a load balancer and break one on purpose   |

## What you need

- Docker with Compose (for quests 1, 2 and 5).
- Node.js 24.18 and pnpm 11.6 (for quests 3 and 4). `mise install` sets both up from `mise.toml`.
- A terminal open at the repository root.

No accounts, keys or paid services: everything runs on your machine with fictional demo data.

## How to read the code alongside

The tutorial links to the real files. Keep [docs/architecture.md](../architecture.md) open in
another tab for the big picture, and [packages/README.md](../../packages/README.md) for the map of
packages. If you use an AI assistant, point it at [AGENTS.md](../../AGENTS.md) first; it holds the
same map and the house rules.

Ready? Start with [Quest 1](01-run-it.md).

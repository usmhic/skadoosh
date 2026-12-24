# Example: skadoosh play HTTP API

A dependency-free script that plays one round as a guest against a running play server:
it signs in anonymously, picks a name, posts a run for Night Flock, prints the leaderboard, then
deletes the guest again. Use it as a starting point for bots, dashboards or another client.

## Run it

Start the play server first (`docker compose up --build`, which serves it on
<http://localhost:8080>, or `pnpm build && pnpm serve`), then from the repository
root:

```bash
pnpm install
PLAY_URL=http://localhost:8080 pnpm --filter @skaddosh/example-play-api start
```

Node 24 runs the TypeScript file directly; there is nothing to build.

## What it shows

| Step                   | Endpoint                                                |
| ---------------------- | ------------------------------------------------------- |
| Guest session (cookie) | `POST /api/auth/sign-in/anonymous`                      |
| Name and country       | `PUT /api/me`                                           |
| Record a run           | `POST /api/runs`                                        |
| Leaderboard            | `GET /api/leaderboard?game=flock&country=all&range=all` |
| Delete yourself        | `DELETE /api/me`                                        |

The server rate-limits runs per player and caps how many rank points one run can add. The
player names it creates are fictional. CI type-checks this example and runs it against the
play Docker image.

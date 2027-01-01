<div align="center">

# skadoosh

**Small games that quietly teach how AI thinks.**

Six short games. Play one, then see the real idea behind what you just did. Plus three quick ones
that are just for fun. Open source under the AGPL.

**[Play them now, in your browser](https://usmhic.github.io/skadoosh/)**

[![CI](https://github.com/usmhic/skadoosh/actions/workflows/ci.yml/badge.svg)](https://github.com/usmhic/skadoosh/actions/workflows/ci.yml)
[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg)](./LICENSE)

[Contributing](CONTRIBUTING.md) · [Deployment](docs/deployment.md)

<sub>TypeScript · React 19 · Vite · Tauri · PostgreSQL</sub>

</div>

![The skadoosh gallery](docs/images/play-gallery.png)

## The games

| Game               | You                                                                  | You learn                    |
| ------------------ | -------------------------------------------------------------------- | ---------------------------- |
| **Night Flock**    | Fence the flock by day, and see if the fence holds a new one         | Statistical machine learning |
| **Parrot School**  | Teach Pip to talk by choosing what to read it                        | How language models write    |
| **Lost & Found**   | Shelve everything by what it is like, and find it by where it stands | How AI finds meaning         |
| **Foggy Valley**   | Feel the slope in the fog and head downhill to the village           | How models learn             |
| **Hunch**          | Put a number on which jar the beads came from                        | Thinking in odds             |
| **Conveyor Panic** | Give every point a question and send each crate to its bay           | Decision trees               |

And three quick games with nothing to learn, fun from the first tap:

| Game           | You                                                   |
| -------------- | ----------------------------------------------------- |
| **Switchback** | Tap to switch lanes, miss the walls and grab the gems |
| **Star Jar**   | Slide a jar to catch falling stars and dodge rocks    |
| **Puff**       | Hold to blow up a balloon and let go in the gold ring |

Each learning game has four chapters. A chapter ends with a Field Report: what you did, what it's really
called, where it's used, and the sources behind it.

| Parrot School                                         | Conveyor Panic                                             |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| ![The Parrot School map](docs/images/play-parrot.png) | ![The Conveyor Panic start](docs/images/play-conveyor.png) |

On the [website](https://usmhic.github.io/skadoosh/) the games need no account and no server: your
stars stay in your browser. Run the server below to add names, a world leaderboard and sign-in with
Google or Apple, which keeps runs, rank and achievements across devices.

## Run it

```bash
git clone https://github.com/usmhic/skadoosh.git && cd skadoosh
docker compose up --build
```

Then open <http://localhost:8080>. Nothing needs setting up.

Or run the published image beside your own Postgres; [docs/deployment.md](docs/deployment.md)
explains the settings:

```bash
docker pull ghcr.io/usmhic/skadoosh-play:main
```

## Develop

You need Node.js 24.18 and pnpm 11.6 (`mise install` reads both from `mise.toml`).

```bash
pnpm install
docker compose up -d db
cp apps/play/.env.example apps/play-server/.env   # set DATABASE_URL
pnpm serve                                        # the server on http://localhost:8080
pnpm dev                                          # the games on http://localhost:5180
```

| Command                                            | What it does                                         |
| -------------------------------------------------- | ---------------------------------------------------- |
| `pnpm test`                                        | Every test ([needs Postgres](CONTRIBUTING.md#tests)) |
| `pnpm lint`, `pnpm typecheck`, `pnpm format:check` | The other checks CI runs                             |
| `pnpm build`                                       | Production build                                     |
| `pnpm site --serve`                                | The website: a landing page and the games, no server |

## What's inside

```
apps/play          The games (Vite + React) and their desktop shell (Tauri)
apps/play-server   The server: the games, sign-in, leaderboard and its Postgres schema
packages/<game>    Each game's rules, tested without a browser
packages/fields    What each game teaches, with sources
packages/play-core The game list, progress, ranks and achievements
packages/design    Colours, type and motion      packages/sound  Every sound, as data
examples/play-api  Play a round over plain HTTP
```

[apps/play/README.md](apps/play/README.md) explains how it works and how to add a game.

## License

skadoosh is free software under the [GNU Affero General Public License v3.0 or later](LICENSE), for
businesses too. To keep your changes private or build it into a closed product, you need a
[commercial licence](LICENSING.md).

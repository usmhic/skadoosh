# Frames: business plan

_Draft, December 2026. Lines marked **(assumption)** are working guesses to test, not research
findings. Nothing here has been validated with players yet._

## In one paragraph

Frames is a calm daily puzzle game inside **skaddosh play**, a gallery of small games. Every
puzzle is a tiny painting with a hidden rule: three framed pictures each show a before and an
after, and the player works out the rule and paints the fourth. A round takes one to three
minutes. It is free to play every day, earns money from room packs and a low monthly pass, and
later lets skaddosh creators design rooms and earn Kudos when people play them.

## Why this, why now

- **Rule-guessing is a proven brain teaser with no consumer home.** Before-and-after pattern
  puzzles are a staple of reasoning tests and of AI research benchmarks, but no popular game turns
  them into a relaxed daily ritual. **(assumption: no direct competitor at scale; to be checked
  with a store and web search before launch)**
- **Daily puzzles build habits.** One shared puzzle a day, a streak, and a spoiler-free result to
  share is a format players already understand from word games.
- **It needs no language.** The puzzles are pictures, so one game works in every market skaddosh
  already serves (English, Arabic, French, Spanish) and in classrooms before children read well.
- **It fits skaddosh.** The gallery look, the Kudos economy and the creator community carry over.
  Creators designing rooms is a natural extension of a platform for original work.

## The product

|           | Today (built)                                                                | Next                         |
| --------- | ---------------------------------------------------------------------------- | ---------------------------- |
| Rooms     | 6 hand-hung Foyer rooms, 32 generated rooms in four wings, one daily room    | Themed packs, seasonal wings |
| Rules     | 14 families, from "everything falls" to two-rule duets                       | New families per pack        |
| Fairness  | Every room is checked so no other rule explains the exhibits                 | Same check for creator rooms |
| Progress  | Stars, Supernova wings, streaks, play Kudos, on the device                   | Sync with a skaddosh account |
| Platforms | Web (Docker image), with macOS, Windows, Android and iOS shells as templates | Store releases               |

## Who it's for

1. **Daily puzzlers** who already play a word or number game each morning and want a second,
   visual one. **(assumption: the main audience)**
2. **skaddosh members** who already use Kudos. Frames gives them a reason to visit daily.
3. **Teachers and parents** looking for reasoning practice that needs no reading. **(assumption)**

## How it makes money

| Stream        | What the player gets                                                | Price **(assumption)**                                                   |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Free          | One daily room, the Foyer and the first wings, streaks, sharing     | Free                                                                     |
| Room packs    | A themed wing of 12 to 16 rooms, kept forever                       | About $1.99 to $2.99                                                     |
| Frames Pass   | Every pack, the full daily archive, extra hints each day            | About $2.99 a month or $19.99 a year                                     |
| Creator rooms | Rooms designed by skaddosh creators                                 | Free to play. Creators earn Kudos per completion, paid from pass revenue |
| Classroom     | Teacher dashboard, class progress, no ads, no accounts for children | Per school or per class, per year                                        |

Principles: no ads in rooms, no paywall on the daily room, no pay-to-win. Hints cost play Kudos
earned by playing, never money. **(decision to confirm)**

### Creators and Kudos

Creators would design rooms with the level maker that already exists in `packages/frames`
(`buildRoom` and `validateRoom`). A room goes live only if it passes the fairness check. When
players complete it, the creator earns Kudos. Those Kudos must move through the account ledger
(`kudos-ledger.ts`) like every other Kudos, and docs/kudos.md needs a new earning source before
this ships. Today, play Kudos stay on the device and never touch an account.

This is the edge over other puzzle apps: a steady supply of new rooms from a community that is
already rewarded with Kudos, instead of a studio writing every level.

## Going to market

1. **Soft launch on the web** from the Docker image, linked from skaddosh. Measure whether people
   come back on day 2 and day 7.
2. **Share loop.** The daily result is a spoiler-free grid of squares that people can paste
   anywhere, with a link back.
3. **Mobile and desktop** through the Tauri shells once retention holds, so the stores see a
   game that already has players.
4. **Creators** once the core loop retains: invite skaddosh creators to design a first community
   wing.
5. **Schools** as a separate pilot with a few teachers.

## What to measure

| Metric                      | Target to keep going **(assumption)**                   |
| --------------------------- | ------------------------------------------------------- |
| Daily room completion       | Most players who open the daily room solve it           |
| Day 1, day 7, day 30 return | Day 7 return high enough to justify mobile builds       |
| Share rate                  | A meaningful share of daily solvers share their result  |
| Free to paid                | Pass conversion comparable to other casual puzzle games |
| Fairness complaints         | Close to none, since every room is machine-checked      |

The web app has no analytics today. Adding privacy-friendly, cookie-free counts is a
prerequisite for the soft launch.

## Costs

- **Hosting:** one small static container; no database or server logic until accounts sync.
- **Build and stores:** Apple developer membership, Google Play registration, and code-signing
  certificates for macOS and Windows.
- **People:** design of new rule families and packs, and community management for creators.

## Risks

| Risk                                  | Mitigation                                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| Puzzles feel too hard or too abstract | The Foyer teaches by example; difficulty rises by weekday; hints exist                        |
| Ambiguous puzzles frustrate players   | Every room is checked against every other rule and every two-rule chain                       |
| Generated rooms feel samey            | Each wing rotates through rule families; packs add new families; creators add hand-made rooms |
| Kudos rewards invite farming          | Stars pay once, the daily bonus pays once per day, and creator payouts need anti-abuse rules  |
| Colour-blind players                  | Screen readers already read each cell's paint by name. Add a pattern mode before launch       |

## Roadmap

| Stage | What ships                                                                                          |
| ----- | --------------------------------------------------------------------------------------------------- |
| Now   | Web gallery with Frames, Docker image, CI, desktop and mobile templates                             |
| Next  | Analytics, pattern mode for colour-blind players, account sync for Kudos and stars, first room pack |
| Then  | Store releases, Frames Pass, creator room editor and review                                         |
| Later | Classroom edition; the next games in the gallery (Echoes, Loom)                                     |

## Open questions

- Should play Kudos convert into account Kudos, and at what rate, or stay separate?
- Which payment provider for packs and the pass on the web (the main app uses Paddle), and the
  stores' own billing on mobile?
- How much of each creator room's Kudos should go to its creator?

import { gameOf, supernovaCount, totalStars } from "@skaddosh/play-core";
import { ArrowRightIcon, ClockIcon } from "lucide-react";
import { KudosAmount, StarCount } from "../components/kudos";
import { GAMES } from "../games";
import { Picture } from "../games/frames/grid";
import { cn } from "../lib/cn";
import { usePlay } from "../lib/play-store";
import { href } from "../lib/router";
import { fromRows } from "@skaddosh/frames";

/** A little still life for the Frames card. */
const FRAMES_COVER = fromRows(["..A..", ".AAA.", "..M..", "V.M.C", "VVMCC"]);

export function GalleryPage() {
  const { state } = usePlay();
  const solvedRooms = Object.values(state.games).reduce((n, g) => n + Object.keys(g.rooms).length, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10">
      <section className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">skaddosh play</p>
        <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-6xl">
          A gallery of <span className="brand-text">small puzzles</span>
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Calm, beautiful games that take a few minutes and leave you a little sharper. Pick one to start.
        </p>
      </section>

      <div className="mt-6 flex flex-wrap gap-3 text-sm">
        <span className="rounded-full border bg-card px-4 py-1.5 shadow-soft">
          <KudosAmount value={state.kudos} /> <span className="text-muted-foreground">Hot Kudos</span>
        </span>
        <span className="rounded-full border bg-card px-4 py-1.5 shadow-soft">
          <StarCount value={totalStars(state)} /> <span className="text-muted-foreground">stars</span>
        </span>
        <span className="rounded-full border bg-card px-4 py-1.5 text-muted-foreground shadow-soft">
          {solvedRooms} rooms solved · {supernovaCount(state)} supernovas
        </span>
      </div>

      <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game) => {
          const live = game.status === "live";
          const progress = gameOf(state, game.id);
          const card = (
            <>
              <div className="grid aspect-[4/3] place-items-center rounded-xl bg-wall p-6">
                {game.id === "frames" ? (
                  <div className="gallery-frame w-32 p-2 transition-transform group-hover:-rotate-2 group-hover:scale-105">
                    <Picture grid={FRAMES_COVER} label="" />
                  </div>
                ) : (
                  <div className="gallery-frame grid size-32 place-items-center">
                    <span className="font-display text-sm font-semibold uppercase tracking-widest text-muted-foreground">Soon</span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 pt-4">
                <h2 className="font-display text-2xl font-bold">{game.name}</h2>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <ClockIcon className="size-3.5" /> {game.minutes}
                </span>
              </div>
              <p className="mt-1 font-medium">{game.tagline}</p>
              <p className="mt-1 text-sm text-muted-foreground">{game.description}</p>
              <div className="mt-4 flex items-center justify-between text-sm">
                {live ? (
                  <>
                    <span className="text-muted-foreground">{Object.keys(progress.rooms).length} rooms solved</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 font-semibold text-primary-foreground">
                      Play <ArrowRightIcon className="size-4" />
                    </span>
                  </>
                ) : (
                  <span className="rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Coming soon</span>
                )}
              </div>
            </>
          );
          return (
            <li key={game.id}>
              {live ? (
                <a href={href(`/${game.id}`)} className="group block h-full rounded-2xl border bg-card p-4 shadow-soft transition-shadow hover:shadow-lift">
                  {card}
                </a>
              ) : (
                <div className={cn("h-full rounded-2xl border border-dashed bg-card/60 p-4")} aria-disabled="true">
                  {card}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <p className="mt-12 text-center text-sm text-muted-foreground">
        No account needed. Your Kudos, stars and streak stay on this device.
      </p>
    </div>
  );
}

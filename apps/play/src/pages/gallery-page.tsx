import { fromRows } from "@skaddosh/frames";
import { PlayIcon } from "lucide-react";
import { GAMES } from "../games";
import { Picture } from "../games/frames/grid";
import { href } from "../lib/router";

/** A little still life for the Frames card. */
const FRAMES_COVER = fromRows(["..A..", ".AAA.", "..M..", "V.M.C", "VVMCC"]);

export function GalleryPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10">
      <h1 className="sr-only">skaddosh play</h1>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game) =>
          game.status === "live" ? (
            <li key={game.id}>
              <a
                href={href(`/${game.id}`)}
                className="group block rounded-3xl border bg-card p-4 shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift active:scale-[0.98]"
              >
                <div className="grid aspect-square place-items-center rounded-2xl bg-wall">
                  <div className="gallery-frame w-1/2 p-2 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110">
                    <Picture grid={FRAMES_COVER} label="" />
                  </div>
                </div>
                <div className="flex items-center justify-between px-1 pt-4">
                  <h2 className="font-display text-2xl font-bold">
                    {game.name}
                  </h2>
                  <span className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-110">
                    <PlayIcon
                      className="size-5 translate-x-px fill-current"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Play</span>
                  </span>
                </div>
              </a>
            </li>
          ) : (
            <li key={game.id} aria-disabled="true">
              <div className="rounded-3xl border border-dashed bg-card/50 p-4">
                <div className="grid aspect-square place-items-center rounded-2xl bg-wall/60">
                  <div className="gallery-frame grid aspect-square w-1/2 place-items-center opacity-60">
                    <span className="font-display text-3xl font-bold text-muted-foreground">
                      ?
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between px-1 pt-4">
                  <h2 className="font-display text-2xl font-bold text-muted-foreground">
                    {game.name}
                  </h2>
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Soon
                  </span>
                </div>
              </div>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

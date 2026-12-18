import { fromRows } from "@skaddosh/frames";
import { gameOf } from "@skaddosh/play-core";
import { PlayIcon } from "lucide-react";
import { SupernovaStar } from "../components/kudos";
import { GAMES } from "../games";
import { usePlay } from "../lib/play-store";
import { Picture } from "../games/frames/grid";
import { href } from "../lib/router";

/** A little still life for the Frames card. */
const FRAMES_COVER = fromRows(["..A..", ".AAA.", "..M..", "V.M.C", "VVMCC"]);

/** Orbs drifting around the Nova Rush cover: [left %, top %, size px, colour]. */
const NOVA_ORBS: Array<[number, number, number, string]> = [
  [18, 26, 10, "#7cf5c8"],
  [76, 20, 14, "#8b7bff"],
  [84, 70, 26, "#ff7a8f"],
  [14, 74, 8, "#5ad1ff"],
  [62, 84, 9, "#c79bff"],
  [34, 58, 6, "#7cf5c8"],
];

export function GalleryPage() {
  const { state } = usePlay();
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-10">
      <h1 className="sr-only">skaddosh play</h1>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((game) =>
          game.id === "nova" ? (
            <li key={game.id} className="sm:col-span-2">
              <a
                href={href("/nova")}
                className="group relative block overflow-hidden rounded-3xl bg-[#120c2e] p-4 text-white shadow-lift transition-[transform,box-shadow] duration-200 hover:-translate-y-1 active:scale-[0.98]"
              >
                <div className="relative grid aspect-[2/1] place-items-center overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_30%_25%,#2a1356,#120c2e_70%)]">
                  {NOVA_ORBS.map(([left, top, size, color], i) => (
                    <span
                      key={i}
                      className="absolute rounded-full transition-transform duration-700 group-hover:scale-125"
                      style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        width: size,
                        height: size,
                        background: color,
                        boxShadow: `0 0 ${size * 1.5}px ${color}`,
                      }}
                    />
                  ))}
                  <span className="absolute size-28 rounded-full bg-[#fff6d8]/20 blur-2xl transition-transform duration-500 group-hover:scale-150" />
                  <SupernovaStar className="relative size-16 drop-shadow-[0_0_18px_#fff6d8] transition-transform duration-500 group-hover:rotate-45 group-hover:scale-125" />
                </div>
                <div className="flex items-center justify-between px-1 pt-4">
                  <div>
                    <h2 className="font-display text-3xl font-extrabold">
                      {game.name}
                    </h2>
                    {gameOf(state, "nova").best ? (
                      <p className="text-sm text-white/70">
                        Best{" "}
                        {gameOf(state, "nova").best!.score.toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                  <span className="brand-gradient grid size-14 place-items-center rounded-full transition-transform group-hover:scale-110">
                    <PlayIcon
                      className="size-6 translate-x-px fill-current"
                      aria-hidden="true"
                    />
                    <span className="sr-only">Play</span>
                  </span>
                </div>
              </a>
            </li>
          ) : game.status === "live" ? (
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

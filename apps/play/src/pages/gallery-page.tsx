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
  const live = GAMES.filter((game) => game.status === "live");
  const best = gameOf(state, "nova").best;
  return (
    <div className="flex h-[calc(100dvh-var(--header-h))] items-center justify-center p-4">
      <h1 className="sr-only">skaddosh play</h1>
      <ul className="grid size-full max-h-[640px] max-w-5xl gap-4 portrait:auto-rows-fr landscape:auto-cols-fr landscape:grid-flow-col">
        {live.map((game) =>
          game.id === "nova" ? (
            <li key={game.id} className="min-h-0">
              <a
                href={href("/nova")}
                className="group flex h-full flex-col overflow-hidden rounded-3xl bg-[#120c2e] p-3 text-white shadow-lift transition-[transform,box-shadow] duration-200 hover:-translate-y-1 active:scale-[0.98]"
              >
                <div className="relative grid min-h-0 flex-1 place-items-center overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_30%_25%,#2a1356,#120c2e_70%)]">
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
                <CardFoot name={game.name} best={best?.score} dark />
              </a>
            </li>
          ) : (
            <li key={game.id} className="min-h-0">
              <a
                href={href(`/${game.id}`)}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border bg-card p-3 shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift active:scale-[0.98]"
              >
                <div className="grid min-h-0 flex-1 place-items-center rounded-2xl bg-wall">
                  <div className="gallery-frame aspect-square h-3/5 p-2 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110">
                    <Picture grid={FRAMES_COVER} label="" />
                  </div>
                </div>
                <CardFoot name={game.name} />
              </a>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

/** A game's name and its play button, under the cover. */
function CardFoot({
  name,
  best,
  dark,
}: {
  name: string;
  best?: number;
  dark?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 px-1 pt-3">
      <div className="min-w-0">
        <h2 className="truncate font-display text-2xl font-extrabold">
          {name}
        </h2>
        {best ? (
          <p className="text-sm text-white/70">Best {best.toLocaleString()}</p>
        ) : null}
      </div>
      <span
        className={
          dark
            ? "brand-gradient grid size-12 shrink-0 place-items-center rounded-full transition-transform group-hover:scale-110"
            : "grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-110"
        }
      >
        <PlayIcon
          className="size-5 translate-x-px fill-current"
          aria-hidden="true"
        />
        <span className="sr-only">Play</span>
      </span>
    </div>
  );
}

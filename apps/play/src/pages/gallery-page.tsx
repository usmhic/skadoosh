import { fromRows } from "@skaddosh/frames";
import {
  CATEGORIES,
  gameOf,
  type GameCategory,
  type GameInfo,
} from "@skaddosh/play-core";
import { PlayIcon } from "lucide-react";
import { useState } from "react";
import { SupernovaStar } from "../components/kudos";
import { Picture } from "../games/frames/grid";
import { GAMES } from "../games";
import { cn } from "../lib/cn";
import { usePlay } from "../lib/play-store";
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

/** Meteors falling toward the Pulsar cover's core: [angle°, distance %, size px, colour]. */
/** [left %, top %, size px, colour] for the planets on the Orbit Hop cover. */
const ORBIT_PLANETS: Array<[number, number, number, string]> = [
  [30, 76, 34, "#7c9cff"],
  [66, 32, 26, "#5ad1c8"],
  [22, 18, 14, "#ffd36b"],
];

/** The Constellation cover: a line part way through a 4 by 3 field of stars. */
const CONSTELLATION_STARS: Array<[number, number]> = [
  [20, 15],
  [40, 15],
  [40, 37],
  [20, 37],
  [20, 59],
  [40, 59],
  [60, 59],
  [60, 37],
  [60, 15],
  [80, 15],
  [80, 37],
  [80, 59],
];
const CONSTELLATION_LINE = CONSTELLATION_STARS.slice(0, 8);

const PULSAR_METEORS: Array<[number, number, number, string]> = [
  [-30, 38, 9, "#b9a6ff"],
  [200, 34, 14, "#ff9e7a"],
  [120, 42, 8, "#b9a6ff"],
  [60, 30, 7, "#ffd36b"],
  [280, 44, 8, "#b9a6ff"],
];

/**
 * The home page: the games, one card each, filling the screen. A row of category chips on top
 * picks a shelf; the choice lasts for the visit.
 */
export function GalleryPage() {
  const [category, setCategory] = useState<GameCategory | "all">(() => {
    try {
      const saved = sessionStorage.getItem("skaddosh.play.shelf");
      return saved === "action" || saved === "puzzle" ? saved : "all";
    } catch {
      return "all";
    }
  });
  const pick = (next: GameCategory | "all") => {
    setCategory(next);
    try {
      sessionStorage.setItem("skaddosh.play.shelf", next);
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  };
  const live = GAMES.filter(
    (game) =>
      game.status === "live" &&
      (category === "all" || game.category === category),
  );

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--header-h))] max-w-6xl flex-col gap-3 p-3 sm:gap-4 sm:p-4">
      <h1 className="sr-only">skadoosh play</h1>
      <nav
        aria-label="Categories"
        className="flex shrink-0 justify-center gap-2"
      >
        {[{ id: "all" as const, name: "All" }, ...CATEGORIES].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => pick(c.id)}
            aria-pressed={category === c.id}
            className={cn(
              "h-9 rounded-full px-4 text-sm font-semibold transition-colors",
              category === c.id
                ? "bg-foreground text-background"
                : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            {c.name}
          </button>
        ))}
      </nav>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 landscape:grid-cols-3 landscape:lg:grid-cols-4">
        {live.map((game) => (
          <li key={game.id}>
            <GameCard game={game} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function GameCard({ game }: { game: GameInfo }) {
  const { state } = usePlay();
  const best = gameOf(state, game.id).best?.score;
  const dark = game.id in CARD_BG;
  return (
    <a
      href={href(`/${game.id}`)}
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-3xl p-2 transition-[transform,box-shadow] duration-200 hover:-translate-y-1 active:scale-[0.98] sm:p-2.5",
        dark
          ? "text-white shadow-lift"
          : "border bg-card shadow-soft hover:shadow-lift",
      )}
      style={dark ? { background: CARD_BG[game.id] ?? "#120c2e" } : undefined}
    >
      <div className="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-2xl">
        <Cover id={game.id} />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 px-1 pb-0.5 pt-2">
        <div className="min-w-0">
          <p
            className={cn(
              "text-[10px] font-semibold uppercase tracking-widest sm:text-[11px]",
              dark ? "text-white/55" : "text-muted-foreground",
            )}
          >
            {CATEGORIES.find((c) => c.id === game.category)?.name}
          </p>
          <h2 className="truncate font-display text-lg font-extrabold leading-tight sm:text-xl lg:text-2xl">
            {game.name}
          </h2>
          {best ? (
            <p
              className={cn(
                "text-xs",
                dark ? "text-white/70" : "text-muted-foreground",
              )}
            >
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </div>
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full transition-transform group-hover:scale-110 sm:size-12",
            dark
              ? "brand-gradient text-white"
              : "bg-primary text-primary-foreground",
          )}
        >
          <PlayIcon
            className="size-5 translate-x-px fill-current"
            aria-hidden="true"
          />
          <span className="sr-only">Play {game.name}</span>
        </span>
      </div>
    </a>
  );
}

/** The card colour behind each action game's cover. */
const CARD_BG: Record<string, string> = {
  nova: "#120c2e",
  pulsar: "#06121f",
  orbit: "#070b1f",
  constellation: "#060a1c",
  wormhole: "#08051a",
};

function Cover({ id }: { id: string }) {
  if (id === "wormhole") {
    return (
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_50%_40%,#231045,#08051a_75%)]">
        <span className="absolute left-[58%] top-[24%] grid size-14 place-items-center">
          <span className="absolute inset-0 animate-[spin_4s_linear_infinite] rounded-full border-4 border-dotted border-[#d46bff] shadow-[0_0_24px_#d46bff]" />
          <span className="size-5 rounded-full bg-[#05020f]" />
        </span>
        <span className="absolute left-[30%] top-[42%] size-10 rounded-full bg-[radial-gradient(circle_at_35%_35%,#fff,#ff9e7a_30%,#2a1426)] shadow-[0_0_24px_#ff9e7a66]" />
        <svg
          viewBox="0 0 100 80"
          className="absolute inset-0 size-full"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M44 74 C 20 58, 22 40, 50 34 S 64 26, 66 24"
            fill="none"
            stroke="#dff6ff"
            strokeWidth="1"
            strokeDasharray="1.5 2.5"
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute left-[44%] top-[90%] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#dff6ff] shadow-[0_0_12px_#8fd8ff]" />
      </div>
    );
  }
  if (id === "constellation") {
    return (
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_50%_40%,#15183d,#060a1c_75%)]">
        <svg
          viewBox="0 0 100 80"
          className="h-4/5 transition-transform duration-500 group-hover:scale-110"
          aria-hidden="true"
        >
          <polyline
            points={CONSTELLATION_LINE.map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke="#9fd4ff"
            strokeWidth="1.6"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="drop-shadow-[0_0_4px_#9fd4ff]"
          />
          {CONSTELLATION_STARS.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={i < CONSTELLATION_LINE.length ? 2.6 : 1.8}
              fill={i < CONSTELLATION_LINE.length ? "#ffffff" : "#8aa4ff"}
            />
          ))}
        </svg>
      </div>
    );
  }
  if (id === "orbit") {
    return (
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#1b2150,#070b1f_75%)]">
        {ORBIT_PLANETS.map(([left, top, size, color], i) => (
          <span
            key={i}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${left}%`, top: `${top}%` }}
          >
            <span
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed transition-transform duration-700 group-hover:rotate-90"
              style={{
                width: size * 2.2,
                height: size * 2.2,
                borderColor: color + "88",
              }}
            />
            <span
              className="block rounded-full"
              style={{
                width: size,
                height: size,
                background: `radial-gradient(circle at 35% 35%, #fff, ${color} 30%, #1a1a40)`,
                boxShadow: `0 0 ${size}px ${color}66`,
              }}
            />
          </span>
        ))}
        <span className="absolute left-[38%] top-[58%] h-0.5 w-16 origin-left -rotate-[50deg] bg-gradient-to-r from-transparent to-[#dff6ff] transition-transform duration-500 group-hover:scale-x-125" />
        <span className="absolute left-[calc(38%+40px)] top-[calc(58%-48px)] size-3 rounded-full bg-[#dff6ff] shadow-[0_0_14px_4px_#8fd8ff]" />
      </div>
    );
  }
  if (id === "nova") {
    return (
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_30%_25%,#2a1356,#120c2e_70%)]">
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
        <SupernovaStar className="relative size-14 drop-shadow-[0_0_18px_#fff6d8] transition-transform duration-500 group-hover:rotate-45 group-hover:scale-125" />
      </div>
    );
  }
  if (id === "pulsar") {
    return (
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_50%,#122a4a,#06121f_75%)]">
        {[0, 1].map((i) => (
          <span
            key={i}
            className="absolute aspect-square rounded-full border-2 border-[#8fd8ff] transition-transform duration-700 group-hover:scale-125"
            style={{
              height: `${38 + i * 26}%`,
              opacity: 0.8 - i * 0.4,
            }}
          />
        ))}
        {PULSAR_METEORS.map(([angle, dist, size, color], i) => (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              left: `calc(50% + ${Math.cos((angle * Math.PI) / 180) * dist}% - ${size / 2}px)`,
              top: `calc(50% + ${Math.sin((angle * Math.PI) / 180) * dist}% - ${size / 2}px)`,
              width: size,
              height: size,
              background: color,
              boxShadow: `0 0 ${size}px ${color}`,
            }}
          />
        ))}
        <span className="size-10 rounded-full bg-white shadow-[0_0_30px_12px_#bfe8ff] transition-transform duration-500 group-hover:scale-110" />
      </div>
    );
  }
  return (
    <div className="absolute inset-0 grid place-items-center bg-wall">
      <div className="gallery-frame aspect-square h-3/5 p-2 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110">
        <Picture grid={FRAMES_COVER} label="" />
      </div>
    </div>
  );
}

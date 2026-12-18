import { fromRows } from "@skaddosh/frames";
import {
  byRecent,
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
 * The home page: the games, one card each, the most recently opened first. A row of category
 * chips on top filters them; every visit starts on All.
 */
export function GalleryPage() {
  const { state } = usePlay();
  const [category, setCategory] = useState<GameCategory | "all">("all");
  const live = byRecent(
    GAMES.filter(
      (game) =>
        game.status === "live" &&
        (category === "all" || game.category === category),
    ),
    state,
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
            onClick={() => setCategory(c.id)}
            aria-pressed={category === c.id}
            className={cn(
              "h-9 rounded-full border-2 px-4 text-sm font-semibold transition-colors",
              category === c.id
                ? "border-foreground bg-foreground text-background"
                : "border-foreground/15 text-muted-foreground hover:border-foreground/40 hover:text-foreground",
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
  return (
    <a
      href={href(`/${game.id}`)}
      className="print print-press group flex h-full flex-col overflow-hidden rounded-[1.4rem] bg-card p-1.5 sm:p-2"
    >
      <div
        className="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-[1rem] border-2 border-foreground"
        style={{ background: CARD_BG[game.id] ?? "var(--muted)" }}
      >
        <Cover id={game.id} />
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 px-1.5 pb-1 pt-2.5">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:text-[11px]">
            {CATEGORIES.find((c) => c.id === game.category)?.name}
          </p>
          <h2
            className={cn(
              "truncate font-display font-semibold leading-tight sm:text-xl lg:text-2xl",
              game.name.length > 10 ? "text-base" : "text-lg",
            )}
          >
            {game.name}
          </h2>
          {best ? (
            <p className="text-xs text-muted-foreground">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform group-hover:rotate-[-8deg] sm:size-11">
          <PlayIcon
            className="size-4 translate-x-px fill-current sm:size-5"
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
  orbit: "#dfe6bf",
  constellation: "#e4e8c8",
  wormhole: "#2f6b68",
};

function Cover({ id }: { id: string }) {
  if (id === "orbit") return <BumbleCover />;
  if (id === "constellation") return <MowCover />;
  if (id === "wormhole") return <GolfCover />;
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

const INK = "#2b2620";

/** A flower in the covers' printed style: outlined petals round a heart. */
function Flower({
  x,
  y,
  r,
  petal,
  heart,
  petals = 6,
  turn = 0,
}: {
  x: number;
  y: number;
  r: number;
  petal: string;
  heart: string;
  petals?: number;
  turn?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      {Array.from({ length: petals }, (_, i) => (
        <ellipse
          key={i}
          cx={r * 0.62}
          cy={0}
          rx={r * 0.55}
          ry={r * 0.3}
          transform={`rotate(${(i * 360) / petals})`}
          fill={petal}
          stroke={INK}
          strokeWidth={1.1}
        />
      ))}
      <circle r={r * 0.42} fill={heart} stroke={INK} strokeWidth={1.1} />
    </g>
  );
}

function BumbleCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {[
        [12, 70],
        [30, 58],
        [74, 72],
        [88, 50],
        [52, 18],
        [8, 30],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={`M${x! - 2} ${y! - 4} L${x} ${y} L${x! + 0.6} ${y! - 4.6} M${x} ${y} L${x! + 2.4} ${y! - 3.2}`}
          stroke="#b9c88d"
          strokeWidth={0.9}
          strokeLinecap="round"
          fill="none"
        />
      ))}
      <circle
        cx={30}
        cy={52}
        r={17}
        fill="none"
        stroke={INK}
        strokeOpacity={0.25}
        strokeWidth={0.7}
      />
      <path
        d="M44 44 L66 27"
        stroke={INK}
        strokeOpacity={0.45}
        strokeWidth={0.8}
        strokeDasharray="1.4 1.8"
        strokeLinecap="round"
      />
      <g className="origin-[30px_52px] transition-transform duration-700 group-hover:rotate-12">
        <Flower
          x={30}
          y={52}
          r={9}
          petal="#fbf6ea"
          heart="#f2b33d"
          petals={7}
        />
      </g>
      <Flower x={70} y={24} r={7} petal="#f4a3ad" heart="#e2583e" turn={15} />
      <Flower
        x={84}
        y={64}
        r={4.5}
        petal="#9db8e3"
        heart="#f2b33d"
        petals={5}
      />
      <g transform="translate(45 43) rotate(-38)">
        <ellipse
          cx={-1}
          cy={-4}
          rx={3.6}
          ry={2}
          fill="#fff"
          stroke={INK}
          strokeWidth={0.8}
          transform="rotate(-25)"
        />
        <ellipse
          cx={-1}
          cy={4}
          rx={3.6}
          ry={2}
          fill="#fff"
          stroke={INK}
          strokeWidth={0.8}
          transform="rotate(25)"
        />
        <ellipse
          rx={5.2}
          ry={3.8}
          fill="#f2c14e"
          stroke={INK}
          strokeWidth={1}
        />
        <rect x={-2.6} y={-3.6} width={1.5} height={7.2} fill={INK} />
        <rect x={0.6} y={-3.6} width={1.5} height={7.2} fill={INK} />
        <circle cx={5} r={1.8} fill={INK} />
      </g>
    </svg>
  );
}

/** A 4 by 3 lawn, part mown, with one flower bed. */
function MowCover() {
  const cut = [0, 1, 2, 6, 5, 4, 8, 9];
  const order = [0, 1, 2, 6, 5, 4, 8, 9];
  const bed = 7;
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <rect
        x={12}
        y={9}
        width={76}
        height={60}
        rx={6}
        fill="#cfdca6"
        stroke={INK}
        strokeWidth={1.3}
      />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 15 + (i % 4) * 18;
        const y = 12 + Math.floor(i / 4) * 18;
        if (i === bed)
          return (
            <g key={i}>
              <rect
                x={x + 0.5}
                y={y + 0.5}
                width={16}
                height={16}
                rx={5}
                fill="#8a6142"
                stroke={INK}
                strokeWidth={1}
              />
              <circle
                cx={x + 6}
                cy={y + 7}
                r={2.2}
                fill="#f4a3ad"
                stroke={INK}
                strokeWidth={0.7}
              />
              <circle
                cx={x + 11}
                cy={y + 10}
                r={2.2}
                fill="#fbf6ea"
                stroke={INK}
                strokeWidth={0.7}
              />
            </g>
          );
        const isCut = cut.includes(i);
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={17}
              height={17}
              rx={3}
              fill={isCut ? "#b6d27e" : "#6f9e4c"}
              stroke={INK}
              strokeWidth={1}
            />
            {isCut ? (
              <rect
                x={x + 4}
                y={y + 0.5}
                width={4}
                height={16}
                fill="#a7c66f"
              />
            ) : (
              <path
                d={`M${x + 5} ${y + 7} l2 4 l1 -5 M${x + 11} ${y + 11} l2 4 l1 -5`}
                stroke="#5a8a3c"
                strokeWidth={0.9}
                fill="none"
                strokeLinecap="round"
              />
            )}
          </g>
        );
      })}
      <polyline
        points={order
          .map((i) => `${23.5 + (i % 4) * 18},${20.5 + Math.floor(i / 4) * 18}`)
          .join(" ")}
        fill="none"
        stroke={INK}
        strokeOpacity={0.4}
        strokeWidth={1}
        strokeDasharray="1.5 2"
        strokeLinecap="round"
      />
      <g transform="translate(41.5 56.5)">
        <rect
          x={-5}
          y={-4}
          width={10}
          height={8}
          rx={2}
          fill="#e2583e"
          stroke={INK}
          strokeWidth={1}
        />
        <path
          d="M-5 0 H-10 M-10 -3 V3"
          stroke={INK}
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <circle r={1.5} fill="#fbf6ea" stroke={INK} strokeWidth={0.7} />
      </g>
    </svg>
  );
}

/** Magnets on felt, a dotted roll bending into the cup. */
function GolfCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {[0, 1, 2, 3, 4, 5, 6].map((k) => (
        <path
          key={k}
          d={`M${k * 18 - 10} 0 L${k * 18 - 70} 80`}
          stroke="#367874"
          strokeWidth={6}
        />
      ))}
      <path
        d="M22 70 C 30 50, 52 52, 48 38 S 66 22, 74 20"
        fill="none"
        stroke="#fbf6ea"
        strokeWidth={1.1}
        strokeDasharray="1.2 2.4"
        strokeLinecap="round"
      />
      <g className="transition-transform duration-500 group-hover:-translate-y-1">
        <circle
          cx={40}
          cy={48}
          r={8}
          fill="#e2583e"
          stroke="#2b2620"
          strokeWidth={1.2}
        />
        <path
          d="M32 48 A8 8 0 0 0 48 48 Z"
          fill="#fbf6ea"
          stroke="#2b2620"
          strokeWidth={1.2}
        />
        <text
          x={40}
          y={45.5}
          fontSize={5}
          textAnchor="middle"
          fontFamily="Fraunces Variable, serif"
          fontWeight={700}
          fill="#2b2620"
        >
          N
        </text>
        <text
          x={40}
          y={54.5}
          fontSize={5}
          textAnchor="middle"
          fontFamily="Fraunces Variable, serif"
          fontWeight={700}
          fill="#2b2620"
        >
          S
        </text>
      </g>
      <circle
        cx={76}
        cy={20}
        r={4}
        fill="#1d1a16"
        stroke="#2b2620"
        strokeWidth={1}
      />
      <path d="M76 20 V6" stroke="#fbf6ea" strokeWidth={1.2} />
      <path
        d="M76 6 L85 9 L76 12 Z"
        fill="#e2583e"
        stroke="#2b2620"
        strokeWidth={0.8}
      />
      <circle
        cx={22}
        cy={70}
        r={3.4}
        fill="#e9e6df"
        stroke="#2b2620"
        strokeWidth={1}
      />
      <circle cx={21} cy={69} r={1} fill="#fff" />
    </svg>
  );
}

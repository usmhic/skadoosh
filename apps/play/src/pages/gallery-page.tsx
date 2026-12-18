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
import { Picture } from "../games/frames/grid";
import { GAMES } from "../games";
import { cn } from "../lib/cn";
import { usePlay } from "../lib/play-store";
import { href } from "../lib/router";

/** A little still life for the Frames card. */
const FRAMES_COVER = fromRows(["..A..", ".AAA.", "..M..", "V.M.C", "VVMCC"]);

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
      <h1 className="sr-only">skadoosh</h1>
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
  nova: "#8ccbc8",
  pulsar: "#8fc3b8",
  orbit: "#dfe6bf",
  constellation: "#e4e8c8",
  wormhole: "#2f6b68",
};

function Cover({ id }: { id: string }) {
  if (id === "orbit") return <BumbleCover />;
  if (id === "constellation") return <MowCover />;
  if (id === "wormhole") return <GolfCover />;
  if (id === "pulsar") return <CroakCover />;
  if (id === "nova") return <FishCover />;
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

/** A frog on its pad, a croak spreading out, bugs coming in. */
function CroakCover() {
  const bugs: Array<[number, number, number, string]> = [
    [18, 22, 20, "#3a332b"],
    [82, 18, 160, "#f2c14e"],
    [86, 62, 200, "#8a6142"],
    [14, 64, -20, "#3a332b"],
  ];
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <ellipse cx={24} cy={70} rx={18} ry={5} fill="#82b8ad" />
      <ellipse cx={80} cy={10} rx={14} ry={4} fill="#82b8ad" />
      <g className="origin-center transition-transform duration-700 [transform-box:fill-box] group-hover:scale-110">
        <circle
          cx={50}
          cy={42}
          r={30}
          fill="none"
          stroke="#eef6ef"
          strokeWidth={1.6}
          opacity={0.6}
        />
        <circle
          cx={50}
          cy={42}
          r={21}
          fill="none"
          stroke="#eef6ef"
          strokeWidth={2.2}
        />
      </g>
      <path
        d="M50 42 L 62.2 47 A 13 13 0 1 1 62.2 37 Z"
        fill="#5d8f3c"
        stroke={INK}
        strokeWidth={1.2}
        strokeLinejoin="round"
        transform="rotate(90 50 42)"
      />
      <g stroke={INK} strokeWidth={1} fill="#86b84a">
        <ellipse cx={44} cy={46} rx={4} ry={2} transform="rotate(50 44 46)" />
        <ellipse cx={56} cy={46} rx={4} ry={2} transform="rotate(-50 56 46)" />
        <ellipse cx={50} cy={41} rx={5.5} ry={6.5} />
        <circle cx={47} cy={36} r={2.2} />
        <circle cx={53} cy={36} r={2.2} />
      </g>
      <circle cx={47} cy={36} r={1.3} fill="#fbf6ea" />
      <circle cx={53} cy={36} r={1.3} fill="#fbf6ea" />
      <circle cx={47.3} cy={35.6} r={0.7} fill={INK} />
      <circle cx={53.3} cy={35.6} r={0.7} fill={INK} />
      {bugs.map(([x, y, turn, color], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <ellipse
            cx={-0.5}
            cy={-2}
            rx={2.4}
            ry={1.3}
            fill="#fbf6ea"
            stroke={INK}
            strokeWidth={0.6}
            transform="rotate(-25)"
          />
          <ellipse
            cx={-0.5}
            cy={2}
            rx={2.4}
            ry={1.3}
            fill="#fbf6ea"
            stroke={INK}
            strokeWidth={0.6}
            transform="rotate(25)"
          />
          <ellipse
            rx={3.2}
            ry={1.9}
            fill={color}
            stroke={INK}
            strokeWidth={0.8}
          />
        </g>
      ))}
    </svg>
  );
}

/** A small fish eyeing a smaller one, with a big one behind. */
function FishCover() {
  const fish = (
    x: number,
    y: number,
    s: number,
    color: string,
    flip = false,
  ) => (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path
        d="M-8 0 L-15 -6 Q-12 0 -15 6 Z"
        fill={color}
        stroke={INK}
        strokeWidth={1.4 / s}
        strokeLinejoin="round"
      />
      <ellipse rx={10} ry={7} fill={color} stroke={INK} strokeWidth={1.4 / s} />
      <circle
        cx={5}
        cy={-2}
        r={2}
        fill="#fbf6ea"
        stroke={INK}
        strokeWidth={0.8 / s}
      />
      <circle cx={5.5} cy={-2} r={1} fill={INK} />
    </g>
  );
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <path
        d="M0 70 Q 25 64 50 70 T 100 68 V 80 H 0 Z"
        fill="#d9c28f"
        stroke={INK}
        strokeWidth={1.2}
      />
      <path
        d="M14 70 Q 10 60 15 52 T 13 38"
        fill="none"
        stroke="#6f9e4c"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <path
        d="M86 69 Q 90 58 85 50"
        fill="none"
        stroke="#a6c86b"
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      {[
        [30, 20],
        [70, 14],
        [62, 30],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={1.6}
          fill="none"
          stroke="#fbf6ea"
          strokeWidth={0.8}
        />
      ))}
      {fish(72, 50, 1.9, "#e2583e", true)}
      <g className="transition-transform duration-500 group-hover:translate-x-2">
        {fish(36, 40, 1.4, "#f29b38")}
      </g>
      {fish(64, 22, 0.7, "#f2c14e")}
    </svg>
  );
}

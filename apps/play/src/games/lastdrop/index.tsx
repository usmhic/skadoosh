import "@fontsource/monoton";
import { onePageGame } from "../types";
import { LastDropPage } from "./lastdrop-page";
import { CYAN, NIGHT, PINK } from "./runner";

export const lastDropGame = onePageGame(
  {
    id: "lastdrop",
    name: "Last Drop",
    tagline: "Hold to pour, let go, and the drink settles right on the line.",
    description:
      "The stream in the air still lands after you let go, and fizzy drinks foam up before they settle. Every glass fills at its own pace, and later orders come in layers from a tap that surges.",
    status: "live",
    category: "action",
    minutes: "2–4 min",
    badges: [
      {
        id: "regular-pour",
        name: "Barback",
        hint: "Score 1,000 in one run",
        score: 1000,
      },
      {
        id: "head-pourer",
        name: "Head pourer",
        hint: "Score 4,000 in one run",
        score: 4000,
      },
      {
        id: "steady-hand",
        name: "Steady hand",
        hint: "Pour 5 perfect drinks in a row",
      },
      {
        id: "clean-round",
        name: "Clean round",
        hint: "Serve round 3 or later with no misses",
      },
      { id: "closing-time", name: "Closing time", hint: "Serve round 6" },
    ],
  },
  { background: NIGHT, Cover: LastDropCover },
  LastDropPage,
);

function LastDropCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <filter id="ld-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {Array.from({ length: 6 }, (_, row) =>
        Array.from({ length: 7 }, (_, col) => (
          <rect
            key={`${row}-${col}`}
            x={col * 16 - (row % 2) * 8}
            y={row * 9}
            width={15}
            height={8}
            fill="#1d1838"
          />
        )),
      )}
      <rect x={0} y={62} width={100} height={18} fill="#2a1f3d" />
      <rect
        x={0}
        y={61}
        width={100}
        height={1.6}
        fill={CYAN}
        filter="url(#ld-glow)"
      />
      <rect x={47} y={0} width={6} height={12} fill="#7c86a0" />
      <rect x={42} y={11} width={16} height={7} rx={2} fill="#cfd6e4" />
      <rect
        x={53}
        y={2}
        width={3}
        height={10}
        rx={1.5}
        fill={PINK}
        transform="rotate(-25 54 11)"
      />
      <g className="transition-transform duration-700 group-hover:translate-y-[-3px]">
        <path d="M38 34 L41 61 H59 L62 34 Z" fill="#ff9a2e" opacity={0.9} />
        <rect x={49} y={18} width={2.4} height={22} fill="#ff9a2e" />
      </g>
      <path
        d="M36 24 L40 61 H60 L64 24"
        fill="rgba(180,210,255,0.1)"
        stroke="rgba(220,235,255,0.8)"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path
        d="M34 34 H66"
        stroke={CYAN}
        strokeWidth={1.2}
        strokeDasharray="3 2.5"
        filter="url(#ld-glow)"
      />
    </svg>
  );
}

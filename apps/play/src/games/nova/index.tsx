import { onePageGame } from "../types";
import { INK } from "../shared/cover-kit";
import { NovaPage } from "./nova-page";

export const bigFish = onePageGame(
  {
    id: "nova",
    name: "Big Fish",
    tagline: "Eat the little fish, dodge the big ones, grow up.",
    description:
      "Steer a small fish round the reef, grow by eating anything smaller than you, keep clear of anything bigger, and once you're big enough swim down to a busier sea.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  { background: "#8ccbc8", Cover: FishCover },
  NovaPage,
);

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

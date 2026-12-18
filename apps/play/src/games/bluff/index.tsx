import "@fontsource/limelight";
import { onePageGame } from "../types";
import { BluffPage, FELT } from "./bluff-page";

export const bluffGame = onePageGame(
  {
    id: "bluff",
    name: "Bluff Club",
    tagline: "Bid on dice nobody can see, and call out the liars.",
    description:
      "Three regulars, three dice each, all under cups. Bid how many of a face are on the whole table, ones wild, or call the last bid a lie. Each regular plays their own way, and every table gets sharper.",
    status: "live",
    category: "brain",
    minutes: "3–6 min",
    badges: [
      {
        id: "house-money",
        name: "House money",
        hint: "Score 300 in one run",
        score: 300,
      },
      {
        id: "high-stakes",
        name: "Card sharp",
        hint: "Score 1,000 in one run",
        score: 1000,
      },
      { id: "sharp-eye", name: "Sharp eye", hint: "Catch 3 liars in one run" },
      {
        id: "poker-face",
        name: "Poker face",
        hint: "Win a table without losing a die",
      },
      {
        id: "high-roller",
        name: "High roller",
        hint: "Win 3 tables in one run",
      },
    ],
  },
  { background: FELT, Cover: BluffCover },
  BluffPage,
);

/** Three dice spilled on green felt beside an upturned cup, under a lamp. */
function BluffCover() {
  const die = (
    x: number,
    y: number,
    r: number,
    pips: Array<[number, number]>,
    red = false,
  ) => (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <rect
        x={-7}
        y={-7}
        width={14}
        height={14}
        rx={3}
        fill="#f3ead6"
        stroke="#1b1410"
        strokeWidth={1.2}
      />
      {pips.map(([px, py], i) => (
        <circle
          key={i}
          cx={px}
          cy={py}
          r={red ? 2.4 : 1.4}
          fill={red ? "#b8322a" : "#1b1410"}
        />
      ))}
    </g>
  );
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="bc-lamp" cx="50%" cy="35%" r="70%">
          <stop offset="0" stopColor="#2f6a52" />
          <stop offset="0.6" stopColor="#1d4536" />
          <stop offset="1" stopColor="#0d241b" />
        </radialGradient>
      </defs>
      <rect width={100} height={80} fill="url(#bc-lamp)" />
      <ellipse
        cx={50}
        cy={40}
        rx={44}
        ry={30}
        fill="none"
        stroke="#d4a64a"
        strokeOpacity={0.35}
        strokeWidth={0.8}
      />
      <g transform="translate(72 34) rotate(-18)">
        <path
          d="M-11 -12 L11 -12 L14 12 L-14 12 Z"
          fill="#5a2a1c"
          stroke="#1b1410"
          strokeWidth={1.2}
        />
        <rect
          x={-14}
          y={9}
          width={28}
          height={4}
          rx={1}
          fill="#d4a64a"
          stroke="#1b1410"
          strokeWidth={1}
        />
      </g>
      {die(30, 44, -12, [
        [-3.5, -3.5],
        [0, 0],
        [3.5, 3.5],
      ])}
      {die(47, 56, 9, [[0, 0]], true)}
      {die(56, 38, 24, [
        [-3.5, -3.5],
        [3.5, -3.5],
        [-3.5, 3.5],
        [3.5, 3.5],
      ])}
    </svg>
  );
}

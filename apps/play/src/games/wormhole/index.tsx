import { onePageGame } from "../types";
import { INK } from "../shared/cover-kit";
import { WormholePage } from "./wormhole-page";

export const magnetGolf = onePageGame(
  {
    id: "wormhole",
    name: "Magnet Golf",
    tagline: "Putt past magnets that bend the ball into the cup.",
    description:
      "Pull back and let go. Every magnet on the table pulls the steel ball off its line; sink it in as few putts as you can, five balls a round.",
    status: "live",
    category: "puzzle",
    minutes: "2–4 min",
  },
  { background: "#2f6b68", Cover: GolfCover },
  WormholePage,
);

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
          stroke={INK}
          strokeWidth={1.2}
        />
        <path
          d="M32 48 A8 8 0 0 0 48 48 Z"
          fill="#fbf6ea"
          stroke={INK}
          strokeWidth={1.2}
        />
        <text
          x={40}
          y={45.5}
          fontSize={5}
          textAnchor="middle"
          fontFamily="Fraunces Variable, serif"
          fontWeight={700}
          fill={INK}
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
          fill={INK}
        >
          S
        </text>
      </g>
      <circle
        cx={76}
        cy={20}
        r={4}
        fill="#1d1a16"
        stroke={INK}
        strokeWidth={1}
      />
      <path d="M76 20 V6" stroke="#fbf6ea" strokeWidth={1.2} />
      <path
        d="M76 6 L85 9 L76 12 Z"
        fill="#e2583e"
        stroke={INK}
        strokeWidth={0.8}
      />
      <circle
        cx={22}
        cy={70}
        r={3.4}
        fill="#e9e6df"
        stroke={INK}
        strokeWidth={1}
      />
      <circle cx={21} cy={69} r={1} fill="#fff" />
    </svg>
  );
}

import { onePageGame } from "../types";
import { INK } from "../shared/cover-kit";
import { PulsarPage } from "./pulsar-page";

export const croak = onePageGame(
  {
    id: "pulsar",
    name: "Croak",
    tagline: "Croak ripples across the pond to knock the bugs away.",
    description:
      "A frog on a lily pad. Tap to croak a ripple, hold to croak louder and further, and wait for bugs to line up so one ripple sends several flying.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  { background: "#8fc3b8", Cover: CroakCover },
  PulsarPage,
);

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

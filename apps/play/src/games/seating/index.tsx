import { onePageGame } from "../types";
import { INK, PAPER } from "../shared/cover-kit";
import { CLOTH, GUEST_COLOURS, SeatingPage } from "./seating-page";

export const seatingGame = onePageGame(
  {
    id: "seating",
    name: "Seating Plan",
    tagline: "Seat the dinner guests so every one of the host's notes is true.",
    description:
      "A row of chairs, a handful of guests and the host's notes: who sits by whom, who can't, who takes an end. Every plan has exactly one answer you can reason your way to.",
    status: "live",
    category: "brain",
    minutes: "1–3 min",
  },
  { background: CLOTH, Cover: SeatingCover },
  SeatingPage,
);

function SeatingCover() {
  const guests = ["Ada", "Ben", "Cleo", "Dev"];
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect
        x={10}
        y={24}
        width={80}
        height={22}
        rx={3}
        fill="#8a5f37"
        stroke={INK}
        strokeWidth={1.3}
      />
      <rect
        x={10}
        y={24}
        width={80}
        height={6}
        rx={2}
        fill="#a8784a"
        stroke={INK}
        strokeWidth={1.1}
      />
      {guests.map((g, i) => (
        <g key={g}>
          <circle
            cx={22 + i * 19}
            cy={56}
            r={7}
            fill={GUEST_COLOURS[g]}
            stroke={INK}
            strokeWidth={1.3}
          />
          <rect
            x={17 + i * 19}
            y={34}
            width={10}
            height={6}
            rx={1}
            fill={PAPER}
            stroke={INK}
            strokeWidth={0.8}
          />
        </g>
      ))}
      <g className="transition-transform duration-300 group-hover:-translate-y-1">
        <rect
          x={58}
          y={4}
          width={34}
          height={16}
          fill={PAPER}
          stroke={INK}
          strokeWidth={1.1}
          transform="rotate(4 75 12)"
        />
        <path
          d="M62 10 h22 M62 15 h16"
          stroke={INK}
          strokeWidth={1.2}
          strokeLinecap="round"
          transform="rotate(4 75 12)"
        />
      </g>
    </svg>
  );
}

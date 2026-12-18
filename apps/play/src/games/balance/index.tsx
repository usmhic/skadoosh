import { onePageGame } from "../types";
import { INK } from "../shared/cover-kit";
import { BalancePage, BRASS, GREEN } from "./balance-page";

export const balanceGame = onePageGame(
  {
    id: "balance",
    name: "Balance",
    tagline: "Weigh the parcel with as few brass weights as you can.",
    description:
      "Load the scales in your head before you trust them: the beam only moves when you weigh. Later parcels let weights sit beside the parcel too, and the sums start running backwards.",
    status: "live",
    category: "brain",
    minutes: "1–3 min",
  },
  { background: GREEN, Cover: BalanceCover },
  BalancePage,
);

function BalanceCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect
        x={48}
        y={26}
        width={4}
        height={44}
        fill={BRASS}
        stroke={INK}
        strokeWidth={1.1}
      />
      <rect
        x={38}
        y={68}
        width={24}
        height={5}
        rx={1.5}
        fill="#a8772a"
        stroke={INK}
        strokeWidth={1.1}
      />
      <g className="origin-center transition-transform duration-500 group-hover:rotate-6">
        <rect
          x={18}
          y={24}
          width={64}
          height={4}
          rx={2}
          fill={BRASS}
          stroke={INK}
          strokeWidth={1.1}
        />
        <path
          d="M14 42 q11 7 22 0 z M64 42 q11 7 22 0 z"
          fill={BRASS}
          stroke={INK}
          strokeWidth={1.1}
        />
        <rect
          x={17}
          y={30}
          width={16}
          height={12}
          fill="#c99a62"
          stroke={INK}
          strokeWidth={1.1}
        />
        <rect
          x={67}
          y={34}
          width={8}
          height={8}
          rx={1.5}
          fill={BRASS}
          stroke={INK}
          strokeWidth={1}
        />
        <rect
          x={76}
          y={37}
          width={6}
          height={5}
          rx={1.2}
          fill={BRASS}
          stroke={INK}
          strokeWidth={1}
        />
      </g>
    </svg>
  );
}

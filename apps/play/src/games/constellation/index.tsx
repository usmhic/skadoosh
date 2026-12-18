import { onePageGame } from "../types";
import { INK } from "../shared/cover-kit";
import { ConstellationPage } from "./constellation-page";

export const mow = onePageGame(
  {
    id: "constellation",
    name: "Mow",
    tagline: "Cut the whole lawn in one go, round the flower beds.",
    description:
      "Swipe one path through every patch of long grass without crossing your own stripes. Each lawn you finish adds time and brings a bigger garden.",
    status: "live",
    category: "puzzle",
    minutes: "1–2 min",
  },
  { background: "#e4e8c8", Cover: MowCover },
  ConstellationPage,
);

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

import { onePageGame } from "../types";
import { INK, PAPER } from "../shared/cover-kit";
import { STAMP } from "./envelope";
import { KRAFT, PostRoomPage } from "./post-room-page";

export const postRoomGame = onePageGame(
  {
    id: "postroom",
    name: "Post Room",
    tagline: "Sort the post by the rule on the sign, which keeps changing.",
    description:
      "Letters come one at a time: send each left or right by its stamp, its house number or its town, whichever the sign says right now. A quick game of switching how you look.",
    status: "live",
    category: "brain",
    minutes: "1–2 min",
  },
  { background: KRAFT, Cover: PostRoomCover },
  PostRoomPage,
);

function PostRoomCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {/* Pigeonholes along the back wall. */}
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect
            x={4 + i * 19}
            y={6}
            width={17}
            height={13}
            fill="#b48a58"
            stroke={INK}
            strokeWidth={1.1}
          />
          <rect x={6.5 + i * 19} y={9} width={12} height={8} fill="#5b4128" />
        </g>
      ))}
      <g className="origin-center transition-transform duration-300 group-hover:-rotate-3">
        {[
          { x: 22, y: 34, r: -9, stamp: STAMP.blue },
          { x: 40, y: 40, r: 6, stamp: STAMP.red },
        ].map((e, i) => (
          <g key={i} transform={`translate(${e.x} ${e.y}) rotate(${e.r})`}>
            <rect
              width={44}
              height={28}
              rx={1.5}
              fill="#f7f0de"
              stroke={INK}
              strokeWidth={1.2}
            />
            <path
              d="M0 0 L22 15 L44 0"
              fill="none"
              stroke={INK}
              strokeOpacity={0.25}
            />
            <rect
              x={34}
              y={3}
              width={7}
              height={8.5}
              fill={e.stamp}
              stroke={PAPER}
              strokeWidth={0.8}
            />
            <path
              d="M6 19 h18 M6 23 h12"
              stroke={INK}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

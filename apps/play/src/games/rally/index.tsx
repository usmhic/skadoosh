import { gameInfo } from "@skaddosh/play-core";
import "@fontsource/sniglet/400.css";
import "@fontsource/sniglet/800.css";
import { onePageGame } from "../types";
import { RallyPage } from "./rally-page";
import { CORAL, INK, SAND } from "./runner";

export const rallyGame = onePageGame(
  gameInfo("rally"),
  { background: SAND, Cover: RallyCover },
  RallyPage,
);

/** Two crabs across a rope, and the beach ball curving between them. */
function RallyCover() {
  const crab = (x: number, y: number, fill: string, face: 1 | -1) => (
    <g stroke={INK} strokeWidth={1.2} strokeLinecap="round">
      {[-1, 1].map((s) => (
        <g key={s}>
          <path d={`M${x + s * 6} ${y} l${s * 3} ${face * -1.5}`} />
          <path d={`M${x + s * 5} ${y + face * 1.5} l${s * 3} ${face * 1}`} />
          <path d={`M${x + s * 6} ${y + face * 2.5} l${s * 1} ${face * 3.5}`} />
          <circle cx={x + s * 7.2} cy={y + face * 7} r={2.2} fill={fill} />
        </g>
      ))}
      <ellipse cx={x} cy={y} rx={8.5} ry={5} fill={fill} />
      {[-1, 1].map((s) => (
        <g key={s}>
          <path
            d={`M${x + s * 2} ${y + face * 3} L${x + s * 3} ${y + face * 6}`}
          />
          <circle cx={x + s * 3} cy={y + face * 6} r={1.6} fill="#ffffff" />
        </g>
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
      <rect x={0} y={0} width={10} height={80} fill="#5cc3c9" />
      <rect x={90} y={0} width={10} height={80} fill="#5cc3c9" />
      <path
        d="M10 0 Q13 10 10 20 T10 40 T10 60 T10 80"
        fill="none"
        stroke="#f6fbf7"
        strokeWidth={2}
      />
      <path
        d="M90 0 Q87 10 90 20 T90 40 T90 60 T90 80"
        fill="none"
        stroke="#f6fbf7"
        strokeWidth={2}
      />
      <path
        d="M14 40 Q30 42 50 40 T86 40"
        fill="none"
        stroke="#a8794a"
        strokeWidth={1.6}
      />
      <path
        d="M36 60 Q60 45 54 22"
        fill="none"
        stroke="#ffffff"
        strokeWidth={3}
        strokeDasharray="1 3"
        strokeLinecap="round"
        opacity={0.9}
      />
      {crab(36, 68, CORAL, -1)}
      {crab(62, 12, "#7a5cd0", 1)}
      <g className="transition-transform duration-500 group-hover:-translate-y-2">
        <circle
          cx={53}
          cy={26}
          r={5}
          fill="#ffd23f"
          stroke={INK}
          strokeWidth={1.2}
        />
        <path d="M53 21 A5 5 0 0 1 58 26 L53 26 Z" fill={CORAL} />
        <path d="M53 31 A5 5 0 0 1 48 26 L53 26 Z" fill="#3aa0e0" />
        <circle cx={53} cy={26} r={1.3} fill="#ffffff" />
      </g>
    </svg>
  );
}

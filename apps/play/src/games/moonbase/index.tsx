import { onePageGame } from "../types";
import { INK, PAPER } from "../shared/cover-kit";
import { MoonBasePage } from "./moonbase-page";
import { NIGHT } from "./runner";

export const moonBase = onePageGame(
  {
    id: "moonbase",
    name: "Moon Base",
    tagline: "Drop modules from a swinging crane and build a base that stands.",
    description:
      "Time each tap so the module lands on the stack, dead centre if you can. Lean the base too far and the top topples. Build it high enough and it launches, then the next pad waits.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  { background: NIGHT, Cover: MoonBaseCover },
  MoonBasePage,
);

function MoonBaseCover() {
  const stack = [
    { x: 50, w: 30, fill: PAPER },
    { x: 53, w: 24, fill: "#e2583e" },
    { x: 49, w: 20, fill: "#3f8f8a" },
  ];
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {[
        [10, 12],
        [24, 30],
        [88, 40],
        [70, 8],
        [40, 6],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={`M${x! - 1.5} ${y} h3 M${x} ${y! - 1.5} v3`}
          stroke={PAPER}
          strokeWidth={0.8}
          opacity={0.7}
        />
      ))}
      <circle
        cx={82}
        cy={18}
        r={9}
        fill="#e9b949"
        stroke={INK}
        strokeWidth={1.2}
      />
      <ellipse
        cx={82}
        cy={18}
        rx={15}
        ry={3.5}
        fill="none"
        stroke={PAPER}
        strokeWidth={1.6}
        transform="rotate(-20 82 18)"
      />
      <path
        d="M0 70 Q30 64 55 68 T100 66 V80 H0 Z"
        fill="#cfc8b8"
        stroke={INK}
        strokeWidth={1.2}
      />
      <rect
        x={32}
        y={64}
        width={36}
        height={3}
        fill="#a39d90"
        stroke={INK}
        strokeWidth={1}
      />
      {stack.map((m, i) => (
        <rect
          key={i}
          x={m.x - m.w / 2}
          y={55 - i * 9}
          width={m.w}
          height={9}
          rx={2}
          fill={m.fill}
          stroke={INK}
          strokeWidth={1.2}
        />
      ))}
      <g className="transition-transform duration-500 group-hover:translate-x-3">
        <path d="M0 14 H100" stroke={INK} strokeWidth={1.4} />
        <path d="M38 14 V20" stroke={INK} strokeWidth={1} />
        <rect
          x={30}
          y={20}
          width={16}
          height={8}
          rx={2}
          fill="#e9b949"
          stroke={INK}
          strokeWidth={1.2}
        />
      </g>
    </svg>
  );
}

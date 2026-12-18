import "@fontsource/saira-stencil-one";
import { onePageGame } from "../types";
import { ConveyorPage } from "./conveyor-page";
import { BLACK, FLOOR, HAZARD } from "./runner";

export const conveyorGame = onePageGame(
  {
    id: "conveyor",
    name: "Conveyor Panic",
    tagline: "Swing the points and send every crate down the right chute.",
    description:
      "Crates roll down a tree of belts. Tap a yellow point to swing it, so each crate drops into the chute of its own colour. Every shift adds chutes and speed, and later some points swing by themselves.",
    status: "live",
    category: "action",
    minutes: "2–4 min",
    badges: [
      {
        id: "line-worker",
        name: "Line worker",
        hint: "Score 600 in one run",
        score: 600,
      },
      {
        id: "foreman",
        name: "Foreman",
        hint: "Score 2,500 in one run",
        score: 2500,
      },
      {
        id: "clean-shift",
        name: "Clean shift",
        hint: "Finish shift 3 or later with no wrong chutes",
      },
      {
        id: "streak-50",
        name: "Fifty straight",
        hint: "Send 50 crates in a row to the right chute",
      },
      { id: "night-shift", name: "Night shift", hint: "Finish shift 8" },
    ],
  },
  { background: FLOOR, Cover: ConveyorCover },
  ConveyorPage,
);

function ConveyorCover() {
  const belt = (d: string, faded?: boolean) => (
    <g opacity={faded ? 0.35 : 1}>
      <path
        d={d}
        fill="none"
        stroke="#6d7376"
        strokeWidth={9}
        strokeLinejoin="round"
      />
      <path
        d={d}
        fill="none"
        stroke="#2a2a2a"
        strokeWidth={6.5}
        strokeLinejoin="round"
      />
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
        <pattern
          id="cv-hazard"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="8" height="8" fill={HAZARD} />
          <rect width="4" height="8" fill={BLACK} />
        </pattern>
      </defs>
      <rect x={0} y={0} width={100} height={6} fill="url(#cv-hazard)" />
      {belt("M50 6 V22")}
      {belt("M50 22 V30 H28 V60")}
      {belt("M50 22 V30 H72 V60", true)}
      <g className="transition-transform duration-500 group-hover:translate-y-2">
        <rect
          x={45}
          y={8}
          width={10}
          height={10}
          rx={1.5}
          fill="#2f6fb3"
          stroke={BLACK}
          strokeWidth={1.2}
        />
        <rect x={47.6} y={10.6} width={4.8} height={4.8} fill="#ece6d8" />
      </g>
      <circle
        cx={50}
        cy={26}
        r={6}
        fill={HAZARD}
        stroke={BLACK}
        strokeWidth={1.4}
      />
      <path
        d="M48.8 22.5 h2.4 v3.5 h2 l-3.2 3.6 l-3.2 -3.6 h2 z"
        fill={BLACK}
        transform="rotate(35 50 26)"
      />
      {[
        { x: 28, fill: "#2f6fb3" },
        { x: 72, fill: "#d8452b" },
      ].map((c) => (
        <g key={c.x}>
          <rect
            x={c.x - 11}
            y={60}
            width={22}
            height={16}
            rx={2}
            fill="#9aa0a3"
            stroke={BLACK}
            strokeWidth={1.2}
          />
          <rect x={c.x - 9} y={62} width={18} height={7} fill="#151515" />
          <rect x={c.x - 10} y={70} width={20} height={5} fill={c.fill} />
        </g>
      ))}
    </svg>
  );
}

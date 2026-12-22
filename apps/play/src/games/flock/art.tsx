import type { Pt, Wool } from "@skaddosh/flock";
import { memo } from "react";

/** Night Flock's colours: a summer meadow by day, a blue one by night. */
export const LOOK = {
  grass: "#9fcf6e",
  grassDark: "#8fc25f",
  night: "#22304f",
  nightDark: "#1b2742",
  wood: "#8a5a3b",
  woodLight: "#b07a4f",
  ink: "#2b2530",
  white: "#fbf8f0",
  dark: "#3d3744",
  face: "#2b2530",
  paper: "#fff8ec",
  accent: "#e0566a",
  gold: "#f3b52c",
  wrong: "#e0566a",
  path: "#f4ecd2",
  pathEdge: "#d8c690",
} as const;

export const FONT = { fontFamily: "Sniglet", fontWeight: 800 } as const;

/**
 * A sheep at a spot on the 100 by 100 meadow, in white or dark wool. In "Show the maths" it is
 * a plain data point instead: a ring for white, a dot for dark.
 */
export const SheepMark = memo(function SheepMark({
  at,
  wool,
  maths,
  wrong,
  night,
  scale = 1,
}: {
  at: Pt;
  wool: Wool;
  maths?: boolean;
  wrong?: boolean;
  /** By night a dark sheep gets a pale outline, so it shows on the dark grass. */
  night?: boolean;
  scale?: number;
}) {
  const ring = wrong ? (
    <circle
      r={3.6}
      fill="none"
      stroke={LOOK.wrong}
      strokeWidth={0.9}
      className="animate-pop"
    />
  ) : null;
  if (maths)
    return (
      <g transform={`translate(${at.x} ${at.y}) scale(${scale})`}>
        {ring}
        <circle
          r={1.5}
          fill={wool ? LOOK.ink : "#fff"}
          stroke={LOOK.ink}
          strokeWidth={0.6}
        />
      </g>
    );
  const body = wool ? LOOK.dark : LOOK.white;
  const line = night && wool ? "#c9d3ea" : LOOK.ink;
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${scale})`}>
      {ring}
      <ellipse
        cx={0}
        cy={0.4}
        rx={2.5}
        ry={1.9}
        fill={body}
        stroke={line}
        strokeWidth={0.45}
      />
      <circle
        cx={-1.2}
        cy={-0.9}
        r={0.9}
        fill={body}
        stroke={line}
        strokeWidth={0.35}
      />
      <circle
        cx={0.8}
        cy={-1.1}
        r={0.9}
        fill={body}
        stroke={line}
        strokeWidth={0.35}
      />
      <ellipse cx={2.3} cy={-0.2} rx={0.95} ry={0.8} fill={LOOK.face} />
      <path
        d="M-1.4 2.1 v0.9 M1 2.1 v0.9"
        stroke={LOOK.ink}
        strokeWidth={0.45}
        strokeLinecap="round"
      />
    </g>
  );
});

/** The fence: a rail through every post, from the meadow's edge to the edge. */
export function FenceLine({ line, maths }: { line: Pt[]; maths?: boolean }) {
  const d = line.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  if (maths)
    return (
      <path
        d={d}
        fill="none"
        stroke={LOOK.accent}
        strokeWidth={0.9}
        strokeLinejoin="round"
      />
    );
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} stroke={LOOK.ink} strokeWidth={1.9} />
      <path d={d} stroke={LOOK.woodLight} strokeWidth={1.1} />
    </g>
  );
}

/** Scenery beside the map's path, on a 60 by 60 grid: a bush, a lantern, a gate, a sheep. */
export function decorShapes(i: number) {
  const ink = LOOK.ink;
  switch ((i * 7) % 4) {
    case 0:
      return [
        {
          t: "circle" as const,
          cx: 24,
          cy: 38,
          r: 12,
          fill: "#6fae48",
          stroke: ink,
          sw: 2,
        },
        {
          t: "circle" as const,
          cx: 38,
          cy: 36,
          r: 10,
          fill: "#7fbf55",
          stroke: ink,
          sw: 2,
        },
      ];
    case 1:
      return [
        { t: "path" as const, d: "M30 10 V18", stroke: ink, sw: 2 },
        {
          t: "rect" as const,
          x: 22,
          y: 18,
          w: 16,
          h: 22,
          rx: 4,
          fill: LOOK.gold,
          stroke: ink,
          sw: 2,
        },
        {
          t: "rect" as const,
          x: 20,
          y: 40,
          w: 20,
          h: 5,
          rx: 2,
          fill: LOOK.wood,
          stroke: ink,
          sw: 2,
        },
      ];
    case 2:
      return [
        {
          t: "path" as const,
          d: "M12 44 V24 M48 44 V24 M12 28 H48 M12 38 H48 M12 38 L48 28",
          stroke: LOOK.wood,
          sw: 3.4,
          cap: "round" as const,
        },
      ];
    default:
      return [
        {
          t: "ellipse" as const,
          cx: 30,
          cy: 36,
          rx: 14,
          ry: 10,
          fill: LOOK.white,
          stroke: ink,
          sw: 2,
        },
        { t: "ellipse" as const, cx: 44, cy: 32, rx: 5, ry: 4.5, fill: ink },
        {
          t: "path" as const,
          d: "M22 45 v6 M36 45 v6",
          stroke: ink,
          sw: 2,
          cap: "round" as const,
        },
      ];
  }
}

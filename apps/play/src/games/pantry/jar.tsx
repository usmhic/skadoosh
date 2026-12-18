import type { pantry } from "@skaddosh/brain";
import { useId } from "react";

const INK = "#2b2620";

interface Look {
  /** What shows through the glass. */
  fill: string;
  lid: string;
  shape: "tall" | "squat" | "round" | "tin";
  /** Small shapes inside: seeds, slices, beans. */
  bits?: { colour: string; kind: "dot" | "slice" | "bean" };
  label?: string;
}

const LOOKS: Record<pantry.Jar, Look> = {
  jam: { fill: "#c0392b", lid: "#e2583e", shape: "squat", label: "#fbf6ea" },
  honey: { fill: "#f2b33d", lid: "#8a5f37", shape: "round" },
  pickles: {
    fill: "#b6c77a",
    lid: "#6f9e4c",
    shape: "tall",
    bits: { colour: "#5d7f2f", kind: "slice" },
  },
  flour: { fill: "#f4ecd8", lid: "#c9b48a", shape: "tall", label: "#3f6fa8" },
  beans: {
    fill: "#e9d9b8",
    lid: "#8a5f37",
    shape: "squat",
    bits: { colour: "#7a3b26", kind: "bean" },
  },
  tea: { fill: "#2f6b68", lid: "#2f6b68", shape: "tin", label: "#f2c14e" },
  salt: { fill: "#fbf6ea", lid: "#9aa3a8", shape: "tin", label: "#3f6fa8" },
  olives: {
    fill: "#d9d2a8",
    lid: "#3a332b",
    shape: "round",
    bits: { colour: "#4b5320", kind: "dot" },
  },
  lemons: {
    fill: "#fbf1c6",
    lid: "#f2b33d",
    shape: "tall",
    bits: { colour: "#f2c14e", kind: "slice" },
  },
};

const BODIES = {
  tall: { x: 9, y: 12, w: 22, h: 34, r: 4 },
  squat: { x: 6, y: 22, w: 28, h: 24, r: 5 },
  round: { x: 6, y: 16, w: 28, h: 30, r: 12 },
  tin: { x: 8, y: 12, w: 24, h: 34, r: 1.5 },
} as const;

/** A pantry jar or tin, drawn flat with an ink outline. */
export function Jar({ jar }: { jar: pantry.Jar }) {
  const look = LOOKS[jar];
  const b = BODIES[look.shape];
  const isTin = look.shape === "tin";
  const bits = look.bits;
  const clip = useId();
  return (
    <svg viewBox="0 0 40 48" className="size-full" aria-hidden="true">
      <rect
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        rx={b.r}
        fill={look.fill}
        stroke={INK}
        strokeWidth={1.6}
      />
      <clipPath id={clip}>
        <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        {bits
          ? [0, 1, 2, 3, 4].map((i) => {
              const cx = b.x + 6 + ((i * 7) % (b.w - 10));
              const cy = b.y + b.h - 7 - ((i * 5) % (b.h - 14));
              return bits.kind === "dot" ? (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={2.6}
                  fill={bits.colour}
                  stroke={INK}
                  strokeWidth={0.7}
                />
              ) : bits.kind === "bean" ? (
                <ellipse
                  key={i}
                  cx={cx}
                  cy={cy}
                  rx={2.8}
                  ry={1.7}
                  fill={bits.colour}
                />
              ) : (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={3}
                  fill="none"
                  stroke={bits.colour}
                  strokeWidth={1.6}
                />
              );
            })
          : null}
      </g>
      {look.label ? (
        <rect
          x={b.x + 3}
          y={b.y + b.h * 0.38}
          width={b.w - 6}
          height={b.h * 0.3}
          rx={1}
          fill={look.label}
          stroke={INK}
          strokeWidth={0.8}
        />
      ) : null}
      {!isTin ? (
        <path
          d={`M${b.x + 4} ${b.y + 5} v${b.h * 0.5}`}
          stroke="#fff"
          strokeOpacity={0.55}
          strokeWidth={2}
          strokeLinecap="round"
        />
      ) : null}
      <rect
        x={b.x + (isTin ? -1 : 2)}
        y={b.y - 6}
        width={b.w - (isTin ? -2 : 4)}
        height={7}
        rx={1.5}
        fill={look.lid}
        stroke={INK}
        strokeWidth={1.4}
      />
    </svg>
  );
}

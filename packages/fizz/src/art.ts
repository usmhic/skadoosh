import type { Shape } from "@skaddosh/design";
import type { Power } from "./game";

/**
 * Fizz's art as plain shapes, so the phone app (react-native-svg) and the web (SVG in the DOM)
 * draw exactly the same soda shop from one source. Every shape sits on a 40 by 40 grid.
 *
 * Each flavour has its own bottle as well as its own colour (a curvy cherry bottle, a tall
 * orange one, a lime can, a square blueberry bottle, a round grape flask, a slim lemon bottle),
 * with its fruit on the label, so they can be told apart without colour.
 */
export type { Shape };

export const LOOK = {
  wall: "#8fd0c9",
  wallDark: "#78c0b8",
  shelf: "#8a5a3b",
  shelfDark: "#6a4229",
  slot: "#f6ead3",
  slotDark: "#ead8b8",
  cream: "#fff8ec",
  ink: "#2c2233",
  cork: "#d9a66b",
  corkDark: "#a8743f",
  ice: "#cfeefc",
  iceDark: "#8fcfee",
  gold: "#f3b52c",
  go: "#ef6a4c",
  path: "#fff3dc",
  pathEdge: "#e3c79a",
} as const;

export const FLAVOURS = [
  "#e0483d",
  "#f39a2b",
  "#6cbf3f",
  "#4b7fd6",
  "#8d55c6",
  "#f2cf3a",
] as const;

/** The flavours' names, for screen readers and the goals. */
export const FLAVOUR_NAMES = [
  "cherry",
  "orange",
  "lime",
  "blueberry",
  "grape",
  "lemon",
] as const;

const ink = LOOK.ink;
const shine = (d: string): Shape => ({
  t: "path",
  d,
  stroke: "#ffffff",
  sw: 2.2,
  cap: "round",
  opacity: 0.65,
});

/** Each flavour's bottle outline, cap and label spot. */
const BOTTLES: Array<{ body: string; cap: Shape; label: [number, number] }> = [
  {
    body: "M16 6 h8 v5 q0 3 3 6 q3 4 0 8 q-2 3 0 6 q2 4 -2 6 h-10 q-4 -2 -2 -6 q2 -3 0 -6 q-3 -4 0 -8 q3 -3 3 -6 Z",
    cap: { t: "rect", x: 15, y: 3, w: 10, h: 4, rx: 1.5, fill: "#c9cfd6" },
    label: [20, 24],
  },
  {
    body: "M17 4 h6 v7 q5 2 5 7 v17 q0 2 -2 2 h-12 q-2 0 -2 -2 v-17 q0 -5 5 -7 Z",
    cap: { t: "rect", x: 16, y: 2, w: 8, h: 4, rx: 1.5, fill: "#c9cfd6" },
    label: [20, 26],
  },
  {
    body: "M11 9 q0 -2 2 -2 h14 q2 0 2 2 v26 q0 2 -2 2 h-14 q-2 0 -2 -2 Z",
    cap: {
      t: "path",
      d: "M13 7 q7 -3 14 0",
      stroke: ink,
      sw: 1.4,
      fill: "#c9cfd6",
    },
    label: [20, 22],
  },
  {
    body: "M16 4 h8 v6 l4 3 v22 q0 2 -2 2 h-12 q-2 0 -2 -2 v-22 l4 -3 Z",
    cap: { t: "rect", x: 15, y: 2, w: 10, h: 4, rx: 1, fill: "#c9cfd6" },
    label: [20, 24],
  },
  {
    body: "M17 4 h6 v9 q8 3 8 12 q0 12 -11 12 q-11 0 -11 -12 q0 -9 8 -12 Z",
    cap: { t: "rect", x: 16, y: 2, w: 8, h: 4, rx: 1.5, fill: "#c9cfd6" },
    label: [20, 26],
  },
  {
    body: "M18 3 h4 v8 q4 2 4 6 v19 q0 2 -2 2 h-8 q-2 0 -2 -2 v-19 q0 -4 4 -6 Z",
    cap: { t: "rect", x: 17, y: 1.5, w: 6, h: 3.5, rx: 1, fill: "#c9cfd6" },
    label: [20, 26],
  },
];

/** The fruit on each label, drawn small round (x, y). */
function fruit(kind: number, x: number, y: number): Shape[] {
  const at = (dx: number, dy: number) => `${x + dx} ${y + dy}`;
  switch (kind) {
    case 0:
      return [
        {
          t: "path",
          d: `M${at(-2, 1)} Q${at(0, -5)} ${at(3, -5)}`,
          stroke: "#3d6b2a",
          sw: 1.2,
        },
        {
          t: "circle",
          cx: x - 2.5,
          cy: y + 2,
          r: 2.6,
          fill: "#b3202a",
          stroke: ink,
          sw: 0.8,
        },
        {
          t: "circle",
          cx: x + 2.5,
          cy: y + 2,
          r: 2.6,
          fill: "#b3202a",
          stroke: ink,
          sw: 0.8,
        },
      ];
    case 1:
      return [
        {
          t: "circle",
          cx: x,
          cy: y,
          r: 4.2,
          fill: "#f7b452",
          stroke: ink,
          sw: 0.8,
        },
        {
          t: "path",
          d: `M${at(0, -4)} V${y + 4} M${at(-4, 0)} H${x + 4} M${at(-3, -3)} L${at(3, 3)} M${at(3, -3)} L${at(-3, 3)}`,
          stroke: "#d9771b",
          sw: 0.7,
        },
      ];
    case 2:
      return [
        {
          t: "path",
          d: `M${at(-5, 3)} Q${at(-4, -5)} ${at(5, -4)} Q${at(4, 4)} ${at(-5, 3)} Z`,
          fill: "#9ad86a",
          stroke: ink,
          sw: 0.8,
        },
        {
          t: "path",
          d: `M${at(-4, 2)} L${at(3, -3)}`,
          stroke: "#3d7a24",
          sw: 0.8,
        },
      ];
    case 3:
      return [
        [-2.4, -1.6],
        [2.4, -1.6],
        [0, 2.4],
      ].map(
        ([dx, dy]): Shape => ({
          t: "circle",
          cx: x + dx!,
          cy: y + dy!,
          r: 2.4,
          fill: "#2c4f9e",
          stroke: ink,
          sw: 0.7,
        }),
      );
    case 4:
      return [
        [-2.2, -2.4],
        [2.2, -2.4],
        [0, 0.6],
        [-2.2, 3.4],
        [2.2, 3.4],
      ].map(
        ([dx, dy]): Shape => ({
          t: "circle",
          cx: x + dx!,
          cy: y + dy! - 0.5,
          r: 1.9,
          fill: "#5e2f94",
          stroke: ink,
          sw: 0.6,
        }),
      );
    default:
      return [
        {
          t: "path",
          d: `M${at(-5, 2)} A5 5 0 0 1 ${at(5, 2)} Z`,
          fill: "#fff0a0",
          stroke: ink,
          sw: 0.8,
        },
        {
          t: "path",
          d: `M${at(0, 2)} L${at(0, -2.6)} M${at(0, 2)} L${at(-3.4, -0.6)} M${at(0, 2)} L${at(3.4, -0.6)}`,
          stroke: "#e2b41e",
          sw: 0.7,
        },
      ];
  }
}

/** A bottle of a flavour, label and all. */
export function bottleShapes(kind: number): Shape[] {
  const b = BOTTLES[kind] ?? BOTTLES[0]!;
  const [lx, ly] = b.label;
  return [
    {
      t: "path",
      d: b.body,
      fill: FLAVOURS[kind] ?? FLAVOURS[0],
      stroke: ink,
      sw: 1.6,
      join: "round",
    },
    { ...b.cap, stroke: ink, sw: 1.2 },
    {
      t: "circle",
      cx: lx,
      cy: ly,
      r: 6.4,
      fill: LOOK.cream,
      stroke: ink,
      sw: 1,
    },
    ...fruit(kind, lx, ly),
    shine(`M${lx - 7} ${ly - 9} v-3`),
  ];
}

/** A cork popping up with spray each way, or a fountain of bubbles. */
export function powerShapes(power: Power): Shape[] {
  if (power === "fountain")
    return [
      {
        t: "path",
        d: "M20 16 Q12 8 8 12 M20 16 Q28 8 32 12 M20 16 Q20 6 20 2",
        stroke: "#ffffff",
        sw: 3,
        cap: "round",
      },
      {
        t: "path",
        d: "M20 16 Q12 8 8 12 M20 16 Q28 8 32 12 M20 16 Q20 6 20 2",
        stroke: "#5cc3ea",
        sw: 1.4,
        cap: "round",
      },
      ...[
        [8, 14, 2.4],
        [32, 14, 2.4],
        [20, 3, 2.6],
        [13, 6, 1.6],
        [27, 6, 1.6],
      ].map(
        ([cx, cy, r]): Shape => ({
          t: "circle",
          cx: cx!,
          cy: cy!,
          r: r!,
          fill: "#ffffff",
          stroke: ink,
          sw: 0.8,
        }),
      ),
    ];
  return [
    {
      t: "path",
      d: "M2 20 h6 M32 20 h6 M20 38 v-2",
      stroke: "#ffffff",
      sw: 2.6,
      cap: "round",
    },
    {
      t: "path",
      d: "M2 20 l3 -2 M2 20 l3 2 M38 20 l-3 -2 M38 20 l-3 2",
      stroke: ink,
      sw: 1.2,
      cap: "round",
    },
    {
      t: "path",
      d: "M15 1 h10 l-1 8 h-8 Z",
      fill: LOOK.cork,
      stroke: ink,
      sw: 1.3,
      join: "round",
    },
    {
      t: "path",
      d: "M17 4 h1 M21 6 h1 M19 3 h1",
      stroke: LOOK.corkDark,
      sw: 1,
      cap: "round",
    },
  ];
}

/** A tile: a bottle with any power over it, or a wooden crate. */
export function tileShapes(
  kind: number,
  power?: Power,
  crate?: number,
): Shape[] {
  if (crate) return crateShapes(crate);
  return [
    ...bottleShapes(kind),
    ...(power === "cork" ? powerShapes("cork") : []),
    ...(power === "fountain" ? powerShapes("fountain") : []),
  ];
}

/** A wooden crate; a big one has iron bands. */
export function crateShapes(knocks: number): Shape[] {
  const out: Shape[] = [
    {
      t: "rect",
      x: 3,
      y: 4,
      w: 34,
      h: 32,
      rx: 3,
      fill: "#c88a53",
      stroke: ink,
      sw: 1.6,
    },
    { t: "path", d: "M3 15 H37 M3 25 H37", stroke: "#8a5a3b", sw: 1.4 },
    { t: "path", d: "M6 7 L34 33", stroke: "#8a5a3b", sw: 2.4, cap: "round" },
    shine("M7 9 h6"),
  ];
  if (knocks >= 2)
    out.push(
      { t: "path", d: "M11 4 V36 M29 4 V36", stroke: "#5e6670", sw: 2.6 },
      ...[11, 29].flatMap((x): Shape[] => [
        { t: "circle", cx: x, cy: 8, r: 1, fill: "#d8dde2" },
        { t: "circle", cx: x, cy: 32, r: 1, fill: "#d8dde2" },
      ]),
    );
  return out;
}

/** The slot in the shelf, with any ice in it. */
export function slotShapes(ice: number): Shape[] {
  const out: Shape[] = [
    { t: "rect", x: 0.5, y: 0.5, w: 39, h: 39, rx: 6, fill: LOOK.slot },
    { t: "path", d: "M4 36 H36", stroke: LOOK.slotDark, sw: 2, cap: "round" },
  ];
  if (ice > 0)
    out.push(
      {
        t: "rect",
        x: 1.5,
        y: 1.5,
        w: 37,
        h: 37,
        rx: 6,
        fill: LOOK.ice,
        stroke: LOOK.iceDark,
        sw: 2,
        opacity: ice >= 2 ? 1 : 0.85,
      },
      {
        t: "path",
        d: "M6 10 l5 -4 M6 16 l10 -9",
        stroke: "#ffffff",
        sw: 2,
        cap: "round",
      },
    );
  if (ice >= 2)
    out.push({
      t: "path",
      d: "M26 34 l4 -6 l-3 -3 l6 -5 M30 28 l5 1",
      stroke: LOOK.iceDark,
      sw: 1.4,
      cap: "round",
      join: "round",
    });
  return out;
}

/** Scenery beside the map's path, on a 60 by 60 grid: a can, bubbles, a cup with a straw, ice. */
export function decorShapes(i: number): Shape[] {
  switch ((i * 7) % 4) {
    case 0:
      return [
        {
          t: "rect",
          x: 20,
          y: 18,
          w: 20,
          h: 30,
          rx: 4,
          fill: FLAVOURS[i % FLAVOURS.length],
          stroke: ink,
          sw: 2,
        },
        {
          t: "rect",
          x: 22,
          y: 16,
          w: 16,
          h: 4,
          rx: 2,
          fill: "#c9cfd6",
          stroke: ink,
          sw: 1.6,
        },
        { t: "rect", x: 22, y: 28, w: 16, h: 9, fill: LOOK.cream },
      ];
    case 1:
      return [
        [20, 40, 7],
        [34, 30, 5],
        [26, 20, 4],
        [40, 14, 3],
      ].map(
        ([cx, cy, r]): Shape => ({
          t: "circle",
          cx: cx!,
          cy: cy!,
          r: r!,
          fill: "#ffffff",
          opacity: 0.85,
          stroke: LOOK.wallDark,
          sw: 1.5,
        }),
      );
    case 2:
      return [
        { t: "path", d: "M36 8 L32 22", stroke: LOOK.go, sw: 3, cap: "round" },
        {
          t: "path",
          d: "M18 22 H42 L38 48 H22 Z",
          fill: LOOK.cream,
          stroke: ink,
          sw: 2,
          join: "round",
        },
        { t: "path", d: "M20 30 H40", stroke: FLAVOURS[0], sw: 4 },
      ];
    default:
      return [
        {
          t: "rect",
          x: 16,
          y: 24,
          w: 16,
          h: 16,
          rx: 3,
          fill: LOOK.ice,
          stroke: LOOK.iceDark,
          sw: 2,
          transform: "rotate(-12 24 32)",
        },
        {
          t: "rect",
          x: 32,
          y: 30,
          w: 13,
          h: 13,
          rx: 3,
          fill: LOOK.ice,
          stroke: LOOK.iceDark,
          sw: 2,
          transform: "rotate(14 38 36)",
        },
      ];
  }
}

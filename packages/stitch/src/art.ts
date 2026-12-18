import type { Shape } from "@skaddosh/design";

/**
 * Stitch's art as plain shapes, so the phone app (react-native-svg) and anything else draws the
 * same sewing table from one source. Every shape sits on a 40 by 40 grid.
 *
 * Each colour of bead has its own shape as well (a round red bead, a square blue one, a yellow
 * flower, a green drop, a purple heart, an orange diamond), so they can be told apart without
 * colour.
 */
export type { Shape };

export const LOOK = {
  table: "#b7d3c2",
  tableDark: "#a3c4b0",
  cloth: "#f6efe2",
  clothDark: "#e6dccb",
  hoop: "#c98f55",
  hoopDark: "#9a6533",
  ink: "#2b2530",
  tear: "#6b5a4c",
  patch: "#d9c9b0",
  button: "#d8a25e",
  buttonDark: "#a8722e",
  steel: "#cfd6de",
  steelDark: "#7d8792",
  gold: "#f3b52c",
  go: "#e0566a",
  path: "#fff6e6",
  pathEdge: "#dcc6a0",
} as const;

export const BEADS = [
  "#e2504c",
  "#4a86d8",
  "#f2c33a",
  "#4fae6a",
  "#9b5fcf",
  "#f08a3c",
] as const;

/** The colours' names, for screen readers and the goals. */
export const BEAD_NAMES = [
  "red",
  "blue",
  "yellow",
  "green",
  "purple",
  "orange",
] as const;

const ink = LOOK.ink;
const shine = (d: string): Shape => ({
  t: "path",
  d,
  stroke: "#ffffff",
  sw: 2.2,
  cap: "round",
  opacity: 0.7,
});

/** Each colour's bead outline. */
const OUTLINES = [
  "M20 6 a14 14 0 1 1 -0.01 0 Z",
  "M10 6 h20 q4 0 4 4 v20 q0 4 -4 4 h-20 q-4 0 -4 -4 v-20 q0 -4 4 -4 Z",
  "M20 5 q5 0 5 6 q6 -3 8 2 q2 6 -4 8 q4 5 0 9 q-5 4 -9 -1 q-4 5 -9 1 q-4 -4 0 -9 q-6 -2 -4 -8 q2 -5 8 -2 q0 -6 5 -6 Z",
  "M20 4 q12 14 12 20 a12 12 0 1 1 -24 0 q0 -6 12 -20 Z",
  "M20 34 q-16 -10 -15 -20 q1 -8 8 -8 q5 0 7 5 q2 -5 7 -5 q7 0 8 8 q1 10 -15 20 Z",
  "M20 4 l15 16 l-15 16 l-15 -16 Z",
];

/** A bead of a colour, with the hole the thread goes through. */
export function beadShapes(kind: number): Shape[] {
  return [
    {
      t: "path",
      d: OUTLINES[kind] ?? OUTLINES[0]!,
      fill: BEADS[kind] ?? BEADS[0],
      stroke: ink,
      sw: 1.6,
      join: "round",
    },
    {
      t: "circle",
      cx: 20,
      cy: 20,
      r: 3.2,
      fill: LOOK.cloth,
      stroke: ink,
      sw: 1.2,
    },
    shine(kind === 4 ? "M11 12 q2 -3 5 -2" : "M12 13 q2 -4 6 -4"),
  ];
}

/** A needle pushed through a bead, with a loop of thread at its eye. */
export function needleShapes(): Shape[] {
  return [
    {
      t: "path",
      d: "M5 35 L35 5",
      stroke: LOOK.steelDark,
      sw: 4,
      cap: "round",
    },
    { t: "path", d: "M5 35 L35 5", stroke: LOOK.steel, sw: 2.4, cap: "round" },
    { t: "path", d: "M31 9 l2 -2", stroke: ink, sw: 1.2, cap: "round" },
    {
      t: "path",
      d: "M32 8 q6 2 4 8 q-2 5 -8 3",
      stroke: LOOK.go,
      sw: 1.8,
      cap: "round",
    },
  ];
}

/** A sewn-on button; a big one has a raised rim. */
export function buttonShapes(size: number): Shape[] {
  const out: Shape[] = [
    {
      t: "circle",
      cx: 20,
      cy: 20,
      r: 16,
      fill: LOOK.button,
      stroke: ink,
      sw: 1.8,
    },
    {
      t: "circle",
      cx: 20,
      cy: 20,
      r: 11.5,
      fill: "none",
      stroke: LOOK.buttonDark,
      sw: 1.6,
    },
    ...[
      [16.5, 16.5],
      [23.5, 16.5],
      [16.5, 23.5],
      [23.5, 23.5],
    ].map(
      ([cx, cy]): Shape => ({
        t: "circle",
        cx: cx!,
        cy: cy!,
        r: 1.8,
        fill: LOOK.buttonDark,
      }),
    ),
    {
      t: "path",
      d: "M16.5 16.5 L23.5 23.5 M23.5 16.5 L16.5 23.5",
      stroke: ink,
      sw: 1.2,
    },
    shine("M9 14 q2 -4 6 -6"),
  ];
  if (size >= 2)
    out.unshift({
      t: "circle",
      cx: 20,
      cy: 20,
      r: 19,
      fill: LOOK.buttonDark,
      stroke: ink,
      sw: 1.6,
    });
  return out;
}

/** A tile: a bead with any needle through it, or a button. */
export function tileShapes(
  kind: number,
  needle?: boolean,
  button?: number,
): Shape[] {
  if (button) return buttonShapes(button);
  return [...beadShapes(kind), ...(needle ? needleShapes() : [])];
}

/** The cell of cloth, with any tear in it. */
export function slotShapes(tear: number): Shape[] {
  const out: Shape[] = [
    {
      t: "rect",
      x: 0.5,
      y: 0.5,
      w: 39,
      h: 39,
      rx: 5,
      fill: tear >= 2 ? LOOK.patch : tear ? LOOK.clothDark : LOOK.cloth,
    },
    {
      t: "path",
      d: "M4 3 h4 M12 3 h4 M20 3 h4 M28 3 h4",
      stroke: LOOK.clothDark,
      sw: 1,
      cap: "round",
    },
  ];
  if (tear > 0)
    out.push({
      t: "path",
      d: "M3 9 l6 5 l-3 4 l8 3 l-2 5 l9 2 l-1 4 l8 2 l-3 4 l9 -2",
      stroke: LOOK.tear,
      sw: tear >= 2 ? 3.2 : 2.2,
      cap: "round",
      join: "round",
      fill: "none",
    });
  if (tear >= 2)
    out.push({
      t: "path",
      d: "M30 4 l-3 6 l5 3 l-4 5 M36 14 l-6 2",
      stroke: LOOK.tear,
      sw: 2.2,
      cap: "round",
      join: "round",
      fill: "none",
    });
  return out;
}

/** Scenery beside the map's path, on a 60 by 60 grid: a spool, a pincushion, scissors, a thimble. */
export function decorShapes(i: number): Shape[] {
  switch ((i * 7) % 4) {
    case 0:
      return [
        {
          t: "rect",
          x: 18,
          y: 14,
          w: 24,
          h: 6,
          rx: 2,
          fill: LOOK.hoop,
          stroke: ink,
          sw: 2,
        },
        {
          t: "rect",
          x: 21,
          y: 20,
          w: 18,
          h: 22,
          fill: BEADS[i % BEADS.length],
          stroke: ink,
          sw: 2,
        },
        {
          t: "rect",
          x: 18,
          y: 42,
          w: 24,
          h: 6,
          rx: 2,
          fill: LOOK.hoop,
          stroke: ink,
          sw: 2,
        },
        {
          t: "path",
          d: "M21 26 h18 M21 32 h18",
          stroke: "#ffffff",
          sw: 1.2,
          opacity: 0.5,
        },
      ];
    case 1:
      return [
        {
          t: "ellipse",
          cx: 30,
          cy: 38,
          rx: 16,
          ry: 11,
          fill: BEADS[0],
          stroke: ink,
          sw: 2,
        },
        {
          t: "path",
          d: "M24 30 L18 14 M32 30 L34 12 M38 33 L46 20",
          stroke: LOOK.steelDark,
          sw: 1.6,
        },
        {
          t: "circle",
          cx: 18,
          cy: 14,
          r: 2.6,
          fill: BEADS[2],
          stroke: ink,
          sw: 1.2,
        },
        {
          t: "circle",
          cx: 34,
          cy: 12,
          r: 2.6,
          fill: BEADS[1],
          stroke: ink,
          sw: 1.2,
        },
        {
          t: "circle",
          cx: 46,
          cy: 20,
          r: 2.6,
          fill: BEADS[3],
          stroke: ink,
          sw: 1.2,
        },
      ];
    case 2:
      return [
        {
          t: "path",
          d: "M20 44 L42 14 M40 44 L18 14",
          stroke: LOOK.steelDark,
          sw: 3,
          cap: "round",
        },
        {
          t: "circle",
          cx: 18,
          cy: 46,
          r: 6,
          fill: "none",
          stroke: LOOK.go,
          sw: 3,
        },
        {
          t: "circle",
          cx: 42,
          cy: 46,
          r: 6,
          fill: "none",
          stroke: LOOK.go,
          sw: 3,
        },
      ];
    default:
      return [
        {
          t: "path",
          d: "M20 46 L23 18 q7 -6 14 0 L40 46 Z",
          fill: LOOK.steel,
          stroke: ink,
          sw: 2,
          join: "round",
        },
        ...[24, 30, 36].flatMap((y): Shape[] => [
          { t: "circle", cx: 26, cy: y, r: 1, fill: LOOK.steelDark },
          { t: "circle", cx: 31, cy: y, r: 1, fill: LOOK.steelDark },
          { t: "circle", cx: 36, cy: y, r: 1, fill: LOOK.steelDark },
        ]),
      ];
  }
}

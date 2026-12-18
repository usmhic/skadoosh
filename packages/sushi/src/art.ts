import type { Shape } from "@skaddosh/design";
import type { Power } from "./game";

/**
 * Sushi Slide's art as plain shapes, so the phone app (react-native-svg) and anything else draws
 * the same sushi bar from one source. Every shape sits on a 40 by 40 grid.
 *
 * Each kind has its own plate colour and its own shape on the plate (a salmon nigiri with white
 * stripes, a red tuna nigiri, a tamago with a nori band, a round cucumber roll, a curled shrimp
 * with a tail, and a nori cup of roe), so they can be told apart without colour.
 */
export type { Shape };

export const LOOK = {
  wood: "#e9c99a",
  woodDark: "#cfa66f",
  belt: "#4c5a6b",
  beltDark: "#3a4655",
  slot: "#f4ecdf",
  slotDark: "#e2d6c2",
  cream: "#fffaf1",
  rice: "#fdfbf5",
  nori: "#2f3b33",
  ink: "#2a2430",
  soyLight: "#a8774f",
  soy: "#5a3a26",
  soyDark: "#3e2718",
  wasabi: "#8cc63f",
  wasabiDark: "#5f9a22",
  gold: "#f3b52c",
  goldDark: "#c88a12",
  stick: "#c98b4f",
  stickDark: "#8a5a2b",
  go: "#e8544a",
  path: "#fff3dc",
  pathEdge: "#e3c79a",
} as const;

/** Each kind's plate rim, the colour a player learns first. */
export const PLATES = [
  "#f08a5d",
  "#d8434f",
  "#f2c94c",
  "#5fb36a",
  "#5b8fd9",
  "#a46ad1",
] as const;

/** The kinds' names, for screen readers and the goals. */
export const KIND_NAMES = [
  "salmon",
  "tuna",
  "tamago",
  "cucumber roll",
  "shrimp",
  "roe",
] as const;

const ink = LOOK.ink;
const shine = (d: string): Shape => ({
  t: "path",
  d,
  stroke: "#ffffff",
  sw: 2,
  cap: "round",
  opacity: 0.7,
});

/** The round plate under every piece. */
function plate(kind: number, gold = false): Shape[] {
  const rim = gold ? LOOK.gold : (PLATES[kind] ?? PLATES[0]);
  return [
    {
      t: "ellipse",
      cx: 20,
      cy: 22,
      rx: 17.5,
      ry: 15,
      fill: rim,
      stroke: ink,
      sw: 1.5,
    },
    {
      t: "ellipse",
      cx: 20,
      cy: 21,
      rx: 13,
      ry: 10.5,
      fill: LOOK.cream,
      stroke: ink,
      sw: 0.8,
    },
  ];
}

/** A block of rice under a topping. */
const rice: Shape = {
  t: "path",
  d: "M9 24 q0 -5 5 -5 h12 q5 0 5 5 q0 4 -5 4 h-12 q-5 0 -5 -4 Z",
  fill: LOOK.rice,
  stroke: ink,
  sw: 1.2,
  join: "round",
};

/** What sits on each kind's plate. */
function piece(kind: number): Shape[] {
  switch (kind) {
    case 0:
      return [
        rice,
        {
          t: "path",
          d: "M7 19 q2 -7 13 -7 q11 0 13 7 q-3 3 -13 3 q-10 0 -13 -3 Z",
          fill: "#f7925e",
          stroke: ink,
          sw: 1.3,
          join: "round",
        },
        {
          t: "path",
          d: "M12 14 q2 3 1 7 M18 12.5 q2 4 1 8.5 M24 12.5 q2 4 1 8.5 M29 14 q1 3 0 6",
          stroke: "#ffe3d3",
          sw: 1.3,
          cap: "round",
        },
      ];
    case 1:
      return [
        rice,
        {
          t: "path",
          d: "M7 19 q1 -7 13 -7 q12 0 13 7 q-3 3 -13 3 q-10 0 -13 -3 Z",
          fill: "#c9303f",
          stroke: ink,
          sw: 1.3,
          join: "round",
        },
        shine("M12 15 q5 -2 10 -1"),
      ];
    case 2:
      return [
        rice,
        {
          t: "rect",
          x: 8,
          y: 11,
          w: 24,
          h: 10,
          rx: 2.5,
          fill: "#f7d455",
          stroke: ink,
          sw: 1.3,
        },
        { t: "path", d: "M8 15 H32", stroke: "#e2b432", sw: 0.8 },
        {
          t: "rect",
          x: 17,
          y: 10,
          w: 6,
          h: 18,
          fill: LOOK.nori,
          stroke: ink,
          sw: 1,
        },
      ];
    case 3:
      return [
        {
          t: "circle",
          cx: 20,
          cy: 19,
          r: 10,
          fill: LOOK.nori,
          stroke: ink,
          sw: 1.3,
        },
        { t: "circle", cx: 20, cy: 19, r: 7.2, fill: LOOK.rice },
        {
          t: "circle",
          cx: 20,
          cy: 19,
          r: 3.6,
          fill: "#6fbf5a",
          stroke: "#3f8a35",
          sw: 0.8,
        },
        {
          t: "path",
          d: "M20 16.6 v4.8 M17.6 19 h4.8",
          stroke: "#d9f2c8",
          sw: 0.8,
        },
      ];
    case 4:
      return [
        rice,
        {
          t: "path",
          d: "M8 20 q0 -8 12 -8 q8 0 10 4 l4 -4 l1 7 l-6 2 q-4 3 -10 3 q-11 0 -11 -4 Z",
          fill: "#ffb08a",
          stroke: ink,
          sw: 1.3,
          join: "round",
        },
        {
          t: "path",
          d: "M13 13.5 v7 M18 12.5 v8.5 M23 13 v8",
          stroke: "#ff7a4f",
          sw: 1.6,
          cap: "round",
        },
        {
          t: "path",
          d: "M30 16 l4 -4 l1 7 Z",
          fill: "#e6553b",
          stroke: ink,
          sw: 1,
          join: "round",
        },
      ];
    default:
      return [
        {
          t: "rect",
          x: 10,
          y: 15,
          w: 20,
          h: 13,
          rx: 3,
          fill: LOOK.nori,
          stroke: ink,
          sw: 1.3,
        },
        {
          t: "ellipse",
          cx: 20,
          cy: 15,
          rx: 10,
          ry: 3.5,
          fill: LOOK.nori,
          stroke: ink,
          sw: 1.2,
        },
        ...[
          [14, 13],
          [18, 12],
          [22, 12],
          [26, 13],
          [16, 15.5],
          [20, 15],
          [24, 15.5],
          [20, 10.5],
        ].map(
          ([cx, cy]): Shape => ({
            t: "circle",
            cx: cx!,
            cy: cy!,
            r: 2.1,
            fill: "#ff7a2f",
            stroke: "#c24a12",
            sw: 0.6,
          }),
        ),
        shine("M13 12.4 h0.1 M21 11 h0.1"),
      ];
  }
}

/** A plate of a kind, its piece and all. */
export function plateShapes(kind: number, gold = false): Shape[] {
  return [...plate(kind, gold), ...piece(kind)];
}

/** A dab of wasabi on the plate's rim, or a gold sparkle over a gold plate. */
export function powerShapes(power: Power): Shape[] {
  if (power === "gold")
    return [
      {
        t: "path",
        d: "M33 3 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 l4 -1.6 Z",
        fill: "#fff6c7",
        stroke: LOOK.goldDark,
        sw: 1,
        join: "round",
      },
      {
        t: "path",
        d: "M6 30 l1 2.4 l2.4 1 l-2.4 1 l-1 2.4 l-1 -2.4 l-2.4 -1 l2.4 -1 Z",
        fill: "#fff6c7",
        stroke: LOOK.goldDark,
        sw: 0.8,
        join: "round",
      },
    ];
  return [
    {
      t: "path",
      d: "M26 30 q-1 -5 4 -6 q2 -4 5 -1 q4 1 2 5 q1 4 -4 4 q-5 1 -7 -2 Z",
      fill: LOOK.wasabi,
      stroke: ink,
      sw: 1.2,
      join: "round",
    },
    {
      t: "path",
      d: "M30 26.5 q2 -1 3 0.5",
      stroke: "#d6f2a6",
      sw: 1.2,
      cap: "round",
    },
  ];
}

/** Two chopsticks crossed over a pinned plate. */
export function pinShapes(): Shape[] {
  return [
    {
      t: "path",
      d: "M4 6 L36 34",
      stroke: LOOK.stickDark,
      sw: 4.6,
      cap: "round",
    },
    { t: "path", d: "M4 6 L36 34", stroke: LOOK.stick, sw: 2.8, cap: "round" },
    {
      t: "path",
      d: "M36 6 L4 34",
      stroke: LOOK.stickDark,
      sw: 4.6,
      cap: "round",
    },
    { t: "path", d: "M36 6 L4 34", stroke: LOOK.stick, sw: 2.8, cap: "round" },
    {
      t: "path",
      d: "M30 9 L34 6 M10 9 L6 6",
      stroke: LOOK.go,
      sw: 2.8,
      cap: "round",
    },
  ];
}

/** A tile: a plate with any power over it, and chopsticks if pinned. */
export function tileShapes(
  kind: number,
  power?: Power,
  pinned?: boolean,
): Shape[] {
  return [
    ...plateShapes(kind, power === "gold"),
    ...(power ? powerShapes(power) : []),
    ...(pinned ? pinShapes() : []),
  ];
}

/** The cell on the belt, with any soy spill in it. */
export function slotShapes(spill: number): Shape[] {
  // A spill stains the whole cell, so it shows round the plate sitting on it.
  const out: Shape[] = [
    {
      t: "rect",
      x: 0.5,
      y: 0.5,
      w: 39,
      h: 39,
      rx: 6,
      fill: spill >= 2 ? LOOK.soy : spill ? LOOK.soyLight : LOOK.slot,
    },
    {
      t: "path",
      d: "M4 36 H36",
      stroke: spill ? LOOK.soyDark : LOOK.slotDark,
      sw: 2,
      cap: "round",
    },
  ];
  if (spill > 0)
    out.push({
      t: "path",
      d:
        spill >= 2
          ? "M4 12 q-2 -8 8 -8 q6 -3 12 0 q10 -2 12 6 q4 8 -1 14 q3 9 -6 11 q-6 4 -13 1 q-10 2 -11 -7 q-5 -9 -1 -17 Z"
          : "M8 14 q-1 -6 6 -7 q6 -3 11 0 q8 0 8 7 q3 6 -1 11 q1 7 -7 8 q-6 3 -11 0 q-8 0 -7 -8 q-3 -6 1 -11 Z",
      fill: LOOK.soy,
      stroke: LOOK.soyDark,
      sw: 1.4,
      opacity: spill >= 2 ? 1 : 0.85,
      join: "round",
    });
  if (spill > 0)
    out.push(shine(spill >= 2 ? "M10 10 q4 -3 8 -2" : "M13 13 q3 -2 6 -1"));
  return out;
}

/** Scenery beside the map's path, on a 60 by 60 grid: a teapot, a soy dish, chopsticks, a lantern. */
export function decorShapes(i: number): Shape[] {
  switch ((i * 7) % 4) {
    case 0:
      return [
        {
          t: "ellipse",
          cx: 30,
          cy: 36,
          rx: 15,
          ry: 12,
          fill: "#7a9e8e",
          stroke: ink,
          sw: 2,
        },
        {
          t: "path",
          d: "M15 32 q-8 -4 -9 -10",
          stroke: ink,
          sw: 2.4,
          cap: "round",
        },
        {
          t: "path",
          d: "M20 24 q10 -12 20 0",
          stroke: ink,
          sw: 2.2,
          cap: "round",
        },
        {
          t: "rect",
          x: 26,
          y: 22,
          w: 8,
          h: 4,
          rx: 2,
          fill: "#5d7f70",
          stroke: ink,
          sw: 1.6,
        },
      ];
    case 1:
      return [
        {
          t: "ellipse",
          cx: 30,
          cy: 34,
          rx: 16,
          ry: 9,
          fill: LOOK.cream,
          stroke: ink,
          sw: 2,
        },
        { t: "ellipse", cx: 30, cy: 33, rx: 11, ry: 5.5, fill: LOOK.soy },
      ];
    case 2:
      return [
        {
          t: "path",
          d: "M12 46 L46 14",
          stroke: LOOK.stick,
          sw: 3.4,
          cap: "round",
        },
        {
          t: "path",
          d: "M18 48 L50 20",
          stroke: LOOK.stick,
          sw: 3.4,
          cap: "round",
        },
        {
          t: "rect",
          x: 10,
          y: 44,
          w: 14,
          h: 6,
          rx: 3,
          fill: LOOK.go,
          stroke: ink,
          sw: 1.6,
        },
      ];
    default:
      return [
        { t: "path", d: "M30 8 V14", stroke: ink, sw: 2 },
        {
          t: "ellipse",
          cx: 30,
          cy: 30,
          rx: 13,
          ry: 16,
          fill: LOOK.go,
          stroke: ink,
          sw: 2,
        },
        {
          t: "path",
          d: "M18 24 H42 M17 30 H43 M18 36 H42",
          stroke: "#c43c33",
          sw: 1.4,
        },
        { t: "rect", x: 24, y: 12, w: 12, h: 4, rx: 1.5, fill: ink },
        { t: "rect", x: 24, y: 44, w: 12, h: 4, rx: 1.5, fill: ink },
      ];
  }
}

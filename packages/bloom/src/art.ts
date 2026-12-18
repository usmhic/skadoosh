import type { Power, Soil } from "./game";

/**
 * Bloom's art as plain shapes, so the phone app (react-native-svg) and the web (SVG in the DOM)
 * draw exactly the same garden from one source. Every shape sits on a 40 by 40 grid.
 *
 * Flowers differ in shape as well as colour (a round poppy, a spiky sunflower, a star-shaped
 * cornflower, a tulip cup, a three-petal violet, a many-petalled daisy) so they can be told apart
 * without colour.
 */
export type Shape =
  | {
      t: "circle";
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
    }
  | {
      t: "ellipse";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
    }
  | {
      t: "rect";
      x: number;
      y: number;
      w: number;
      h: number;
      rx?: number;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
    }
  | {
      t: "path";
      d: string;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
      cap?: "round";
      join?: "round";
    };

export const LOOK = {
  fence: "#7a5536",
  fenceDark: "#5b3d25",
  lawn: "#a9cf7f",
  lawnDark: "#8fbd66",
  sky: "#f4efd8",
  ink: "#3a2a1c",
  dry: "#e8cfa0",
  dryDark: "#d6b47e",
  green: "#7cbf5a",
  greenDark: "#62a544",
  weed: "#3f5f2a",
  water: "#58a7d8",
  path: "#efdcb4",
  pathEdge: "#c9a66b",
  gold: "#f3b52c",
} as const;

export const PETALS = [
  "#e2503c",
  "#f3b52c",
  "#4f7fd6",
  "#ec7fb0",
  "#8b5bc9",
  "#fbfaf4",
] as const;

/** The flowers' names, for screen readers. */
export const FLOWER_NAMES = [
  "poppy",
  "sunflower",
  "cornflower",
  "tulip",
  "violet",
  "daisy",
] as const;

const ink = LOOK.ink;

function ring(n: number, r: number, cx = 20, cy = 20, turn = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + turn;
    return {
      x: cx + Math.cos(a) * r,
      y: cy + Math.sin(a) * r,
      deg: (a * 180) / Math.PI,
    };
  });
}

const round = (n: number) => Math.round(n * 100) / 100;

export function flowerShapes(kind: number): Shape[] {
  switch (kind) {
    case 0: // Poppy: five round red petals, dark heart.
      return [
        ...ring(5, 8, 20, 20, -Math.PI / 2).map(
          (p): Shape => ({
            t: "circle",
            cx: round(p.x),
            cy: round(p.y),
            r: 8,
            fill: PETALS[0],
            stroke: ink,
            sw: 1.5,
          }),
        ),
        { t: "circle", cx: 20, cy: 20, r: 5, fill: "#2b1d16" },
        { t: "circle", cx: 18.5, cy: 18.5, r: 1.4, fill: "#f5d36b" },
      ];
    case 1: // Sunflower: twelve pointed petals round a brown disc.
      return [
        ...ring(12, 0).map(
          (p): Shape => ({
            t: "path",
            d: "M20 20 L17 8 Q20 2 23 8 Z",
            fill: PETALS[1],
            stroke: ink,
            sw: 1.2,
            transform: `rotate(${round(p.deg + 90)} 20 20)`,
          }),
        ),
        {
          t: "circle",
          cx: 20,
          cy: 20,
          r: 7,
          fill: "#7a4a24",
          stroke: ink,
          sw: 1.5,
        },
        { t: "circle", cx: 18, cy: 18, r: 1.2, fill: "#a8703c" },
        { t: "circle", cx: 22, cy: 21, r: 1.2, fill: "#a8703c" },
      ];
    case 2: // Cornflower: a blue star of frilled points.
      return [
        ...ring(8, 0).map(
          (p): Shape => ({
            t: "path",
            d: "M20 20 L16 9 L18 10 L20 5 L22 10 L24 9 Z",
            fill: PETALS[2],
            stroke: ink,
            sw: 1.2,
            join: "round",
            transform: `rotate(${round(p.deg + 90)} 20 20)`,
          }),
        ),
        {
          t: "circle",
          cx: 20,
          cy: 20,
          r: 4.5,
          fill: "#2f4f9a",
          stroke: ink,
          sw: 1.2,
        },
      ];
    case 3: // Tulip: a pink cup on a short stem.
      return [
        {
          t: "path",
          d: "M20 34 L20 26",
          stroke: "#4d8a3a",
          sw: 3,
          cap: "round",
        },
        {
          t: "path",
          d: "M10 12 Q12 28 20 28 Q28 28 30 12 L25 17 L20 9 L15 17 Z",
          fill: PETALS[3],
          stroke: ink,
          sw: 1.6,
          join: "round",
        },
        { t: "path", d: "M20 9 L20 26", stroke: "#c75a8c", sw: 1.2 },
      ];
    case 4: // Violet: three oval petals, a yellow eye.
      return [
        ...ring(3, 7.5, 20, 21, -Math.PI / 2).map(
          (p): Shape => ({
            t: "ellipse",
            cx: round(p.x),
            cy: round(p.y),
            rx: 7.5,
            ry: 9,
            fill: PETALS[4],
            stroke: ink,
            sw: 1.5,
            transform: `rotate(${round(p.deg + 90)} ${round(p.x)} ${round(p.y)})`,
          }),
        ),
        {
          t: "circle",
          cx: 20,
          cy: 21,
          r: 3.5,
          fill: "#f6d24a",
          stroke: ink,
          sw: 1.2,
        },
      ];
    default: // Daisy: many thin white petals, a big yellow middle.
      return [
        ...ring(14, 0).map(
          (p): Shape => ({
            t: "ellipse",
            cx: 20,
            cy: 10,
            rx: 2.6,
            ry: 7.5,
            fill: PETALS[5],
            stroke: ink,
            sw: 1,
            transform: `rotate(${round(p.deg + 90)} 20 20)`,
          }),
        ),
        {
          t: "circle",
          cx: 20,
          cy: 20,
          r: 6,
          fill: "#f2c230",
          stroke: ink,
          sw: 1.5,
        },
      ];
  }
}

/** A sprinkler's spray, a bee, or a rain cloud. */
export function powerShapes(power: Power): Shape[] {
  if (power === "rain")
    return [
      {
        t: "path",
        d: "M10 24 Q6 24 6 20 Q6 15 12 15 Q13 9 20 9 Q27 9 28 15 Q34 15 34 20 Q34 24 30 24 Z",
        fill: "#eef4fa",
        stroke: ink,
        sw: 1.8,
        join: "round",
      },
      ...[13, 20, 27].map(
        (x): Shape => ({
          t: "path",
          d: `M${x} 28 q-2 4 0 6 q2 -2 0 -6`,
          fill: LOOK.water,
          stroke: ink,
          sw: 1,
        }),
      ),
    ];
  if (power === "bee")
    return [
      {
        t: "ellipse",
        cx: 14,
        cy: 12,
        rx: 5,
        ry: 4,
        fill: "#ffffff",
        opacity: 0.9,
        stroke: ink,
        sw: 1,
      },
      {
        t: "ellipse",
        cx: 26,
        cy: 12,
        rx: 5,
        ry: 4,
        fill: "#ffffff",
        opacity: 0.9,
        stroke: ink,
        sw: 1,
      },
      {
        t: "ellipse",
        cx: 20,
        cy: 22,
        rx: 10,
        ry: 8,
        fill: "#f6c431",
        stroke: ink,
        sw: 1.6,
      },
      { t: "path", d: "M17 15 L17 29 M23 15 L23 29", stroke: ink, sw: 3 },
      { t: "circle", cx: 10.5, cy: 21, r: 1.3, fill: ink },
    ];
  const turn = power === "row" ? "" : "rotate(90 20 20)";
  return [-1, 1].map(
    (side): Shape => ({
      t: "path",
      d: `M${20 + side * 9} 20 l${side * 8} -4 l0 8 Z`,
      fill: LOOK.water,
      stroke: ink,
      sw: 1.3,
      join: "round",
      transform: turn || undefined,
    }),
  );
}

/** A tile: its flower (a rain cloud has none), with any power over it. */
export function tileShapes(kind: number, power?: Power): Shape[] {
  return [
    ...(power === "rain" ? [] : flowerShapes(kind)),
    ...(power ? powerShapes(power) : []),
  ];
}

/** One cell's soil: sand when dry, grass when watered, spiky dark leaves for a weed. */
export function soilShapes(soil: Soil, seed: number): Shape[] {
  if (soil === "none") return [];
  const out: Shape[] = [
    {
      t: "rect",
      x: 0.5,
      y: 0.5,
      w: 39,
      h: 39,
      rx: 6,
      fill: soil === "green" ? LOOK.green : LOOK.dry,
    },
  ];
  if (soil === "green") {
    const flip = seed % 2 ? 1 : -1;
    out.push({
      t: "path",
      d: `M${8 + (seed % 5)} 32 l1 -4 M${26 - (seed % 4)} 12 l-1 -4 M30 30 l${flip} -3`,
      stroke: LOOK.greenDark,
      sw: 1.4,
      cap: "round",
    });
  } else {
    out.push({
      t: "path",
      d: `M${6 + (seed % 6)} 30 l5 -3 l3 3 M${24 + (seed % 5)} 10 l4 3`,
      stroke: LOOK.dryDark,
      sw: 1.2,
      cap: "round",
      fill: "none",
    });
  }
  if (soil === "weed")
    out.push({
      t: "path",
      d: "M4 38 L9 18 L13 34 L17 12 L21 34 L25 15 L28 34 L33 20 L36 38 Z",
      fill: LOOK.weed,
      stroke: "#1f3313",
      sw: 1,
      join: "round",
    });
  return out;
}

/** Scenery beside the map's path, on a 60 by 60 grid: a shrub, a pond, a watering can, flowers. */
export function decorShapes(i: number): Shape[] {
  switch ((i * 7) % 4) {
    case 0:
      return [
        { t: "circle", cx: 22, cy: 34, r: 14, fill: LOOK.greenDark },
        { t: "circle", cx: 38, cy: 30, r: 16, fill: LOOK.green },
        { t: "circle", cx: 34, cy: 24, r: 3, fill: PETALS[3] },
        { t: "circle", cx: 24, cy: 30, r: 3, fill: PETALS[5] },
      ];
    case 1:
      return [
        {
          t: "path",
          d: "M10 34 Q12 20 30 22 Q50 20 50 36 Q46 48 30 46 Q12 48 10 34Z",
          fill: LOOK.water,
          opacity: 0.85,
        },
        { t: "path", d: "M20 34 q6 -4 12 0", stroke: "#ffffff", sw: 2 },
      ];
    case 2:
      return [
        {
          t: "path",
          d: "M18 26 h20 v18 h-20z",
          fill: "#9aa8b5",
          stroke: LOOK.ink,
          sw: 2,
        },
        {
          t: "path",
          d: "M38 30 l12 -8",
          stroke: LOOK.ink,
          sw: 3,
          cap: "round",
        },
        { t: "path", d: "M18 30 q-8 4 0 10", stroke: LOOK.ink, sw: 2 },
      ];
    default:
      return [16, 30, 44].flatMap((x): Shape[] => [
        { t: "path", d: `M${x} 48 v-14`, stroke: LOOK.greenDark, sw: 2 },
        {
          t: "circle",
          cx: x,
          cy: 32,
          r: 5,
          fill: x === 30 ? PETALS[1] : PETALS[0],
          stroke: LOOK.ink,
          sw: 1,
        },
      ]);
  }
}

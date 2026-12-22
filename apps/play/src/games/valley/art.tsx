import type { Shape } from '@skaddosh/design';

/** Foggy Valley's colours: grey-blue mist, green slopes, red roofs and an orange jacket. */
export const LOOK = {
  mist: '#c6d3df',
  mistDark: '#b7c6d4',
  fog: '#eef2f6',
  hill: '#6f8f5a',
  hillDark: '#56744a',
  roof: '#c2553d',
  jacket: '#f08a24',
  ink: '#22303c',
  paper: '#fbfaf6',
  good: '#2f9e5f',
  bad: '#d9473a',
  path: '#eef1f4',
  pathEdge: '#a9b8c6',
  trail: '#7b5b3a',
} as const;

export const FONT = { fontFamily: '"Fraunces Variable", serif', fontWeight: 800 } as const;
export const BODY = { fontFamily: '"Geist Variable", sans-serif' } as const;

/** Pines, rocks and a cottage beside the map's path, on a 60 by 60 grid. */
export function decorShapes(i: number): Shape[] {
  const ink = LOOK.ink;
  switch (i % 3) {
    case 0:
      return [
        { t: 'path', d: 'M30 14 L42 40 L18 40 Z', fill: LOOK.hillDark, stroke: ink, sw: 1.5 },
        { t: 'rect', x: 28, y: 40, w: 4, h: 8, fill: '#7b5b3a', stroke: ink, sw: 1.2 },
      ];
    case 1:
      return [
        { t: 'ellipse', cx: 24, cy: 40, rx: 10, ry: 6, fill: '#a3a9ad', stroke: ink, sw: 1.5 },
        { t: 'ellipse', cx: 38, cy: 42, rx: 7, ry: 4, fill: '#b9bec1', stroke: ink, sw: 1.5 },
      ];
    default:
      return [
        { t: 'rect', x: 20, y: 30, w: 20, h: 14, fill: '#f3e9d8', stroke: ink, sw: 1.5 },
        { t: 'path', d: 'M17 31 L30 20 L43 31 Z', fill: LOOK.roof, stroke: ink, sw: 1.5 },
        { t: 'rect', x: 27, y: 36, w: 6, h: 8, fill: LOOK.jacket, stroke: ink, sw: 1 },
      ];
  }
}

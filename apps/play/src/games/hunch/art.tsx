import type { Shape } from '@skaddosh/design';

/** Hunch's colours: a sweet-shop counter, glass jars and red and blue beads. */
export const LOOK = {
  counter: '#f7efe4',
  counterDark: '#efe3d2',
  ink: '#2b2233',
  glass: '#e8f1f3',
  lid: '#8a6a4a',
  red: '#d9473a',
  blue: '#3b7fc4',
  paper: '#fffaf3',
  accent: '#a8445a',
  good: '#2f9e5f',
  path: '#fbf5ec',
  pathEdge: '#dcc6a8',
} as const;

export const FONT = { fontFamily: '"Fraunces Variable", serif', fontWeight: 800 } as const;
export const BODY = { fontFamily: '"Geist Variable", sans-serif' } as const;

/** Jars and scattered beads beside the map's path, on a 60 by 60 grid. */
export function decorShapes(i: number): Shape[] {
  const ink = LOOK.ink;
  if (i % 2 === 0)
    return [
      { t: 'rect', x: 20, y: 22, w: 20, h: 26, rx: 5, fill: LOOK.glass, stroke: ink, sw: 1.5 },
      { t: 'rect', x: 22, y: 18, w: 16, h: 5, rx: 1.5, fill: LOOK.lid, stroke: ink, sw: 1.2 },
      { t: 'circle', cx: 26, cy: 40, r: 2.6, fill: LOOK.red },
      { t: 'circle', cx: 33, cy: 42, r: 2.6, fill: LOOK.blue },
      { t: 'circle', cx: 30, cy: 34, r: 2.6, fill: LOOK.red },
    ];
  return [
    { t: 'circle', cx: 22, cy: 38, r: 3, fill: LOOK.red, stroke: ink, sw: 1 },
    { t: 'circle', cx: 32, cy: 42, r: 3, fill: LOOK.blue, stroke: ink, sw: 1 },
    { t: 'circle', cx: 40, cy: 36, r: 3, fill: LOOK.red, stroke: ink, sw: 1 },
  ];
}

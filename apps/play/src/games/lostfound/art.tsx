import type { Shape } from '@skaddosh/design';

/** Lost & Found's colours: a lost property office, cream floor, manila tags and a brass lamp. */
export const LOOK = {
  floor: '#f2ead8',
  floorDark: '#e9dfc8',
  grid: '#dccfb0',
  ink: '#23324a',
  tag: '#e8833a',
  tagDark: '#b8611f',
  lamp: '#f2c14e',
  manila: '#f6d99a',
  paper: '#fffaf0',
  good: '#2f9e5f',
  bad: '#d9473a',
  path: '#fbf3e2',
  pathEdge: '#d8c69c',
  arrow: '#3b7fc4',
} as const;

export const FONT = { fontFamily: '"Fraunces Variable", serif', fontWeight: 800 } as const;
export const BODY = { fontFamily: '"Geist Variable", sans-serif' } as const;

/** Shelves, boxes and tags beside the map's path, on a 60 by 60 grid. */
export function decorShapes(i: number): Shape[] {
  const ink = LOOK.ink;
  switch (i % 3) {
    case 0:
      return [
        { t: 'rect', x: 14, y: 22, w: 32, h: 26, rx: 2, fill: '#c9a46a', stroke: ink, sw: 1.5 },
        { t: 'rect', x: 14, y: 30, w: 32, h: 3, fill: ink, opacity: 0.25 },
        { t: 'rect', x: 26, y: 18, w: 8, h: 6, rx: 1, fill: LOOK.manila, stroke: ink, sw: 1.2 },
      ];
    case 1:
      return [
        { t: 'rect', x: 18, y: 18, w: 22, h: 14, rx: 3, fill: LOOK.manila, stroke: ink, sw: 1.5 },
        { t: 'circle', cx: 22, cy: 25, r: 2, fill: LOOK.floor, stroke: ink, sw: 1 },
        { t: 'rect', x: 24, y: 36, w: 18, h: 12, rx: 3, fill: LOOK.tag, stroke: ink, sw: 1.5 },
      ];
    default:
      return [
        { t: 'circle', cx: 30, cy: 30, r: 13, fill: LOOK.lamp, opacity: 0.45 },
        { t: 'circle', cx: 30, cy: 30, r: 5, fill: LOOK.lamp, stroke: ink, sw: 1.5 },
      ];
  }
}

import type { Shape } from '@skaddosh/design';
import { memo } from 'react';

/** Parrot School's colours: a classroom under the palms. */
export const LOOK = {
  sky: '#cfe9e4',
  skyDark: '#bfe0d9',
  leaf: '#2f7d5b',
  leafLight: '#4fa37a',
  red: '#e0483a',
  redDark: '#b8352a',
  beak: '#f3b52c',
  blue: '#3b7fc4',
  ink: '#1f2a2c',
  paper: '#fffaf0',
  card: '#fff',
  good: '#2f9e5f',
  close: '#e8a21a',
  bad: '#d9473a',
  path: '#f3ead2',
  pathEdge: '#d5c49a',
} as const;

export const FONT = { fontFamily: '"Fraunces Variable", serif', fontWeight: 800 } as const;
export const BODY = { fontFamily: '"Geist Variable", sans-serif' } as const;

/** Pip, facing right, beak open while it talks. */
export const Pip = memo(function Pip({
  talking = false,
  size = 72,
}: {
  talking?: boolean;
  size?: number;
}) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      {/* Tail */}
      <path
        d="M20 46 L10 62 L18 60 L24 50 Z"
        fill={LOOK.blue}
        stroke={LOOK.ink}
        strokeWidth={1.6}
      />
      {/* Body */}
      <ellipse
        cx={28}
        cy={36}
        rx={14}
        ry={17}
        fill={LOOK.red}
        stroke={LOOK.ink}
        strokeWidth={1.8}
      />
      {/* Wing */}
      <path
        d="M18 32 C14 42 18 52 28 54 C26 46 26 38 22 31 Z"
        fill={LOOK.leafLight}
        stroke={LOOK.ink}
        strokeWidth={1.6}
      />
      {/* Head */}
      <circle cx={36} cy={20} r={11} fill={LOOK.red} stroke={LOOK.ink} strokeWidth={1.8} />
      <circle cx={40} cy={17} r={4.2} fill="#fff" stroke={LOOK.ink} strokeWidth={1.2} />
      <circle cx={41} cy={17} r={2} fill={LOOK.ink} />
      {/* Beak: the lower half drops while Pip talks */}
      <path
        d="M45 18 C53 18 55 24 50 28 L45 24 Z"
        fill={LOOK.beak}
        stroke={LOOK.ink}
        strokeWidth={1.5}
      />
      <path
        d={talking ? 'M45 25 L50 30 L45 31 Z' : 'M45 24 L50 28 L45 27 Z'}
        fill="#d99a16"
        stroke={LOOK.ink}
        strokeWidth={1.3}
      />
      {/* Feet on the perch */}
      <path d="M24 53 v4 M32 53 v4" stroke={LOOK.ink} strokeWidth={2} strokeLinecap="round" />
      <rect x={8} y={57} width={44} height={4} rx={2} fill="#8a5a3b" />
    </svg>
  );
});

/** Palms, books and a seed tray beside the map's path, on a 60 by 60 grid. */
export function decorShapes(i: number): Shape[] {
  const ink = LOOK.ink;
  switch (i % 3) {
    case 0:
      return [
        { t: 'rect', x: 28, y: 28, w: 4, h: 26, fill: '#8a5a3b', stroke: ink, sw: 1.5 },
        { t: 'circle', cx: 21, cy: 26, r: 9, fill: LOOK.leaf, stroke: ink, sw: 1.5 },
        { t: 'circle', cx: 39, cy: 26, r: 9, fill: LOOK.leafLight, stroke: ink, sw: 1.5 },
        { t: 'circle', cx: 30, cy: 19, r: 9, fill: LOOK.leaf, stroke: ink, sw: 1.5 },
      ];
    case 1:
      return [
        { t: 'rect', x: 16, y: 38, w: 28, h: 8, rx: 2, fill: LOOK.blue, stroke: ink, sw: 1.5 },
        { t: 'rect', x: 18, y: 30, w: 24, h: 8, rx: 2, fill: LOOK.red, stroke: ink, sw: 1.5 },
        { t: 'rect', x: 20, y: 22, w: 20, h: 8, rx: 2, fill: LOOK.beak, stroke: ink, sw: 1.5 },
      ];
    default:
      return [
        { t: 'ellipse', cx: 30, cy: 40, rx: 16, ry: 6, fill: '#c98f55', stroke: ink, sw: 1.5 },
        { t: 'circle', cx: 24, cy: 37, r: 2.4, fill: LOOK.beak },
        { t: 'circle', cx: 31, cy: 36, r: 2.4, fill: LOOK.beak },
        { t: 'circle', cx: 37, cy: 38, r: 2.4, fill: LOOK.beak },
      ];
  }
}

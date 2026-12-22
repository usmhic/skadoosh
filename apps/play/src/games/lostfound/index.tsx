import { gameInfo } from '@skaddosh/play-core';
import '@fontsource-variable/fraunces';
import type { GameModule } from '../types';
import { LOOK } from './art';
import { LostFoundLevelPage } from './level-page';
import { LostFoundMapPage } from './map-page';

const LEVEL = /^\/lostfound\/(\d{1,2})$/;

/** Lost & Found has a map at /lostfound and one page per lesson at /lostfound/<n>. */
export const lostfoundGame: GameModule = {
  info: gameInfo('lostfound'),
  card: { background: LOOK.floor, Cover: LostFoundCover },
  page: (path) => {
    if (path === '/lostfound') return <LostFoundMapPage />;
    const m = LEVEL.exec(path);
    return m ? <LostFoundLevelPage key={m[1]} level={Number(m[1])} /> : null;
  },
  isRound: (path) => LEVEL.test(path),
};

/** The card: a floor map with things in clusters and the search lamp over one of them. */
function LostFoundCover() {
  const dots: Array<[number, number, string]> = [
    [22, 26, 'cat'],
    [36, 18, 'dog'],
    [72, 22, 'apple'],
    [84, 34, 'pear'],
    [24, 70, 'bus'],
    [76, 72, 'tea'],
  ];
  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={100} height={100} fill={LOOK.floor} />
      {[20, 40, 60, 80].map((v) => (
        <g key={v} stroke={LOOK.grid} strokeWidth={0.6}>
          <line x1={v} y1={0} x2={v} y2={100} />
          <line x1={0} y1={v} x2={100} y2={v} />
        </g>
      ))}
      <circle cx={78} cy={28} r={16} fill={LOOK.lamp} opacity={0.4} />
      {dots.map(([x, y, word]) => (
        <g key={word}>
          <circle cx={x} cy={y} r={3.2} fill={LOOK.tag} stroke={LOOK.ink} strokeWidth={1.2} />
          <text x={x} y={y + 9} textAnchor="middle" fontSize={7} fontWeight={700} fill={LOOK.ink}>
            {word}
          </text>
        </g>
      ))}
      <circle cx={78} cy={28} r={3} fill={LOOK.lamp} stroke={LOOK.ink} strokeWidth={1.4} />
    </svg>
  );
}

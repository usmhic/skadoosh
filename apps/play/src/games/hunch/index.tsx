import { gameInfo } from '@skaddosh/play-core';
import '@fontsource-variable/fraunces';
import type { GameModule } from '../types';
import { LOOK } from './art';
import { HunchLevelPage } from './level-page';
import { HunchMapPage } from './map-page';

const LEVEL = /^\/hunch\/(\d{1,2})$/;

/** Hunch has a map at /hunch and one page per lesson at /hunch/<n>. */
export const hunchGame: GameModule = {
  info: gameInfo('hunch'),
  card: { background: LOOK.counter, Cover: HunchCover },
  page: (path) => {
    if (path === '/hunch') return <HunchMapPage />;
    const m = LEVEL.exec(path);
    return m ? <HunchLevelPage key={m[1]} level={Number(m[1])} /> : null;
  },
  isRound: (path) => LEVEL.test(path),
};

/** The card: two jars, a red bead on the counter and a question mark. */
function HunchCover() {
  const jar = (x: number, lid: string, beads: string[]) => (
    <g transform={`translate(${x} 22)`}>
      <rect
        x={0}
        y={6}
        width={26}
        height={36}
        rx={7}
        fill={LOOK.glass}
        stroke={LOOK.ink}
        strokeWidth={1.4}
      />
      <rect
        x={3}
        y={0}
        width={20}
        height={7}
        rx={2}
        fill={lid}
        stroke={LOOK.ink}
        strokeWidth={1.2}
      />
      {beads.map((c, i) => (
        <circle key={i} cx={7 + (i % 3) * 6} cy={34 - Math.floor(i / 3) * 6} r={2.6} fill={c} />
      ))}
    </g>
  );
  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={100} height={100} fill={LOOK.counter} />
      {jar(14, LOOK.red, [LOOK.red, LOOK.red, LOOK.blue, LOOK.red, LOOK.red, LOOK.red])}
      {jar(58, LOOK.blue, [LOOK.blue, LOOK.red, LOOK.blue, LOOK.blue, LOOK.blue, LOOK.blue])}
      <circle cx={50} cy={80} r={4} fill={LOOK.red} stroke={LOOK.ink} strokeWidth={1.2} />
      <text x={50} y={20} textAnchor="middle" fontSize={16} fontWeight={800} fill={LOOK.accent}>
        ?
      </text>
    </svg>
  );
}

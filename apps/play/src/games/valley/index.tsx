import { gameInfo } from '@skaddosh/play-core';
import '@fontsource-variable/fraunces';
import type { GameModule } from '../types';
import { LOOK } from './art';
import { ValleyLevelPage } from './level-page';
import { ValleyMapPage } from './map-page';

const LEVEL = /^\/valley\/(\d{1,2})$/;

/** Foggy Valley has a map at /valley and one page per lesson at /valley/<n>. */
export const valleyGame: GameModule = {
  info: gameInfo('valley'),
  card: { background: LOOK.mist, Cover: ValleyCover },
  page: (path) => {
    if (path === '/valley') return <ValleyMapPage />;
    const m = LEVEL.exec(path);
    return m ? <ValleyLevelPage key={m[1]} level={Number(m[1])} /> : null;
  },
  isRound: (path) => LEVEL.test(path),
};

/** The card: a misty valley, footprints zigzagging down to the village. */
function ValleyCover() {
  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={100} height={100} fill={LOOK.mist} />
      <path d="M0 30 C30 40 40 80 60 82 C78 84 88 50 100 40 V100 H0 Z" fill={LOOK.hill} />
      <path
        d="M0 30 C30 40 40 80 60 82 C78 84 88 50 100 40"
        fill="none"
        stroke={LOOK.ink}
        strokeWidth={1.4}
      />
      {[
        [14, 34],
        [34, 52],
        [24, 44],
        [48, 74],
        [70, 76],
        [56, 80],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.6} fill={LOOK.trail} />
      ))}
      <rect x={56} y={74} width={8} height={6} fill="#f3e9d8" stroke={LOOK.ink} strokeWidth={0.8} />
      <path
        d="M54.5 74.5 L60 70 L65.5 74.5 Z"
        fill={LOOK.roof}
        stroke={LOOK.ink}
        strokeWidth={0.8}
      />
      <rect width={100} height={100} fill={LOOK.fog} opacity={0.35} />
      <circle cx={14} cy={30} r={3} fill={LOOK.jacket} stroke={LOOK.ink} strokeWidth={1} />
    </svg>
  );
}

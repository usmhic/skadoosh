import { gameInfo } from '@skaddosh/play-core';
import '@fontsource-variable/fraunces';
import type { GameModule } from '../types';
import { LOOK, Pip } from './art';
import { ParrotLevelPage } from './level-page';
import { ParrotMapPage } from './map-page';

const LEVEL = /^\/parrot\/(\d{1,2})$/;

/** Parrot School has a map at /parrot and one page per lesson at /parrot/<n>. */
export const parrotGame: GameModule = {
  info: gameInfo('parrot'),
  card: { background: LOOK.sky, Cover: ParrotCover },
  page: (path) => {
    if (path === '/parrot') return <ParrotMapPage />;
    const m = LEVEL.exec(path);
    return m ? <ParrotLevelPage key={m[1]} level={Number(m[1])} /> : null;
  },
  isRound: (path) => LEVEL.test(path),
};

/** The card: Pip on its perch, saying a line made of word cards. */
function ParrotCover() {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center gap-1"
      style={{ background: LOOK.sky }}
    >
      <div className="translate-y-3">
        <Pip talking size={86} />
      </div>
      <div
        className="-translate-y-5 rounded-2xl border-2 bg-white px-2.5 py-1.5"
        style={{ borderColor: LOOK.ink }}
      >
        <div className="flex gap-1">
          {['pip', 'wants', 'a', 'nap'].map((w, i) => (
            <span
              key={w}
              className="rounded-md px-1.5 py-0.5 text-xs font-bold text-white"
              style={{ background: i === 3 ? LOOK.red : LOOK.leaf }}
            >
              {w}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

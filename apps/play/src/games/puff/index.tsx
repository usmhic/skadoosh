import { gameInfo } from '@skaddosh/play-core';
import { INK } from '../shared/cover-kit';
import { QuickPage, type QuickGame } from '../shared/quick-page';
import { onePageGame } from '../types';
import { COLOURS, DUSK, PuffRunner, RING } from './runner';

const GAME: QuickGame = {
  id: 'puff',
  label: 'Puff',
  title: (
    <>
      Puff<span style={{ color: RING }}>!</span>
    </>
  ),
  background: DUSK,
  mood: 'arcade',
  accent: RING,
  maxLives: 3,
  legend: [
    {
      label: 'Hold to blow it up',
      icon: <span className="size-5 rounded-full" style={{ background: COLOURS[0] }} />,
    },
    {
      label: 'Let go in the gold ring',
      icon: (
        <span
          className="size-6 rounded-full border-[3px] border-dashed"
          style={{ borderColor: RING }}
        />
      ),
    },
    {
      label: 'Too big and it pops',
      icon: <span className="text-lg font-extrabold leading-none">Pop!</span>,
    },
  ],
  makeRunner: (canvas, options) => new PuffRunner(canvas, options),
};

function PuffPage() {
  return <QuickPage game={GAME} />;
}

export const puffGame = onePageGame(
  gameInfo('puff'),
  { background: DUSK, Cover: PuffCover },
  PuffPage,
);

/** The card: a balloon swelling inside its gold ring, and a tied one floating away. */
function PuffCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <circle cx={46} cy={40} r={26} fill="none" stroke={RING} strokeWidth={5} opacity={0.35} />
      <circle
        cx={46}
        cy={40}
        r={28.5}
        fill="none"
        stroke={RING}
        strokeWidth={1.2}
        strokeDasharray="3 2"
      />
      <g className="origin-[46px_40px] transition-transform duration-500 group-hover:scale-110">
        <ellipse cx={46} cy={40} rx={20} ry={21} fill={COLOURS[0]} stroke={INK} strokeWidth={1.4} />
        <path d="M46 61 l-2 3 h4 z" fill={COLOURS[0]} stroke={INK} strokeWidth={1} />
        <ellipse
          cx={38}
          cy={31}
          rx={3}
          ry={5}
          transform="rotate(-30 38 31)"
          fill="#fff"
          opacity={0.5}
        />
      </g>
      <g>
        <ellipse cx={84} cy={16} rx={7} ry={8} fill={COLOURS[1]} stroke={INK} strokeWidth={1.2} />
        <path d="M84 24 q2 6 -1 12" fill="none" stroke={INK} strokeWidth={0.8} />
      </g>
    </svg>
  );
}

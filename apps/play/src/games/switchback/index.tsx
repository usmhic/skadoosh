import { gameInfo } from '@skaddosh/play-core';
import { INK } from '../shared/cover-kit';
import { QuickPage, type QuickGame } from '../shared/quick-page';
import { onePageGame } from '../types';
import { BALL, GEM, NIGHT, SwitchbackRunner, WALL } from './runner';

const GAME: QuickGame = {
  id: 'switchback',
  label: 'Switchback',
  title: (
    <>
      Switch<span style={{ color: BALL }}>back</span>
    </>
  ),
  background: NIGHT,
  mood: 'arcade',
  accent: BALL,
  legend: [
    {
      label: 'Tap to switch lanes',
      icon: <span className="size-5 rounded-full" style={{ background: BALL }} />,
    },
    {
      label: 'Miss the walls',
      icon: <span className="h-2.5 w-8 rounded-sm" style={{ background: WALL }} />,
    },
    {
      label: 'Grab the gems',
      icon: <span className="size-4 rotate-45 rounded-[2px]" style={{ background: GEM }} />,
    },
  ],
  makeRunner: (canvas, options) => new SwitchbackRunner(canvas, options),
};

function SwitchbackPage() {
  return <QuickPage game={GAME} />;
}

export const switchbackGame = onePageGame(
  gameInfo('switchback'),
  { background: NIGHT, Cover: SwitchbackCover },
  SwitchbackPage,
);

/** The card: two lanes running up into the dark, a wall in one and the ball hopping across. */
function SwitchbackCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <path d="M36 0 H64 L78 80 H22 Z" fill="#2a1d5c" stroke={INK} strokeWidth={1.2} />
      <path d="M50 4 V14 M50 24 V36 M50 48 V62 M50 72 V80" stroke="#6a57c2" strokeWidth={1.6} />
      <rect x={52} y={20} width={13} height={4} rx={1} fill={WALL} stroke={INK} strokeWidth={1} />
      <rect x={30} y={40} width={16} height={5} rx={1} fill={WALL} stroke={INK} strokeWidth={1} />
      <rect
        x={37}
        y={23}
        width={5}
        height={5}
        transform="rotate(45 39.5 25.5)"
        fill={GEM}
        stroke={INK}
        strokeWidth={1}
      />
      <g className="transition-transform duration-300 group-hover:-translate-x-4">
        <path
          d="M46 66 Q54 56 60 62"
          fill="none"
          stroke={BALL}
          strokeWidth={1.2}
          strokeDasharray="2 2"
        />
        <circle cx={60} cy={64} r={6} fill={BALL} stroke={INK} strokeWidth={1.2} />
        <circle cx={58} cy={62} r={1.6} fill="#fff" />
      </g>
    </svg>
  );
}

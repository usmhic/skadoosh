import { gameInfo } from '@skaddosh/play-core';
import { INK } from '../shared/cover-kit';
import { QuickPage, type QuickGame } from '../shared/quick-page';
import { onePageGame } from '../types';
import { BALL, GEM, NIGHT, SwitchbackRunner, WALL } from './runner';

const GAME: QuickGame = {
  id: 'switchback',
  label: 'Switchback',
  title: 'Switchback',
  titleColours: ['#fff6a8', '#ff5ce1'],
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

/** The card: a neon road running to a striped sun, a wall ahead and the ball hopping across. */
function SwitchbackCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={100} height={30} fill="#4a1370" />
      <path d="M34 30 A16 16 0 0 1 66 30 Z" fill="#ff8a5c" stroke={INK} strokeWidth={1} />
      <path d="M36 24 H64 M35 27 H65" stroke="#4a1370" strokeWidth={1.2} />
      <path
        d="M0 30 L14 22 L24 27 L34 21 L40 30 M60 30 L70 20 L82 27 L92 22 L100 28 V30 Z"
        fill="#2a0b4a"
      />
      <rect y={30} width={100} height={50} fill="#12062a" />
      <path d="M0 40 H100 M0 52 H100 M0 68 H100" stroke="#ff3df0" strokeWidth={0.6} opacity={0.6} />
      <path d="M50 30 L6 80 H94 Z" fill="#1b0b3d" stroke="#ff5ce1" strokeWidth={1.4} />
      <path d="M50 36 V40 M50 46 V52 M50 60 V70" stroke="#ff5ce1" strokeWidth={1.2} />
      <rect x={51} y={40} width={12} height={5} fill={WALL} stroke={INK} strokeWidth={0.8} />
      <rect x={51} y={40} width={12} height={1.5} fill="#ffb0c4" />
      <path d="M38 50 l3 -3 l3 3 l-3 3 z" fill={GEM} stroke={INK} strokeWidth={0.8} />
      <g className="transition-transform duration-300 group-hover:-translate-x-4">
        <ellipse cx={62} cy={76} rx={6} ry={1.6} fill="#000" opacity={0.4} />
        <path
          d="M44 72 Q53 58 62 66"
          fill="none"
          stroke={BALL}
          strokeWidth={1.2}
          strokeDasharray="2 2"
        />
        <circle cx={62} cy={67} r={6.5} fill={BALL} stroke={INK} strokeWidth={1.2} />
        <circle cx={59.5} cy={64.5} r={1.8} fill="#fff" />
      </g>
    </svg>
  );
}

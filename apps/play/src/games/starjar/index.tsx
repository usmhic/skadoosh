import { gameInfo } from '@skaddosh/play-core';
import { INK } from '../shared/cover-kit';
import { QuickPage, type QuickGame } from '../shared/quick-page';
import { onePageGame } from '../types';
import { GOLD, SKY, STAR, StarJarRunner } from './runner';

const starPoints = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * rr).toFixed(2)},${(y + Math.sin(a) * rr).toFixed(2)}`;
  }).join(' ');

const GAME: QuickGame = {
  id: 'starjar',
  label: 'Star Jar',
  title: (
    <>
      Star <span style={{ color: STAR }}>Jar</span>
    </>
  ),
  background: SKY,
  mood: 'arcade',
  accent: STAR,
  maxLives: 3,
  legend: [
    {
      label: 'Slide to catch stars',
      icon: (
        <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">
          <polygon points={starPoints(10, 10, 9)} fill={STAR} />
        </svg>
      ),
    },
    {
      label: 'Dodge the rocks',
      icon: <span className="size-5 rounded-[40%] bg-[#8a8f9c]" />,
    },
    {
      label: 'Gold mends the jar',
      icon: (
        <svg viewBox="0 0 20 20" className="size-6" aria-hidden="true">
          <polygon points={starPoints(10, 10, 9)} fill={GOLD} />
        </svg>
      ),
    },
  ],
  makeRunner: (canvas, options) => new StarJarRunner(canvas, options),
};

function StarJarPage() {
  return <QuickPage game={GAME} />;
}

export const starjarGame = onePageGame(
  gameInfo('starjar'),
  { background: SKY, Cover: StarJarCover },
  StarJarPage,
);

/** The card: stars dropping towards a glowing jar on a dark hill, and one rock among them. */
function StarJarCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {[
        [14, 10, 1],
        [82, 14, 1],
        [30, 30, 0.8],
        [90, 40, 0.7],
        [8, 46, 0.7],
      ].map(([x, y, s]) => (
        <circle key={`${x}`} cx={x} cy={y} r={s} fill="#fff" opacity={0.7} />
      ))}
      <path d="M0 70 Q50 60 100 70 V80 H0 Z" fill="#070d1f" stroke={INK} strokeWidth={1.2} />
      <polygon points={starPoints(44, 16, 6)} fill={STAR} stroke={INK} strokeWidth={1} />
      <polygon points={starPoints(64, 30, 5)} fill={GOLD} stroke={INK} strokeWidth={1} />
      <path
        d="M22 20 l5 -2 l4 3 l-1 5 l-5 2 l-4 -3 z"
        fill="#8a8f9c"
        stroke={INK}
        strokeWidth={1}
      />
      <g className="transition-transform duration-300 group-hover:translate-x-3">
        <path
          d="M40 48 L41 66 Q50 69 59 66 L60 48"
          fill="#ffe06655"
          stroke={INK}
          strokeWidth={1.4}
        />
        <path
          d="M41 60 Q50 63 59 60 L59 66 Q50 69 41 66 Z"
          fill={STAR}
          stroke={INK}
          strokeWidth={1}
        />
        <rect
          x={38}
          y={46}
          width={24}
          height={3}
          rx={1.2}
          fill="#bfe6ff"
          stroke={INK}
          strokeWidth={1}
        />
      </g>
    </svg>
  );
}

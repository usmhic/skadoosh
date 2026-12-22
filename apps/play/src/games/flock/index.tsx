import { gameInfo } from "@skaddosh/play-core";
import "@fontsource/sniglet/400.css";
import "@fontsource/sniglet/800.css";
import type { GameModule } from "../types";
import { LOOK, SheepMark } from "./art";
import { FlockLevelPage } from "./level-page";
import { FlockMapPage } from "./map-page";

const LEVEL = /^\/flock\/(\d{1,2})$/;

/** Night Flock has a map at /flock and one page per meadow at /flock/<n>. */
export const flockGame: GameModule = {
  info: gameInfo("flock"),
  card: { background: LOOK.grass, Cover: FlockCover },
  page: (path) => {
    if (path === "/flock") return <FlockMapPage />;
    const m = LEVEL.exec(path);
    return m ? <FlockLevelPage key={m[1]} level={Number(m[1])} /> : null;
  },
  isRound: (path) => LEVEL.test(path),
};

/** The card: a meadow half in night, with a fence between white and dark sheep. */
function FlockCover() {
  const sheep: Array<[number, number, 0 | 1]> = [
    [18, 22, 0],
    [34, 14, 0],
    [52, 26, 0],
    [24, 40, 0],
    [70, 20, 0],
    [60, 64, 1],
    [84, 52, 1],
    [42, 72, 1],
    [78, 80, 1],
    [22, 70, 1],
  ];
  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={100} height={100} fill={LOOK.grass} />
      <path d="M0 62 L100 30 V100 H0 Z" fill={LOOK.night} opacity={0.88} />
      <circle cx={86} cy={14} r={6} fill={LOOK.paper} opacity={0.9} />
      <path
        d="M0 62 L38 50 L62 44 L100 30"
        fill="none"
        stroke={LOOK.ink}
        strokeWidth={2.6}
        strokeLinejoin="round"
      />
      <path
        d="M0 62 L38 50 L62 44 L100 30"
        fill="none"
        stroke={LOOK.woodLight}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      {[
        [38, 50],
        [62, 44],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={3}
          fill={LOOK.wood}
          stroke={LOOK.ink}
          strokeWidth={1}
        />
      ))}
      {sheep.map(([x, y, w]) => (
        <SheepMark key={`${x}-${y}`} at={{ x, y }} wool={w} scale={1.7} />
      ))}
    </svg>
  );
}

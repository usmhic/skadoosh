import {
  decorShapes,
  LEVEL_COUNT,
  LOOK,
  slotShapes,
  tileShapes,
  type Power,
} from "@skaddosh/fizz";
import { gameInfo } from "@skaddosh/play-core";
import "@fontsource/sniglet/400.css";
import "@fontsource/sniglet/800.css";
import { LevelMap, type MapLook } from "../shared/level-map";
import { Shapes } from "../shared/shapes";
import type { GameModule } from "../types";
import { FizzLevelPage } from "./level-page";

const LEVEL = /^\/fizz\/(\d{1,2})$/;

const MAP: MapLook = {
  ground: LOOK.wall,
  path: LOOK.path,
  pathEdge: LOOK.pathEdge,
  done: "#9fd77a",
  next: LOOK.gold,
  locked: "#dcd6c6",
  ink: LOOK.ink,
  font: "Sniglet",
  decor: decorShapes,
};

/** Fizz has a map at /fizz and one page per level at /fizz/<n>. */
export const fizzGame: GameModule = {
  info: gameInfo("fizz"),
  card: { background: LOOK.wall, Cover: FizzCover },
  page: (path) => {
    if (path === "/fizz")
      return (
        <LevelMap gameId="fizz" title="Fizz" levels={LEVEL_COUNT} look={MAP} />
      );
    const m = LEVEL.exec(path);
    return m ? <FizzLevelPage key={m[1]} level={Number(m[1])} /> : null;
  },
  isRound: (path) => LEVEL.test(path),
};

/** The gallery card: a crate of bottles with a cork about to pop. */
function FizzCover() {
  const kinds = [0, 1, 1, 3, 2, 0, 1, 3, 2, 2, 4, 0, 3, 2, 5];
  const powers: Record<number, Power> = { 6: "cork", 12: "fountain" };
  return (
    <svg
      viewBox="0 0 160 100"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={160} height={100} fill={LOOK.wall} />
      <rect x={22} y={14} width={116} height={74} rx={8} fill={LOOK.shelf} />
      {kinds.map((k, i) => {
        const c = i % 5;
        const r = Math.floor(i / 5);
        return (
          <g
            key={i}
            transform={`translate(${27 + c * 21.5} ${19 + r * 21.5}) scale(0.52)`}
          >
            <Shapes shapes={slotShapes(r === 2 && c < 3 ? 1 : 0)} />
            <Shapes shapes={tileShapes(k, powers[i])} />
          </g>
        );
      })}
    </svg>
  );
}

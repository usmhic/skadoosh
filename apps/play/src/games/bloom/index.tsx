import { LOOK, soilShapes, tileShapes } from "@skaddosh/bloom";
import { gameInfo } from "@skaddosh/play-core";
import "@fontsource/sniglet/400.css";
import "@fontsource/sniglet/800.css";
import type { GameModule } from "../types";
import { BloomLevelPage } from "./level-page";
import { BloomMapPage } from "./map-page";
import { Shapes } from "../shared/shapes";

const LEVEL = /^\/bloom\/(\d{1,2})$/;

/** Bloom has a map at /bloom and one page per level at /bloom/<n>. */
export const bloomGame: GameModule = {
  info: gameInfo("bloom"),
  card: { background: LOOK.lawn, Cover: BloomCover },
  page: (path) => {
    if (path === "/bloom") return <BloomMapPage />;
    const m = LEVEL.exec(path);
    return m ? <BloomLevelPage key={m[1]} level={Number(m[1])} /> : null;
  },
  isRound: (path) => LEVEL.test(path),
};

function BloomCover() {
  const kinds = [0, 1, 2, 3, 4, 5, 1, 3, 0, 2, 4, 5, 3, 0, 1];
  return (
    <svg
      viewBox="0 0 160 100"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width={160} height={100} fill={LOOK.lawn} />
      <rect x={22} y={14} width={116} height={74} rx={8} fill={LOOK.fence} />
      {kinds.map((k, i) => {
        const c = i % 5;
        const r = Math.floor(i / 5);
        return (
          <g
            key={i}
            transform={`translate(${27 + c * 21.5} ${19 + r * 21.5}) scale(0.52)`}
          >
            <Shapes shapes={soilShapes(c + r < 4 ? "green" : "dry", i * 7)} />
            <Shapes
              shapes={tileShapes(
                k,
                i === 7 ? "row" : i === 11 ? "bee" : undefined,
              )}
            />
          </g>
        );
      })}
    </svg>
  );
}

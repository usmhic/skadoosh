import type { Shape } from "@skaddosh/design";
import { levelStars, totalStars, unlockedLevel } from "@skaddosh/play-core";
import { ArrowLeftIcon, LockIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { StarRow } from "../../components/kudos";
import { usePlay } from "../../lib/play-store";
import { href } from "../../lib/router";
import { sound } from "../../lib/sound";
import { Shapes } from "./shapes";

const W = 400;
const STEP = 100;

/** A level game's colours and scenery for its map. */
export interface MapLook {
  ground: string;
  path: string;
  pathEdge: string;
  done: string;
  next: string;
  locked: string;
  ink: string;
  font: string;
  /** Scenery beside the path, on a 60 by 60 grid. */
  decor: (i: number) => Shape[];
}

/**
 * A level game's map: a path winding up the page, level 1 at the bottom, each level a stone
 * with its stars and the next one to play breathing. Opens at the level you're on.
 */
export function LevelMap({
  gameId,
  title,
  levels,
  look,
}: {
  gameId: string;
  title: string;
  levels: number;
  look: MapLook;
}) {
  const { state } = usePlay();
  const open = Math.min(levels, unlockedLevel(state, gameId));
  const height = levels * STEP + 140;
  const spots = Array.from({ length: levels }, (_, i) => ({
    x: W / 2 + Math.sin(i * 0.95) * 110,
    y: height - 90 - i * STEP,
  }));
  let d = `M ${spots[0]!.x} ${spots[0]!.y + 60} L ${spots[0]!.x} ${spots[0]!.y}`;
  for (let i = 1; i < spots.length; i++) {
    const a = spots[i - 1]!;
    const b = spots[i]!;
    const mid = (a.y + b.y) / 2;
    d += ` C ${a.x} ${mid} ${b.x} ${mid} ${b.x} ${b.y}`;
  }
  const current = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "center" });
  }, []);
  const shadow = { ["--map-ink" as string]: look.ink };

  return (
    <div
      className="min-h-[calc(100dvh-var(--header-h))]"
      style={{ background: look.ground, color: look.ink }}
    >
      <div className="sticky top-[var(--header-h)] z-10 flex items-center justify-between gap-2 px-4 py-3">
        <a
          href={href("/")}
          aria-label="All games"
          className="grid size-11 place-items-center rounded-full bg-white/85 backdrop-blur"
        >
          <ArrowLeftIcon className="size-5" />
        </a>
        <h1
          className="rounded-full border-2 bg-white/90 px-4 py-1 text-xl"
          style={{ fontFamily: look.font, borderColor: look.ink }}
        >
          {title}
        </h1>
        <span
          className="flex items-center gap-1.5 rounded-full border-2 bg-white/90 px-3 py-1 tabular-nums"
          style={{
            fontFamily: look.font,
            fontWeight: 800,
            borderColor: look.ink,
          }}
        >
          <StarRow stars={1} size="size-4" />
          {totalStars(state, gameId)}/{levels * 3}
        </span>
      </div>
      <div
        className="relative mx-auto -mt-16 w-full max-w-[420px]"
        style={{ aspectRatio: `${W} / ${height}` }}
      >
        <svg
          viewBox={`0 0 ${W} ${height}`}
          className="absolute inset-0 size-full"
          aria-hidden="true"
        >
          <path
            d={d}
            stroke={look.pathEdge}
            strokeWidth={34}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={d}
            stroke={look.path}
            strokeWidth={26}
            fill="none"
            strokeLinecap="round"
          />
          <path
            d={d}
            stroke={look.pathEdge}
            strokeWidth={3}
            strokeDasharray="2 14"
            fill="none"
            strokeLinecap="round"
            opacity={0.5}
          />
          {spots.map((s, i) => (
            <g
              key={i}
              transform={`translate(${s.x + (Math.sin(i * 0.95) > 0 ? -150 : 150) - 30} ${s.y - 30})`}
            >
              <Shapes shapes={look.decor(i)} />
            </g>
          ))}
        </svg>
        <ol>
          {spots.map((s, i) => {
            const level = i + 1;
            const stars = levelStars(state, gameId, level);
            const locked = level > open;
            const next = level === open;
            const disc = locked ? look.locked : next ? look.next : look.done;
            const style = {
              left: `${(s.x / W) * 100}%`,
              top: `${(s.y / height) * 100}%`,
            };
            return (
              <li
                key={level}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={style}
              >
                {locked ? (
                  <span
                    className="grid size-14 place-items-center rounded-full border-[3px] shadow-[0_5px_0_var(--map-ink)]"
                    style={{
                      background: disc,
                      borderColor: look.ink,
                      ...shadow,
                    }}
                    aria-label={`Level ${level}, locked`}
                  >
                    <LockIcon className="size-5" />
                  </span>
                ) : (
                  <a
                    ref={next ? current : undefined}
                    href={href(`/${gameId}/${level}`)}
                    onClick={() => sound.play("tap")}
                    aria-label={`Level ${level}, ${stars} stars`}
                    className={`grid size-14 place-items-center rounded-full border-[3px] text-2xl shadow-[0_5px_0_var(--map-ink)] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_var(--map-ink)] ${next ? "animate-[tile-pulse_1.3s_ease-in-out_infinite]" : ""}`}
                    style={{
                      background: disc,
                      borderColor: look.ink,
                      fontFamily: look.font,
                      fontWeight: 800,
                      ...shadow,
                    }}
                  >
                    {level}
                  </a>
                )}
                {!locked && !next ? (
                  <span className="mt-1 rounded-full bg-white/85 px-1">
                    <StarRow stars={stars} size="size-3.5" />
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

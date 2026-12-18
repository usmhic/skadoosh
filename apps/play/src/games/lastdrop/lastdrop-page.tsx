import { DROP, starsForRound, type DropState } from "@skaddosh/lastdrop";
import { badgeKey, gameOf, type RunAward } from "@skaddosh/play-core";
import { useEffect, useRef, useState } from "react";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import {
  ArcadeFrame,
  Legend,
  Overlay,
  PlayButton,
  RunResult,
  useStartKeys,
} from "../shared/arcade-shell";
import { CYAN, DropRunner, NEON, NIGHT, PINK, type Hud } from "./runner";

export const LASTDROP_ID = "lastdrop";

interface Result {
  game: DropState;
  award: RunAward;
}

const EMPTY_HUD: Hud = {
  score: 0,
  round: 1,
  drink: 0,
  misses: 0,
  combo: 0,
  liquid: "orange juice",
};

/** The feats a finished run earned, as badge keys. */
export function featsOf(game: DropState): string[] {
  const feats: string[] = [];
  if (game.bestCombo >= 5) feats.push("steady-hand");
  if (game.cleared.some((c) => c.misses === 0 && c.round >= 3))
    feats.push("clean-round");
  if (game.cleared.some((c) => c.round >= 6)) feats.push("closing-time");
  return feats.map((id) => badgeKey(id, LASTDROP_ID));
}

export function LastDropPage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<DropRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, LASTDROP_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new DropRunner(canvas, {
      onHud: setHud,
      onOver: (game) => {
        const award = finishRef.current({
          gameId: LASTDROP_ID,
          score: game.score,
          galaxy: game.round,
          stageName: "Rounds",
          clears: game.cleared.map((c) => ({
            id: `round-${c.round}`,
            stars: starsForRound(c.misses),
          })),
          feats: featsOf(game),
        });
        setResult({ game, award });
        setPhase("over");
      },
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    runnerRef.current = runner;
    return () => runner.destroy();
  }, []);

  const start = () => {
    runnerRef.current?.start();
    setResult(null);
    setHud(EMPTY_HUD);
    setPhase("play");
    buzz(8);
  };
  useStartKeys(phase !== "play", start);

  const cleared = result?.game.cleared ?? [];
  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="lounge"
      label="Last Drop"
      background={NIGHT}
      center={
        phase === "play" ? (
          <>
            <span
              className="text-4xl font-bold tabular-nums short:text-3xl"
              style={{ color: "#ffd3ea", textShadow: `0 0 12px ${PINK}` }}
            >
              {hud.score.toLocaleString()}
            </span>
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3 px-4 text-sm font-semibold">
            <span className="shrink-0">Round {hud.round}</span>
            <span
              className="flex flex-1 justify-center gap-1.5"
              aria-label={`Drink ${hud.drink + 1} of ${DROP.DRINKS_PER_ROUND}`}
            >
              {Array.from({ length: DROP.DRINKS_PER_ROUND }, (_, i) => (
                <span
                  key={i}
                  className="h-2.5 w-5 rounded-full border"
                  style={{
                    borderColor: CYAN,
                    background: i < hud.drink ? CYAN : "transparent",
                    boxShadow: i === hud.drink ? `0 0 8px ${CYAN}` : undefined,
                  }}
                />
              ))}
            </span>
            <span
              className="flex shrink-0 gap-1"
              aria-label={`${DROP.MISSES - hud.misses} misses left`}
            >
              {Array.from({ length: DROP.MISSES }, (_, i) => (
                <Tumbler key={i} lit={i >= hud.misses} />
              ))}
            </span>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1
            className="text-4xl leading-tight sm:text-6xl short:text-3xl"
            style={{
              fontFamily: NEON,
              color: "#ffd3ea",
              textShadow: `0 0 18px ${PINK}`,
            }}
          >
            Last Drop
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Hold anywhere to pour">
              <span
                className="size-6 rounded-full border-2"
                style={{ borderColor: PINK, boxShadow: `0 0 8px ${PINK}` }}
              />
            </Legend>
            <Legend label="Let go so it settles on the line">
              <span
                className="h-0 w-8 border-t-2 border-dashed"
                style={{ borderColor: CYAN }}
              />
            </Legend>
            <Legend label="Mind the foam and the last drops">
              <Tumbler lit />
            </Legend>
          </div>
          <PlayButton onClick={start} label="Open the bar" />
          {best ? (
            <p className="mt-4 text-sm opacity-70 short:mt-2">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result ? (
        <RunResult
          title={`Round ${result.game.round}`}
          score={result.game.score}
          award={result.award}
          stars={
            cleared.length
              ? Math.max(...cleared.map((c) => starsForRound(c.misses)))
              : 0
          }
          starLabel={`${cleared.length} ${cleared.length === 1 ? "round" : "rounds"} served`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}

function Tumbler({ lit }: { lit?: boolean }) {
  return (
    <svg viewBox="0 0 16 18" className="h-[18px] w-4" aria-hidden="true">
      <path
        d="M2 2 L4 16 H12 L14 2"
        fill="none"
        stroke={lit ? CYAN : "#ffffff40"}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      {lit ? (
        <path d="M3 8 L4 16 H12 L13 8 Z" fill={PINK} opacity={0.85} />
      ) : null}
    </svg>
  );
}

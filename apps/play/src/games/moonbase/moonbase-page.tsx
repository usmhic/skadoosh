import { starsForBase, type MoonState } from "@skaddosh/moonbase";
import { gameOf, type RunAward } from "@skaddosh/play-core";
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
import { MoonRunner, NIGHT, type Hud } from "./runner";

export const MOONBASE_ID = "moonbase";

interface Result {
  game: MoonState;
  award: RunAward;
}

const EMPTY_HUD: Hud = {
  score: 0,
  level: 1,
  lives: 3,
  built: 0,
  target: 5,
  combo: 0,
  wind: 0,
};

export function MoonBasePage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<MoonRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, MOONBASE_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new MoonRunner(canvas, {
      onHud: setHud,
      onOver: (game) => {
        const award = finishRef.current({
          gameId: MOONBASE_ID,
          score: game.score,
          galaxy: game.level,
          stageName: "Bases",
          clears: game.cleared.map((c) => ({
            id: `base-${c.level}`,
            stars: starsForBase(c.lost),
          })),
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
      mood="space"
      label="Moon Base"
      background={NIGHT}
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-bold tabular-nums short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.wind ? (
              <span className="hud-chip mt-0.5 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                solar wind {hud.wind > 0 ? "→" : "←"}
              </span>
            ) : null}
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3 text-sm font-semibold">
            <span className="shrink-0 opacity-80">Base {hud.level}</span>
            <span
              className="flex flex-1 gap-1"
              aria-label={`${hud.built} of ${hud.target} modules`}
            >
              {Array.from({ length: hud.target }, (_, i) => (
                <span
                  key={i}
                  className="h-2.5 flex-1 rounded-sm border border-white/70"
                  style={{
                    background: i < hud.built ? "#f2c14e" : "transparent",
                  }}
                />
              ))}
            </span>
            <span
              className="flex shrink-0 gap-1"
              aria-label={`${hud.lives} lives`}
            >
              {[0, 1, 2].map((i) => (
                <Rocket key={i} lit={i < hud.lives} />
              ))}
            </span>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl short:text-4xl">
            Moon Base
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Tap to let a module go">
              <span className="h-4 w-8 rounded-sm border-2 border-white bg-[#e2583e]" />
            </Legend>
            <Legend label="Land it dead centre">
              <span className="font-display text-lg font-bold">⊙</span>
            </Legend>
            <Legend label="Build high enough to launch">
              <Rocket lit />
            </Legend>
          </div>
          <PlayButton onClick={start} label="Play" />
          {best ? (
            <p className="mt-4 text-sm opacity-70 short:mt-2">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result ? (
        <RunResult
          title={`Base ${result.game.level}`}
          score={result.game.score}
          award={result.award}
          stars={
            cleared.length
              ? Math.max(...cleared.map((c) => starsForBase(c.lost)))
              : 0
          }
          starLabel={`${cleared.length} ${cleared.length === 1 ? "base" : "bases"} launched`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}

function Rocket({ lit }: { lit?: boolean }) {
  return (
    <svg viewBox="0 0 16 20" className="h-5 w-4" aria-hidden="true">
      <path
        d="M8 1 C12 5 12 11 11 15 H5 C4 11 4 5 8 1 Z"
        fill={lit ? "#f3ead6" : "transparent"}
        stroke={lit ? "#f3ead6" : "#ffffff66"}
        strokeWidth={1.4}
      />
      <circle cx={8} cy={8} r={1.6} fill={lit ? "#e2583e" : "transparent"} />
      {lit ? <path d="M6 16 L8 19.5 L10 16 Z" fill="#f2c14e" /> : null}
    </svg>
  );
}

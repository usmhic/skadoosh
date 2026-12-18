import { starsForClear, type RunStats } from "@skaddosh/nova";
import { gameOf, type RunAward } from "@skaddosh/play-core";
import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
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
import { NovaRunner, POWER_COLORS, type Hud } from "./runner";

export const NOVA_ID = "nova";

interface Result {
  stats: RunStats;
  galaxy: number;
  award: RunAward;
}

const EMPTY_HUD: Hud = {
  score: 0,
  combo: 0,
  galaxy: 1,
  progress: 0,
  magnet: 0,
  slow: 0,
  fever: 0,
  bubble: false,
};

export function NovaPage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<NovaRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, NOVA_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new NovaRunner(canvas, {
      onHud: setHud,
      onOver: (stats, galaxy) => {
        const award = finishRef.current({
          gameId: NOVA_ID,
          score: stats.score,
          galaxy,
          stageName: "Seas",
          clears: stats.cleared.map((c) => ({
            id: `galaxy-${c.galaxy}`,
            stars: starsForClear(c.seconds),
          })),
        });
        setResult({ stats, galaxy, award });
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

  const powers = [
    { key: "magnet", on: hud.magnet > 0, left: hud.magnet / 6 },
    { key: "slow", on: hud.slow > 0, left: hud.slow / 5 },
    { key: "bubble", on: hud.bubble, left: 1 },
  ] as const;

  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="sea"
      label="Big Fish"
      background="#8ccbc8"
      tone="light"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-bold tabular-nums short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.fever > 0 ? (
              <span className="animate-pop mt-0.5 rounded-full border-2 border-[var(--ink)] bg-[#f2b33d] px-2.5 py-0.5 text-sm font-bold">
                frenzy x2
              </span>
            ) : hud.combo >= 2 ? (
              <span
                key={hud.combo}
                className="animate-pop hud-chip mt-0.5 rounded-full px-2.5 py-0.5 text-sm font-bold"
              >
                combo x{hud.combo}
              </span>
            ) : null}
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3">
            <span className="shrink-0 text-sm font-semibold opacity-80">
              Sea {hud.galaxy}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-[var(--ink)] bg-[var(--paper)]">
              <div
                className="h-full bg-[#f29b38] transition-[width] duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
            {powers
              .filter((p) => p.on)
              .map((p) => (
                <span
                  key={p.key}
                  className="animate-pop size-3 shrink-0 rounded-full border-2 border-[var(--ink)]"
                  title={p.key}
                  style={{
                    background: POWER_COLORS[p.key],
                    opacity: 0.4 + 0.6 * Math.min(1, p.left),
                  }}
                />
              ))}
            <FishIcon
              color="#f29b38"
              className={cn(
                "h-5 w-8 shrink-0 transition-transform",
                hud.progress > 0.85 && "scale-125",
              )}
            />
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl short:text-4xl">
            Big Fish
          </h1>
          <div className="mt-6 grid grid-cols-4 gap-4 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Eat smaller">
              <FishIcon color="#f2c14e" className="h-3 w-5" />
            </Legend>
            <Legend label="Dodge bigger">
              <FishIcon color="#e2583e" className="h-5 w-8" />
            </Legend>
            <Legend label="Grab shells">
              <span className="flex gap-1">
                {Object.values(POWER_COLORS).map((c) => (
                  <span
                    key={c}
                    className="size-3 rounded-full border-2 border-[var(--ink)]"
                    style={{ background: c }}
                  />
                ))}
              </span>
            </Legend>
            <Legend label="Grow, dive deeper">
              <FishIcon color="#f29b38" className="h-5 w-8" />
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
          title={`Sea ${result.galaxy}`}
          score={result.stats.score}
          award={result.award}
          stars={
            result.stats.cleared.length
              ? Math.max(
                  ...result.stats.cleared.map((c) => starsForClear(c.seconds)),
                )
              : 0
          }
          starLabel={`${result.stats.cleared.length} ${
            result.stats.cleared.length === 1 ? "sea" : "seas"
          } grown through`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}

/** A small side-on fish in the printed style, for the legend and the progress bar. */
function FishIcon({ color, className }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 32 20" className={className} aria-hidden="true">
      <path
        d="M9 10 L2 3 Q5 10 2 17 Z"
        fill={color}
        stroke="var(--ink)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <ellipse
        cx="18"
        cy="10"
        rx="11"
        ry="7.5"
        fill={color}
        stroke="var(--ink)"
        strokeWidth="1.6"
      />
      <circle cx="24" cy="8" r="1.6" fill="var(--ink)" />
    </svg>
  );
}

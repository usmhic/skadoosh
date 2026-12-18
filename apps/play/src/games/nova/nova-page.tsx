import { starsForClear, type RunStats } from "@skaddosh/nova";
import { gameOf, type RunAward } from "@skaddosh/play-core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SupernovaStar } from "../../components/kudos";
import { cn } from "../../lib/cn";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import {
  ArcadeFrame,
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
      label="Nova Rush"
      background="#120c2e"
      center={
        phase === "play" ? (
          <>
            <span className="font-display text-4xl font-extrabold tabular-nums drop-shadow short:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.fever > 0 ? (
              <span className="animate-pop mt-0.5 rounded-full bg-[#ffd36b] px-2.5 py-0.5 text-sm font-extrabold text-[#3a2400]">
                fever x2
              </span>
            ) : hud.combo >= 2 ? (
              <span
                key={hud.combo}
                className="animate-pop mt-0.5 rounded-full bg-white/15 px-2.5 py-0.5 text-sm font-bold"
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
            <span className="shrink-0 text-sm font-semibold text-white/80">
              Galaxy {hud.galaxy}
            </span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="brand-gradient h-full rounded-full transition-[width] duration-150"
                style={{ width: `${Math.round(hud.progress * 100)}%` }}
              />
            </div>
            {powers
              .filter((p) => p.on)
              .map((p) => (
                <span
                  key={p.key}
                  className="animate-pop size-3 shrink-0 rounded-full"
                  title={p.key}
                  style={{
                    background: POWER_COLORS[p.key],
                    boxShadow: `0 0 10px ${POWER_COLORS[p.key]}`,
                    opacity: 0.4 + 0.6 * Math.min(1, p.left),
                  }}
                />
              ))}
            <SupernovaStar
              className={cn(
                "size-6 shrink-0 transition-transform",
                hud.progress > 0.85 && "scale-125 animate-pulse",
              )}
            />
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl short:text-4xl">
            Nova <span className="brand-text">Rush</span>
          </h1>
          <div className="mt-6 grid grid-cols-4 gap-4 text-xs font-semibold text-white/85 sm:text-sm short:mt-3">
            <Legend label="Eat smaller">
              <span className="size-4 rounded-full bg-[#7cf5c8] shadow-[0_0_14px_#7cf5c8]" />
            </Legend>
            <Legend label="Dodge bigger">
              <span className="size-6 rounded-full bg-[#ff7a8f] shadow-[0_0_14px_#ff4d6d] ring-2 ring-white/70" />
            </Legend>
            <Legend label="Grab powers">
              <span className="flex gap-1">
                {Object.values(POWER_COLORS).map((c) => (
                  <span
                    key={c}
                    className="size-3 rounded-full ring-2 ring-white"
                    style={{ background: c }}
                  />
                ))}
              </span>
            </Legend>
            <Legend label="Go supernova">
              <SupernovaStar className="size-6" />
            </Legend>
          </div>
          <PlayButton onClick={start} label="Play" />
          {best ? (
            <p className="mt-4 text-sm text-white/70 short:mt-2">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result ? (
        <RunResult
          title={`Galaxy ${result.galaxy}`}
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
            result.stats.cleared.length === 1 ? "supernova" : "supernovas"
          }`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}

function Legend({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex flex-col items-center gap-2">
      <span className="grid h-6 place-items-center">{children}</span>
      {label}
    </span>
  );
}

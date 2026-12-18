import { starsForClear, type RunStats } from "@skaddosh/nova";
import { gameOf, type RunAward } from "@skaddosh/play-core";
import {
  ArrowLeftIcon,
  Maximize2Icon,
  Minimize2Icon,
  PlayIcon,
  RotateCcwIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { KudosAmount, StarRow, SupernovaStar } from "../../components/kudos";
import { cn } from "../../lib/cn";
import { buzz } from "../../lib/haptics";
import { useImmersive } from "../../lib/immersive";
import { usePlay } from "../../lib/play-store";
import { href } from "../../lib/router";
import { NovaRunner, type Hud } from "./runner";

export const NOVA_ID = "nova";

interface Result {
  stats: RunStats;
  galaxy: number;
  award: RunAward;
}

export function NovaPage() {
  const { state, finishRun } = usePlay();
  const { immersive, toggle } = useImmersive();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<NovaRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>({
    score: 0,
    combo: 0,
    galaxy: 1,
    progress: 0,
  });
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
    setPhase("play");
    buzz(8);
  };

  // Space or Enter starts and restarts.
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (phase === "play") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        startRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  return (
    <div
      className={cn(
        "relative select-none overflow-hidden bg-[#120c2e] text-white",
        immersive ? "fixed inset-0 z-30" : "h-[calc(100dvh-var(--header-h))]",
      )}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 size-full touch-none"
        aria-label="Nova Rush"
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <a
          href={href("/")}
          className="pointer-events-auto grid size-10 place-items-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20"
          aria-label="All games"
        >
          <ArrowLeftIcon className="size-5" />
        </a>
        {phase === "play" ? (
          <div className="flex flex-col items-center" aria-live="off">
            <span className="font-display text-4xl font-extrabold tabular-nums drop-shadow">
              {hud.score.toLocaleString()}
            </span>
            {hud.combo >= 2 ? (
              <span
                key={hud.combo}
                className="animate-pop mt-0.5 rounded-full bg-white/15 px-2.5 py-0.5 text-sm font-bold"
              >
                combo x{hud.combo}
              </span>
            ) : null}
          </div>
        ) : null}
        <button
          type="button"
          onClick={toggle}
          className="pointer-events-auto grid size-10 place-items-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20"
          aria-label={immersive ? "Leave full screen" : "Full screen"}
          title={immersive ? "Leave full screen" : "Full screen"}
        >
          {immersive ? (
            <Minimize2Icon className="size-5" />
          ) : (
            <Maximize2Icon className="size-5" />
          )}
        </button>
      </div>

      {phase === "play" ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4">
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
            <SupernovaStar
              className={cn(
                "size-6 shrink-0 transition-transform",
                hud.progress > 0.85 && "scale-125 animate-pulse",
              )}
            />
          </div>
        </div>
      ) : null}

      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
            Nova <span className="brand-text">Rush</span>
          </h1>
          <div className="mt-6 flex items-center justify-center gap-6 text-sm font-semibold text-white/85">
            <span className="flex flex-col items-center gap-2">
              <span className="size-4 rounded-full bg-[#7cf5c8] shadow-[0_0_14px_#7cf5c8]" />
              Eat smaller
            </span>
            <span className="flex flex-col items-center gap-2">
              <span className="size-6 rounded-full bg-[#ff7a8f] shadow-[0_0_14px_#ff4d6d] ring-2 ring-white/70 ring-offset-2 ring-offset-transparent" />
              Dodge bigger
            </span>
            <span className="flex flex-col items-center gap-2">
              <SupernovaStar className="size-6" />
              Go supernova
            </span>
          </div>
          <PlayButton onClick={start} label="Play" />
          {best ? (
            <p className="mt-4 text-sm text-white/70">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result ? (
        <Overlay>
          <p className="text-sm font-semibold uppercase tracking-widest text-white/70">
            Galaxy {result.galaxy}
          </p>
          <p className="animate-pop mt-1 font-display text-6xl font-extrabold tabular-nums">
            {result.stats.score.toLocaleString()}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
            {result.award.best && result.stats.score > 0 ? (
              <span
                className="animate-pop brand-gradient rounded-full px-3 py-1 font-bold"
                style={{ animationDelay: "200ms" }}
              >
                New best
              </span>
            ) : (
              <span className="rounded-full bg-white/10 px-3 py-1">
                Best {result.award.bestScore.toLocaleString()}
              </span>
            )}
            {result.award.kudos > 0 ? (
              <span
                className="animate-pop rounded-full bg-white/10 px-3 py-1"
                style={{ animationDelay: "350ms" }}
              >
                <KudosAmount value={result.award.kudos} sign />
              </span>
            ) : null}
            {result.stats.cleared.length ? (
              <span
                className="animate-pop inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1"
                style={{ animationDelay: "500ms" }}
              >
                <StarRow
                  stars={Math.max(
                    ...result.stats.cleared.map((c) =>
                      starsForClear(c.seconds),
                    ),
                  )}
                  size="size-3.5"
                />
                {result.stats.cleared.length}{" "}
                {result.stats.cleared.length === 1 ? "supernova" : "supernovas"}
              </span>
            ) : null}
          </div>
          <PlayButton onClick={start} label="Again" again />
        </Overlay>
      ) : null}
    </div>
  );
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="animate-rise absolute inset-0 grid place-items-center bg-black/45 p-6 text-center">
      <div className="flex flex-col items-center">{children}</div>
    </div>
  );
}

function PlayButton({
  onClick,
  label,
  again,
}: {
  onClick: () => void;
  label: string;
  again?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="brand-gradient mt-8 inline-flex h-16 items-center gap-3 rounded-full px-10 font-display text-2xl font-extrabold text-white shadow-[0_10px_40px_-10px_rgba(255,120,160,0.8)] transition-transform hover:scale-105 active:scale-95"
    >
      {again ? (
        <RotateCcwIcon className="size-6" />
      ) : (
        <PlayIcon className="size-6 fill-current" />
      )}{" "}
      {label}
    </button>
  );
}

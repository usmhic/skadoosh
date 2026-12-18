import { starsForShift, type ConveyorState } from "@skaddosh/conveyor";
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
import {
  BLACK,
  ConveyorRunner,
  FLOOR,
  HAZARD,
  STENCIL,
  type Hud,
} from "./runner";

export const CONVEYOR_ID = "conveyor";

interface Result {
  game: ConveyorState;
  award: RunAward;
}

const EMPTY_HUD: Hud = {
  score: 0,
  shift: 1,
  lives: 3,
  delivered: 0,
  total: 10,
  streak: 0,
};

/** The feats a finished run earned, as badge keys. */
export function featsOf(game: ConveyorState): string[] {
  const feats: string[] = [];
  if (game.cleared.some((c) => c.shift >= 3 && c.mistakes === 0))
    feats.push("clean-shift");
  if (game.bestStreak >= 50) feats.push("streak-50");
  if (game.cleared.some((c) => c.shift >= 8)) feats.push("night-shift");
  return feats.map((id) => badgeKey(id, CONVEYOR_ID));
}

export function ConveyorPage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<ConveyorRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<"ready" | "play" | "over">("ready");
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, CONVEYOR_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new ConveyorRunner(canvas, {
      onHud: setHud,
      onOver: (game) => {
        const award = finishRef.current({
          gameId: CONVEYOR_ID,
          score: game.score,
          galaxy: game.shift,
          stageName: "Shifts",
          clears: game.cleared.map((c) => ({
            id: `shift-${c.shift}`,
            stars: starsForShift(c.mistakes),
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
      mood="factory"
      tone="light"
      label="Conveyor Panic"
      background={FLOOR}
      center={
        phase === "play" ? (
          <>
            <span
              className="text-4xl tabular-nums short:text-3xl"
              style={{ fontFamily: STENCIL }}
            >
              {hud.score.toLocaleString()}
            </span>
            {hud.streak >= 5 ? (
              <span
                className="mt-0.5 rounded-sm px-2 py-0.5 text-xs font-bold"
                style={{ background: BLACK, color: HAZARD }}
              >
                {hud.streak} in a row
              </span>
            ) : null}
          </>
        ) : null
      }
      bottom={
        phase === "play" ? (
          <div className="mx-auto flex max-w-md items-center gap-3 px-4 text-sm font-bold">
            <span
              className="shrink-0 uppercase"
              style={{ fontFamily: STENCIL }}
            >
              Shift {hud.shift}
            </span>
            <span
              className="relative h-3 flex-1 overflow-hidden rounded-sm border-2"
              style={{ borderColor: BLACK, background: "#ece6d8" }}
              aria-label={`${hud.delivered} of ${hud.total} crates`}
            >
              <span
                className="absolute inset-y-0 left-0 transition-[width] duration-200"
                style={{
                  width: `${(100 * hud.delivered) / Math.max(1, hud.total)}%`,
                  background: HAZARD,
                }}
              />
            </span>
            <span
              className="flex shrink-0 gap-1.5"
              aria-label={`${hud.lives} lives`}
            >
              {[0, 1, 2].map((i) => (
                <Lamp key={i} lit={i < hud.lives} />
              ))}
            </span>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1
            className="text-5xl uppercase leading-none tracking-tight sm:text-6xl short:text-4xl"
            style={{ fontFamily: STENCIL }}
          >
            Conveyor
            <br />
            <span
              className="mt-1 inline-block px-2"
              style={{ background: BLACK, color: HAZARD }}
            >
              Panic
            </span>
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Tap a yellow point to swing it">
              <span
                className="grid size-7 place-items-center rounded-full border-2 text-sm"
                style={{ background: HAZARD, borderColor: BLACK }}
              >
                ↓
              </span>
            </Legend>
            <Legend label="Each crate to its own colour">
              <span
                className="size-6 rounded-sm border-2"
                style={{ background: "#2f6fb3", borderColor: BLACK }}
              />
            </Legend>
            <Legend label="Three wrong chutes and the line stops">
              <Lamp lit />
            </Legend>
          </div>
          <PlayButton onClick={start} label="Clock in" />
          {best ? (
            <p className="mt-4 text-sm opacity-70 short:mt-2">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result ? (
        <RunResult
          title={`Shift ${result.game.shift}`}
          score={result.game.score}
          award={result.award}
          stars={
            cleared.length
              ? Math.max(...cleared.map((c) => starsForShift(c.mistakes)))
              : 0
          }
          starLabel={`${cleared.length} ${cleared.length === 1 ? "shift" : "shifts"} done`}
          onAgain={start}
        />
      ) : null}
    </ArcadeFrame>
  );
}

function Lamp({ lit }: { lit?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
      <circle
        cx={8}
        cy={8}
        r={6.5}
        fill={lit ? "#f28a1e" : "transparent"}
        stroke={BLACK}
        strokeWidth={2}
      />
      {lit ? <circle cx={6} cy={6} r={1.8} fill="#ffd9a0" /> : null}
    </svg>
  );
}

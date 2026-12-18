import {
  BRAIN,
  createRandom,
  createRun,
  finishLevel,
  miss,
  score,
  type BrainRun,
  type Random,
} from "@skaddosh/brain";
import { gameOf, type RunAward } from "@skaddosh/play-core";
import type { MoodName } from "@skaddosh/sound";
import { useRef, useState, type ComponentType, type ReactNode } from "react";
import { StarRow } from "../../components/kudos";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import { sound } from "../../lib/sound";
import {
  BoardFrame,
  Overlay,
  PlayButton,
  RunResult,
  useStartKeys,
} from "./arcade-shell";

/** What a brain game's level gets from the shell. */
export interface LevelProps {
  level: number;
  /** Seeded for this level, so a level is the same however often it renders. */
  rnd: Random;
  /** A right move partway through: plays the sound and pays the points. */
  right: (points?: number) => void;
  /** A wrong move: a strike, and the run ends on the third. */
  wrong: () => void;
  /** The level is solved. */
  done: () => void;
}

export interface BrainGameProps {
  id: string;
  name: string;
  background: string;
  tone?: "light" | "dark";
  mood: MoodName;
  /** What a level is called in this game ("Shift", "Dinner"), and many of them ("Shifts"). */
  levelName: string;
  stageName: string;
  /** The how-to-play row on the start screen. */
  legend: ReactNode;
  Level: ComponentType<LevelProps>;
}

interface Result {
  run: BrainRun;
  award: RunAward;
}

/**
 * Everything brain games share: the start screen, the score, the level counter and three
 * strikes, a short pause between levels with the stars it earned, and the end of the run with
 * its Kudos. Each game only draws a level and says when a move is right, wrong or finishing.
 */
export function BrainGame({
  id,
  name,
  background,
  tone = "light",
  mood,
  levelName,
  stageName,
  legend,
  Level,
}: BrainGameProps) {
  const { state, finishRun } = usePlay();
  const [phase, setPhase] = useState<"ready" | "play" | "between" | "over">(
    "ready",
  );
  const [run, setRun] = useState<BrainRun>(createRun);
  const [result, setResult] = useState<Result | null>(null);
  const runRef = useRef(run);
  const seedRef = useRef(1);
  const startedRef = useRef(0);
  const best = gameOf(state, id).best?.score ?? 0;

  const update = (next: BrainRun) => {
    runRef.current = next;
    setRun(next);
  };

  const start = () => {
    seedRef.current = (Date.now() % 1_000_000) + 1;
    startedRef.current = performance.now();
    update(createRun());
    setResult(null);
    setPhase("play");
  };
  useStartKeys(phase === "ready" || phase === "over", start);

  const end = (final: BrainRun) => {
    const award = finishRun({
      gameId: id,
      score: final.score,
      galaxy: final.level,
      stageName,
      clears: final.cleared.map((c) => ({
        id: `level-${c.level}`,
        stars: c.stars,
      })),
    });
    setResult({ run: final, award });
    setPhase("over");
  };

  const props: LevelProps = {
    level: run.level,
    rnd: createRandom(seedRef.current * 31 + run.level),
    right(points = 0) {
      sound.play("right");
      update(score(runRef.current, points));
    },
    wrong() {
      sound.play("wrong");
      buzz(30);
      const next = miss(runRef.current);
      update(next);
      if (next.over) setTimeout(() => end(next), 500);
    },
    done() {
      if (runRef.current.over) return;
      const seconds = (performance.now() - startedRef.current) / 1000;
      sound.play("clear");
      update(finishLevel(runRef.current, seconds));
      setPhase("between");
      setTimeout(() => {
        startedRef.current = performance.now();
        setPhase((p) => (p === "between" ? "play" : p));
      }, 1100);
    },
  };

  const lastClear = run.cleared.at(-1);
  return (
    <BoardFrame
      label={name}
      background={background}
      tone={tone}
      mood={mood}
      center={
        phase === "play" || phase === "between" ? (
          <span className="font-display text-4xl font-bold tabular-nums short:text-3xl">
            {run.score.toLocaleString()}
          </span>
        ) : null
      }
      bottom={
        phase === "play" || phase === "between" ? (
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 text-sm font-semibold">
            <span className="opacity-80">
              {levelName} {run.level}
            </span>
            <Strikes used={run.strikes} />
          </div>
        ) : null
      }
    >
      {phase === "play" ? <Level key={run.level} {...props} /> : null}

      {phase === "between" && lastClear ? (
        <div className="animate-pop flex flex-col items-center gap-3 rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] px-8 py-6 text-[var(--ink)] shadow-[0_5px_0_var(--ink)]">
          <p className="font-display text-2xl font-bold">
            {levelName} {lastClear.level} done
          </p>
          <StarRow stars={lastClear.stars} size="size-6" />
        </div>
      ) : null}

      {phase === "ready" ? (
        <Overlay>
          <h1 className="font-display text-5xl font-bold tracking-tight sm:text-6xl short:text-4xl">
            {name}
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 px-2 text-xs font-semibold sm:text-sm short:mt-3">
            {legend}
          </div>
          <p className="mt-5 max-w-xs text-sm opacity-75 short:mt-2">
            {BRAIN.STRIKES} mistakes end the run. A level with none earns three
            stars.
          </p>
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
          title={`${levelName} ${result.run.level}`}
          score={result.run.score}
          award={result.award}
          stars={
            result.run.cleared.length
              ? Math.max(...result.run.cleared.map((c) => c.stars))
              : 0
          }
          starLabel={`${result.run.cleared.length} ${stageName.toLowerCase()} done`}
          onAgain={start}
        />
      ) : null}
    </BoardFrame>
  );
}

/** Three marks along the bottom; a used one is crossed out. */
function Strikes({ used }: { used: number }) {
  return (
    <span
      className="flex gap-1.5"
      aria-label={`${BRAIN.STRIKES - used} of ${BRAIN.STRIKES} tries left`}
    >
      {Array.from({ length: BRAIN.STRIKES }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" className="size-5" aria-hidden="true">
          <circle
            cx={10}
            cy={10}
            r={8}
            fill={i < used ? "#e2583e" : "var(--paper)"}
            stroke="var(--ink)"
            strokeWidth={2}
          />
          {i < used ? (
            <path
              d="M6.5 6.5 13.5 13.5M13.5 6.5 6.5 13.5"
              stroke="var(--paper)"
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          ) : null}
        </svg>
      ))}
    </span>
  );
}

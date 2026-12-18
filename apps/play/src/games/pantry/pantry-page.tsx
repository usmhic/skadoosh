import { pantry } from "@skaddosh/brain";
import { useEffect, useState } from "react";
import { cn } from "../../lib/cn";
import { sound } from "../../lib/sound";
import { Legend } from "../shared/arcade-shell";
import { BrainGame, type LevelProps } from "../shared/brain-shell";
import { Jar } from "./jar";

export const PANTRY_ID = "pantry";
export const WALL = "#b9cdd3";

export function PantryPage() {
  return (
    <BrainGame
      id={PANTRY_ID}
      name="Pantry"
      background={WALL}
      mood="study"
      levelName="Shelf"
      stageName="Shelves"
      Level={Cupboard}
      legend={
        <>
          <Legend label="Study the shelves">
            <span className="size-6">
              <Jar jar="jam" />
            </span>
          </Legend>
          <Legend label="The doors close">
            <span className="flex">
              <span className="h-6 w-3 border-2 border-[var(--ink)] bg-[#a8784a]" />
              <span className="h-6 w-3 border-2 border-l-0 border-[var(--ink)] bg-[#a8784a]" />
            </span>
          </Legend>
          <Legend label="Tap every spot that changed">
            <span className="size-6 rounded-full border-2 border-[#e2583e]" />
          </Legend>
        </>
      }
    />
  );
}

type Step = "study" | "closing" | "find";

function Cupboard({ level, rnd, right, wrong, done }: LevelProps) {
  const [round] = useState(() => pantry.makePantry(level, rnd));
  const [step, setStep] = useState<Step>("study");
  const [found, setFound] = useState<number[]>([]);
  const [misses, setMisses] = useState<number[]>([]);

  useEffect(() => {
    if (step === "study") {
      const t = setTimeout(() => setStep("closing"), round.study * 1000);
      return () => clearTimeout(t);
    }
    if (step === "closing") {
      sound.play("clunk");
      const t = setTimeout(() => setStep("find"), 900);
      return () => clearTimeout(t);
    }
  }, [step, round.study]);

  const tap = (spot: number) => {
    if (step !== "find" || found.includes(spot) || misses.includes(spot))
      return;
    if (round.changed.includes(spot)) {
      const next = [...found, spot];
      setFound(next);
      right(15);
      if (next.length === round.changed.length) setTimeout(done, 350);
    } else {
      setMisses([...misses, spot]);
      wrong();
    }
  };

  const shelf = step === "study" ? round.before : round.after;
  const left = round.changed.length - found.length;

  return (
    <div className="flex w-full flex-col items-center gap-4 text-[var(--ink)] short:gap-2">
      <p className="h-7 text-base font-semibold">
        {step === "study"
          ? "Remember where everything is"
          : step === "closing"
            ? " "
            : `${left} ${left === 1 ? "thing has" : "things have"} changed`}
      </p>
      <div className="relative w-full max-w-md overflow-hidden rounded-md border-[3px] border-[var(--ink)] bg-[#efe3c8] p-2 shadow-[0_5px_0_var(--ink)]">
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${round.cols}, 1fr)` }}
        >
          {shelf.map((jar, i) => {
            const isFound = found.includes(i);
            const isMiss = misses.includes(i);
            const row = Math.floor(i / round.cols);
            return (
              <button
                key={i}
                type="button"
                disabled={step !== "find"}
                onClick={() => tap(i)}
                aria-label={`Shelf ${row + 1}, spot ${(i % round.cols) + 1}: ${jar ?? "empty"}`}
                className={cn(
                  "relative flex aspect-[4/5] items-end justify-center border-b-[6px] border-[#8a5f37] px-1 pt-2 short:aspect-square",
                  isMiss && "animate-shake",
                )}
              >
                {jar ? (
                  <span className="block size-[85%]">
                    <Jar jar={jar} />
                  </span>
                ) : null}
                {isFound ? (
                  <span className="animate-pop absolute inset-1 rounded-full border-[3px] border-[#e2583e]" />
                ) : null}
                {isMiss ? (
                  <svg
                    viewBox="0 0 20 20"
                    className="absolute inset-0 m-auto size-1/2"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 4 16 16M16 4 4 16"
                      stroke="#c2412b"
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>
        {/* The cupboard doors swing shut, then open on the changed shelves. */}
        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 w-1/2 border-r-2 border-[var(--ink)] bg-[#a8784a] transition-transform duration-300",
            step === "closing" ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <span className="absolute right-3 top-1/2 size-3 rounded-full border-2 border-[var(--ink)] bg-[#f2c14e]" />
        </div>
        <div
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-1/2 border-l-2 border-[var(--ink)] bg-[#a8784a] transition-transform duration-300",
            step === "closing" ? "translate-x-0" : "translate-x-full",
          )}
        >
          <span className="absolute left-3 top-1/2 size-3 rounded-full border-2 border-[var(--ink)] bg-[#f2c14e]" />
        </div>
      </div>
      <div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-[var(--ink)]/15">
        {step === "study" ? (
          <div
            className="animate-drain h-full bg-[var(--ink)]"
            style={{ ["--drain" as string]: `${round.study}s` }}
          />
        ) : null}
      </div>
      {step === "study" ? (
        <button
          type="button"
          onClick={() => setStep("closing")}
          className="rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] px-5 py-1.5 text-sm font-bold shadow-[0_3px_0_var(--ink)] active:translate-y-0.5 active:shadow-[0_1px_0_var(--ink)]"
        >
          I've got it
        </button>
      ) : null}
    </div>
  );
}

import { cutter } from "@skaddosh/brain";
import { useState } from "react";
import { cn } from "../../lib/cn";
import { Legend } from "../shared/arcade-shell";
import { BrainGame, type LevelProps } from "../shared/brain-shell";
import { ShapeArt } from "./shape";

export const CUTTER_ID = "cutter";
export const COUNTER = "#e5ad97";
export const DOUGH = "#f2d8a8";
const TIN = "#d5dadc";

export function CutterPage() {
  return (
    <BrainGame
      id={CUTTER_ID}
      name="Cookie Cutter"
      background={COUNTER}
      mood="meadow"
      levelName="Batch"
      stageName="Batches"
      Level={Batch}
      legend={
        <>
          <Legend label="Look at the hole">
            <span className="size-6">
              <ShapeArt shape={L} fill={COUNTER} size={3} edge={0.15} />
            </span>
          </Legend>
          <Legend label="Turn the cutters in your head">
            <span className="font-display text-lg font-bold">↻</span>
          </Legend>
          <Legend label="Flipped ones never fit">
            <span className="font-display text-lg font-bold">⇋</span>
          </Legend>
        </>
      }
    />
  );
}

const L: cutter.Shape = [
  [0, 0],
  [0, 1],
  [0, 2],
  [1, 2],
];

function Batch({ level, rnd, right, wrong, done }: LevelProps) {
  const [round] = useState(() => cutter.makeCutters(level, rnd));
  const [picked, setPicked] = useState<number[]>([]);
  const found = picked.filter((i) => round.fits.includes(i)).length;
  // Every piece is drawn at one scale, just big enough for the widest of them.
  const span =
    Math.max(
      ...[round.target, ...round.options].flatMap((s) =>
        s.flatMap(([x, y]) => [x + 1, y + 1]),
      ),
    ) + 0.4;

  const pick = (i: number) => {
    if (picked.includes(i)) return;
    setPicked([...picked, i]);
    if (round.fits.includes(i)) {
      right(20);
      if (found + 1 === round.fits.length) setTimeout(done, 400);
    } else wrong();
  };

  return (
    <div className="flex w-full flex-col items-center gap-4 text-[var(--ink)] short:gap-2">
      <p className="text-base font-semibold">
        {round.fits.length > 1
          ? `Which two cutters cut this hole?`
          : `Which cutter cut this hole?`}
      </p>
      <div className="relative aspect-[5/4] w-52 rounded-[40%_45%_38%_50%/50%_40%_55%_45%] border-[3px] border-[var(--ink)] bg-[#f2d8a8] p-5 shadow-[0_5px_0_var(--ink)] short:w-40 sm:w-64">
        <ShapeArt shape={round.target} fill={COUNTER} size={span} edge={0.12} />
      </div>
      <div className="grid w-full max-w-sm grid-cols-4 gap-2 sm:gap-3">
        {round.options.map((shape, i) => {
          const done = picked.includes(i);
          const good = round.fits.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => pick(i)}
              aria-label={`Cutter ${i + 1}`}
              className={cn(
                "relative aspect-square rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] p-1.5 shadow-[0_4px_0_var(--ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--ink)]",
                done && !good && "animate-shake opacity-50",
                done && good && "-translate-y-1 bg-[#e6f0d6]",
              )}
            >
              <ShapeArt shape={shape} fill={TIN} size={span} edge={0.16} />
              {done ? (
                <span
                  className={cn(
                    "animate-pop absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full border-2 border-[var(--ink)] text-xs font-bold text-[var(--paper)]",
                    good ? "bg-[#6f9e4c]" : "bg-[#c2412b]",
                  )}
                >
                  {good ? "✓" : "✕"}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="text-xs opacity-70">Cutters turn, but never flip over.</p>
    </div>
  );
}

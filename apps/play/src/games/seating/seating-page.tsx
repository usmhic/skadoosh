import { seating } from "@skaddosh/brain";
import { useState } from "react";
import { cn } from "../../lib/cn";
import { sound } from "../../lib/sound";
import { Legend } from "../shared/arcade-shell";
import { BrainGame, type LevelProps } from "../shared/brain-shell";

export const SEATING_ID = "seating";
export const CLOTH = "#c5d3bd";

/** Each guest keeps one colour, so a name card is easy to find again. */
export const GUEST_COLOURS: Record<string, string> = {
  Ada: "#e2583e",
  Ben: "#3f6fa8",
  Cleo: "#f2b33d",
  Dev: "#6f9e4c",
  Esme: "#b0679a",
  Finn: "#2f6b68",
  Gus: "#c98a4b",
  Hana: "#7a6bb0",
};

export function SeatingPage() {
  return (
    <BrainGame
      id={SEATING_ID}
      name="Seating Plan"
      background={CLOTH}
      mood="garden"
      levelName="Dinner"
      stageName="Dinners"
      Level={Dinner}
      legend={
        <>
          <Legend label="Read the host's notes">
            <span className="h-5 w-6 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper)]" />
          </Legend>
          <Legend label="Tap a guest, then a seat">
            <GuestDot name="Ada" small />
          </Legend>
          <Legend label="Check when everyone's sat">
            <span className="font-display text-lg font-bold">✓</span>
          </Legend>
        </>
      }
    />
  );
}

function Dinner({ level, rnd, wrong, done }: LevelProps) {
  const [puzzle] = useState(() => seating.makeSeating(level, rnd));
  const [plan, setPlan] = useState<Array<string | null>>(() =>
    puzzle.guests.map(() => null),
  );
  const [held, setHeld] = useState<string | null>(null);
  const [failed, setFailed] = useState<seating.Clue[]>([]);
  const waiting = puzzle.guests.filter((g) => !plan.includes(g));
  const full = waiting.length === 0;

  const seat = (i: number) => {
    setFailed([]);
    const sitting = plan[i];
    if (held) {
      const next = plan.map((g) => (g === held ? null : g));
      // Whoever was in the seat swaps to where the held guest came from, or back to the tray.
      const from = plan.indexOf(held);
      if (sitting && from >= 0) next[from] = sitting;
      next[i] = held;
      setPlan(next);
      setHeld(null);
      sound.play("place");
    } else if (sitting) {
      setHeld(sitting);
      sound.play("pick");
    }
  };

  const check = () => {
    const bad = seating.broken(puzzle, plan);
    if (bad.length === 0) done();
    else {
      setFailed(bad);
      wrong();
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-4 text-[var(--ink)] short:gap-2">
      <ul className="w-full max-w-sm -rotate-1 rounded-sm border-2 border-[var(--ink)] bg-[var(--paper)] px-4 py-3 text-sm shadow-[0_4px_0_var(--ink)] sm:text-base short:py-2">
        {puzzle.clues.map((clue, i) => (
          <li
            key={i}
            className={cn(
              "flex gap-2 py-0.5 font-display italic",
              failed.includes(clue) &&
                "animate-shake text-[#c2412b] line-through decoration-2",
            )}
          >
            <span aria-hidden="true">–</span>
            {seating.describe(clue)}
          </li>
        ))}
      </ul>

      {/* The table: chairs along the near side, numbered from the left. */}
      <div className="w-full max-w-md">
        <div className="mx-2 h-6 rounded-t-lg border-2 border-b-0 border-[var(--ink)] bg-[#a8784a] short:h-4" />
        <div className="flex justify-center gap-1.5 rounded-b-lg border-2 border-[var(--ink)] bg-[#8a5f37] px-2 py-2 sm:gap-3">
          {plan.map((guest, i) => (
            <button
              key={i}
              type="button"
              onClick={() => seat(i)}
              aria-label={
                guest ? `Seat ${i + 1}: ${guest}` : `Seat ${i + 1}, empty`
              }
              className={cn(
                "flex w-14 flex-col items-center gap-1 rounded-md py-1 transition-transform sm:w-16",
                held && "hover:-translate-y-0.5",
                held === guest && guest && "-translate-y-1",
              )}
            >
              {guest ? (
                <GuestDot name={guest} lifted={held === guest} />
              ) : (
                <span
                  className={cn(
                    "grid size-11 place-items-center rounded-full border-2 border-dashed border-[var(--paper)]/70 text-sm font-bold text-[var(--paper)]/80",
                    held && "border-solid border-[var(--paper)]",
                  )}
                >
                  {i + 1}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-14 flex-wrap justify-center gap-2">
        {waiting.map((guest) => (
          <button
            key={guest}
            type="button"
            onClick={() => {
              setHeld(held === guest ? null : guest);
              sound.play("pick");
            }}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-md p-1 transition-transform",
              held === guest && "-translate-y-1.5",
            )}
          >
            <GuestDot name={guest} lifted={held === guest} />
          </button>
        ))}
        {full ? (
          <button
            type="button"
            onClick={check}
            className="animate-pop h-12 rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] px-8 font-display text-xl font-bold shadow-[0_4px_0_var(--ink)] active:translate-y-1 active:shadow-[0_1px_0_var(--ink)]"
          >
            Check
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** A guest: a coloured place card with their name. */
export function GuestDot({
  name,
  lifted,
  small,
}: {
  name: string;
  lifted?: boolean;
  small?: boolean;
}) {
  return (
    <span className="flex flex-col items-center">
      <span
        className={cn(
          "grid place-items-center rounded-full border-2 border-[var(--ink)] font-display font-bold text-[var(--paper)]",
          small ? "size-6 text-xs" : "size-11 text-lg",
          lifted && "shadow-[0_4px_0_var(--ink)]",
        )}
        style={{ background: GUEST_COLOURS[name] }}
      >
        {name[0]}
      </span>
      {small ? null : (
        <span className="mt-0.5 rounded-sm bg-[var(--paper)] px-1.5 text-xs font-semibold text-[var(--ink)]">
          {name}
        </span>
      )}
    </span>
  );
}

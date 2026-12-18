import { balance } from "@skaddosh/brain";
import { useState, type ReactNode } from "react";
import { cn } from "../../lib/cn";
import { sound } from "../../lib/sound";
import { Legend } from "../shared/arcade-shell";
import { BrainGame, type LevelProps } from "../shared/brain-shell";

export const BALANCE_ID = "balance";
export const GREEN = "#35554a";
export const BRASS = "#d9a441";
const BRASS_DARK = "#a8772a";

export function BalancePage() {
  return (
    <BrainGame
      id={BALANCE_ID}
      name="Balance"
      background={GREEN}
      tone="dark"
      mood="golf"
      levelName="Parcel"
      stageName="Parcels"
      Level={Scales}
      legend={
        <>
          <Legend label="Add weights to balance">
            <Weight grams={20} small />
          </Legend>
          <Legend label="Weigh when you're sure">
            <span className="font-display text-lg font-bold">⚖</span>
          </Legend>
          <Legend label="Fewest weights pay extra">
            <span className="font-display text-lg font-bold">+</span>
          </Legend>
        </>
      }
    />
  );
}

/** Where each weight on the bench is: still on the bench, or on one of the pans. */
type Spot = "bench" | "weights" | "parcel";

function Scales({ level, rnd, right, wrong, done }: LevelProps) {
  const [round] = useState(() => balance.makeBalance(level, rnd));
  const [spots, setSpots] = useState<Spot[]>(() =>
    round.weights.map(() => "bench"),
  );
  const [side, setSide] = useState<"weights" | "parcel">("weights");
  /** What the last weighing showed, until something moves. */
  const [shown, setShown] = useState(0);

  const on = (spot: Spot) => round.weights.filter((_, i) => spots[i] === spot);
  const move = (i: number, to: Spot) => {
    setSpots(spots.map((s, j) => (j === i ? to : s)));
    setShown(0);
    sound.play(to === "bench" ? "pick" : "place");
  };

  const weigh = () => {
    const t = balance.tilt(round.parcel, on("weights"), on("parcel"));
    sound.play("clunk");
    if (t === 0) {
      setShown(0);
      const used = spots.filter((s) => s !== "bench").length;
      if (used <= round.fewest) right(40);
      setTimeout(done, 500);
    } else {
      setShown(Math.sign(t));
      wrong();
    }
  };

  // The beam tips toward the heavier pan, but only when weighed.
  const angle = shown * 9;
  const used = spots.some((s) => s !== "bench");

  return (
    <div className="flex w-full flex-col items-center gap-3 text-white short:gap-1.5">
      <div className="relative h-52 w-full max-w-sm short:h-40">
        <div
          className="absolute bottom-0 left-1/2 h-36 w-3 -translate-x-1/2 rounded-t-sm border-2 border-[var(--ink)] short:h-28"
          style={{ background: BRASS }}
        />
        <div
          className="absolute bottom-0 left-1/2 h-3 w-24 -translate-x-1/2 rounded-t-md border-2 border-[var(--ink)]"
          style={{ background: BRASS_DARK }}
        />
        <div
          className="absolute left-[18%] right-[18%] top-14 h-2.5 rounded-full border-2 border-[var(--ink)] transition-transform duration-500 short:top-10"
          style={{
            background: BRASS,
            transform: `rotate(${angle}deg)`,
            transitionTimingFunction: "cubic-bezier(.3,1.6,.5,1)",
          }}
        />
        <Pan side="left" drop={-angle}>
          <Parcel grams={round.parcel} />
          {round.weights.map((g, i) =>
            spots[i] === "parcel" ? (
              <Weight
                key={i}
                grams={g}
                small
                onClick={() => move(i, "bench")}
              />
            ) : null,
          )}
        </Pan>
        <Pan side="right" drop={angle}>
          {round.weights.map((g, i) =>
            spots[i] === "weights" ? (
              <Weight
                key={i}
                grams={g}
                small
                onClick={() => move(i, "bench")}
              />
            ) : null,
          )}
        </Pan>
      </div>

      {round.bothPans ? (
        <div
          className="flex rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] p-0.5 text-xs font-bold text-[var(--ink)]"
          role="group"
          aria-label="Which pan a weight goes on"
        >
          {(["parcel", "weights"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSide(s)}
              aria-pressed={side === s}
              className={cn(
                "rounded-full px-3 py-1",
                side === s && "bg-[var(--ink)] text-[var(--paper)]",
              )}
            >
              {s === "parcel" ? "With the parcel" : "Other pan"}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex w-full max-w-sm flex-wrap items-end justify-center gap-2 rounded-lg border-2 border-[var(--ink)] bg-[#5b4128] px-3 py-3 shadow-[0_4px_0_var(--ink)]">
        {round.weights.map((g, i) =>
          spots[i] === "bench" ? (
            <Weight key={i} grams={g} onClick={() => move(i, side)} />
          ) : (
            <span
              key={i}
              className="h-6 w-9 rounded-md border-2 border-dashed border-white/15"
            />
          ),
        )}
      </div>

      <button
        type="button"
        onClick={weigh}
        disabled={!used}
        className="h-12 rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] px-8 font-display text-xl font-bold text-[var(--ink)] shadow-[0_4px_0_var(--ink)] transition-opacity active:translate-y-1 active:shadow-[0_1px_0_var(--ink)] disabled:opacity-40"
      >
        Weigh
      </button>
      <p className="text-xs opacity-70">
        Balance it with {round.fewest} weights for a bonus.
      </p>
    </div>
  );
}

function Pan({
  side,
  drop,
  children,
}: {
  side: "left" | "right";
  drop: number;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "absolute top-16 flex w-[46%] flex-col items-center transition-transform duration-500 short:top-12",
        side === "left" ? "left-0" : "right-0",
      )}
      style={{
        transform: `translateY(${drop * 2.2}px)`,
        transitionTimingFunction: "cubic-bezier(.3,1.6,.5,1)",
      }}
    >
      <div className="flex min-h-16 flex-wrap content-end items-end justify-center gap-0.5 px-1 short:min-h-12">
        {children}
      </div>
      <div
        className="h-3 w-full rounded-b-full border-2 border-[var(--ink)]"
        style={{ background: BRASS }}
      />
    </div>
  );
}

function Parcel({ grams }: { grams: number }) {
  return (
    <span className="relative grid h-12 w-16 place-items-center rounded-sm border-2 border-[var(--ink)] bg-[#c99a62] text-[var(--ink)] short:h-10">
      <span className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-[#7a4a2a]" />
      <span className="relative rounded-sm bg-[var(--paper)] px-1 text-xs font-bold">
        {grams} g
      </span>
    </span>
  );
}

/** A brass weight, wider the heavier it is. */
export function Weight({
  grams,
  small,
  onClick,
}: {
  grams: number;
  small?: boolean;
  onClick?: () => void;
}) {
  const width = Math.round(
    (small ? 20 : 28) + Math.log10(grams + 1) * (small ? 7 : 10),
  );
  const body = (
    <span className="flex flex-col items-center" style={{ width }}>
      <span
        className="h-1.5 w-2 rounded-t-sm border-2 border-b-0 border-[var(--ink)]"
        style={{ background: BRASS_DARK }}
      />
      <span
        className={cn(
          "grid w-full place-items-center rounded-md border-2 border-[var(--ink)] font-bold text-[var(--ink)]",
          small ? "h-5 text-[10px]" : "h-7 text-xs",
        )}
        style={{ background: BRASS }}
      >
        {grams}
      </span>
    </span>
  );
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${grams} gram weight`}
      className="transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
    >
      {body}
    </button>
  ) : (
    body
  );
}

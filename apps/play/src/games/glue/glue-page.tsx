import { glue } from "@skaddosh/brain";
import { useState } from "react";
import { cn } from "../../lib/cn";
import { sound } from "../../lib/sound";
import { Legend } from "../shared/arcade-shell";
import { BrainGame, type LevelProps } from "../shared/brain-shell";

export const GLUE_ID = "glue";
export const NEWSPRINT = "#dcd5c5";

export function GluePage() {
  return (
    <BrainGame
      id={GLUE_ID}
      name="Word Glue"
      background={NEWSPRINT}
      mood="study"
      levelName="Page"
      stageName="Pages"
      Level={Page}
      legend={
        <>
          <Legend label="Halves of words">
            <span className="flex gap-0.5">
              <Block text="sun" small />
              <Block text="fish" small />
            </span>
          </Legend>
          <Legend label="Tap two to glue them">
            <span className="font-display text-lg font-bold">+</span>
          </Legend>
          <Legend label="Use every block">
            <span className="font-display text-lg font-bold">=</span>
          </Legend>
        </>
      }
    />
  );
}

function Page({ level, rnd, right, wrong, done }: LevelProps) {
  const [board] = useState(() => glue.makeGlue(level, rnd));
  const [words, setWords] = useState<Array<[string, string]>>([]);
  const [held, setHeld] = useState<string | null>(null);
  const [bad, setBad] = useState<string[]>([]);
  const used = words.flat();

  const tap = (tile: string) => {
    setBad([]);
    if (!held) {
      setHeld(tile);
      sound.play("pick");
      return;
    }
    if (held === tile) {
      setHeld(null);
      return;
    }
    const word = glue.wordOf(held, tile);
    if (word) {
      // Keep the halves in reading order.
      const pair: [string, string] = word.startsWith(held)
        ? [held, tile]
        : [tile, held];
      const next = [...words, pair];
      setWords(next);
      right(15);
      if (next.length === board.pairs.length) setTimeout(done, 450);
    } else {
      setBad([held, tile]);
      wrong();
    }
    setHeld(null);
  };

  return (
    <div className="flex w-full flex-col items-center gap-5 text-[var(--ink)] short:gap-2">
      <div className="flex min-h-9 w-full max-w-sm flex-wrap justify-center gap-x-3 gap-y-1">
        {words.map(([a, b]) => (
          <span
            key={a}
            className="animate-pop font-display text-xl font-bold uppercase tracking-wide"
          >
            {a}
            <span className="text-[#c2412b]">{b}</span>
          </span>
        ))}
        {words.length === 0 ? (
          <span className="text-sm opacity-70">
            Glue the blocks into {board.pairs.length} words
          </span>
        ) : null}
      </div>
      <div className="grid w-full max-w-sm grid-cols-3 gap-2.5 sm:gap-3">
        {board.tiles.map((tile) =>
          used.includes(tile) ? (
            <span
              key={tile}
              className="h-14 rounded-md border-2 border-dashed border-[var(--ink)]/20"
            />
          ) : (
            <button
              key={tile}
              type="button"
              onClick={() => tap(tile)}
              className={cn(
                "transition-transform",
                held === tile && "-translate-y-1.5",
                bad.includes(tile) && "animate-shake",
              )}
            >
              <Block text={tile} lifted={held === tile} />
            </button>
          ),
        )}
      </div>
    </div>
  );
}

/** A block of wood type: a cream face on a wooden body. */
export function Block({
  text,
  lifted,
  small,
}: {
  text: string;
  lifted?: boolean;
  small?: boolean;
}) {
  return (
    <span
      className={cn(
        "grid place-items-center rounded-md border-2 border-[var(--ink)] bg-[#f4ead6] font-display font-bold uppercase tracking-wide text-[var(--ink)]",
        small
          ? "h-6 px-1.5 text-[10px] shadow-[0_2px_0_#a8784a,0_3px_0_var(--ink)]"
          : "h-14 w-full px-1 text-lg shadow-[0_5px_0_#a8784a,0_7px_0_var(--ink)] sm:text-xl",
        lifted && "bg-[#f2c14e]",
      )}
    >
      {text}
    </span>
  );
}

import { FIELDS, revealedValues, isRevealed } from "@skaddosh/fields";
import { LEVEL_COUNT } from "@skaddosh/flock";
import { BookOpenIcon, LockIcon } from "lucide-react";
import { useState } from "react";
import { FieldReport } from "../../components/field-report";
import { useFields } from "../../lib/fields";
import { sound } from "../../lib/sound";
import { Overlay } from "../shared/arcade-shell";
import { LevelMap, type MapLook } from "../shared/level-map";
import { decorShapes, FONT, LOOK } from "./art";

const MAP: MapLook = {
  ground: LOOK.grass,
  path: LOOK.path,
  pathEdge: LOOK.pathEdge,
  done: "#6fae48",
  next: LOOK.gold,
  locked: "#d8d2bd",
  ink: LOOK.ink,
  font: "Sniglet",
  decor: decorShapes,
};

const FIELD = FIELDS.flock!;

/** Night Flock's map: a lane through the meadows, and the field notes from each chapter. */
export function FlockMapPage() {
  const { state } = useFields();
  const [open, setOpen] = useState<"list" | number | null>(null);
  const shown = FIELD.chapters.filter((c) =>
    isRevealed(state, "flock", c.n),
  ).length;
  return (
    <div className="relative">
      <LevelMap
        gameId="flock"
        title="Night Flock"
        levels={LEVEL_COUNT}
        look={MAP}
      />
      <button
        type="button"
        aria-label={`Field notes, ${shown} of ${FIELD.chapters.length}`}
        onClick={() => {
          sound.play("tap");
          setOpen("list");
        }}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-20 flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white/95 px-3 py-1.5 text-base shadow-[0_3px_0_var(--flock-ink)]"
        style={{
          ...FONT,
          borderColor: LOOK.ink,
          color: LOOK.ink,
          ["--flock-ink" as string]: LOOK.ink,
        }}
      >
        <BookOpenIcon className="size-4" />
        Notes {shown}/{FIELD.chapters.length}
      </button>
      {open !== null ? (
        <div className="fixed inset-0 z-30">
          <Overlay>
            {open === "list" ? (
              <div
                className="w-[min(24rem,92vw)] rounded-3xl border-[3px] p-5 text-left"
                style={{
                  background: LOOK.paper,
                  borderColor: LOOK.ink,
                  color: LOOK.ink,
                }}
              >
                <h2 className="text-2xl" style={FONT}>
                  Field notes
                </h2>
                <p className="mt-1 text-sm">
                  {shown
                    ? `The field: ${FIELD.name}.`
                    : "Each chapter of meadows ends with a report on what you were really doing."}
                </p>
                <ul className="mt-3 grid gap-2">
                  {FIELD.chapters.map((c) => {
                    const known = isRevealed(state, "flock", c.n);
                    return (
                      <li key={c.n}>
                        <button
                          type="button"
                          disabled={!known}
                          onClick={() => setOpen(c.n)}
                          className="flex w-full items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left disabled:opacity-60"
                          style={{ borderColor: LOOK.ink, background: "#fff" }}
                        >
                          <span
                            className="grid size-8 shrink-0 place-items-center rounded-full border-2"
                            style={{ ...FONT, borderColor: LOOK.ink }}
                          >
                            {known ? c.n : <LockIcon className="size-4" />}
                          </span>
                          <span className="leading-tight">
                            <span className="block" style={FONT}>
                              {known ? c.title : `Chapter ${c.n}`}
                            </span>
                            <span className="block text-sm">
                              {known
                                ? c.line
                                : `Sealed until meadow ${c.n * 5} is done`}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  onClick={() => setOpen(null)}
                  className="mt-4 h-11 w-full rounded-full border-2 text-lg"
                  style={{ ...FONT, borderColor: LOOK.ink, background: "#fff" }}
                >
                  Close
                </button>
              </div>
            ) : (
              <FieldReport
                field={FIELD}
                chapter={FIELD.chapters[open - 1]!}
                values={revealedValues(state, "flock", open)}
                look={{
                  ink: LOOK.ink,
                  paper: LOOK.paper,
                  accent: LOOK.accent,
                  font: "Sniglet",
                }}
                onAnswer={() => {}}
                onDone={() => setOpen("list")}
                doneLabel="Back to the notes"
              />
            )}
          </Overlay>
        </div>
      ) : null}
    </div>
  );
}

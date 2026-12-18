import type { Grid } from "./grid";

export interface ShareInput {
  /** "Today's Room · Dec 18" or a room's title. */
  label: string;
  /** Every painting the player checked, in order. The last one is the solve if solved. */
  attempts: Grid[];
  answer: Grid;
  solved: boolean;
  stars: 0 | 1 | 2 | 3;
  hintsUsed: number;
}

/**
 * A spoiler-free result: one line per check, one square per row of the canvas, filled when that
 * row was right. Nobody can copy the answer from it.
 */
export function shareText(input: ShareInput, url?: string): string {
  const lines = input.attempts.map((attempt) =>
    attempt
      .map((row, r) =>
        row.every((v, c) => v === input.answer[r]?.[c]) ? "🟪" : "⬜",
      )
      .join(""),
  );
  const stars = input.solved
    ? "✦".repeat(input.stars) + "·".repeat(3 - input.stars)
    : "unsolved";
  const checks = `${input.attempts.length} ${input.attempts.length === 1 ? "check" : "checks"}`;
  const hints = input.hintsUsed
    ? `, ${input.hintsUsed} ${input.hintsUsed === 1 ? "hint" : "hints"}`
    : "";
  return [
    `skaddosh Frames · ${input.label}`,
    `${stars} · ${checks}${hints}`,
    ...lines,
    ...(url ? [url] : []),
  ].join("\n");
}

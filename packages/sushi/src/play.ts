import type { Frame, LevelSpec, Step, SushiState } from "./game";

/**
 * What an app needs to play a level: how long each beat of a slide holds, what to cheer, the line
 * under the belt, and which badges a finished level earned.
 */

/** Milliseconds each beat holds before the next one shows. */
export function beatOf(step: Step): number {
  switch (step.type) {
    case "slide":
      return 120;
    case "serve":
      return step.fired.length ? 320 : 230;
    case "fall": {
      const most = Math.max(0, ...Object.values(step.drops));
      return 150 + Math.min(most, 6) * 45;
    }
    case "shuffle":
      return 520;
    case "end":
      return 200;
  }
}

/** The word that pops up over a serve, or null for a plain one. */
export function cheerOf(step: Extract<Step, { type: "serve" }>): string | null {
  if (step.wave >= 3) return "Omakase!";
  if (step.made.some((m) => m.power === "gold")) return "Gold plate!";
  if (step.fired.some((f) => f.power === "gold")) return "Whole kind!";
  if (step.wave >= 1) return "Chain!";
  if (step.made.length) return "Wasabi!";
  if (step.fired.length) return "Hot!";
  return null;
}

/** One line under the belt on what this level asks, teaching the rules as they come up. */
export function goalOf(spec: LevelSpec): string {
  const letters = spec.layout.join("");
  if (spec.level === 1)
    return "Drag a row or a column. Line up three of a kind to serve them.";
  if (spec.level === 2)
    return "Line up four for a dab of wasabi: serve it and the plates round it go too.";
  if (spec.level === 3 && /[sS]/.test(letters))
    return "Serve plates on soy spills to wipe them up.";
  if (spec.level === 4)
    return "Line up five for a gold plate: serve it and its whole kind goes.";
  if (spec.level === 5 && letters.includes("p"))
    return "Chopsticks lock a row and a column. Serve the pinned plate from the other way.";
  return "Meet every order before your moves run out.";
}

/** The badge ids (see the catalogue) a finished level earned, besides the score badges. */
export function featsOf(state: SushiState, won: boolean): string[] {
  const out: string[] = [];
  if (state.longest >= 5) out.push("gold-plate");
  if (state.bestCombo >= 4) out.push("conveyor");
  if (state.pinsFreed >= 3) out.push("chopsticks");
  if (
    won &&
    state.spec.level >= 5 &&
    state.spare >= Math.ceil(state.spec.moves / 2)
  )
    out.push("quick-service");
  return out;
}

/** The plates a beat took away: on the belt before it, gone after. */
export function goneIn(before: Frame["tiles"], after: Frame["tiles"]) {
  const left = new Set(after.map((t) => t.id));
  return before.flatMap((t, cell) =>
    !left.has(t.id) ? [{ tile: t, cell }] : [],
  );
}

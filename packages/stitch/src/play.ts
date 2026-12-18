import type { Frame, LevelSpec, Step, StitchState } from "./game";

/**
 * What an app needs to play a level: how long each beat of a thread holds, what to cheer, the
 * line under the hoop, and which badges a finished level earned.
 */

/** Milliseconds each beat holds before the next one shows. */
export function beatOf(step: Step): number {
  switch (step.type) {
    case "thread":
      return 60;
    case "sew":
      return step.loop || step.needles.length ? 360 : 240;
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

/** The word that pops up over a sewing, or null for a plain one. */
export function cheerOf(step: Extract<Step, { type: "sew" }>): string | null {
  if (step.loop && step.needles.length) return "Embroidered!";
  if (step.loop) return "Loop!";
  if (step.needles.length) return "Hemmed!";
  if (step.made !== null) return "Needle!";
  if (step.cells.length >= 5) return "Neat!";
  return null;
}

/** One line under the hoop on what this level asks, teaching the rules as they come up. */
export function goalOf(spec: LevelSpec): string {
  const letters = spec.layout.join("");
  if (spec.level === 1)
    return "Drag through touching beads of one colour, then let go to sew them off.";
  if (spec.level === 2)
    return "Bring the thread round to a bead on it to close a loop: every bead of that colour goes.";
  if (spec.level === 3 && /[tT]/.test(letters))
    return "Sew beads off a tear to mend it.";
  if (spec.level === 4)
    return "Thread six or more for a needle. Sew it off and its whole row goes.";
  if (spec.level === 5 && /[bB]/.test(letters))
    return "Sew beads off next to a button to loosen it.";
  return "Meet every goal before your moves run out.";
}

/** The badge ids (see the catalogue) a finished level earned, besides the score badges. */
export function featsOf(state: StitchState, won: boolean): string[] {
  const out: string[] = [];
  if (state.longest >= 10) out.push("long-thread");
  if (state.loops >= 3) out.push("loop-de-loop");
  if (state.needles >= 3) out.push("sharp");
  if (
    won &&
    state.spec.level >= 5 &&
    state.spare >= Math.ceil(state.spec.moves / 2)
  )
    out.push("quick-fingers");
  return out;
}

/** The beads a beat took away: on the cloth before it, gone after. */
export function goneIn(before: Frame["tiles"], after: Frame["tiles"]) {
  const left = new Set(after.map((t) => t.id));
  return before.flatMap((t, cell) =>
    !left.has(t.id) ? [{ tile: t, cell }] : [],
  );
}

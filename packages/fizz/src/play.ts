import type { FizzState, Frame, LevelSpec, Step } from "./game";

/**
 * What both apps need to play a level the same way: how long each beat of a tap holds, what
 * to cheer, the line under the crate, and which badges a finished level earned.
 */

/** Milliseconds each beat holds before the next one shows. */
export function beatOf(step: Step): number {
  switch (step.type) {
    case "pop":
      return step.fired.length ? 260 : 190;
    case "charge":
      return 380;
    case "fall": {
      const most = Math.max(0, ...Object.values(step.drops));
      return 150 + Math.min(most, 6) * 45;
    }
    case "shuffle":
      return 520;
    case "shower":
      return 160;
    case "end":
      return 200;
  }
}

/** The word that pops up over a tap, or null for a small pour. */
export function cheerOf(step: Extract<Step, { type: "pop" }>): string | null {
  if (step.wave === 0 && step.fired.length >= 2) return "Double fizz!";
  if (step.wave >= 3) return "Fizztastic!";
  if (step.wave >= 1) return "Chain!";
  if (step.made?.power === "fountain") return "Fountain!";
  if (step.made?.power === "cork") return "Pop!";
  return null;
}

/** One line under the crate on what this level asks, teaching the rules as they come up. */
export function goalOf(spec: LevelSpec): string {
  const letters = spec.layout.join("");
  if (spec.level === 1)
    return "Tap two or more touching bottles of one flavour to pour them.";
  if (spec.level === 2)
    return "Pour six at once to make a cork. Tap it to pop its whole row and column.";
  if (spec.level === 3)
    return "Pour nine at once for a fountain: it pours every bottle of its flavour.";
  if (spec.level === 4 && /[iI]/.test(letters))
    return "Pour bottles on or beside the ice to melt it.";
  if (spec.level === 6 && /[cC]/.test(letters))
    return "Pour bottles beside a crate to break it.";
  if (spec.level === 7)
    return "Tap a power that's touching another power and both go off together.";
  return "Meet every goal before your moves run out.";
}

/** The badge ids (see the catalogue) a finished level earned, besides the score badges. */
export function featsOf(state: FizzState, won: boolean): string[] {
  const out: string[] = [];
  if (state.biggest >= 15) out.push("glug");
  if (state.doubles >= 1) out.push("double-fizz");
  if (state.powersUsed >= 6) out.push("pop-star");
  if (
    won &&
    state.spec.level >= 5 &&
    state.spare >= Math.ceil(state.spec.moves / 2)
  )
    out.push("spare-moves");
  return out;
}

/** The bottles a beat took away: on the shelf before it, gone after. */
export function goneIn(before: Frame["tiles"], after: Frame["tiles"]) {
  const left = new Set(after.flatMap((t) => (t ? [t.id] : [])));
  return before.flatMap((t, cell) =>
    t && !left.has(t.id) ? [{ tile: t, cell }] : [],
  );
}

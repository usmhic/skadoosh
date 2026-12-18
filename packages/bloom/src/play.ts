import type { BloomState, Frame, Soil, Step } from "./game";

/**
 * What both apps need to play a level the same way: how long each beat of a move holds, what
 * to cheer, the line under the bed, and which badges a finished level earned.
 */

/** Milliseconds each beat holds before the next one shows. */
export function beatOf(step: Step): number {
  switch (step.type) {
    case "swap":
      return 170;
    case "clear":
      return 210;
    case "soil":
      return 90;
    case "fall": {
      const most = Math.max(0, ...Object.values(step.drops));
      return 150 + Math.min(most, 6) * 45;
    }
    case "roots":
      return 300;
    case "weeds":
      return 280;
    case "shuffle":
      return 520;
    case "shower":
      return 160;
    case "end":
      return 200;
  }
}

/** The word that pops up over a cascade, or null for a plain clear. */
export function cheerOf(step: Extract<Step, { type: "clear" }>): string | null {
  if (step.fired.length && step.combo < 2) return "Splash!";
  return (
    [null, null, "Lovely!", "Blooming!", "Glorious!"][step.combo] ??
    (step.combo > 4 ? "Paradise!" : null)
  );
}

/** One line under the bed on what this level asks, teaching the rules on the first levels. */
export function goalOf(level: number, soil: Soil[]): string {
  if (level === 1)
    return "Swap two flowers to line up three. Each flower you clear waters the soil under it.";
  if (level === 2)
    return "Line up four for a sprinkler that waters a whole line.";
  if (soil.includes("weed"))
    return "Clear flowers on or beside a weed to pull it, or it spreads.";
  if (level === 3)
    return "An L or T shape makes a bee. Five in a row makes a rain cloud.";
  return "Water every dry patch before your moves run out.";
}

/** The badge ids (see the catalogue) a finished level earned, besides the score badges. */
export function featsOf(state: BloomState, won: boolean): string[] {
  const out: string[] = [];
  if (state.bestCombo >= 4) out.push("chain");
  if (state.powersUsed >= 5) out.push("rainmaker");
  if (
    won &&
    state.spec.level >= 5 &&
    state.spare >= Math.ceil(state.spec.moves / 2)
  )
    out.push("spare-moves");
  return out;
}

/** The flowers a beat took away: on the board before it, gone after. */
export function goneIn(before: Frame["tiles"], after: Frame["tiles"]) {
  const left = new Set(after.flatMap((t) => (t ? [t.id] : [])));
  return before.flatMap((t, cell) =>
    t && !left.has(t.id) ? [{ tile: t, cell }] : [],
  );
}

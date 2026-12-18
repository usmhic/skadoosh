/**
 * Every sound in the games, written as data. A cue is a few tones; each tone is one oscillator
 * (or a burst of noise) with a pitch that may glide, a quick attack and a fade. Keeping them as
 * data means they can be tested without a browser and tuned in one place.
 */

export type Wave = "sine" | "triangle" | "square" | "sawtooth" | "noise";

export interface Tone {
  wave: Wave;
  /** Start pitch in Hz. For noise, the centre of its band. */
  from: number;
  /** End pitch in Hz, glided to over the tone. Defaults to `from`. */
  to?: number;
  /** Seconds after the cue starts. */
  at?: number;
  /** Seconds from start to silence. */
  dur: number;
  /** Peak loudness, 0 to 1, before the master volume. */
  gain: number;
  /** Seconds to reach the peak. */
  attack?: number;
  /** A low-pass filter's cut-off in Hz, to soften bright waves. */
  lowpass?: number;
}

export type Cue = readonly Tone[];

/** Notes of the C major scale around middle C, for tunes and chimes. */
export const NOTE = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  G4: 392,
  A4: 440,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880,
  C6: 1046.5,
} as const;

const arpeggio = (
  notes: number[],
  step: number,
  wave: Wave,
  gain: number,
  dur = 0.22,
): Tone[] => notes.map((from, i) => ({ wave, from, at: i * step, dur, gain }));

export const CUES = {
  // ── Shared: menus, rewards, endings ───────────────────────────────────────
  tap: [{ wave: "triangle", from: 660, to: 620, dur: 0.06, gain: 0.18 }],
  start: arpeggio([NOTE.C5, NOTE.G5], 0.07, "triangle", 0.2, 0.16),
  clear: arpeggio(
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6],
    0.08,
    "triangle",
    0.22,
    0.3,
  ),
  star: [
    { wave: "sine", from: NOTE.E5 * 2, dur: 0.35, gain: 0.16 },
    { wave: "sine", from: NOTE.A5 * 2, at: 0.06, dur: 0.4, gain: 0.12 },
  ],
  coin: [
    { wave: "square", from: 988, dur: 0.07, gain: 0.08, lowpass: 3000 },
    {
      wave: "square",
      from: 1319,
      at: 0.07,
      dur: 0.18,
      gain: 0.08,
      lowpass: 3000,
    },
  ],
  rankUp: arpeggio(
    [NOTE.G4, NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6],
    0.09,
    "triangle",
    0.22,
    0.4,
  ),
  hurt: [
    { wave: "square", from: 220, to: 90, dur: 0.28, gain: 0.16, lowpass: 900 },
    { wave: "noise", from: 400, dur: 0.12, gain: 0.12 },
  ],
  over: arpeggio([NOTE.G4, NOTE.E4, NOTE.C4], 0.16, "triangle", 0.2, 0.45),

  // ── Bumble: a bee in a meadow ─────────────────────────────────────────────
  dart: [
    {
      wave: "sawtooth",
      from: 170,
      to: 260,
      dur: 0.18,
      gain: 0.08,
      lowpass: 900,
    },
  ],
  land: [
    { wave: "triangle", from: NOTE.C5, dur: 0.25, gain: 0.2 },
    { wave: "sine", from: NOTE.G5, at: 0.04, dur: 0.3, gain: 0.12 },
  ],
  pollen: [{ wave: "sine", from: 1500, to: 1800, dur: 0.05, gain: 0.08 }],

  // ── Croak: a frog on a pond ───────────────────────────────────────────────
  croak: [
    {
      wave: "sawtooth",
      from: 150,
      to: 95,
      dur: 0.12,
      gain: 0.16,
      lowpass: 650,
    },
    {
      wave: "sawtooth",
      from: 135,
      to: 85,
      at: 0.09,
      dur: 0.14,
      gain: 0.14,
      lowpass: 600,
    },
  ],
  croakBig: [
    { wave: "sawtooth", from: 120, to: 70, dur: 0.16, gain: 0.2, lowpass: 600 },
    {
      wave: "sawtooth",
      from: 110,
      to: 65,
      at: 0.12,
      dur: 0.18,
      gain: 0.18,
      lowpass: 560,
    },
    {
      wave: "sawtooth",
      from: 100,
      to: 60,
      at: 0.26,
      dur: 0.22,
      gain: 0.14,
      lowpass: 520,
    },
  ],
  bonk: [
    { wave: "noise", from: 1400, dur: 0.05, gain: 0.14 },
    { wave: "triangle", from: 520, to: 340, dur: 0.07, gain: 0.12 },
  ],
  splash: [{ wave: "noise", from: 900, to: 300, dur: 0.35, gain: 0.16 }],

  // ── Mow: a mower on a lawn ────────────────────────────────────────────────
  mow: [
    { wave: "sawtooth", from: 72, dur: 0.07, gain: 0.08, lowpass: 420 },
    { wave: "noise", from: 2600, dur: 0.04, gain: 0.05 },
  ],
  snip: [{ wave: "noise", from: 4200, dur: 0.03, gain: 0.07 }],

  // ── Magnet Golf: a steel ball on felt ─────────────────────────────────────
  putt: [
    { wave: "sine", from: 190, to: 120, dur: 0.09, gain: 0.22 },
    { wave: "noise", from: 2000, dur: 0.03, gain: 0.06 },
  ],
  clunk: [
    { wave: "square", from: 220, dur: 0.12, gain: 0.1, lowpass: 1200 },
    { wave: "triangle", from: 333, dur: 0.16, gain: 0.1 },
  ],
  cup: [
    { wave: "sine", from: NOTE.A5, dur: 0.12, gain: 0.16 },
    { wave: "sine", from: NOTE.E5 * 2, at: 0.1, dur: 0.35, gain: 0.14 },
  ],

  // ── Big Fish: under the sea ───────────────────────────────────────────────
  gulp: [{ wave: "sine", from: 520, to: 220, dur: 0.08, gain: 0.18 }],
  bigGulp: [
    { wave: "sine", from: 300, to: 110, dur: 0.14, gain: 0.24 },
    { wave: "sine", from: 700, to: 1100, at: 0.1, dur: 0.07, gain: 0.08 },
  ],
  bubble: [
    { wave: "sine", from: 380, to: 900, dur: 0.08, gain: 0.12 },
    { wave: "sine", from: 500, to: 1200, at: 0.07, dur: 0.07, gain: 0.08 },
  ],
  whoosh: [
    { wave: "noise", from: 500, to: 1800, dur: 0.3, gain: 0.1, attack: 0.12 },
  ],

  // ── Moon Base: cranes, clamps and rockets ─────────────────────────────────
  release: [
    { wave: "triangle", from: 900, to: 600, dur: 0.06, gain: 0.1 },
    { wave: "noise", from: 3000, dur: 0.04, gain: 0.04 },
  ],
  dock: [
    { wave: "square", from: 160, dur: 0.08, gain: 0.1, lowpass: 900 },
    { wave: "triangle", from: 640, to: 600, at: 0.02, dur: 0.18, gain: 0.08 },
  ],
  thrust: [
    { wave: "noise", from: 300, to: 900, dur: 1.2, gain: 0.16, attack: 0.3 },
    { wave: "sine", from: 70, to: 110, dur: 1.2, gain: 0.14, attack: 0.3 },
  ],

  // ── Conveyor Panic: points, rollers and chutes ──────────────────────────
  clack: [
    {
      wave: "square",
      from: 300,
      to: 240,
      dur: 0.05,
      gain: 0.08,
      lowpass: 1600,
    },
    { wave: "noise", from: 2600, dur: 0.03, gain: 0.06 },
  ],
  thud: [
    { wave: "sine", from: 140, to: 70, dur: 0.12, gain: 0.22 },
    { wave: "noise", from: 700, dur: 0.06, gain: 0.06 },
  ],
  klaxon: [
    {
      wave: "sawtooth",
      from: 330,
      to: 300,
      dur: 0.22,
      gain: 0.07,
      lowpass: 1400,
    },
    {
      wave: "sawtooth",
      from: 330,
      to: 300,
      at: 0.26,
      dur: 0.22,
      gain: 0.07,
      lowpass: 1400,
    },
  ],

  // ── Last Drop: a tap, a glass and a head of foam ──────────────────────────
  /** One gulp of a pour; played over and over, pitched up as the glass fills. */
  pour: [
    { wave: "noise", from: 500, to: 650, dur: 0.16, gain: 0.08, attack: 0.03 },
    { wave: "sine", from: 260, to: 300, dur: 0.1, gain: 0.05 },
  ],
  fizz: [
    { wave: "noise", from: 6000, to: 4000, dur: 0.5, gain: 0.04, attack: 0.1 },
  ],

  // ── Fizz: a cork out of a bottle, a crate splitting ──────────────────────
  cork: [
    { wave: "sine", from: 1100, to: 380, dur: 0.07, gain: 0.2 },
    {
      wave: "noise",
      from: 5000,
      to: 3000,
      at: 0.03,
      dur: 0.3,
      gain: 0.05,
      attack: 0.04,
    },
  ],
  crack: [
    { wave: "noise", from: 1400, to: 700, dur: 0.07, gain: 0.12 },
    { wave: "sine", from: 180, to: 120, dur: 0.06, gain: 0.1 },
  ],

  // ── Crab Rally: a beach ball off a shell, a gull put out ─────────────────
  boing: [
    { wave: "sine", from: 300, to: 520, dur: 0.12, gain: 0.2 },
    { wave: "noise", from: 1800, dur: 0.03, gain: 0.06 },
  ],
  squawk: [
    {
      wave: "sawtooth",
      from: 900,
      to: 1300,
      dur: 0.08,
      gain: 0.07,
      lowpass: 2400,
    },
    {
      wave: "sawtooth",
      from: 1200,
      to: 800,
      at: 0.09,
      dur: 0.12,
      gain: 0.06,
      lowpass: 2200,
    },
  ],

  // ── Bluff Club: dice in a leather cup ─────────────────────────────────────
  rattle: [
    { wave: "noise", from: 2400, dur: 0.04, gain: 0.08 },
    { wave: "noise", from: 1900, at: 0.06, dur: 0.04, gain: 0.07 },
    { wave: "noise", from: 2600, at: 0.11, dur: 0.04, gain: 0.08 },
    { wave: "noise", from: 2100, at: 0.17, dur: 0.05, gain: 0.07 },
    { wave: "sine", from: 120, to: 90, at: 0.22, dur: 0.08, gain: 0.12 },
  ],
  slam: [
    { wave: "sine", from: 110, to: 60, dur: 0.16, gain: 0.26 },
    { wave: "noise", from: 900, dur: 0.08, gain: 0.1 },
  ],

  // ── Puzzles: cards, tiles and pencils ─────────────────────────────────────
  place: [{ wave: "triangle", from: 440, to: 420, dur: 0.07, gain: 0.16 }],
  pick: [{ wave: "triangle", from: 760, dur: 0.05, gain: 0.12 }],
  wrong: [
    { wave: "square", from: 180, to: 150, dur: 0.16, gain: 0.08, lowpass: 700 },
  ],
  right: arpeggio([NOTE.E5, NOTE.A5], 0.06, "sine", 0.16, 0.18),
  tick: [{ wave: "square", from: 2000, dur: 0.02, gain: 0.04, lowpass: 4000 }],
} satisfies Record<string, Cue>;

export type CueName = keyof typeof CUES;

/** A gentle background tune: notes picked from a scale, one beat at a time. */
export interface Mood {
  /** Root pitch in Hz. */
  root: number;
  /** Semitones above the root that may sound. */
  scale: readonly number[];
  bpm: number;
  wave: Wave;
  /** Chance that a beat plays a note. */
  density: number;
  gain: number;
  lowpass?: number;
}

export const MOODS = {
  meadow: {
    root: NOTE.C4,
    scale: [0, 2, 4, 7, 9, 12],
    bpm: 88,
    wave: "triangle",
    density: 0.55,
    gain: 0.05,
  },
  pond: {
    root: NOTE.A4 / 2,
    scale: [0, 3, 5, 7, 10, 12],
    bpm: 72,
    wave: "sine",
    density: 0.5,
    gain: 0.07,
  },
  garden: {
    root: NOTE.G4 / 2,
    scale: [0, 2, 4, 7, 9, 12, 14],
    bpm: 96,
    wave: "triangle",
    density: 0.45,
    gain: 0.05,
  },
  golf: {
    root: NOTE.D4 / 2,
    scale: [0, 4, 6, 7, 11, 12, 14],
    bpm: 80,
    wave: "sine",
    density: 0.45,
    gain: 0.07,
  },
  sea: {
    root: NOTE.E4 / 2,
    scale: [0, 2, 3, 7, 9, 12],
    bpm: 64,
    wave: "sine",
    density: 0.4,
    gain: 0.07,
    lowpass: 1400,
  },
  space: {
    root: NOTE.A4 / 2,
    scale: [0, 2, 7, 9, 12, 14, 19],
    bpm: 60,
    wave: "sine",
    density: 0.35,
    gain: 0.06,
    lowpass: 1800,
  },
  factory: {
    root: NOTE.D4 / 2,
    scale: [0, 3, 5, 7, 10, 12],
    bpm: 116,
    wave: "square",
    density: 0.4,
    gain: 0.035,
    lowpass: 900,
  },
  lounge: {
    root: NOTE.A4 / 2,
    scale: [0, 3, 5, 7, 10, 12, 15],
    bpm: 92,
    wave: "triangle",
    density: 0.42,
    gain: 0.045,
    lowpass: 1600,
  },
  parlour: {
    root: NOTE.D4 / 2,
    scale: [0, 3, 5, 6, 7, 10, 12],
    bpm: 78,
    wave: "triangle",
    density: 0.4,
    gain: 0.045,
    lowpass: 1300,
  },
  soda: {
    root: NOTE.E4 / 2,
    scale: [0, 2, 4, 7, 9, 12, 16],
    bpm: 104,
    wave: "triangle",
    density: 0.42,
    gain: 0.045,
  },
  study: {
    root: NOTE.C4,
    scale: [0, 4, 7, 11, 12, 14],
    bpm: 70,
    wave: "sine",
    density: 0.35,
    gain: 0.05,
  },
} satisfies Record<string, Mood>;

export type MoodName = keyof typeof MOODS;

/**
 * What one beat of a mood plays: a bass root every eighth beat, otherwise maybe one note of the
 * scale. `rnd` returns numbers in [0, 1), so tests can pass a fixed sequence.
 */
export function moodBeat(mood: Mood, beat: number, rnd: () => number): Tone[] {
  const beatSeconds = 60 / mood.bpm;
  const tones: Tone[] = [];
  if (beat % 8 === 0)
    tones.push({
      wave: "sine",
      from: mood.root / 2,
      dur: beatSeconds * 4,
      gain: mood.gain * 1.2,
      attack: 0.3,
    });
  if (rnd() < mood.density) {
    const step = mood.scale[Math.floor(rnd() * mood.scale.length)]!;
    tones.push({
      wave: mood.wave,
      from: mood.root * 2 ** (step / 12) * (rnd() < 0.25 ? 2 : 1),
      dur: beatSeconds * (rnd() < 0.3 ? 2 : 1.2),
      gain: mood.gain,
      attack: 0.02,
      lowpass: mood.lowpass,
    });
  }
  return tones;
}

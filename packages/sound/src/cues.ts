/**
 * Every sound in the games, written as data. A cue is a few tones; each tone is one oscillator
 * (or a burst of noise) with a pitch that may glide, a quick attack and a fade. Keeping them as
 * data means they can be tested without a browser and tuned in one place.
 */

export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';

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

const arpeggio = (notes: number[], step: number, wave: Wave, gain: number, dur = 0.22): Tone[] =>
  notes.map((from, i) => ({ wave, from, at: i * step, dur, gain }));

export const CUES = {
  // ── Shared: menus, rewards, endings ───────────────────────────────────────
  tap: [{ wave: 'triangle', from: 660, to: 620, dur: 0.06, gain: 0.18 }],
  start: arpeggio([NOTE.C5, NOTE.G5], 0.07, 'triangle', 0.2, 0.16),
  clear: arpeggio([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6], 0.08, 'triangle', 0.22, 0.3),
  star: [
    { wave: 'sine', from: NOTE.E5 * 2, dur: 0.35, gain: 0.16 },
    { wave: 'sine', from: NOTE.A5 * 2, at: 0.06, dur: 0.4, gain: 0.12 },
  ],
  coin: [
    { wave: 'square', from: 988, dur: 0.07, gain: 0.08, lowpass: 3000 },
    {
      wave: 'square',
      from: 1319,
      at: 0.07,
      dur: 0.18,
      gain: 0.08,
      lowpass: 3000,
    },
  ],
  rankUp: arpeggio([NOTE.G4, NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6], 0.09, 'triangle', 0.22, 0.4),
  over: arpeggio([NOTE.G4, NOTE.E4, NOTE.C4], 0.16, 'triangle', 0.2, 0.45),

  // ── Small moments the games share ─────────────────────────────────────────
  pollen: [{ wave: 'sine', from: 1500, to: 1800, dur: 0.05, gain: 0.08 }],
  whoosh: [{ wave: 'noise', from: 500, to: 1800, dur: 0.3, gain: 0.1, attack: 0.12 }],
  release: [
    { wave: 'triangle', from: 900, to: 600, dur: 0.06, gain: 0.1 },
    { wave: 'noise', from: 3000, dur: 0.04, gain: 0.04 },
  ],

  // ── Conveyor Panic: points, rollers and chutes ──────────────────────────
  clack: [
    {
      wave: 'square',
      from: 300,
      to: 240,
      dur: 0.05,
      gain: 0.08,
      lowpass: 1600,
    },
    { wave: 'noise', from: 2600, dur: 0.03, gain: 0.06 },
  ],
  thud: [
    { wave: 'sine', from: 140, to: 70, dur: 0.12, gain: 0.22 },
    { wave: 'noise', from: 700, dur: 0.06, gain: 0.06 },
  ],
  klaxon: [
    {
      wave: 'sawtooth',
      from: 330,
      to: 300,
      dur: 0.22,
      gain: 0.07,
      lowpass: 1400,
    },
    {
      wave: 'sawtooth',
      from: 330,
      to: 300,
      at: 0.26,
      dur: 0.22,
      gain: 0.07,
      lowpass: 1400,
    },
  ],

  // ── Puzzles: cards, tiles and pencils ─────────────────────────────────────
  place: [{ wave: 'triangle', from: 440, to: 420, dur: 0.07, gain: 0.16 }],
  pick: [{ wave: 'triangle', from: 760, dur: 0.05, gain: 0.12 }],
  wrong: [{ wave: 'square', from: 180, to: 150, dur: 0.16, gain: 0.08, lowpass: 700 }],
  right: arpeggio([NOTE.E5, NOTE.A5], 0.06, 'sine', 0.16, 0.18),
  tick: [{ wave: 'square', from: 2000, dur: 0.02, gain: 0.04, lowpass: 4000 }],

  // ── Quick games: hops, catches, pops ────────────────────────────────────
  hop: [
    { wave: 'triangle', from: 380, to: 760, dur: 0.08, gain: 0.14 },
    { wave: 'noise', from: 1800, to: 3600, dur: 0.07, gain: 0.05 },
  ],
  gem: [
    { wave: 'sine', from: 1318.5, dur: 0.12, gain: 0.12 },
    { wave: 'sine', from: 1975.5, at: 0.05, dur: 0.22, gain: 0.1 },
    { wave: 'triangle', from: 2637, at: 0.05, dur: 0.1, gain: 0.04 },
  ],
  chime: [
    { wave: 'sine', from: NOTE.A5, dur: 0.3, gain: 0.13 },
    { wave: 'sine', from: NOTE.A5 * 2, dur: 0.18, gain: 0.05 },
  ],
  combo: arpeggio([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E5 * 2], 0.045, 'square', 0.07, 0.12),
  crack: [
    { wave: 'noise', from: 2600, to: 900, dur: 0.18, gain: 0.22 },
    { wave: 'square', from: 160, to: 70, dur: 0.2, gain: 0.08, lowpass: 900 },
  ],
  pop: [
    { wave: 'noise', from: 1500, to: 400, dur: 0.12, gain: 0.3 },
    { wave: 'sine', from: 220, to: 60, dur: 0.15, gain: 0.25 },
  ],
  squeak: [{ wave: 'sine', from: 520, to: 560, dur: 0.06, gain: 0.05 }],
  fizzle: [
    { wave: 'sawtooth', from: 700, to: 120, dur: 0.55, gain: 0.06, lowpass: 1500 },
    { wave: 'noise', from: 900, to: 300, dur: 0.5, gain: 0.05 },
  ],
  boom: [
    { wave: 'sine', from: 120, to: 40, dur: 0.5, gain: 0.3 },
    { wave: 'noise', from: 600, to: 120, dur: 0.45, gain: 0.2 },
  ],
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
    wave: 'triangle',
    density: 0.55,
    gain: 0.05,
  },
  factory: {
    root: NOTE.D4 / 2,
    scale: [0, 3, 5, 7, 10, 12],
    bpm: 116,
    wave: 'square',
    density: 0.4,
    gain: 0.035,
    lowpass: 900,
  },
  /** The quick games: bright and a little faster, so a run feels like a run. */
  arcade: {
    root: NOTE.C4,
    scale: [0, 2, 4, 7, 9, 12],
    bpm: 132,
    wave: 'square',
    density: 0.5,
    gain: 0.03,
    lowpass: 2200,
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
      wave: 'sine',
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

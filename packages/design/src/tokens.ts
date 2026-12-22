import { oklch, type Oklch } from './color';

/**
 * skadoosh's look: printed paper rather than a glowing screen. Warm paper and warm ink, the
 * brand's violet, coral and amber used as flat inks, a few naturals beside them (moss, sea,
 * clay), ink outlines and hard offset shadows like a sticker or a board-game box.
 *
 * These are the one source of the look for the web games and the phone app. The web reads them
 * as CSS variables from tokens.css (generated: `pnpm --filter @skaddosh/design css`); the app
 * reads them as hex through `palette()`.
 */
export const colors = {
  light: {
    /** Always-dark ink and always-light paper, for things printed on a coloured plate. */
    ink: oklch(0.23, 0.014, 60),
    paper: oklch(0.975, 0.012, 85),
    background: oklch(0.955, 0.017, 84),
    foreground: oklch(0.23, 0.014, 60),
    card: oklch(0.982, 0.01, 85),
    muted: oklch(0.918, 0.02, 82),
    mutedForeground: oklch(0.47, 0.017, 60),
    primary: oklch(0.23, 0.014, 60),
    primaryForeground: oklch(0.975, 0.012, 85),
    accent: oklch(0.92, 0.04, 60),
    accentForeground: oklch(0.35, 0.08, 40),
    border: oklch(0.85, 0.022, 78),
    ring: oklch(0.6, 0.17, 36),
    destructive: oklch(0.56, 0.19, 28),
    brand1: oklch(0.47, 0.19, 282),
    brand2: oklch(0.64, 0.18, 36),
    brand3: oklch(0.8, 0.14, 78),
    hot: oklch(0.64, 0.18, 36),
    hotForeground: oklch(0.975, 0.012, 85),
    hotSoft: oklch(0.93, 0.045, 55),
    cold: oklch(0.5, 0.09, 230),
    coldSoft: oklch(0.93, 0.025, 230),
    verified: oklch(0.52, 0.1, 145),
    /** The Frames gallery: a warm wall, ink frames, and paper mats. */
    wall: oklch(0.94, 0.02, 82),
    frame: oklch(0.23, 0.014, 60),
    mat: oklch(0.985, 0.008, 85),
    /** Five paints from the brand inks and two naturals: violet, coral, amber, sea, moss. */
    paint0: oklch(0.93, 0.012, 82),
    paint1: oklch(0.47, 0.19, 282),
    paint2: oklch(0.64, 0.18, 36),
    paint3: oklch(0.8, 0.14, 78),
    paint4: oklch(0.52, 0.09, 230),
    paint5: oklch(0.56, 0.1, 145),
    /** The hard shadow under a printed sticker. */
    shadow: oklch(0.23, 0.014, 60),
  },
  dark: {
    ink: oklch(0.23, 0.014, 60),
    paper: oklch(0.975, 0.012, 85),
    background: oklch(0.205, 0.012, 60),
    foreground: oklch(0.95, 0.015, 84),
    card: oklch(0.245, 0.013, 60),
    muted: oklch(0.285, 0.014, 60),
    mutedForeground: oklch(0.74, 0.018, 75),
    primary: oklch(0.95, 0.015, 84),
    primaryForeground: oklch(0.205, 0.012, 60),
    accent: oklch(0.31, 0.04, 45),
    accentForeground: oklch(0.9, 0.05, 60),
    border: oklch(0.95, 0.015, 84, 0.14),
    ring: oklch(0.72, 0.15, 40),
    destructive: oklch(0.68, 0.17, 28),
    brand1: oklch(0.66, 0.16, 282),
    brand2: oklch(0.72, 0.16, 38),
    brand3: oklch(0.84, 0.13, 80),
    hot: oklch(0.72, 0.16, 38),
    hotForeground: oklch(0.205, 0.012, 60),
    hotSoft: oklch(0.32, 0.06, 42),
    cold: oklch(0.74, 0.09, 230),
    coldSoft: oklch(0.3, 0.04, 230),
    verified: oklch(0.74, 0.11, 145),
    wall: oklch(0.225, 0.013, 60),
    frame: oklch(0.13, 0.01, 60),
    mat: oklch(0.29, 0.014, 60),
    paint0: oklch(0.33, 0.014, 60),
    paint1: oklch(0.66, 0.16, 282),
    paint2: oklch(0.72, 0.16, 38),
    paint3: oklch(0.84, 0.13, 80),
    paint4: oklch(0.7, 0.09, 230),
    paint5: oklch(0.72, 0.11, 145),
    shadow: oklch(0, 0, 0, 0.55),
  },
} satisfies Record<'light' | 'dark', Record<string, Oklch>>;

export type Scheme = keyof typeof colors;
export type ColorName = keyof (typeof colors)['light'];

/** Type: a serif with character for names and numbers, a plain sans for everything else. */
export const fonts = {
  display: { family: 'Fraunces', fallback: 'Georgia, serif' },
  sans: { family: 'Geist', fallback: 'system-ui, sans-serif' },
} as const;

/** Type sizes in pixels, with their line heights. */
export const type = {
  caption: { size: 12, line: 16 },
  small: { size: 14, line: 20 },
  body: { size: 16, line: 24 },
  lead: { size: 18, line: 26 },
  title: { size: 24, line: 30 },
  headline: { size: 32, line: 36 },
  hero: { size: 48, line: 52 },
} as const;

/** Spacing steps in pixels: 4 apart at the small end. */
export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
} as const;

/** Corner radii in pixels. `pill` is any size larger than the element. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

/** The ink outline and the hard drop shadow of a printed sticker. */
export const print = { border: 2, drop: 4, pressed: 1 } as const;

/** How things move: quick presses, soft settles, and a spring for pieces landing. */
export const motion = {
  press: 120,
  quick: 180,
  settle: 280,
  slow: 480,
  ease: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  spring: { damping: 14, stiffness: 220, mass: 0.8 },
} as const;

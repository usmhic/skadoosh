/**
 * Colours are written in OKLCH, the way the web stylesheet uses them, and converted to sRGB hex
 * for places that can't read OKLCH, like React Native.
 */
export type Oklch = readonly [l: number, c: number, h: number, alpha?: number];

export function oklch(l: number, c: number, h: number, alpha?: number): Oklch {
  return alpha === undefined ? [l, c, h] : [l, c, h, alpha];
}

/** The colour as CSS, for the web. */
export function css([l, c, h, a]: Oklch): string {
  const base = `${round(l, 3)} ${round(c, 3)} ${round(h, 2)}`;
  return a === undefined
    ? `oklch(${base})`
    : `oklch(${base} / ${round(a * 100, 1)}%)`;
}

/** The colour as #rrggbb, or #rrggbbaa when it has an alpha, clipped into sRGB. */
export function hex([l, c, h, a]: Oklch): string {
  const rad = (h * Math.PI) / 180;
  const A = c * Math.cos(rad);
  const B = c * Math.sin(rad);
  const l_ = l + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = l - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = l - 0.0894841775 * A - 1.291485548 * B;
  const L = l_ ** 3;
  const M = m_ ** 3;
  const S = s_ ** 3;
  const lin = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  const out = lin.map((v) => {
    const x = Math.min(1, Math.max(0, v));
    const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
    return byte(g);
  });
  if (a !== undefined) out.push(byte(a));
  return `#${out.join("")}`;
}

function byte(v: number): string {
  return Math.round(Math.min(1, Math.max(0, v)) * 255)
    .toString(16)
    .padStart(2, "0");
}

function round(v: number, places: number): number {
  const f = 10 ** places;
  return Math.round(v * f) / f;
}

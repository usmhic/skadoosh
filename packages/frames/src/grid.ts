/**
 * A Frames canvas: a small square grid of paint. 0 is bare canvas, 1 to 5 are the five paints.
 * Grids are plain arrays of rows so they serialize to JSON and compare cheaply.
 */

export const SIZE = 5;

/** 0 is bare canvas. 1 to 5 are the paints, in palette order. */
export type Color = 0 | 1 | 2 | 3 | 4 | 5;
export type Grid = Color[][];

export const PAINTS: readonly Exclude<Color, 0>[] = [1, 2, 3, 4, 5];

/**
 * The five paints come from the skaddosh brand: violet ink, coral and amber from the mark's
 * gradient, glacier from Cold Kudos, and moss from the verified badge.
 */
export const PALETTE: Record<
  Exclude<Color, 0>,
  { name: string; letter: string; emoji: string }
> = {
  1: { name: "violet", letter: "V", emoji: "🟪" },
  2: { name: "coral", letter: "C", emoji: "🟥" },
  3: { name: "amber", letter: "A", emoji: "🟨" },
  4: { name: "glacier", letter: "G", emoji: "🟦" },
  5: { name: "moss", letter: "M", emoji: "🟩" },
};

export function colorName(color: Color): string {
  return color === 0 ? "bare" : PALETTE[color].name;
}

export function emptyGrid(size = SIZE): Grid {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 0 as Color),
  );
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => row.slice());
}

export function gridsEqual(a: Grid, b: Grid): boolean {
  if (a.length !== b.length) return false;
  for (let r = 0; r < a.length; r++) {
    const ra = a[r]!;
    const rb = b[r]!;
    if (ra.length !== rb.length) return false;
    for (let c = 0; c < ra.length; c++) if (ra[c] !== rb[c]) return false;
  }
  return true;
}

/** Cells where two same-sized grids differ. */
export function diffCount(a: Grid, b: Grid): number {
  let n = 0;
  for (let r = 0; r < a.length; r++)
    for (let c = 0; c < a[r]!.length; c++) if (a[r]![c] !== b[r]?.[c]) n++;
  return n;
}

export function cell(grid: Grid, r: number, c: number): Color {
  return grid[r]?.[c] ?? 0;
}

/** Builds a grid from rows of letters: "." is bare, V C A G M are the paints. */
export function fromRows(rows: readonly string[]): Grid {
  const byLetter = new Map<string, Color>([[".", 0]]);
  for (const p of PAINTS) byLetter.set(PALETTE[p].letter, p);
  const size = rows.length;
  return rows.map((row, r) => {
    const letters = row.replace(/\s+/g, "");
    if (letters.length !== size)
      throw new Error(
        `Row ${r + 1} has ${letters.length} cells, expected ${size}.`,
      );
    return [...letters].map((ch) => {
      const color = byLetter.get(ch.toUpperCase());
      if (color === undefined)
        throw new Error(`Unknown paint "${ch}" in row ${r + 1}.`);
      return color;
    });
  });
}

export function toRows(grid: Grid): string[] {
  return grid.map((row) =>
    row.map((c) => (c === 0 ? "." : PALETTE[c].letter)).join(""),
  );
}

export function gridKey(grid: Grid): string {
  return grid.map((row) => row.join("")).join("/");
}

export function paintCount(grid: Grid): number {
  let n = 0;
  for (const row of grid) for (const c of row) if (c !== 0) n++;
  return n;
}

export function colorsIn(grid: Grid): Set<Exclude<Color, 0>> {
  const set = new Set<Exclude<Color, 0>>();
  for (const row of grid) for (const c of row) if (c !== 0) set.add(c);
  return set;
}

/** A small seeded random source (mulberry32), so a run can be replayed and tested. */
export interface Random {
  next(): number;
  range(min: number, max: number): number;
}

export function createRandom(seed: number): Random {
  let a = seed >>> 0 || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, range: (min, max) => min + (max - min) * next() };
}

/** A whole number from min to max, both included. */
export function int(rnd: Random, min: number, max: number): number {
  return min + Math.floor(rnd.next() * (max - min + 1));
}

export function pick<T>(rnd: Random, items: readonly T[]): T {
  return items[Math.floor(rnd.next() * items.length)]!;
}

/** A shuffled copy. */
export function shuffle<T>(rnd: Random, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd.next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

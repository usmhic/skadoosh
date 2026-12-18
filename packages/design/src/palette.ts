import { hex } from "./color";
import { colors, type ColorName, type Scheme } from "./tokens";

export type Palette = Record<ColorName, string>;

const cache: Partial<Record<Scheme, Palette>> = {};

/** Every colour of a scheme as hex, for places that can't read OKLCH, like React Native. */
export function palette(scheme: Scheme): Palette {
  return (cache[scheme] ??= Object.fromEntries(
    Object.entries(colors[scheme]).map(([k, v]) => [k, hex(v)]),
  ) as Palette);
}

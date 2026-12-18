import { LOOK, slotShapes, tileShapes, type Power } from "@skaddosh/fizz";
import type { Shape } from "@skaddosh/design";
import { memo } from "react";
import Svg, { G, Rect } from "react-native-svg";
import { Shapes } from "../../ui/shapes";

/** Fizz's look on the phone: the shared colours plus the app's fonts for it. */
export const FIZZ_LOOK = {
  ...LOOK,
  font: "Sniglet_800ExtraBold",
  fontBody: "Sniglet_400Regular",
} as const;

export const TileArt = memo(function TileArt({
  kind,
  power,
  crate,
  size,
}: {
  kind: number;
  power?: Power;
  crate?: number;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={tileShapes(kind, power, crate)} />
    </Svg>
  );
});

export const SlotArt = memo(function SlotArt({
  ice,
  size,
}: {
  ice: number;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={slotShapes(ice)} />
    </Svg>
  );
});

/** A small picture for a goal chip. */
export function Icon({ shapes, size }: { shapes: Shape[]; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={shapes} />
    </Svg>
  );
}

/** The home screen card: a crate of bottles with a cork about to pop. */
export function FizzCover({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const kinds = [0, 1, 1, 3, 2, 0, 1, 3, 2, 2, 4, 0, 3, 2, 5];
  const powers: Record<number, Power> = { 6: "cork", 12: "fountain" };
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 160 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <Rect width={160} height={100} fill={LOOK.wall} />
      <Rect x={22} y={14} width={116} height={74} rx={8} fill={LOOK.shelf} />
      {kinds.map((k, i) => {
        const c = i % 5;
        const r = Math.floor(i / 5);
        return (
          <G
            key={i}
            transform={`translate(${27 + c * 21.5} ${19 + r * 21.5}) scale(0.52)`}
          >
            <Shapes shapes={slotShapes(r === 2 && c < 3 ? 1 : 0)} />
            <Shapes shapes={tileShapes(k, powers[i])} />
          </G>
        );
      })}
    </Svg>
  );
}

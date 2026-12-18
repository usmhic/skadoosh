import type { Shape } from "@skaddosh/design";
import { LOOK, slotShapes, tileShapes, type Power } from "@skaddosh/sushi";
import { memo } from "react";
import Svg, { G, Path, Rect } from "react-native-svg";
import { Shapes } from "../../ui/shapes";

/** Sushi Slide's look on the phone: the shared colours plus the app's fonts for it. */
export const SUSHI_LOOK = {
  ...LOOK,
  font: "Sniglet_800ExtraBold",
  fontBody: "Sniglet_400Regular",
} as const;

export const TileArt = memo(function TileArt({
  kind,
  power,
  pinned,
  size,
}: {
  kind: number;
  power?: Power;
  pinned?: boolean;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={tileShapes(kind, power, pinned)} />
    </Svg>
  );
});

export const SlotArt = memo(function SlotArt({
  spill,
  size,
}: {
  spill: number;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={slotShapes(spill)} />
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

/** The home screen card: a belt of plates with one row sliding along. */
export function SushiCover({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const kinds = [0, 1, 3, 2, 4, 3, 3, 0, 3, 5, 1, 2, 4, 1, 0];
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 160 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <Rect width={160} height={100} fill={LOOK.wood} />
      <Path d="M0 12 H160 M0 88 H160" stroke={LOOK.woodDark} strokeWidth={3} />
      <Rect x={22} y={14} width={116} height={74} rx={8} fill={LOOK.belt} />
      {kinds.map((k, i) => {
        const c = i % 5;
        const r = Math.floor(i / 5);
        const shift = r === 1 ? 6 : 0;
        return (
          <G
            key={i}
            transform={`translate(${27 + c * 21.5 + shift} ${19 + r * 21.5}) scale(0.52)`}
          >
            <Shapes shapes={slotShapes(r === 2 && c > 2 ? 1 : 0)} />
            <Shapes
              shapes={tileShapes(k, i === 7 ? "wasabi" : undefined, i === 12)}
            />
          </G>
        );
      })}
      <Path
        d="M8 51 h10 l-4 -4 M18 51 l-4 4 M152 51 h-10 l4 -4 M142 51 l4 4"
        stroke={LOOK.ink}
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

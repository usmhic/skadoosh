import type { Shape } from "@skaddosh/design";
import { BEADS, LOOK, slotShapes, tileShapes } from "@skaddosh/stitch";
import { memo } from "react";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { Shapes } from "../../ui/shapes";

/** Stitch's look on the phone: the shared colours plus the app's fonts for it. */
export const STITCH_LOOK = {
  ...LOOK,
  font: "Sniglet_800ExtraBold",
  fontBody: "Sniglet_400Regular",
} as const;

export const TileArt = memo(function TileArt({
  kind,
  needle,
  button,
  size,
}: {
  kind: number;
  needle?: boolean;
  button?: number;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={tileShapes(kind, needle, button)} />
    </Svg>
  );
});

export const SlotArt = memo(function SlotArt({
  tear,
  size,
}: {
  tear: number;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={slotShapes(tear)} />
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

/** The home screen card: beads in a hoop with a red thread closing a loop. */
export function StitchCover({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const kinds = [1, 0, 0, 2, 3, 3, 0, 0, 1, 2, 2, 3, 1, 1, 0];
  const at = (i: number) => [36 + (i % 5) * 22, 16 + Math.floor(i / 5) * 22];
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 160 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <Rect width={160} height={100} fill={LOOK.table} />
      <Circle
        cx={80}
        cy={50}
        r={58}
        fill={LOOK.cloth}
        stroke={LOOK.hoop}
        strokeWidth={6}
      />
      {kinds.map((k, i) => {
        const [x, y] = at(i);
        return (
          <G key={i} transform={`translate(${x! - 9} ${y! - 9}) scale(0.45)`}>
            <Shapes shapes={tileShapes(k, i === 9)} />
          </G>
        );
      })}
      <Path
        d={`M${at(1).join(" ")} L${at(2).join(" ")} L${at(7).join(" ")} L${at(6).join(" ")} Z`}
        stroke={BEADS[0]}
        strokeWidth={4}
        strokeLinejoin="round"
        fill="none"
        opacity={0.85}
      />
    </Svg>
  );
}

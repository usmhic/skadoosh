import { LOOK, soilShapes, tileShapes, type Shape } from "@skaddosh/bloom";
import { memo } from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

/** Bloom's look on the phone: the shared colours plus the app's fonts for it. */
export const BLOOM_LOOK = {
  ...LOOK,
  font: "Sniglet_800ExtraBold",
  fontBody: "Sniglet_400Regular",
} as const;

/** Draws the shared shapes (see @skaddosh/bloom art.ts) with react-native-svg. */
export function Shapes({ shapes }: { shapes: Shape[] }) {
  return (
    <>
      {shapes.map((s, i) => {
        const common = {
          fill: s.fill ?? "none",
          stroke: s.stroke,
          strokeWidth: s.sw,
          opacity: s.opacity,
          transform: s.transform,
        };
        switch (s.t) {
          case "circle":
            return <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} {...common} />;
          case "ellipse":
            return (
              <Ellipse
                key={i}
                cx={s.cx}
                cy={s.cy}
                rx={s.rx}
                ry={s.ry}
                {...common}
              />
            );
          case "rect":
            return (
              <Rect
                key={i}
                x={s.x}
                y={s.y}
                width={s.w}
                height={s.h}
                rx={s.rx}
                {...common}
              />
            );
          case "path":
            return (
              <Path
                key={i}
                d={s.d}
                strokeLinecap={s.cap}
                strokeLinejoin={s.join}
                {...common}
              />
            );
        }
      })}
    </>
  );
}

export const TileArt = memo(function TileArt({
  kind,
  power,
  size,
}: {
  kind: number;
  power?: Parameters<typeof tileShapes>[1];
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={tileShapes(kind, power)} />
    </Svg>
  );
});

export const SoilArt = memo(function SoilArt({
  soil,
  size,
  seed,
}: {
  soil: Parameters<typeof soilShapes>[0];
  size: number;
  seed: number;
}) {
  if (soil === "none") return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Shapes shapes={soilShapes(soil, seed)} />
    </Svg>
  );
});

/** The home screen card: a bed half watered, flowers in bloom. */
export function BloomCover({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const kinds = [0, 1, 2, 3, 4, 5, 1, 3, 0, 2, 4, 5, 3, 0, 1];
  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 160 100"
      preserveAspectRatio="xMidYMid slice"
    >
      <Rect width={160} height={100} fill={LOOK.lawn} />
      <Rect x={22} y={14} width={116} height={74} rx={8} fill={LOOK.fence} />
      {kinds.map((k, i) => {
        const c = i % 5;
        const r = Math.floor(i / 5);
        const x = 27 + c * 21.5;
        const y = 19 + r * 21.5;
        return (
          <G key={i} transform={`translate(${x} ${y}) scale(0.52)`}>
            <Shapes
              shapes={[
                ...(c + r < 4
                  ? soilShapes("green", i * 7)
                  : soilShapes("dry", i * 7)),
              ]}
            />
            <Shapes
              shapes={tileShapes(
                k,
                i === 7 ? "row" : i === 11 ? "bee" : undefined,
              )}
            />
          </G>
        );
      })}
    </Svg>
  );
}

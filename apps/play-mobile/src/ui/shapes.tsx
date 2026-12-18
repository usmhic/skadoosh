import type { Shape } from "@skaddosh/design";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

/** Draws a game's shared shapes (see @skaddosh/design shape.ts) with react-native-svg. */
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

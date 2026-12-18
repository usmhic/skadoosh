import type { Shape } from "@skaddosh/design";

/** Draws a game's shared shapes (see @skaddosh/design shape.ts) as SVG elements. */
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
            return <circle key={i} cx={s.cx} cy={s.cy} r={s.r} {...common} />;
          case "ellipse":
            return (
              <ellipse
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
              <rect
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
              <path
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

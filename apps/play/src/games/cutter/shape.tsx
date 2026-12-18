import type { cutter } from "@skaddosh/brain";

const INK = "#2b2620";

/** The outline of a shape made of grid cells: only edges with no neighbour across them. */
function outline(shape: cutter.Shape): string {
  const has = (x: number, y: number) =>
    shape.some(([cx, cy]) => cx === x && cy === y);
  return shape
    .flatMap(([x, y]) => [
      has(x, y - 1) ? "" : `M${x} ${y}h1`,
      has(x, y + 1) ? "" : `M${x} ${y + 1}h1`,
      has(x - 1, y) ? "" : `M${x} ${y}v1`,
      has(x + 1, y) ? "" : `M${x + 1} ${y}v1`,
    ])
    .join("");
}

/**
 * A shape drawn on a square canvas big enough for any shape in the game, centred, so the
 * pieces all show at the same scale.
 */
export function ShapeArt({
  shape,
  fill,
  stroke = INK,
  size = 5,
  edge = 0.09,
}: {
  shape: cutter.Shape;
  fill: string;
  stroke?: string;
  size?: number;
  edge?: number;
}) {
  const w = Math.max(...shape.map(([x]) => x)) + 1;
  const h = Math.max(...shape.map(([, y]) => y)) + 1;
  const dx = (size - w) / 2;
  const dy = (size - h) / 2;
  return (
    <svg
      viewBox={`-0.3 -0.3 ${size + 0.6} ${size + 0.6}`}
      className="size-full"
      aria-hidden="true"
    >
      <g transform={`translate(${dx} ${dy})`}>
        {shape.map(([x, y]) => (
          <rect
            key={`${x},${y}`}
            x={x}
            y={y}
            width={1.01}
            height={1.01}
            fill={fill}
          />
        ))}
        <path
          d={outline(shape)}
          fill="none"
          stroke={stroke}
          strokeWidth={edge}
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

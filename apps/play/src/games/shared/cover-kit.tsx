/**
 * Shared bits of the gallery covers. Covers are drawn as SVG in a 100 by 80 box, in the same
 * printed style as the rest of the site: flat colour, an ink outline, no glow.
 */
export const INK = "#2b2620";
export const PAPER = "#fbf6ea";

/** A flower in the covers' printed style: outlined petals round a heart. */
export function Flower({
  x,
  y,
  r,
  petal,
  heart,
  petals = 6,
  turn = 0,
}: {
  x: number;
  y: number;
  r: number;
  petal: string;
  heart: string;
  petals?: number;
  turn?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      {Array.from({ length: petals }, (_, i) => (
        <ellipse
          key={i}
          cx={r * 0.62}
          cy={0}
          rx={r * 0.55}
          ry={r * 0.3}
          transform={`rotate(${(i * 360) / petals})`}
          fill={petal}
          stroke={INK}
          strokeWidth={1.1}
        />
      ))}
      <circle r={r * 0.42} fill={heart} stroke={INK} strokeWidth={1.1} />
    </g>
  );
}

import { cn } from "../../lib/cn";

/** Pip positions on a 0–1 square for each face. */
const PIPS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  4: [
    [0.28, 0.28],
    [0.72, 0.28],
    [0.28, 0.72],
    [0.72, 0.72],
  ],
  5: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  6: [
    [0.28, 0.24],
    [0.72, 0.24],
    [0.28, 0.5],
    [0.72, 0.5],
    [0.28, 0.76],
    [0.72, 0.76],
  ],
};

export const IVORY = "#f3ead6";
export const INK = "#1b1410";
export const BRASS = "#d4a64a";
export const RED = "#b8322a";

/**
 * One die. Ones carry a single red pip, as on real dice, and are wild. `hidden` draws the back
 * of a die under a cup; `lit` rings a die that counts towards the bid at the reveal.
 */
export function Die({
  face,
  size = 40,
  hidden,
  lit,
  dim,
  className,
}: {
  face: number;
  size?: number;
  hidden?: boolean;
  lit?: boolean;
  dim?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      className={cn(
        "shrink-0 transition-[opacity,transform] duration-300",
        dim && "opacity-35",
        className,
      )}
      role="img"
      aria-label={
        hidden ? "hidden die" : `${face}${face === 1 ? ", wild" : ""}`
      }
    >
      {lit ? (
        <rect
          x={0.5}
          y={0.5}
          width={39}
          height={39}
          rx={10}
          fill="none"
          stroke={BRASS}
          strokeWidth={3}
        />
      ) : null}
      <rect
        x={3}
        y={3}
        width={34}
        height={34}
        rx={8}
        fill={hidden ? "#5b2a22" : IVORY}
        stroke={INK}
        strokeWidth={2}
      />
      {hidden ? (
        <>
          <rect
            x={8}
            y={8}
            width={24}
            height={24}
            rx={5}
            fill="none"
            stroke={BRASS}
            strokeOpacity={0.45}
            strokeWidth={1.5}
          />
          <path
            d="M20 14 L26 20 L20 26 L14 20 Z"
            fill={BRASS}
            fillOpacity={0.7}
          />
        </>
      ) : (
        PIPS[face]!.map(([x, y], i) => (
          <circle
            key={i}
            cx={3 + x * 34}
            cy={3 + y * 34}
            r={face === 1 ? 5.5 : 3.4}
            fill={face === 1 ? RED : INK}
          />
        ))
      )}
    </svg>
  );
}

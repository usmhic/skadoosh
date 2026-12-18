import { cn } from "../../lib/cn";
import { BRASS, INK } from "./dice";

/** How each regular looks: skin, hat and hat band. */
const LOOKS = [
  { skin: "#e8c39e", hat: "#2d3a4a", band: "#b8322a", brim: "cloche" },
  { skin: "#c68b5e", hat: "#1b1410", band: BRASS, brim: "fedora" },
  { skin: "#f0d2b4", hat: "#6b3a5a", band: "#e9dcc0", brim: "beret" },
] as const;

/** A regular's face: a few lines and a hat, with a look that changes when they call. */
export function Regular({
  seat,
  mood = "calm",
  size = 56,
}: {
  seat: 1 | 2 | 3;
  mood?: "calm" | "sly" | "sharp" | "out";
  size?: number;
}) {
  const look = LOOKS[seat - 1]!;
  return (
    <svg
      viewBox="0 0 60 60"
      width={size}
      height={size}
      aria-hidden="true"
      className={cn(mood === "out" && "grayscale opacity-50")}
    >
      <circle
        cx={30}
        cy={34}
        r={18}
        fill={look.skin}
        stroke={INK}
        strokeWidth={2}
      />
      {/* Eyes: narrowed when sly, one brow up when calling. */}
      {mood === "sly" ? (
        <path
          d="M21 33 h6 M33 33 h6"
          stroke={INK}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      ) : (
        <>
          <circle cx={24} cy={33} r={2} fill={INK} />
          <circle cx={36} cy={33} r={2} fill={INK} />
        </>
      )}
      {mood === "sharp" ? (
        <path
          d="M33 27 l7 -3"
          stroke={INK}
          strokeWidth={2}
          strokeLinecap="round"
        />
      ) : null}
      <path
        d={
          mood === "sly"
            ? "M24 42 q6 4 12 -1"
            : mood === "sharp"
              ? "M25 43 h10"
              : "M25 42 q5 3 10 0"
        }
        fill="none"
        stroke={INK}
        strokeWidth={2}
        strokeLinecap="round"
      />
      {look.brim === "fedora" ? (
        <>
          <path
            d="M8 24 q22 -8 44 0"
            fill={look.hat}
            stroke={INK}
            strokeWidth={2}
          />
          <path
            d="M16 23 q2 -14 14 -14 q12 0 14 14 Z"
            fill={look.hat}
            stroke={INK}
            strokeWidth={2}
          />
          <path d="M17 20 h26" stroke={look.band} strokeWidth={3} />
        </>
      ) : look.brim === "cloche" ? (
        <>
          <path
            d="M11 30 q0 -22 19 -22 q19 0 19 22 q-19 -7 -38 0 Z"
            fill={look.hat}
            stroke={INK}
            strokeWidth={2}
          />
          <path
            d="M13 25 q17 -6 34 0"
            fill="none"
            stroke={look.band}
            strokeWidth={3}
          />
        </>
      ) : (
        <>
          <ellipse
            cx={28}
            cy={18}
            rx={20}
            ry={8}
            fill={look.hat}
            stroke={INK}
            strokeWidth={2}
            transform="rotate(-10 28 18)"
          />
          <circle
            cx={26}
            cy={9}
            r={2.2}
            fill={look.hat}
            stroke={INK}
            strokeWidth={1.5}
          />
        </>
      )}
    </svg>
  );
}

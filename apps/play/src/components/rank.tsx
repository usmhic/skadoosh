import { STAR_TYPES, type Rank, type StarType } from "@skaddosh/play-core";
import { cn } from "../lib/cn";

const STAR_PATH =
  "M12 1.5c.6 4.9 2.2 8.4 10.5 10.5-8.3 2.1-9.9 5.6-10.5 10.5C11.4 17.6 9.8 14.1 1.5 12 9.8 9.9 11.4 6.4 12 1.5Z";

/** The four-point star in one star type's colour. */
export function StarTypeIcon({
  type,
  className,
}: {
  type: StarType;
  className?: string;
}) {
  const colour = STAR_TYPES.find((t) => t.id === type)?.colour ?? "#fff";
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("size-4 shrink-0", className)}
      style={{ filter: `drop-shadow(0 0 4px ${colour}88)` }}
    >
      <path d={STAR_PATH} fill={colour} />
    </svg>
  );
}

/** A small round badge in the rank's colour, with the rank's place on the ladder. */
export function RankBadge({
  rank,
  level,
  size = "sm",
  className,
}: {
  rank: Rank;
  level: number;
  size?: "xs" | "sm" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-extrabold leading-none text-black/80",
        size === "xs" && "size-4 text-[0.55rem]",
        size === "sm" && "size-5 text-[0.65rem]",
        size === "lg" && "size-16 text-2xl",
        className,
      )}
      style={{
        background: `radial-gradient(circle at 35% 30%, #fff, ${rank.colour} 55%)`,
        boxShadow: `0 0 10px ${rank.colour}99`,
      }}
    >
      {level}
    </span>
  );
}

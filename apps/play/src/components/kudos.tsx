import { useId, type CSSProperties } from "react";
import { cn } from "../lib/cn";

/** The Kudos glyph from the main app: an italic K in an ember coin (Hot Kudos). */
export function KudosMark({
  size = "sm",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-hot font-display font-bold italic leading-none text-hot-foreground",
        size === "sm" && "size-4 text-[0.62rem]",
        size === "md" && "size-5 text-[0.75rem]",
        size === "lg" && "size-8 text-base",
        className,
      )}
    >
      K
    </span>
  );
}

export function KudosAmount({
  value,
  size = "sm",
  className,
  sign = false,
}: {
  value: number;
  size?: "sm" | "md" | "lg";
  className?: string;
  sign?: boolean;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 tabular-nums", className)}
    >
      <KudosMark size={size} />
      <span className="font-semibold">
        {sign && value > 0 ? "+" : ""}
        {value.toLocaleString()}
      </span>
      <span className="sr-only">Hot Kudos</span>
    </span>
  );
}

/**
 * A Supernova star: the four-point star from the skaddosh mark, filled with the brand gradient
 * when earned and drawn as an outline when not.
 */
export function SupernovaStar({
  lit = true,
  className,
  animate = false,
  style,
}: {
  lit?: boolean;
  className?: string;
  animate?: boolean;
  style?: CSSProperties;
}) {
  const id = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={style}
      className={cn("size-4", animate && lit && "animate-supernova", className)}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--brand-3)" />
          <stop offset="55%" stopColor="var(--brand-2)" />
          <stop offset="100%" stopColor="var(--brand-1)" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.5c.6 4.9 2.2 8.4 10.5 10.5-8.3 2.1-9.9 5.6-10.5 10.5C11.4 17.6 9.8 14.1 1.5 12 9.8 9.9 11.4 6.4 12 1.5Z"
        fill={lit ? `url(#${id})` : "none"}
        stroke={lit ? "none" : "currentColor"}
        strokeWidth={1.4}
        className={lit ? undefined : "text-muted-foreground/50"}
      />
    </svg>
  );
}

export function StarRow({
  stars,
  size = "size-4",
  animate = false,
  className,
}: {
  stars: number;
  size?: string;
  animate?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      role="img"
      aria-label={`${stars} of 3 stars`}
    >
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          style={animate ? { animationDelay: `${i * 140}ms` } : undefined}
          className={animate ? "animate-supernova" : undefined}
        >
          <SupernovaStar lit={i < stars} className={size} />
        </span>
      ))}
    </span>
  );
}

export function StarCount({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 tabular-nums", className)}
    >
      <SupernovaStar />
      <span className="font-semibold">{value.toLocaleString()}</span>
      <span className="sr-only">Supernova stars</span>
    </span>
  );
}

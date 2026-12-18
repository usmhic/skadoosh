import { PLATFORMS, type Platform } from "@skaddosh/play-core";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

/** Small line drawings, one per platform, drawn on a 12 by 12 grid. */
const GLYPHS: Record<Platform, ReactNode> = {
  web: (
    <>
      <circle cx={6} cy={6} r={4.6} />
      <ellipse cx={6} cy={6} rx={2} ry={4.6} />
      <path d="M1.6 6h8.8" />
    </>
  ),
  ios: (
    <>
      <rect x={3.2} y={1} width={5.6} height={10} rx={1.4} />
      <path d="M5.2 2.4h1.6" />
    </>
  ),
  android: (
    <>
      <path d="M2.4 9V7a3.6 3.6 0 0 1 7.2 0v2z" />
      <path d="M3.6 3.4 2.6 2M8.4 3.4 9.4 2" />
      <circle cx={4.6} cy={6.4} r={0.35} />
      <circle cx={7.4} cy={6.4} r={0.35} />
    </>
  ),
  macos: (
    <>
      <rect x={2.2} y={2.2} width={7.6} height={5.6} rx={0.8} />
      <path d="M1 10h10" />
    </>
  ),
  windows: (
    <>
      <rect x={1.8} y={1.8} width={3.6} height={3.6} rx={0.4} />
      <rect x={6.6} y={1.8} width={3.6} height={3.6} rx={0.4} />
      <rect x={1.8} y={6.6} width={3.6} height={3.6} rx={0.4} />
      <rect x={6.6} y={6.6} width={3.6} height={3.6} rx={0.4} />
    </>
  ),
};

/**
 * Where a game plays: every platform in a row, the live ones in full ink and the rest faint,
 * so it's clear at a glance that the apps are coming but not here yet.
 */
export function PlatformIcons({
  live,
  className,
}: {
  live: Platform[];
  className?: string;
}) {
  const names = PLATFORMS.filter((p) => live.includes(p.id)).map((p) => p.name);
  return (
    <span
      className={cn("inline-flex items-center gap-1", className)}
      role="img"
      aria-label={`Plays on ${names.join(", ")}`}
    >
      {PLATFORMS.map((p) => (
        <svg
          key={p.id}
          viewBox="0 0 12 12"
          className={cn(
            "size-3 fill-none stroke-current",
            live.includes(p.id) ? "opacity-90" : "opacity-25",
          )}
          strokeWidth={1.1}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <title>
            {p.name}
            {live.includes(p.id) ? "" : " (coming later)"}
          </title>
          {GLYPHS[p.id]}
        </svg>
      ))}
    </span>
  );
}

import { PLAY_KUDOS, type PlayState } from "@skaddosh/play-core";
import { allBadges, badgeView } from "../lib/badges";
import { cn } from "../lib/cn";

/** A small rosette: the mark every achievement badge shares. */
export function Rosette({
  className,
  lit = true,
}: {
  className?: string;
  lit?: boolean;
}) {
  return (
    <svg viewBox="0 0 20 24" className={cn("shrink-0", className)} aria-hidden>
      <path
        d="M6 13 L3 23 L7 21 L9 24 L10 15 Z M14 13 L17 23 L13 21 L11 24 L10 15 Z"
        fill={lit ? "#e2583e" : "currentColor"}
        opacity={lit ? 1 : 0.3}
      />
      <circle
        cx={10}
        cy={9}
        r={7.5}
        fill={lit ? "#f2c14e" : "transparent"}
        stroke="currentColor"
        strokeWidth={1.4}
        opacity={lit ? 1 : 0.5}
      />
      <path
        d="M10 5 L11.2 7.8 L14 8.1 L11.9 10 L12.5 12.8 L10 11.4 L7.5 12.8 L8.1 10 L6 8.1 L8.8 7.8 Z"
        fill={lit ? "#1f1a17" : "currentColor"}
        opacity={lit ? 0.85 : 0.4}
      />
    </svg>
  );
}

/** Chips for badges just earned, on a result card. */
export function NewBadges({
  keys,
  delay = 900,
}: {
  keys: string[];
  delay?: number;
}) {
  return (
    <>
      {keys.map((key, i) => {
        const badge = badgeView(key);
        if (!badge) return null;
        return (
          <span
            key={key}
            className="animate-pop inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[#f2c14e] px-3 py-1 font-bold text-[var(--ink)]"
            style={{ animationDelay: `${delay + i * 120}ms` }}
            title={badge.hint}
          >
            <Rosette className="h-4 w-3.5" />
            {badge.name}
            <span className="font-semibold opacity-70">
              +{PLAY_KUDOS.BADGE_KUDOS}
            </span>
          </span>
        );
      })}
    </>
  );
}

/** The rank page's shelf: every badge, the earned ones lit. */
export function BadgeShelf({ state }: { state: PlayState }) {
  const badges = allBadges();
  const held = badges.filter((b) => state.badges?.[b.key]).length;
  const groups = new Map<string, typeof badges>();
  for (const badge of badges) {
    const name = badge.game ?? "Gallery";
    groups.set(name, [...(groups.get(name) ?? []), badge]);
  }
  return (
    <section aria-labelledby="badges-title">
      <h2
        id="badges-title"
        className="mb-2 flex items-baseline justify-between text-sm font-semibold text-muted-foreground"
      >
        Badges
        <span className="tabular-nums">
          {held} of {badges.length}
        </span>
      </h2>
      <div className="flex flex-col gap-3 rounded-2xl border-2 border-foreground/80 bg-card p-3">
        {[...groups].map(([name, list]) => (
          <div key={name}>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {name}
            </p>
            <ul className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2">
              {list.map((badge) => {
                const lit = Boolean(state.badges?.[badge.key]);
                return (
                  <li
                    key={badge.key}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-2 py-1.5",
                      lit ? "bg-[#f2c14e]/25" : "opacity-70",
                    )}
                  >
                    <Rosette className="h-6 w-5" lit={lit} />
                    <span className="min-w-0 leading-tight">
                      <span className="block text-sm font-semibold">
                        {badge.name}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {badge.hint}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

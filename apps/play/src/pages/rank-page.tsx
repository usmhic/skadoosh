import { RANKS, rankOf, STAR_TYPES } from "@skaddosh/play-core";
import { ChevronLeftIcon } from "lucide-react";
import { RankBadge, StarTypeIcon } from "../components/rank";
import { BadgeShelf } from "../components/badges";
import { YouCard } from "../components/you-card";
import { GAMES } from "../games/registry";
import { cn } from "../lib/cn";
import { usePlay } from "../lib/play-store";
import { href } from "../lib/router";

/** The player's rank, what the next one asks for, their stars by type and their bests. */
export function RankPage() {
  const { state } = usePlay();
  const info = rankOf(state);
  const needType = info.missing.stars
    ? STAR_TYPES.find((t) => t.id === info.missing.stars!.type)
    : null;
  const bests = GAMES.filter((g) => state.games[g.id]?.best?.score);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 p-4 pb-10">
      <a
        href={href("/")}
        className="-ml-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeftIcon className="size-4" /> Games
      </a>

      <section
        className="print rounded-3xl p-5 text-center text-[var(--ink)]"
        style={{ background: info.rank.colour }}
      >
        <RankBadge
          rank={info.rank}
          level={info.level}
          size="lg"
          className="mx-auto"
        />
        <h1 className="mt-3 font-display text-3xl font-extrabold">
          {info.rank.name}
        </h1>
        <p className="text-sm text-[var(--ink)]/70">
          {info.points.toLocaleString()} rank points
        </p>
        {info.next ? (
          <>
            <div
              className="mt-4 h-2.5 overflow-hidden rounded-full border-[1.5px] border-[var(--ink)] bg-[var(--paper)]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(info.progress * 100)}
              aria-label={`Progress to ${info.next.name}`}
            >
              <div
                className="h-full bg-[var(--ink)] transition-[width] duration-700"
                style={{ width: `${Math.max(3, info.progress * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-[var(--ink)]/80">
              {info.next.name} needs{" "}
              {[
                info.missing.points > 0
                  ? `${info.missing.points.toLocaleString()} more points`
                  : null,
                needType && info.missing.stars
                  ? `${info.missing.stars.count} more ${needType.name.toLowerCase()}${info.missing.stars.count === 1 ? "" : "s"}`
                  : null,
              ]
                .filter(Boolean)
                .join(" and ") || "one more clear"}
            </p>
          </>
        ) : (
          <p className="mt-3 text-sm text-[var(--ink)]/80">
            Top of the ladder.
          </p>
        )}
      </section>

      <YouCard />

      <section aria-labelledby="stars-title">
        <h2
          id="stars-title"
          className="mb-2 text-sm font-semibold text-muted-foreground"
        >
          Your stars
        </h2>
        <ul className="grid grid-cols-2 gap-2">
          {STAR_TYPES.map((type) => (
            <li
              key={type.id}
              className="flex items-center gap-3 rounded-2xl border-2 border-foreground/80 bg-card p-3"
            >
              <StarTypeIcon type={type.id} className="size-7" />
              <span className="min-w-0">
                <span className="block font-display text-xl font-extrabold tabular-nums leading-none">
                  {info.census[type.id]}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {type.name} · {type.worth} pts
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          One star on a stage makes a red dwarf, two a yellow sun, three a blue
          giant. Three-star a group of stages and it goes supernova.
        </p>
      </section>

      {bests.length ? (
        <section aria-labelledby="bests-title">
          <h2
            id="bests-title"
            className="mb-2 text-sm font-semibold text-muted-foreground"
          >
            Your bests
          </h2>
          <ul className="divide-y-2 divide-foreground/10 rounded-2xl border-2 border-foreground/80 bg-card">
            {bests.map((game) => (
              <li key={game.id}>
                <a
                  href={href(`/${game.id}`)}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-muted"
                >
                  <span className="font-semibold">{game.name}</span>
                  <span className="tabular-nums">
                    {state.games[game.id]!.best!.score.toLocaleString()}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <BadgeShelf state={state} />

      <section aria-labelledby="ladder-title">
        <h2
          id="ladder-title"
          className="mb-2 text-sm font-semibold text-muted-foreground"
        >
          The ladder
        </h2>
        <ol className="flex flex-wrap gap-1.5">
          {RANKS.map((rank, i) => (
            <li
              key={rank.id}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
                i + 1 === info.level
                  ? "border-foreground font-semibold"
                  : i + 1 > info.level && "opacity-50",
              )}
            >
              <RankBadge rank={rank} level={i + 1} size="xs" />
              {rank.name}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

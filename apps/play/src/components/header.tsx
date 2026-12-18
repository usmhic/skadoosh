import { rankOf, totalStars } from "@skaddosh/play-core";
import { MoonIcon, SunIcon } from "lucide-react";
import { usePlay } from "../lib/play-store";
import { useTheme } from "../lib/theme";
import { Brand } from "./brand";
import { href } from "../lib/router";
import { KudosAmount, StarCount } from "./kudos";
import { RankBadge } from "./rank";

export function Header() {
  const { state } = usePlay();
  const { theme, toggle } = useTheme();
  const rank = rankOf(state);
  return (
    <header className="site-header sticky top-0 z-20 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <Brand />
        <div className="flex items-center gap-2 text-sm">
          <span
            className="rounded-full border bg-card px-3 py-1 shadow-soft"
            title="Hot Kudos earned in play"
          >
            <KudosAmount value={state.kudos} />
          </span>
          <a
            href={href("/rank")}
            className="inline-flex items-center gap-2 rounded-full border bg-card py-1 pl-1.5 pr-3 shadow-soft hover:bg-muted"
            title={`Rank: ${rank.rank.name}`}
          >
            <RankBadge rank={rank.rank} level={rank.level} />
            <span className="hidden font-semibold min-[420px]:inline">
              {rank.rank.name}
            </span>
            <StarCount value={totalStars(state)} />
            <span className="sr-only">, see your rank</span>
          </a>
          <button
            type="button"
            onClick={toggle}
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"}
          >
            {theme === "dark" ? (
              <SunIcon className="size-4" />
            ) : (
              <MoonIcon className="size-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

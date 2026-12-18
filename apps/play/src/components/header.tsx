import { totalStars } from "@skaddosh/play-core";
import { MoonIcon, SunIcon } from "lucide-react";
import { usePlay } from "../lib/play-store";
import { useTheme } from "../lib/theme";
import { Brand } from "./brand";
import { KudosAmount, StarCount } from "./kudos";

export function Header() {
  const { state } = usePlay();
  const { theme, toggle } = useTheme();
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
          <span
            className="rounded-full border bg-card px-3 py-1 shadow-soft"
            title="Supernova stars"
          >
            <StarCount value={totalStars(state)} />
          </span>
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

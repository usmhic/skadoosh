import {
  byRecent,
  CATEGORIES,
  gameOf,
  platformsOf,
  type GameCategory,
  type GameInfo,
} from '@skaddosh/play-core';
import { PlayIcon } from 'lucide-react';
import { useState } from 'react';
import { GAMES, moduleOf } from '../games/registry';
import { PlatformIcons } from '../components/platform-icons';
import { cn } from '../lib/cn';
import { usePlay } from '../lib/play-store';
import { href } from '../lib/router';

/** The categories that have a game on them. */
const SHELVES = CATEGORIES.filter((c) => GAMES.some((game) => game.category === c.id));

/**
 * The home page: the games, one card each, the most recently opened first. A row of category
 * chips on top filters them; every visit starts on All.
 */
export function GalleryPage() {
  const { state } = usePlay();
  const [category, setCategory] = useState<GameCategory | 'all'>('all');
  const live = byRecent(
    GAMES.filter(
      (game) => game.status === 'live' && (category === 'all' || game.category === category),
    ),
    state,
  );

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--header-h))] max-w-6xl flex-col gap-3 p-3 sm:gap-4 sm:p-4">
      <h1 className="sr-only">skadoosh</h1>
      <nav aria-label="Categories" className="flex shrink-0 justify-center gap-2">
        {[{ id: 'all' as const, name: 'All' }, ...SHELVES].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            aria-pressed={category === c.id}
            className={cn(
              'h-9 rounded-full border-2 px-4 text-sm font-semibold transition-colors',
              category === c.id
                ? 'border-foreground bg-foreground text-background'
                : 'border-foreground/15 text-muted-foreground hover:border-foreground/40 hover:text-foreground',
            )}
          >
            {c.name}
          </button>
        ))}
      </nav>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 landscape:grid-cols-3 landscape:lg:grid-cols-4">
        {live.map((game) => (
          <li key={game.id}>
            <GameCard game={game} />
          </li>
        ))}
      </ul>
      <p className="mt-auto pt-2 text-center text-xs text-muted-foreground">
        <a
          href="https://github.com/usmhic/skadoosh"
          className="inline-block px-2 py-1.5 underline hover:text-foreground"
        >
          Open source
        </a>
      </p>
    </div>
  );
}

function GameCard({ game }: { game: GameInfo }) {
  const { state } = usePlay();
  const best = gameOf(state, game.id).best?.score;
  const module = moduleOf(game.id);
  return (
    <a
      href={href(`/${game.id}`)}
      className="print print-press group flex h-full flex-col overflow-hidden rounded-[1.4rem] bg-card p-1.5 sm:p-2"
    >
      <div
        className="relative grid aspect-[5/4] place-items-center overflow-hidden rounded-[1rem] border-2 border-foreground"
        style={{ background: module?.card.background ?? 'var(--muted)' }}
      >
        {module ? <module.card.Cover /> : null}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 px-1.5 pb-1 pt-2.5">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground sm:text-[11px]">
            {CATEGORIES.find((c) => c.id === game.category)?.name}
            <PlatformIcons live={platformsOf(game)} />
          </p>
          <h2
            className={cn(
              'font-display font-semibold leading-tight sm:text-xl lg:text-2xl',
              // Long names take a second line rather than an ellipsis.
              game.name.length > 12 ? 'line-clamp-2' : 'truncate',
              game.name.length > 10 ? 'text-base' : 'text-lg',
            )}
          >
            {game.name}
          </h2>
          {best ? (
            <p className="text-xs text-muted-foreground">Best {best.toLocaleString()}</p>
          ) : null}
        </div>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform group-hover:rotate-[-8deg] sm:size-11">
          <PlayIcon className="size-4 translate-x-px fill-current sm:size-5" aria-hidden="true" />
          <span className="sr-only">Play {game.name}</span>
        </span>
      </div>
    </a>
  );
}

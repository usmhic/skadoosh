import { shownBalance } from '@skaddosh/kudos';
import { rankOf, totalStars } from '@skaddosh/play-core';
import { MoonIcon, SunIcon, TrophyIcon, Volume2Icon, VolumeXIcon } from 'lucide-react';
import { usePlay } from '../lib/play-store';
import { sound, useSoundSettings } from '../lib/sound';
import { HAS_SERVER } from '../lib/guest';
import { KUDOS_CHAIN, useWallet } from '../lib/kudos-wallet';
import { useTheme } from '../lib/theme';
import { Brand } from './brand';
import { href } from '../lib/router';
import { KudosAmount, StarCount } from './kudos';
import { RankBadge } from './rank';

export function Header() {
  const { state } = usePlay();
  const { theme, toggle } = useTheme();
  const rank = rankOf(state);
  const { sound: soundOn } = useSoundSettings();
  const wallet = useWallet();
  const inWallet = KUDOS_CHAIN && wallet.chain ? wallet.chain.balance : null;
  return (
    <header className="site-header sticky top-0 z-20 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-4">
        <Brand />
        <div className="flex items-center gap-1.5 text-sm sm:gap-2">
          <span
            className="rounded-full border bg-card px-2.5 py-1 shadow-soft"
            title={
              inWallet === null
                ? 'Hot Kudos earned in play'
                : `${inWallet.toLocaleString()} in your wallet, ${wallet.pending.toLocaleString()} not added yet`
            }
          >
            <KudosAmount
              value={
                inWallet === null
                  ? state.kudos
                  : shownBalance({ chainBalance: inWallet, pending: wallet.pending })
              }
            />
          </span>
          <a
            href={href('/rank')}
            className="inline-flex items-center gap-1.5 rounded-full border bg-card py-1 pl-1.5 pr-2.5 shadow-soft hover:bg-muted"
            title={`Rank: ${rank.rank.name}`}
          >
            <RankBadge rank={rank.rank} level={rank.level} />
            <span className="hidden font-semibold min-[420px]:inline">{rank.rank.name}</span>
            <StarCount value={totalStars(state)} />
            <span className="sr-only">, see your rank</span>
          </a>
          {HAS_SERVER && (
            <a
              href={href('/leaders')}
              className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Leaderboard"
              title="Leaderboard"
            >
              <TrophyIcon className="size-4" />
            </a>
          )}
          <button
            type="button"
            onClick={() => sound.set({ sound: !soundOn })}
            className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}
            aria-pressed={soundOn}
          >
            {soundOn ? <Volume2Icon className="size-4" /> : <VolumeXIcon className="size-4" />}
          </button>
          <button
            type="button"
            onClick={toggle}
            className="hidden size-8 min-[440px]:grid place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
          >
            {theme === 'dark' ? <SunIcon className="size-4" /> : <MoonIcon className="size-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}

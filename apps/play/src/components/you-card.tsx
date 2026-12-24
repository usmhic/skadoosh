import { FIELDS_KEY } from '@skaddosh/fields';
import { STORAGE_KEY } from '@skaddosh/play-core';
import { LogOutIcon, MoonIcon, PencilIcon, RotateCcwIcon, SunIcon } from 'lucide-react';
import { useState } from 'react';
import { countryName } from '../lib/countries';
import { HAS_SERVER, rename, signOut, startOver, useAccount, useGuest } from '../lib/guest';
import { href } from '../lib/router';
import { useTheme } from '../lib/theme';
import { GuestForm } from './guest-form';
import { SignInButtons } from './sign-in-buttons';

const PROVIDER_NAMES: Record<string, string> = {
  google: 'Google',
  apple: 'Apple',
};

/**
 * The player's name and country and a way to change them; for guests, a way to sign in and keep
 * their progress; and a way to start over, which for a signed-in player deletes their account.
 */
export function YouCard() {
  return HAS_SERVER ? <PlayerCard /> : <DeviceCard />;
}

function reloadHome() {
  window.location.hash = '#/';
  window.location.reload();
}

function PlayerCard() {
  const guest = useGuest();
  const { account } = useAccount();
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view');
  const [problem, setProblem] = useState<string | null>(null);
  if (!guest) return null;

  return (
    <section
      aria-labelledby="you-title"
      className="rounded-2xl border-2 border-foreground/80 bg-card p-4"
    >
      <h2 id="you-title" className="mb-1 text-sm font-semibold text-muted-foreground">
        Playing as
      </h2>
      {mode === 'edit' ? (
        <GuestForm
          name={guest.name}
          country={guest.country}
          submitLabel="Save"
          onSubmit={async (name, country) => {
            await rename(name, country);
            setMode('view');
          }}
        />
      ) : (
        <>
          <p className="font-display text-2xl font-extrabold">{guest.name}</p>
          <p className="text-sm text-muted-foreground">
            {countryName(guest.country)} ·{' '}
            <a href={href('/leaders')} className="underline">
              see the leaderboard
            </a>
          </p>
          {account && (
            <p className="mt-1 text-sm text-muted-foreground">
              Signed in with{' '}
              {account.providers.map((p) => PROVIDER_NAMES[p] ?? p).join(' and ') || 'an account'}
              {account.email ? ` (${account.email})` : ''}. Your progress is saved.
            </p>
          )}
          {!account && mode === 'view' && <SignInButtons className="mt-3" />}
          {mode === 'confirm' ? (
            <div className="mt-3 rounded-xl border-2 border-destructive/70 p-3">
              <p className="text-sm">
                {account
                  ? "This deletes your account, your saved progress and your runs, and takes your name off the leaderboard. It can't be undone."
                  : "This clears your Kudos, stars and bests on this device and takes your name off the leaderboard. It can't be undone."}
              </p>
              {problem && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {problem}
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await startOver([STORAGE_KEY, FIELDS_KEY]);
                    } catch (error) {
                      setProblem(
                        error instanceof Error ? error.message : "That didn't work. Try again.",
                      );
                      return;
                    }
                    reloadHome();
                  }}
                  className="whitespace-nowrap rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-white"
                >
                  {account ? 'Delete account' : 'Start over'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('view')}
                  className="whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold hover:bg-muted"
                >
                  Keep playing
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMode('edit')}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground/80 px-3 py-1.5 text-sm font-semibold hover:bg-muted"
              >
                <PencilIcon className="size-3.5" /> Change name
              </button>
              <button
                type="button"
                onClick={() => setMode('confirm')}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <RotateCcwIcon className="size-3.5" /> {account ? 'Delete account' : 'New guest'}
              </button>
              {account && (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <LogOutIcon className="size-3.5" /> Sign out
                </button>
              )}
              <ThemeButton />
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** The theme switch, for phones: the header has no room for it there. */
function ThemeButton() {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground min-[440px]:hidden"
    >
      {theme === 'dark' ? <SunIcon className="size-3.5" /> : <MoonIcon className="size-3.5" />}
      {theme === 'dark' ? 'Light' : 'Dark'}
    </button>
  );
}

/** The card where there is no server: nobody to name, only progress kept on this device. */
function DeviceCard() {
  const [confirm, setConfirm] = useState(false);
  return (
    <section
      aria-labelledby="you-title"
      className="rounded-2xl border-2 border-foreground/80 bg-card p-4"
    >
      <h2 id="you-title" className="font-display text-xl font-extrabold">
        Saved on this device
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {confirm
          ? "This clears your Kudos, stars and bests on this device. It can't be undone."
          : 'Your stars and bests stay in this browser. Nothing is sent anywhere.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {confirm ? (
          <>
            <button
              type="button"
              onClick={() => void startOver([STORAGE_KEY, FIELDS_KEY]).then(reloadHome)}
              className="whitespace-nowrap rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-white"
            >
              Start over
            </button>
            <button
              type="button"
              onClick={() => setConfirm(false)}
              className="whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold hover:bg-muted"
            >
              Keep playing
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground/80 px-3 py-1.5 text-sm font-semibold hover:bg-muted"
            >
              <RotateCcwIcon className="size-3.5" /> Start over
            </button>
            <ThemeButton />
          </>
        )}
      </div>
    </section>
  );
}

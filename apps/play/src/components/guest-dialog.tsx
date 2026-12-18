import { useState } from "react";
import { guessCountry } from "../lib/countries";
import { suggestName, useAccount, welcome } from "../lib/guest";
import { GuestForm } from "./guest-form";
import { SignInButtons } from "./sign-in-buttons";

/** Asked once, on the first visit: who's playing, for the shared leaderboard. */
export function GuestDialog() {
  const [start] = useState(() => ({
    name: suggestName(),
    country: guessCountry(),
  }));
  const { account, providers } = useAccount();
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[var(--ink)]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-title"
    >
      <div className="print animate-pop w-full min-w-0 max-w-sm rounded-3xl bg-background p-4 text-center min-[360px]:p-5">
        <h1
          id="guest-title"
          className="font-display text-2xl font-extrabold min-[360px]:text-3xl"
        >
          Who's playing?
        </h1>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          {account
            ? "You're signed in. Pick the name others see on the leaderboard."
            : "Pick a name for the world leaderboard. No sign-up, and you can change it later."}
        </p>
        <GuestForm
          name={start.name}
          country={start.country}
          submitLabel="Let's play"
          onSubmit={welcome}
        />
        {!account && providers.length > 0 && (
          <>
            <p className="my-3 text-xs font-semibold text-muted-foreground uppercase">
              or keep your progress everywhere
            </p>
            <SignInButtons />
          </>
        )}
      </div>
    </div>
  );
}

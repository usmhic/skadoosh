import { STORAGE_KEY } from "@skaddosh/play-core";
import { MoonIcon, PencilIcon, RotateCcwIcon, SunIcon } from "lucide-react";
import { useState } from "react";
import { countryName } from "../lib/countries";
import { rename, startOver, useGuest } from "../lib/guest";
import { href } from "../lib/router";
import { useTheme } from "../lib/theme";
import { GuestForm } from "./guest-form";

/** The guest's name and country, a way to change them, and a way to start over as someone new. */
export function YouCard() {
  const guest = useGuest();
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const { theme, toggle } = useTheme();
  if (!guest) return null;

  return (
    <section
      aria-labelledby="you-title"
      className="rounded-2xl border-2 border-foreground/80 bg-card p-4"
    >
      <h2
        id="you-title"
        className="mb-1 text-sm font-semibold text-muted-foreground"
      >
        Playing as
      </h2>
      {mode === "edit" ? (
        <GuestForm
          name={guest.name}
          country={guest.country}
          submitLabel="Save"
          onSubmit={async (name, country) => {
            await rename(name, country);
            setMode("view");
          }}
        />
      ) : (
        <>
          <p className="font-display text-2xl font-extrabold">{guest.name}</p>
          <p className="text-sm text-muted-foreground">
            {countryName(guest.country)} ·{" "}
            <a href={href("/leaders")} className="underline">
              see the leaderboard
            </a>
          </p>
          {mode === "confirm" ? (
            <div className="mt-3 rounded-xl border-2 border-destructive/70 p-3">
              <p className="text-sm">
                This clears your Kudos, stars and bests on this device and takes
                your name off the leaderboard. It can't be undone.
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await startOver([STORAGE_KEY]);
                    window.location.hash = "#/";
                    window.location.reload();
                  }}
                  className="whitespace-nowrap rounded-full bg-destructive px-4 py-2 text-sm font-semibold text-white"
                >
                  Start over
                </button>
                <button
                  type="button"
                  onClick={() => setMode("view")}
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
                onClick={() => setMode("edit")}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-foreground/80 px-3 py-1.5 text-sm font-semibold hover:bg-muted"
              >
                <PencilIcon className="size-3.5" /> Change name
              </button>
              <button
                type="button"
                onClick={() => setMode("confirm")}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <RotateCcwIcon className="size-3.5" /> New guest
              </button>
              {/* The header has no room for the theme switch on phones. */}
              <button
                type="button"
                onClick={toggle}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground min-[440px]:hidden"
              >
                {theme === "dark" ? (
                  <SunIcon className="size-3.5" />
                ) : (
                  <MoonIcon className="size-3.5" />
                )}
                {theme === "dark" ? "Light" : "Dark"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

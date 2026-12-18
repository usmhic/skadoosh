import { useEffect } from "react";
import type { PlayState, RunInput } from "@skaddosh/play-core";
import { GuestDialog } from "./components/guest-dialog";
import { Header } from "./components/header";
import { GAME_MODULES } from "./games/registry";
import { reportRun, useGuest } from "./lib/guest";
import { exitImmersive } from "./lib/immersive";
import { PlayProvider, usePlay } from "./lib/play-store";
import { href, useRoute } from "./lib/router";
import { GalleryPage } from "./pages/gallery-page";
import { LeadersPage } from "./pages/leaders-page";
import { RankPage } from "./pages/rank-page";

function Route({ path }: { path: string }) {
  if (path === "/") return <GalleryPage />;
  if (path === "/rank") return <RankPage />;
  if (path === "/leaders") return <LeadersPage />;
  for (const game of GAME_MODULES) {
    const page = game.page(path);
    if (page) return page;
  }
  return <NotFound />;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-bold">
        This page isn't in the gallery
      </h1>
      <p className="mt-2 text-muted-foreground">
        The link may be old, or the game may have moved.
      </p>
      <a
        href={href("/")}
        className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground"
      >
        Back to the games
      </a>
    </div>
  );
}

/** Remembers which game the player opened last, so the gallery can show it first. */
function OpenTracker({ path }: { path: string }) {
  const { open } = usePlay();
  const gameId = /^\/([a-z]+)/.exec(path)?.[1];
  useEffect(() => {
    if (gameId && GAME_IDS.has(gameId)) open(gameId);
  }, [gameId, open]);
  return null;
}

const GAME_IDS = new Set(GAME_MODULES.map((game) => game.info.id));

const ON_THE_BOARD = new Set(
  GAME_MODULES.filter((game) => game.info.leaderboard !== false).map(
    (game) => game.info.id,
  ),
);

/** Finished runs go to the world leaderboard too, for games that have one. */
function shareRun(input: RunInput, state: PlayState) {
  if (ON_THE_BOARD.has(input.gameId)) reportRun(input, state);
}

export function App() {
  const path = useRoute();
  const guest = useGuest();
  // Full screen belongs to rounds; going back to a lobby or the gallery leaves it.
  const inRound = GAME_MODULES.some((game) => game.isRound(path));
  useEffect(() => {
    if (!inRound) exitImmersive();
    document.documentElement.toggleAttribute("data-in-game", inRound);
  }, [inRound]);
  return (
    <PlayProvider onRun={shareRun}>
      <OpenTracker path={path} />
      <Header />
      <main>
        <Route path={path} />
      </main>
      {guest ? null : <GuestDialog />}
    </PlayProvider>
  );
}

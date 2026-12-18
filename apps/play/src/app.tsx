import { useEffect } from "react";
import { Header } from "./components/header";
import { GAME_MODULES } from "./games/registry";
import { exitImmersive } from "./lib/immersive";
import { PlayProvider, usePlay } from "./lib/play-store";
import { href, useRoute } from "./lib/router";
import { GalleryPage } from "./pages/gallery-page";
import { RankPage } from "./pages/rank-page";

function Route({ path }: { path: string }) {
  if (path === "/") return <GalleryPage />;
  if (path === "/rank") return <RankPage />;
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

export function App() {
  const path = useRoute();
  // Full screen belongs to rounds; going back to a lobby or the gallery leaves it.
  const inRound = GAME_MODULES.some((game) => game.isRound(path));
  useEffect(() => {
    if (!inRound) exitImmersive();
    document.documentElement.toggleAttribute("data-in-game", inRound);
  }, [inRound]);
  return (
    <PlayProvider>
      <OpenTracker path={path} />
      <Header />
      <main>
        <Route path={path} />
      </main>
    </PlayProvider>
  );
}

import { useEffect } from "react";
import { rankOf, type PlayState, type RunInput } from "@skaddosh/play-core";
import { GuestDialog } from "./components/guest-dialog";
import { Header } from "./components/header";
import { GAME_MODULES } from "./games/registry";
import {
  connect,
  pullProgress,
  pushProgress,
  reportRun,
  useAccount,
  useGuest,
} from "./lib/guest";
import { appShell } from "./lib/app-shell";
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

/**
 * Inside the phone app's home screen, one game is open at a time: the app shows its own header,
 * and leaving the game for the gallery closes it and goes back to the app.
 */
const EMBEDDED = appShell()?.embedded ?? false;
if (EMBEDDED) document.documentElement.toggleAttribute("data-embedded", true);

function EmbeddedExit({ path }: { path: string }) {
  useEffect(() => {
    if (EMBEDDED && path === "/") appShell()?.send({ type: "close" });
  }, [path]);
  return null;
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

/**
 * Once a player is signed in, their progress lives on the server too. Whichever copy has more
 * rank points wins: a new device takes the saved progress, and a guest who just signed in keeps
 * what they earned here.
 */
function ProgressSync() {
  const { account } = useAccount();
  const { state, replace } = usePlay();
  const signedIn = account !== null;
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    pullProgress()
      .then((saved) => {
        if (!live) return;
        if (saved && rankOf(saved).points > rankOf(state).points)
          replace(saved);
        else pushProgress(state);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // Only when signing in; later changes are sent with each run.
  }, [signedIn]);
  return null;
}

const GAME_IDS = new Set(GAME_MODULES.map((game) => game.info.id));

const ON_THE_BOARD = new Set(
  GAME_MODULES.filter((game) => game.info.leaderboard !== false).map(
    (game) => game.info.id,
  ),
);

const badgesOf = (gameId: string) =>
  GAME_MODULES.find((game) => game.info.id === gameId)?.info.badges;

/** Finished runs go to the world leaderboard too, for games that have one. */
function shareRun(input: RunInput, state: PlayState) {
  if (ON_THE_BOARD.has(input.gameId)) reportRun(input, state);
}

export function App() {
  const path = useRoute();
  const guest = useGuest();
  useEffect(() => {
    void connect();
  }, []);
  // Full screen belongs to rounds; going back to a lobby or the gallery leaves it.
  const inRound = GAME_MODULES.some((game) => game.isRound(path));
  useEffect(() => {
    if (!inRound) exitImmersive();
    document.documentElement.toggleAttribute("data-in-game", inRound);
  }, [inRound]);
  return (
    <PlayProvider onRun={shareRun} badgesOf={badgesOf}>
      <OpenTracker path={path} />
      <EmbeddedExit path={path} />
      <ProgressSync />
      <Header />
      <main>{EMBEDDED && path === "/" ? null : <Route path={path} />}</main>
      {guest ? null : <GuestDialog />}
    </PlayProvider>
  );
}

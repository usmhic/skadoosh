import { dailyRoom, dateKey, getRoom } from "@skaddosh/frames";
import { Header } from "./components/header";
import { LobbyPage } from "./games/frames/lobby-page";
import { RoomPage } from "./games/frames/room-page";
import { PlayProvider, usePlay } from "./lib/play-store";
import { RankPage } from "./pages/rank-page";
import { href, useRoute } from "./lib/router";
import { GalleryPage } from "./pages/gallery-page";
import { NovaPage } from "./games/nova/nova-page";
import { PulsarPage } from "./games/pulsar/pulsar-page";
import { OrbitPage } from "./games/orbit/orbit-page";
import { ConstellationPage } from "./games/constellation/constellation-page";
import { WormholePage } from "./games/wormhole/wormhole-page";
import { exitImmersive } from "./lib/immersive";
import { useEffect } from "react";
import { GAMES } from "./games";

function Route({ path }: { path: string }) {
  if (path === "/") return <GalleryPage />;
  if (path === "/rank") return <RankPage />;
  if (path === "/nova") return <NovaPage />;
  if (path === "/pulsar") return <PulsarPage />;
  if (path === "/orbit") return <OrbitPage />;
  if (path === "/constellation") return <ConstellationPage />;
  if (path === "/wormhole") return <WormholePage />;
  if (path === "/frames") return <LobbyPage />;
  if (path === "/frames/daily") {
    const today = dateKey();
    return <RoomPage room={dailyRoom(today)} dailyKey={today} />;
  }
  const match = /^\/frames\/([a-z0-9-]+)$/.exec(path);
  if (match) {
    const room = getRoom(match[1]!);
    // Past daily rooms can be replayed, but only today's pays the daily bonus.
    const dailyKey = room?.id === `daily-${dateKey()}` ? dateKey() : undefined;
    if (room) return <RoomPage room={room} dailyKey={dailyKey} />;
  }
  return <NotFound />;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <h1 className="font-display text-3xl font-bold">
        This room isn't in the gallery
      </h1>
      <p className="mt-2 text-muted-foreground">
        The link may be old, or the room may hang in another wing.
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

const GAME_IDS = new Set(GAMES.map((game) => game.id));

export function App() {
  const path = useRoute();
  // Full screen belongs to rooms; going back to a lobby or the gallery leaves it.
  const inRoom =
    path === "/nova" ||
    path === "/pulsar" ||
    path === "/orbit" ||
    path === "/constellation" ||
    path === "/wormhole" ||
    /^\/frames\/[a-z0-9-]+$/.test(path);
  useEffect(() => {
    if (!inRoom) exitImmersive();
    document.documentElement.toggleAttribute("data-in-game", inRoom);
  }, [inRoom]);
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

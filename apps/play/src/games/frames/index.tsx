import { dailyRoom, dateKey, fromRows, getRoom } from "@skaddosh/frames";
import type { GameModule } from "../types";
import { Picture } from "./grid";
import { LobbyPage } from "./lobby-page";
import { RoomPage } from "./room-page";

/** A little still life for the Frames card. */
const FRAMES_COVER = fromRows(["..A..", ".AAA.", "..M..", "V.M.C", "VVMCC"]);

export const frames: GameModule = {
  info: {
    id: "frames",
    name: "Frames",
    tagline: "Every puzzle is a tiny painting with a hidden rule.",
    description:
      "Study three framed before-and-after pictures, work out what changed, then paint the fourth yourself.",
    status: "live",
    category: "puzzle",
    minutes: "1–3 min",
    leaderboard: false,
  },
  card: { background: "var(--muted)", Cover: FramesCover },
  page(path) {
    if (path === "/frames") return <LobbyPage />;
    if (path === "/frames/daily") {
      const today = dateKey();
      return <RoomPage room={dailyRoom(today)} dailyKey={today} />;
    }
    const match = /^\/frames\/([a-z0-9-]+)$/.exec(path);
    const room = match ? getRoom(match[1]!) : undefined;
    if (!room) return null;
    // Past daily rooms can be replayed, but only today's pays the daily bonus.
    const dailyKey = room.id === `daily-${dateKey()}` ? dateKey() : undefined;
    return <RoomPage room={room} dailyKey={dailyKey} />;
  },
  isRound: (path) => /^\/frames\/[a-z0-9-]+$/.test(path),
};

function FramesCover() {
  return (
    <div className="absolute inset-0 grid place-items-center bg-wall">
      <div className="gallery-frame aspect-square h-3/5 p-2 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110">
        <Picture grid={FRAMES_COVER} label="" />
      </div>
    </div>
  );
}

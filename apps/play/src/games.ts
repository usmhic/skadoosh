import type { GameInfo } from "@skaddosh/play-core";

/**
 * Every game in the gallery. Add a game here, give it a route in app.tsx, and keep its rules in
 * a package of its own (like @skaddosh/frames) so every platform plays the same puzzles.
 */
export const GAMES: GameInfo[] = [
  {
    id: "frames",
    name: "Frames",
    tagline: "Every puzzle is a tiny painting with a hidden rule.",
    description:
      "Study three framed before-and-after pictures, work out what changed, then paint the fourth yourself.",
    status: "live",
    minutes: "1–3 min",
  },
  {
    id: "echoes",
    name: "Echoes",
    tagline: "A melody plays back with one thing changed.",
    description:
      "Listen to three short phrases and their echoes, then play the echo of the fourth.",
    status: "soon",
    minutes: "2 min",
  },
  {
    id: "loom",
    name: "Loom",
    tagline: "Weave threads until the pattern repeats.",
    description:
      "Cross coloured threads on a small loom so the cloth matches its pattern card.",
    status: "soon",
    minutes: "3 min",
  },
];

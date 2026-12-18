import type { GameInfo } from "@skaddosh/play-core";

/**
 * Every game in the gallery. Add a game here, give it a route in app.tsx, and keep its rules in
 * a package of its own (like @skaddosh/frames) so every platform plays the same puzzles.
 */
export const GAMES: GameInfo[] = [
  {
    id: "nova",
    name: "Nova Rush",
    tagline: "Eat smaller stars, dodge bigger ones, go supernova.",
    description:
      "Steer a small star through space, grow by swallowing smaller orbs, and burst into a supernova that opens a faster galaxy.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  {
    id: "pulsar",
    name: "Pulsar",
    tagline: "Pulse to shatter meteors before they reach your core.",
    description:
      "Tap to send a shockwave from the heart of the galaxy, hold to reach further, and catch meteors as they line up for big combos.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  {
    id: "orbit",
    name: "Orbit Hop",
    tagline: "Leap from orbit to orbit up an endless sky.",
    description:
      "Tap to fling your comet off its orbit and into the pull of the next planet, before the orbit decays.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  {
    id: "frames",
    name: "Frames",
    tagline: "Every puzzle is a tiny painting with a hidden rule.",
    description:
      "Study three framed before-and-after pictures, work out what changed, then paint the fourth yourself.",
    status: "live",
    category: "puzzle",
    minutes: "1–3 min",
  },
  {
    id: "constellation",
    name: "Constellation",
    tagline: "Join every star in one line, against the clock.",
    description:
      "Draw one line through every star without crossing one twice. Each constellation adds time and brings a bigger sky.",
    status: "live",
    category: "puzzle",
    minutes: "1–2 min",
  },
  {
    id: "wormhole",
    name: "Wormhole",
    tagline: "Fling a comet past planets and into the wormhole.",
    description:
      "Pull back and let go. Every planet's gravity bends the comet's path; sink it in the wormhole with as few comets as you can.",
    status: "live",
    category: "puzzle",
    minutes: "2–4 min",
  },
  {
    id: "echoes",
    name: "Echoes",
    tagline: "A melody plays back with one thing changed.",
    description:
      "Listen to three short phrases and their echoes, then play the echo of the fourth.",
    status: "soon",
    category: "puzzle",
    minutes: "2 min",
  },
  {
    id: "loom",
    name: "Loom",
    tagline: "Weave threads until the pattern repeats.",
    description:
      "Cross coloured threads on a small loom so the cloth matches its pattern card.",
    status: "soon",
    category: "puzzle",
    minutes: "3 min",
  },
];

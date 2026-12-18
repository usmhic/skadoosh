import type { GameInfo } from "@skaddosh/play-core";

/**
 * Every game in the gallery. Add a game here, give it a route in app.tsx, and keep its rules in
 * a package of its own (like @skaddosh/frames) so every platform plays the same puzzles.
 */
export const GAMES: GameInfo[] = [
  {
    id: "nova",
    name: "Big Fish",
    tagline: "Eat the little fish, dodge the big ones, grow up.",
    description:
      "Steer a small fish round the reef, grow by eating anything smaller than you, keep clear of anything bigger, and once you're big enough swim down to a busier sea.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  {
    id: "pulsar",
    name: "Croak",
    tagline: "Croak ripples across the pond to knock the bugs away.",
    description:
      "A frog on a lily pad. Tap to croak a ripple, hold to croak louder and further, and wait for bugs to line up so one ripple sends several flying.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  {
    id: "orbit",
    name: "Bumble",
    tagline: "Loop each flower, then dart to the next.",
    description:
      "Your bee circles a flower until you tap; it darts off in a straight line and the next flower it reaches catches it. Climb the meadow before the bee tires.",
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
    name: "Mow",
    tagline: "Cut the whole lawn in one go, round the flower beds.",
    description:
      "Swipe one path through every patch of long grass without crossing your own stripes. Each lawn you finish adds time and brings a bigger garden.",
    status: "live",
    category: "puzzle",
    minutes: "1–2 min",
  },
  {
    id: "wormhole",
    name: "Magnet Golf",
    tagline: "Putt past magnets that bend the ball into the cup.",
    description:
      "Pull back and let go. Every magnet on the table pulls the steel ball off its line; sink it in as few putts as you can, five balls a round.",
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

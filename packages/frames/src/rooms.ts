import {
  buildRoom,
  generateRoom,
  ROOM_TITLES,
  type Difficulty,
  type Room,
  type RoomDraft,
} from "./generator";
import { fromRows } from "./grid";
import { createRandom } from "./random";
import { TIERS } from "./rules";

/**
 * The gallery's layout: a hand-hung Foyer that teaches the idea, then wings of generated rooms
 * that grow harder, and one daily room for everyone.
 */

export interface Wing {
  id: string;
  name: string;
  blurb: string;
  difficulty: Difficulty;
  roomCount: number;
  handmade: boolean;
}

/** Bump when generation changes, so saved progress never points at a different picture. */
export const GENERATOR_VERSION = 1;

export const WINGS: readonly Wing[] = [
  {
    id: "foyer",
    name: "The Foyer",
    blurb: "Six hand-hung rooms to learn how the gallery works.",
    difficulty: 1,
    roomCount: 6,
    handmade: true,
  },
  {
    id: "still-lifes",
    name: "Still Lifes",
    blurb: "One plain change per room: falls, mirrors, fades.",
    difficulty: 1,
    roomCount: 8,
    handmade: false,
  },
  {
    id: "turns",
    name: "Turns and Trades",
    blurb: "Pictures turn, fold, wrap and swap their paints.",
    difficulty: 2,
    roomCount: 8,
    handmade: false,
  },
  {
    id: "growth",
    name: "Growth",
    blurb: "Paint spreads, fills and fades depending on its neighbors.",
    difficulty: 3,
    roomCount: 8,
    handmade: false,
  },
  {
    id: "duets",
    name: "Duets",
    blurb: "Two rules in a row. Find both.",
    difficulty: 4,
    roomCount: 8,
    handmade: false,
  },
];

/** A wing opens once this many rooms of the wing before it are solved. */
export const ROOMS_TO_OPEN_NEXT_WING = 4;

const FOYER: Omit<RoomDraft, "id">[] = [
  {
    title: "Falling Leaves",
    rule: { kind: "gravity", dir: "down" },
    inputs: [
      [".A...", "...C.", ".....", "A....", "..A.."],
      ["C..A.", ".....", ".C...", "....A", "....."],
      ["..A..", ".A.A.", ".....", "..C..", "....."],
      ["A.C.A", ".....", "...C.", ".A...", "....."],
    ].map(fromRows),
  },
  {
    title: "Seen in a Mirror",
    rule: { kind: "mirror", axis: "horizontal" },
    inputs: [
      ["VV...", "V....", "V....", ".....", "....."],
      [".....", "..VG.", "...G.", "...G.", "....."],
      ["G....", "GG...", ".....", "....V", "...VV"],
      ["V.G..", "VV...", "V..G.", ".....", "....G"],
    ].map(fromRows),
  },
  {
    title: "Coral Fades",
    rule: { kind: "erase", color: 2 },
    inputs: [
      ["C.V..", ".C...", "..V.C", ".....", "A...C"],
      [".....", ".CCA.", ".C.A.", ".....", "V...."],
      ["V...V", ".C.C.", "..C..", ".C.C.", "A...A"],
      [".C.C.", "C.V.C", ".VAV.", "C.V.C", ".C.C."],
    ].map(fromRows),
  },
  {
    title: "Sunset",
    rule: { kind: "recolor", from: 3, to: 2 },
    inputs: [
      ["AAA..", "A....", ".....", "...C.", "..CCC"],
      [".....", ".A.A.", "..V..", ".A.A.", "....."],
      ["V.C.A", ".....", "A.C.V", ".....", "V.A.C"],
      ["..A..", ".AAA.", "AACAA", ".AAA.", "..A.."],
    ].map(fromRows),
  },
  {
    title: "Quarter Turn",
    rule: { kind: "rotate", turns: 1 },
    inputs: [
      ["GGG..", "G....", ".....", ".....", "....."],
      [".....", ".V...", ".VV..", ".....", "....A"],
      ["M....", "MM...", "MMM..", ".....", "..G.."],
      ["C....", "CCCC.", ".....", "..V..", ".V..."],
    ].map(fromRows),
  },
  {
    title: "Trading Places",
    rule: { kind: "swap", a: 1, b: 4 },
    inputs: [
      ["V.G..", ".V.G.", "..A..", ".....", "....."],
      ["GGG..", ".....", "..VVV", ".A...", "....."],
      [".V.G.", "V...G", "..A..", "G...V", ".G.V."],
      ["VVGG.", "V..G.", ".AA..", "G..V.", "GGVV."],
    ].map(fromRows),
  },
];

/** The hand-hung rooms as drafts, so tests and creators can check them. */
export function foyerDrafts(): RoomDraft[] {
  return FOYER.map((draft, i) => ({
    ...draft,
    id: `foyer-${i + 1}`,
    difficulty: 1,
  }));
}

const cache = new Map<string, Room>();

function remember(id: string, make: () => Room): Room {
  let room = cache.get(id);
  if (!room) {
    room = make();
    cache.set(id, room);
  }
  return room;
}

export function wingById(id: string): Wing | undefined {
  return WINGS.find((w) => w.id === id);
}

export function roomIdsOf(wing: Wing): string[] {
  return Array.from(
    { length: wing.roomCount },
    (_, i) => `${wing.id}-${i + 1}`,
  );
}

export function wingOfRoom(
  roomId: string,
): { wing: Wing; index: number } | undefined {
  const match = /^([a-z-]+)-(\d+)$/.exec(roomId);
  if (!match) return undefined;
  const wing = wingById(match[1]!);
  const index = Number(match[2]) - 1;
  if (!wing || index < 0 || index >= wing.roomCount) return undefined;
  return { wing, index };
}

/** Looks up any room by id: a wing room ("turns-3") or a daily room ("daily-2026-12-18"). */
export function getRoom(roomId: string): Room | undefined {
  const daily = /^daily-(\d{4}-\d{2}-\d{2})$/.exec(roomId);
  if (daily) return isDateKey(daily[1]!) ? dailyRoom(daily[1]!) : undefined;
  const found = wingOfRoom(roomId);
  if (!found) return undefined;
  const { wing, index } = found;
  return remember(roomId, () => {
    if (wing.handmade) return buildRoom(foyerDrafts()[index]!);
    // Each wing walks through its rule families in a shuffled order, so neighbouring rooms differ.
    const order = createRandom(`frames:v${GENERATOR_VERSION}:${wing.id}:order`);
    const titles = order.shuffle(ROOM_TITLES);
    const kinds =
      wing.difficulty === 4 ? [] : order.shuffle(TIERS[wing.difficulty]);
    return generateRoom({
      id: roomId,
      seed: `frames:v${GENERATOR_VERSION}:${wing.id}:${index + 1}`,
      difficulty: wing.difficulty,
      title: titles[index % titles.length],
      kind: kinds.length ? kinds[index % kinds.length] : undefined,
    });
  });
}

// ── Daily room ───────────────────────────────────────────────────────────────

/** Local calendar date as YYYY-MM-DD, so the daily room turns over at the player's midnight. */
export function dateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(key);
}

/** Gentle early in the week, a chained rule on Sunday. */
const WEEKDAY_DIFFICULTY: readonly Difficulty[] = [4, 1, 1, 2, 2, 3, 3]; // Sunday first

export function dailyDifficulty(key: string): Difficulty {
  return WEEKDAY_DIFFICULTY[new Date(`${key}T00:00:00Z`).getUTCDay()]!;
}

export function dailyRoom(key: string = dateKey()): Room {
  if (!isDateKey(key)) throw new Error(`"${key}" is not a YYYY-MM-DD date.`);
  const id = `daily-${key}`;
  return remember(id, () =>
    generateRoom({
      id,
      seed: `frames:v${GENERATOR_VERSION}:daily:${key}`,
      difficulty: dailyDifficulty(key),
      title: "Today's Room",
    }),
  );
}

/** The day before a date key, for streaks. */
export function previousDateKey(key: string): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

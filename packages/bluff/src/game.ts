/**
 * Bluff Club. Liar's dice at a table of four: you and three regulars. Everyone shakes five dice
 * under a cup and looks only at their own. Going round the table, each player either raises the
 * bid ("at least five 4s among all the dice on the table") or calls the last bid a lie. Then the
 * cups come up: if the bid holds, the caller loses a die; if not, the bidder does. Ones are wild
 * and count as any face, so nobody bids on ones. Lose your last die and you're out.
 *
 * A run is a string of tables. Win a table by being the last one with dice and you move on to a
 * harder one, where the regulars read the odds better and bluff more cleverly.
 */

export const BLUFF = {
  /** Dice each player starts a table with: three keeps a table to a few minutes. */
  DICE: 3,
  PLAYERS: 4,
  POINTS_CALL: 30,
  POINTS_HOLD: 20,
  /** A hand that someone else loses, so every hand you live through counts a little. */
  POINTS_SAFE: 10,
  POINTS_KNOCKOUT: 60,
  POINTS_TABLE: 150,
  POINTS_DIE_LEFT: 40,
} as const;

export type Rng = () => number;

/** A seeded random source (mulberry32). */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Bid {
  count: number;
  /** 2 to 6: ones are wild and can't be bid on. */
  face: number;
}

/** How a regular plays. */
export interface Style {
  /** Calls a bid a lie when its chance of holding drops below this. */
  doubt: number;
  /** Chance of raising on a face they don't hold, to mislead. */
  bluff: number;
  /** How much they read into the last bid: extra dice they assume its bidder holds. */
  read: number;
}

export interface Seat {
  name: string;
  /** 0 for you; the regulars sit 1 to 3, clockwise. */
  id: number;
  dice: number[];
  style: Style | null;
}

export type BluffEvent =
  | { type: "roll" }
  | { type: "bid"; seat: number; bid: Bid }
  | { type: "call"; seat: number; against: number; bid: Bid }
  | {
      type: "reveal";
      bid: Bid;
      actual: number;
      holds: boolean;
      caller: number;
      bidder: number;
      loser: number;
    }
  | { type: "out"; seat: number }
  | { type: "table-won"; table: number; diceLeft: number; bonus: number }
  | { type: "over" };

export interface BluffState {
  table: number;
  seats: Seat[];
  /** Whose turn it is. */
  turn: number;
  bid: Bid | null;
  /** Who made the current bid. */
  bidder: number;
  /** Bids so far this hand, oldest first. */
  history: Array<{ seat: number; bid: Bid }>;
  /** The last reveal, while the cups are up. */
  reveal: Extract<BluffEvent, { type: "reveal" }> | null;
  score: number;
  /** Dice you lost at this table, for its stars. */
  lostHere: number;
  cleared: Array<{ table: number; lost: number }>;
  /** Your calls that were right, all run. */
  goodCalls: number;
  /** Times a regular called you and was wrong, all run. */
  heldBluffs: number;
  over: boolean;
  events: BluffEvent[];
}

const NAMES = [
  ["Mabel", "Rook", "Dusty"],
  ["Vera", "Sal", "Clem"],
  ["Ines", "Moss", "Tully"],
  ["Odile", "Brick", "Fen"],
];

/** The regulars' styles grow sharper table by table. */
export function stylesFor(table: number, rng: Rng): Style[] {
  const sharp = Math.min(1, (table - 1) / 4);
  // At the first table the regulars are loose: they doubt at odd moments and read little.
  const loose = 1 - sharp;
  return [0, 1, 2].map((i) => ({
    doubt:
      0.3 +
      0.12 * sharp +
      (rng() - 0.5) * (0.12 + 0.25 * loose) +
      (i === 0 ? 0.06 : 0),
    bluff: [0.08, 0.3, 0.16][i]! + sharp * 0.1 + loose * 0.1,
    read: (i === 2 ? 1 : 0.4) * (0.2 + sharp),
  }));
}

function roll(rng: Rng, n: number): number[] {
  return Array.from({ length: n }, () => 1 + Math.floor(rng() * 6)).sort(
    (a, b) => a - b,
  );
}

export function createGame(rng: Rng, firstTable = 1): BluffState {
  const state: BluffState = {
    table: firstTable,
    seats: [],
    turn: 0,
    bid: null,
    bidder: -1,
    history: [],
    reveal: null,
    score: 0,
    lostHere: 0,
    cleared: [],
    goodCalls: 0,
    heldBluffs: 0,
    over: false,
    events: [],
  };
  setTable(state, firstTable, rng);
  return state;
}

function setTable(state: BluffState, table: number, rng: Rng): void {
  const names = NAMES[(table - 1) % NAMES.length]!;
  const styles = stylesFor(table, rng);
  state.table = table;
  state.lostHere = 0;
  state.seats = [
    { name: "You", id: 0, dice: [], style: null },
    ...names.map((name, i) => ({
      name,
      id: i + 1,
      dice: [] as number[],
      style: styles[i]!,
    })),
  ];
  for (const s of state.seats) s.dice = roll(rng, BLUFF.DICE);
  // Someone at random opens the first hand.
  state.turn = Math.floor(rng() * BLUFF.PLAYERS);
  newHand(state, state.turn, rng, false);
}

function newHand(
  state: BluffState,
  opener: number,
  rng: Rng,
  reroll = true,
): void {
  if (reroll) for (const s of state.seats) s.dice = roll(rng, s.dice.length);
  state.bid = null;
  state.bidder = -1;
  state.history = [];
  state.reveal = null;
  state.turn = nextIn(state, opener - 1);
  state.events.push({ type: "roll" });
}

/** The next seat after `seat`, clockwise, that still has dice. */
export function nextIn(state: BluffState, seat: number): number {
  for (let i = 1; i <= BLUFF.PLAYERS; i++) {
    const s = (seat + i + BLUFF.PLAYERS) % BLUFF.PLAYERS;
    if (state.seats[s]!.dice.length > 0) return s;
  }
  return seat;
}

export function totalDice(state: BluffState): number {
  return state.seats.reduce((n, s) => n + s.dice.length, 0);
}

/** True when `next` is a legal raise on `bid`. */
export function isRaise(bid: Bid | null, next: Bid): boolean {
  if (next.face < 2 || next.face > 6 || next.count < 1) return false;
  if (!bid) return true;
  return (
    next.count > bid.count || (next.count === bid.count && next.face > bid.face)
  );
}

/** The lowest legal raise, for a starting point in the bid picker. */
export function lowestRaise(bid: Bid | null): Bid {
  if (!bid) return { count: 1, face: 2 };
  return bid.face < 6
    ? { count: bid.count, face: bid.face + 1 }
    : { count: bid.count + 1, face: 2 };
}

/** Dice on the table showing a face, counting ones as wild. */
export function countOf(state: BluffState, face: number): number {
  let n = 0;
  for (const s of state.seats)
    for (const d of s.dice) if (d === face || d === 1) n++;
  return n;
}

export function bid(state: BluffState, seat: number, next: Bid): boolean {
  if (state.over || state.reveal || state.turn !== seat) return false;
  if (!isRaise(state.bid, next) || next.count > totalDice(state)) return false;
  state.bid = next;
  state.bidder = seat;
  state.history.push({ seat, bid: next });
  state.events.push({ type: "bid", seat, bid: next });
  state.turn = nextIn(state, seat);
  return true;
}

/** Calls the current bid a lie and turns the cups up. */
export function call(state: BluffState, seat: number): boolean {
  if (state.over || state.reveal || state.turn !== seat || !state.bid)
    return false;
  const b = state.bid;
  state.events.push({ type: "call", seat, against: state.bidder, bid: b });
  const actual = countOf(state, b.face);
  const holds = actual >= b.count;
  const loser = holds ? seat : state.bidder;
  state.reveal = {
    type: "reveal",
    bid: b,
    actual,
    holds,
    caller: seat,
    bidder: state.bidder,
    loser,
  };
  state.events.push(state.reveal);
  if (seat === 0 && !holds) {
    state.goodCalls++;
    state.score += BLUFF.POINTS_CALL;
  }
  if (state.bidder === 0 && holds) {
    state.heldBluffs++;
    state.score += BLUFF.POINTS_HOLD;
  }
  if (loser !== 0) state.score += BLUFF.POINTS_SAFE;
  return true;
}

/** After the reveal: the loser gives up a die and the next hand starts with them. */
export function settle(state: BluffState, rng: Rng): void {
  const r = state.reveal;
  if (!r || state.over) return;
  const loser = state.seats[r.loser]!;
  loser.dice = loser.dice.slice(1);
  if (r.loser === 0) state.lostHere++;
  if (loser.dice.length === 0) {
    state.events.push({ type: "out", seat: r.loser });
    if (r.loser === 0) {
      state.over = true;
      state.reveal = null;
      state.events.push({ type: "over" });
      return;
    }
    state.score += BLUFF.POINTS_KNOCKOUT;
  }
  const left = state.seats.filter((s) => s.dice.length > 0);
  if (left.length === 1) {
    // Only you are left: the table is yours.
    const diceLeft = state.seats[0]!.dice.length;
    const bonus =
      BLUFF.POINTS_TABLE * state.table + BLUFF.POINTS_DIE_LEFT * diceLeft;
    state.score += bonus;
    state.cleared.push({ table: state.table, lost: state.lostHere });
    state.events.push({
      type: "table-won",
      table: state.table,
      diceLeft,
      bonus,
    });
    setTable(state, state.table + 1, rng);
    return;
  }
  // The loser opens the next hand, or the player after them if they're out.
  newHand(state, loser.dice.length > 0 ? r.loser : nextIn(state, r.loser), rng);
}

export function starsForTable(lost: number): 1 | 2 | 3 {
  return lost === 0 ? 3 : lost === 1 ? 2 : 1;
}

// ── The regulars ─────────────────────────────────────────────────────────

/** P(X ≥ k) for X ~ Binomial(n, p). */
export function atLeast(n: number, p: number, k: number): number {
  if (k <= 0) return 1;
  if (k > n) return 0;
  let sum = 0;
  let term = (1 - p) ** n; // P(X = 0)
  for (let i = 0; i <= n; i++) {
    if (i >= k) sum += term;
    term = (term * (n - i) * p) / ((i + 1) * (1 - p));
  }
  return Math.min(1, sum);
}

/** How likely a bid is to hold, from one seat's view: its own dice, plus what it reads into bids. */
export function chance(state: BluffState, seat: number, b: Bid): number {
  const me = state.seats[seat]!;
  const style = me.style;
  const mine = me.dice.filter((d) => d === b.face || d === 1).length;
  let assumed = 0;
  if (style && style.read > 0) {
    // Other players bidding a face probably hold some of it.
    const faces = new Map<number, number>();
    for (const h of state.history)
      if (h.seat !== seat)
        faces.set(h.bid.face, (faces.get(h.bid.face) ?? 0) + 1);
    assumed = Math.min(2, (faces.get(b.face) ?? 0) * style.read * 0.5);
  }
  const unknown = totalDice(state) - me.dice.length;
  return atLeast(unknown, 1 / 3, Math.ceil(b.count - mine - assumed));
}

export type Move = { type: "bid"; bid: Bid } | { type: "call" };

/** What a regular does on their turn. */
export function botMove(state: BluffState, seat: number, rng: Rng): Move {
  const me = state.seats[seat]!;
  const style = me.style ?? { doubt: 0.4, bluff: 0.1, read: 0.5 };
  if (state.bid) {
    const p = chance(state, seat, state.bid);
    const doubt = style.doubt + (rng() - 0.5) * 0.08;
    if (p < doubt) return { type: "call" };
  }
  // Candidate raises: each face at the lowest count that beats the bid, and one more.
  const total = totalDice(state);
  const options: Array<{ bid: Bid; p: number; held: number }> = [];
  for (let face = 2; face <= 6; face++) {
    const held = me.dice.filter((d) => d === face || d === 1).length;
    let count = state.bid ? state.bid.count : 1;
    if (state.bid && face <= state.bid.face) count++;
    for (const c of [count, count + 1]) {
      if (c > total) continue;
      const b = { count: c, face };
      if (!isRaise(state.bid, b)) continue;
      options.push({ bid: b, p: chance(state, seat, b), held });
    }
  }
  if (!options.length) return { type: "call" };
  // Mostly the safest raise; sometimes a bluff on a face they hold little of.
  if (rng() < style.bluff) {
    const bluffs = options.filter(
      (o) => o.held <= 1 && o.p > style.doubt * 0.7,
    );
    if (bluffs.length)
      return {
        type: "bid",
        bid: bluffs[Math.floor(rng() * bluffs.length)]!.bid,
      };
  }
  options.sort((a, b) => b.p - a.p || a.bid.count - b.bid.count);
  const best = options[0]!;
  // With nothing safe left, calling beats raising into a likely lie.
  if (
    state.bid &&
    best.p < style.doubt * 0.8 &&
    chance(state, seat, state.bid) < 0.55
  )
    return { type: "call" };
  // Among near-equals, pick at random so a regular isn't predictable.
  const near = options.filter((o) => o.p >= best.p - 0.05);
  return { type: "bid", bid: near[Math.floor(rng() * near.length)]!.bid };
}

export function drain(state: BluffState): BluffEvent[] {
  const events = state.events;
  state.events = [];
  return events;
}

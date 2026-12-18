import assert from "node:assert/strict";
import { test } from "node:test";
import {
  atLeast,
  bid,
  BLUFF,
  botMove,
  call,
  chance,
  countOf,
  createGame,
  drain,
  isRaise,
  lowestRaise,
  nextIn,
  seeded,
  settle,
  type BluffState,
  type Rng,
} from "./game.ts";

test("binomial tail", () => {
  assert.equal(atLeast(10, 0.5, 0), 1);
  assert.equal(atLeast(3, 0.5, 4), 0);
  assert.ok(Math.abs(atLeast(2, 0.5, 1) - 0.75) < 1e-9);
  assert.ok(Math.abs(atLeast(15, 1 / 3, 5) - 0.5968) < 0.01);
});

test("raises must go up in count, or in face at the same count", () => {
  assert.ok(isRaise(null, { count: 1, face: 2 }));
  assert.ok(isRaise({ count: 3, face: 4 }, { count: 3, face: 5 }));
  assert.ok(isRaise({ count: 3, face: 6 }, { count: 4, face: 2 }));
  assert.ok(!isRaise({ count: 3, face: 4 }, { count: 3, face: 4 }));
  assert.ok(!isRaise({ count: 3, face: 4 }, { count: 2, face: 6 }));
  assert.ok(!isRaise(null, { count: 2, face: 1 }));
  assert.deepEqual(lowestRaise({ count: 3, face: 6 }), { count: 4, face: 2 });
});

test("ones are wild in the count", () => {
  const state = createGame(seeded(1));
  state.seats.forEach(
    (s, i) => (s.dice = i === 0 ? [1, 1, 4, 4, 6] : [2, 3, 3, 5, 6]),
  );
  assert.equal(countOf(state, 4), 4);
  assert.equal(countOf(state, 6), 6);
});

/** Plays a whole table with you as a bot too, returning who lost each die. */
function playOut(state: BluffState, rng: Rng, hands: number): void {
  for (let h = 0; h < hands && !state.over; h++) {
    for (let guard = 0; guard < 60 && !state.reveal; guard++) {
      const move = botMove(state, state.turn, rng);
      if (move.type === "call") assert.ok(call(state, state.turn));
      else assert.ok(bid(state, state.turn, move.bid), JSON.stringify(move));
    }
    assert.ok(state.reveal, "every hand ends in a call");
    settle(state, rng);
  }
}

test("a hand ends in a call and the loser gives up a die", () => {
  const rng = seeded(4);
  const state = createGame(rng);
  drain(state);
  const before = state.seats.map((s) => s.dice.length);
  playOut(state, rng, 1);
  const events = drain(state);
  const reveal = events.find((e) => e.type === "reveal");
  assert.ok(reveal && reveal.type === "reveal");
  const after = state.seats.map((s) => s.dice.length);
  const lost = before.map((b, i) => b - after[i]!);
  assert.equal(
    lost.reduce((a, b) => a + b, 0),
    1,
  );
  assert.equal(lost[reveal.loser], 1);
  assert.equal(reveal.holds, reveal.actual >= reveal.bid.count);
});

test("tables play out: you win one and move on, or lose and the run ends", () => {
  let won = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const rng = seeded(seed);
    const state = createGame(rng);
    playOut(state, rng, 200);
    assert.ok(state.over || state.cleared.length > 0);
    won += state.cleared.length;
    for (const c of state.cleared) assert.ok(c.lost < BLUFF.DICE);
  }
  // Playing the same way as the regulars, you should win some tables and lose some.
  assert.ok(won >= 3 && won <= 30, `won ${won}`);
});

test("regulars call wild overbids and don't call safe ones", () => {
  const rng = seeded(8);
  const state = createGame(rng);
  state.turn = 1;
  state.bid = { count: 18, face: 5 };
  state.bidder = 0;
  assert.equal(botMove(state, 1, rng).type, "call");
  state.bid = { count: 2, face: 5 };
  assert.ok(chance(state, 1, state.bid) > 0.9);
  assert.equal(botMove(state, 1, rng).type, "bid");
});

test("seats with no dice are skipped", () => {
  const state = createGame(seeded(2));
  state.seats[2]!.dice = [];
  assert.equal(nextIn(state, 1), 3);
  assert.equal(nextIn(state, 3), 0);
});

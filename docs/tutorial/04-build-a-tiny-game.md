# Quest 4: Build a tiny game

**Goal:** write a game engine the way every skadoosh game is written: pure TypeScript, a seeded
random generator, and tests that play the game without a screen.

Look in `packages/`: `frames`, `nova`, `bloom`, `lastdrop` and the rest each hold one game's
rules. None of them touch the DOM. `apps/play` draws them in the browser, and
`apps/play-mobile` draws some on phones, from the same code. You'll build **Higher or Lower**:
guess whether the next card beats this one, and keep your streak alive.

## 1. Make the package

```bash
mkdir -p packages/higher-lower/src
cp packages/lastdrop/tsconfig.json packages/higher-lower/
```

Create `packages/higher-lower/package.json`:

```json
{
  "name": "@skaddosh/higher-lower",
  "version": "0.1.0",
  "private": true,
  "description": "Higher or Lower: the tutorial game.",
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "scripts": {
    "typecheck": "tsc --noEmit",
    "test": "tsx --test src/*.test.ts"
  },
  "devDependencies": {
    "@skaddosh/typescript-config": "workspace:*",
    "@types/node": "22.0.0",
    "tsx": "4.19.0",
    "typescript": "5.9.3"
  }
}
```

Then run `pnpm install` so the workspace knows about it.

## 2. Write the rules

Create `packages/higher-lower/src/game.ts`:

```ts
/** Higher or Lower: guess whether the next card beats this one. Pure, so it tests without a screen. */

export type Guess = 'higher' | 'lower';

export type HiLoState = {
  card: number; // 1 to 13
  streak: number;
  best: number;
  over: boolean;
  seed: number;
};

/** A tiny seeded random generator (mulberry32): the same seed always deals the same cards. */
export function nextRandom(seed: number): { value: number; seed: number } {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}

function deal(seed: number): { card: number; seed: number } {
  const { value, seed: next } = nextRandom(seed);
  return { card: 1 + Math.floor(value * 13), seed: next };
}

export function createGame(seed: number): HiLoState {
  const first = deal(seed);
  return { card: first.card, streak: 0, best: 0, over: false, seed: first.seed };
}

export function guess(state: HiLoState, choice: Guess): HiLoState {
  if (state.over) return state;
  const drawn = deal(state.seed);
  const right =
    drawn.card === state.card ||
    (choice === 'higher' ? drawn.card > state.card : drawn.card < state.card);
  const streak = right ? state.streak + 1 : state.streak;
  return {
    card: drawn.card,
    streak,
    best: Math.max(state.best, streak),
    over: !right,
    seed: drawn.seed,
  };
}
```

And `packages/higher-lower/src/index.ts`:

```ts
export * from './game.ts';
```

Three habits from the real engines are in there:

- **State in, state out.** `guess` never changes the state it's given; it returns a new one.
  That makes undo, replays and tests easy.
- **Seeded randomness.** The seed travels inside the state, so the same seed always deals the same
  game. The daily Frames room works this way: everyone gets the same puzzle from the date.
- **Game over is just data.** `over: true` stops further guesses; the screen decides how to show it.

## 3. Test it

Create `packages/higher-lower/src/game.test.ts`:

```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, guess, nextRandom } from './game.ts';

test('the same seed deals the same game', () => {
  assert.deepEqual(createGame(42), createGame(42));
});

test('random numbers stay between 0 and 1', () => {
  let seed = 7;
  for (let i = 0; i < 1000; i++) {
    const r = nextRandom(seed);
    assert.ok(r.value >= 0 && r.value < 1);
    seed = r.seed;
  }
});

test('a right guess grows the streak, a wrong one ends the game', () => {
  let state = createGame(1);
  while (!state.over) {
    const before = state;
    // Peek at the next card the same way the engine will, then guess right on purpose.
    const peek = 1 + Math.floor(nextRandom(state.seed).value * 13);
    state = guess(state, peek >= before.card ? 'higher' : 'lower');
    assert.equal(state.streak, before.streak + 1);
    if (state.streak === 20) break;
  }
  assert.equal(state.streak, 20);
  const peek = 1 + Math.floor(nextRandom(state.seed).value * 13);
  if (peek !== state.card) {
    const wrong = guess(state, peek > state.card ? 'lower' : 'higher');
    assert.equal(wrong.over, true);
    assert.equal(wrong.best, 20);
  }
});

test('nothing changes after game over', () => {
  const over = { ...createGame(3), over: true };
  assert.equal(guess(over, 'higher'), over);
});
```

```bash
pnpm --filter @skaddosh/higher-lower test
pnpm --filter @skaddosh/higher-lower typecheck
```

The third test plays twenty perfect rounds by peeking at the next card, something only a test
can do because the randomness is seeded.

## Checkpoint

- Both commands pass.
- Run `node scripts/check-docker-manifests.mjs`. It fails and asks you to add your package to both
  Dockerfiles. That's the check CI runs, so a new package can never be forgotten in an image.

## Side quest

Give the game a twist the way the real engines do, one rule at a time, each with a test:

- A **joker** (card 0) that counts as right whatever you guess.
- A **double or nothing** guess that doubles the streak if right and ends the game if wrong.

Then read `packages/lastdrop/src/game.ts` to see a real engine with physics and levels, and
`apps/play/README.md` for how a game is added to the catalogue and drawn.

## Tidy up

```bash
rm -rf packages/higher-lower
pnpm install
```

Next: [Scale it out](05-scale-it-out.md).

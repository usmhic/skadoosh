import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { roomIdsOf, ROOMS_TO_OPEN_NEXT_WING, WINGS } from '@skaddosh/frames';
import { createState, recordSolve } from '@skaddosh/play-core';
import { GAME_ID, isWingOpen, nextRoomId, solvedIn, starsIn } from './progress';

describe('Frames gallery progress', () => {
  it('opens the next wing after enough rooms are solved', () => {
    const [foyer, stillLifes] = [WINGS[0]!, WINGS[1]!];
    let state = createState();
    assert.ok(isWingOpen(state, foyer));
    assert.ok(!isWingOpen(state, stillLifes));
    for (const roomId of roomIdsOf(foyer).slice(0, ROOMS_TO_OPEN_NEXT_WING)) {
      state = recordSolve(state, {
        gameId: GAME_ID,
        roomId,
        checks: 1,
        hints: 0,
      }).state;
    }
    assert.equal(solvedIn(state, foyer), ROOMS_TO_OPEN_NEXT_WING);
    assert.equal(starsIn(state, foyer), ROOMS_TO_OPEN_NEXT_WING * 3);
    assert.ok(isWingOpen(state, stillLifes));
  });

  it('walks to the next room and stops at the end of a wing', () => {
    assert.equal(nextRoomId('foyer-1'), 'foyer-2');
    assert.equal(nextRoomId('foyer-6'), null);
    assert.equal(nextRoomId('daily-2026-12-18'), null);
  });
});

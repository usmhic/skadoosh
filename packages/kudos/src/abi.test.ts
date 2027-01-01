import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decodeUint, encode, isAddress, SELECTORS } from './index.ts';

const PLAYER = '0x00000000000000000000000000000000000A11CE';

test('selectors match the ones the contract tests pin', () => {
  const sol = readFileSync(new URL('../contracts/test/KudosPoints.t.sol', import.meta.url), 'utf8');
  const pinned = Object.fromEntries(
    [...sol.matchAll(/kudos\.(\w+)\.selector == bytes4\((0x[0-9a-f]{8})\)/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
  assert.deepEqual(pinned, { ...SELECTORS });
});

test('claim and spend carry one word with the amount', () => {
  assert.equal(encode.claim(40), `${SELECTORS.claim}${'28'.padStart(64, '0')}`);
  assert.equal(encode.spend(255), `${SELECTORS.spend}${'ff'.padStart(64, '0')}`);
  assert.throws(() => encode.claim(0), RangeError);
  assert.throws(() => encode.claim(1.5), RangeError);
  assert.throws(() => encode.spend(-3), RangeError);
});

test('reads carry the player as a left-padded word', () => {
  assert.equal(encode.balanceOf(PLAYER), `${SELECTORS.balanceOf}${'a11ce'.padStart(64, '0')}`);
  assert.equal(
    encode.claimableToday(PLAYER),
    `${SELECTORS.claimableToday}${'a11ce'.padStart(64, '0')}`,
  );
  assert.throws(() => encode.balanceOf('0x1234'), TypeError);
});

test('decodes uint answers', () => {
  assert.equal(decodeUint(`0x${'1f4'.padStart(64, '0')}`), 500);
  assert.equal(decodeUint('0x'), 0);
  assert.equal(decodeUint(`0x${'f'.repeat(64)}`), Number.MAX_SAFE_INTEGER);
  assert.throws(() => decodeUint('nope'), TypeError);
});

test('knows an address when it sees one', () => {
  assert.ok(isAddress(PLAYER));
  assert.ok(!isAddress('0xabc'));
  assert.ok(!isAddress(undefined));
});

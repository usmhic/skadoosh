import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addPending,
  loadSync,
  pendingAfter,
  planSync,
  saveSync,
  shownBalance,
  SYNC_KEY,
} from './index.ts';

function memory(): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

test('claims what was earned, up to what today allows', () => {
  assert.deepEqual(planSync({ pending: 40, chainBalance: 0, claimableToday: 500 }), {
    kind: 'claim',
    amount: 40,
    waiting: 0,
  });
  assert.deepEqual(planSync({ pending: 700, chainBalance: 0, claimableToday: 500 }), {
    kind: 'claim',
    amount: 500,
    waiting: 200,
  });
  assert.deepEqual(planSync({ pending: 10, chainBalance: 0, claimableToday: 0 }), { kind: 'none' });
});

test('spends what was spent, never more than the wallet holds', () => {
  assert.deepEqual(planSync({ pending: -4, chainBalance: 100, claimableToday: 0 }), {
    kind: 'spend',
    amount: 4,
  });
  assert.deepEqual(planSync({ pending: -40, chainBalance: 6, claimableToday: 0 }), {
    kind: 'spend',
    amount: 6,
  });
  assert.deepEqual(planSync({ pending: -4, chainBalance: 0, claimableToday: 0 }), { kind: 'none' });
  assert.deepEqual(planSync({ pending: 0, chainBalance: 9, claimableToday: 9 }), { kind: 'none' });
});

test('what went through comes off pending', () => {
  const plan = planSync({ pending: 700, chainBalance: 0, claimableToday: 500 });
  assert.equal(pendingAfter(700, plan), 200);
  assert.equal(pendingAfter(-4, { kind: 'spend', amount: 4 }), 0);
  assert.equal(pendingAfter(5, { kind: 'none' }), 5);
});

test('shows the wallet plus what is pending', () => {
  assert.equal(shownBalance({ pending: 12, chainBalance: 300 }), 312);
  assert.equal(shownBalance({ pending: -20, chainBalance: 5 }), 0);
});

test('a new device starts with its balance pending, then keeps what it saved', () => {
  const store = memory();
  assert.deepEqual(loadSync(store, 37), { version: 1, pending: 37, wallet: null });
  const wallet = '0x00000000000000000000000000000000000A11CE';
  saveSync(store, addPending({ version: 1, pending: 37, wallet }, -2));
  assert.deepEqual(loadSync(store, 999), { version: 1, pending: 35, wallet });
  store.data.set(SYNC_KEY, '{broken');
  assert.equal(loadSync(store, 5).pending, 5);
  assert.equal(loadSync(undefined, -3).pending, 0);
});

test('only whole awards and spends move pending', () => {
  const record = { version: 1 as const, pending: 3, wallet: null };
  assert.equal(addPending(record, 0), record);
  assert.equal(addPending(record, 0.5), record);
  assert.equal(addPending(record, 10).pending, 13);
});

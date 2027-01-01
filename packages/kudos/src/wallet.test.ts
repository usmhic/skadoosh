import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  claimKudos,
  configFrom,
  currentAccount,
  declined,
  encode,
  ensureChain,
  readKudos,
  requestAccount,
  waitForReceipt,
  type Eip1193Provider,
} from './index.ts';

const TOKEN = '0x1111111111111111111111111111111111111111';
const PLAYER = '0x2222222222222222222222222222222222222222';
const word = (n: number) => `0x${n.toString(16).padStart(64, '0')}`;

/** A wallet that answers from a table and records what it was asked. */
function fakeWallet(answers: Record<string, (params: unknown) => unknown>) {
  const calls: Array<{ method: string; params?: unknown }> = [];
  const provider: Eip1193Provider = {
    async request({ method, params }) {
      calls.push({ method, params });
      const answer = answers[method];
      if (!answer) throw Object.assign(new Error(`unexpected ${method}`), { code: 4200 });
      return answer(params);
    },
  };
  return { provider, calls };
}

const config = configFrom({ token: TOKEN, chainId: '84532' })!;

test('reads the settings the build passes in', () => {
  assert.equal(config.chain.name, 'Base Sepolia');
  assert.equal(configFrom({ token: TOKEN, chainId: '8453' })!.chain.name, 'Base');
  assert.equal(configFrom({ token: '' }), null);
  assert.equal(configFrom({ token: TOKEN, chainId: '999' }), null);
  assert.equal(
    configFrom({
      token: TOKEN,
      chainId: '999',
      rpcUrl: 'https://rpc.test',
      explorerUrl: 'https://x',
    })!.chain.name,
    'Chain 999',
  );
});

test('asks for an account, or finds the one already shared', async () => {
  const { provider } = fakeWallet({
    eth_requestAccounts: () => [PLAYER],
    eth_accounts: () => [],
  });
  assert.equal(await requestAccount(provider), PLAYER);
  assert.equal(await currentAccount(provider), null);
});

test('stays put on the right chain, switches otherwise, and adds a chain the wallet lacks', async () => {
  const same = fakeWallet({ eth_chainId: () => '0x14a34' });
  await ensureChain(same.provider, config.chain);
  assert.deepEqual(
    same.calls.map((c) => c.method),
    ['eth_chainId'],
  );

  const unknown = fakeWallet({
    eth_chainId: () => '0x1',
    wallet_switchEthereumChain: () => {
      throw Object.assign(new Error('unknown chain'), { code: 4902 });
    },
    wallet_addEthereumChain: () => null,
  });
  await ensureChain(unknown.provider, config.chain);
  assert.deepEqual(
    unknown.calls.map((c) => c.method),
    ['eth_chainId', 'wallet_switchEthereumChain', 'wallet_addEthereumChain'],
  );

  const refused = fakeWallet({
    eth_chainId: () => '0x1',
    wallet_switchEthereumChain: () => {
      throw Object.assign(new Error('no'), { code: 4001 });
    },
  });
  await assert.rejects(ensureChain(refused.provider, config.chain), (e) => declined(e));
});

test('reads the balance and today’s allowance with eth_call', async () => {
  const { provider } = fakeWallet({
    eth_call: (params) => {
      const [{ to, data }] = params as [{ to: string; data: string }];
      assert.equal(to, TOKEN);
      return data === encode.balanceOf(PLAYER) ? word(120) : word(380);
    },
  });
  assert.deepEqual(await readKudos(provider, config, PLAYER), {
    balance: 120,
    claimableToday: 380,
  });
});

test('sends a claim from the player to the token', async () => {
  const { provider, calls } = fakeWallet({ eth_sendTransaction: () => '0xabc' });
  assert.equal(await claimKudos(provider, config, PLAYER, 40), '0xabc');
  assert.deepEqual(calls[0]!.params, [{ from: PLAYER, to: TOKEN, data: encode.claim(40) }]);
});

test('waits for the receipt and reports whether it went through', async () => {
  let polls = 0;
  const { provider } = fakeWallet({
    eth_getTransactionReceipt: () => (++polls < 3 ? null : { status: '0x1' }),
  });
  assert.equal(await waitForReceipt(provider, '0xabc', { sleep: async () => {} }), true);
  assert.equal(polls, 3);

  const reverted = fakeWallet({ eth_getTransactionReceipt: () => ({ status: '0x0' }) });
  assert.equal(await waitForReceipt(reverted.provider, '0xabc'), false);
});

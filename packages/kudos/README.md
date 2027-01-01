# @skaddosh/kudos

Kudos as a token in the player's own wallet. The games stay a static site: no server, no
database. A player connects a wallet on their rank page and adds the Kudos they earned in play.

- `contracts/`: the `KudosPoints` contract (Solidity, Foundry), its tests and a deploy script.
- `src/`: the five calls the games make, encoded by hand, and the rules for syncing local Kudos
  with the wallet. TypeScript with no dependencies, tested with `pnpm --filter @skaddosh/kudos test`.

## How it works

Play works as before, with or without a wallet: awards and hints go to the local ledger in
`@skaddosh/play-core`. The device also keeps a `pending` count, Kudos earned minus spent since
the last sync (`skaddosh.kudos-chain.v1`). A device that has never synced starts with its whole
balance pending, so existing players bring their Kudos over. One wallet approval claims what was
earned, or burns what was spent. While a wallet is connected, the header shows its balance plus
what's pending.

## Why the token works this way

With no server, nothing can vouch for a score. Whatever the site can ask the contract to do,
anyone can ask it to do from a script. So the contract treats Kudos as the player's own record,
not as money:

- **Players mint their own**, up to `dailyLimit` per wallet per UTC day (500 by default). Nobody
  can add Kudos faster than a keen player earns them.
- **Kudos can't be transferred, approved or sold.** A cheater only inflates their own number and
  has nothing to pass on or cash in. `spend` burns a player's own Kudos.
- **The owner can only change the daily limit**, or give that up with `renounceOwnership`. It
  can't mint to anyone, or move or burn anyone's Kudos.

If Kudos ever need to be trusted (prizes, trading), claims need a signature from something that
checks the game, which means a small server or a signing key. That would be a new contract.

## Deploy

You need [Foundry](https://getfoundry.sh), a wallet key with a little ETH on the chain, and the
address that should own the contract. Start on Base Sepolia (test ETH is free from a faucet):

```sh
cd packages/kudos/contracts
forge test
cast wallet import deployer --interactive   # once: stores the key encrypted, asks for a password
KUDOS_OWNER=0xYourAddress forge script script/Deploy.s.sol \
  --rpc-url https://sepolia.base.org --account deployer --broadcast
```

The key stays in Foundry's encrypted keystore, never in your shell history or a file here.
`KUDOS_DAILY_LIMIT` changes the daily limit (default 500). The script prints the new contract's
address. For Base itself, use `--rpc-url https://mainnet.base.org`: that costs real ETH and the
contract can't be taken back, so do it once the test network version plays well.

## Switch it on in the games

The games read the token at build time:

| Variable                  | What it is                                                    |
| ------------------------- | ------------------------------------------------------------- |
| `VITE_KUDOS_TOKEN`        | The contract's address. Empty means no wallet in the games    |
| `VITE_KUDOS_CHAIN_ID`     | `84532` for Base Sepolia (the default) or `8453` for Base     |
| `VITE_KUDOS_RPC_URL`      | Another chain only: its RPC address, for adding it to wallets |
| `VITE_KUDOS_EXPLORER_URL` | Another chain only: its block explorer                        |
| `VITE_KUDOS_CHAIN_NAME`   | Another chain only: its name                                  |

For the website, set the repository variables `KUDOS_TOKEN` and `KUDOS_CHAIN_ID` (Settings >
Secrets and variables > Actions > Variables); `pages.yml` passes them to `pnpm site`. Locally:
`VITE_KUDOS_TOKEN=0x… pnpm site --serve`.

The site finds wallets with EIP-6963 and `window.ethereum`: browser extensions such as MetaMask,
Coinbase Wallet or Rabby, and the built-in browsers of wallet apps on phones. Every read and
transaction goes through the player's wallet, so the site itself calls no server or node.

import { WalletIcon } from 'lucide-react';
import { KudosAmount } from './kudos';
import {
  connectWallet,
  forgetWallet,
  KUDOS_CHAIN,
  shortAddress,
  switchChain,
  syncKudos,
  useWallet,
} from '../lib/kudos-wallet';

const button =
  'inline-flex items-center gap-1.5 rounded-full border-2 border-foreground/80 px-3 py-1.5 text-sm font-semibold hover:bg-muted disabled:opacity-60';
const quiet =
  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground';

/**
 * Kudos in the player's own wallet: connect one, see what it holds, and add what was earned
 * here. Only in builds set up with a Kudos token (see packages/kudos).
 */
export function WalletCard() {
  const wallet = useWallet();
  if (!KUDOS_CHAIN) return null;
  const { chain } = KUDOS_CHAIN;
  const { account, options, busy, problem, pending, done } = wallet;

  return (
    <section
      aria-labelledby="wallet-title"
      className="rounded-2xl border-2 border-foreground/80 bg-card p-4"
    >
      <h2 id="wallet-title" className="font-display text-xl font-extrabold">
        Kudos in your wallet
      </h2>

      {!account ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Keep your Kudos as a token on {chain.name}. They stay yours, and they can't be sent or
            sold. Adding them costs a little ETH for gas.
          </p>
          {options.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void connectWallet(option)}
                  className={button}
                >
                  {option.icon ? (
                    <img src={option.icon} alt="" className="size-4 rounded" />
                  ) : (
                    <WalletIcon className="size-4" />
                  )}
                  {options.length === 1 ? 'Connect wallet' : option.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm">
              No wallet in this browser. Open the games in your wallet app's browser, or add a
              wallet extension, to keep your Kudos there.
            </p>
          )}
        </>
      ) : wallet.wrongChain ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            Your wallet is on another network. Kudos live on {chain.name}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void switchChain()} className={button}>
              Switch to {chain.name}
            </button>
            <button type="button" onClick={forgetWallet} className={quiet}>
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            <a
              href={`${chain.explorerUrl}/token/${KUDOS_CHAIN.token}?a=${account}`}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              {shortAddress(account)}
            </a>{' '}
            on {chain.name}
          </p>
          <p className="mt-2 font-display text-2xl font-extrabold">
            {wallet.chain ? <KudosAmount value={wallet.chain.balance} size="md" /> : '…'}
          </p>
          <SyncLine pending={pending} claimable={wallet.chain?.claimableToday ?? null} />
          {done?.kind === 'claim' && (
            <p className="mt-1 text-sm" role="status">
              Added {done.amount.toLocaleString()} Kudos to your wallet.
            </p>
          )}
          {done?.kind === 'spend' && (
            <p className="mt-1 text-sm" role="status">
              Took the {done.amount.toLocaleString()} Kudos you spent off your wallet.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {pending !== 0 && (
              <button
                type="button"
                disabled={busy !== null || (pending > 0 && wallet.chain?.claimableToday === 0)}
                onClick={() => void syncKudos()}
                className={button}
              >
                {busy === 'syncing'
                  ? 'Waiting for your wallet…'
                  : pending > 0
                    ? `Add ${Math.min(pending, wallet.chain?.claimableToday ?? pending).toLocaleString()} to your wallet`
                    : `Take ${(-pending).toLocaleString()} spent off`}
              </button>
            )}
            <button type="button" onClick={forgetWallet} className={quiet}>
              Disconnect
            </button>
          </div>
        </>
      )}

      {problem && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {problem}
        </p>
      )}
    </section>
  );
}

function SyncLine({ pending, claimable }: { pending: number; claimable: number | null }) {
  if (pending === 0) return <p className="text-sm text-muted-foreground">All added.</p>;
  if (pending < 0)
    return (
      <p className="text-sm text-muted-foreground">
        You spent {(-pending).toLocaleString()} here that are still in your wallet.
      </p>
    );
  const waiting = claimable === null ? 0 : Math.max(0, pending - claimable);
  return (
    <p className="text-sm text-muted-foreground">
      {pending.toLocaleString()} earned here and not added yet.
      {waiting > 0 &&
        ` A wallet can add a set amount each day, so ${waiting.toLocaleString()} will wait for tomorrow.`}
    </p>
  );
}

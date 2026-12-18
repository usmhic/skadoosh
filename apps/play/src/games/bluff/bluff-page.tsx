import {
  bid as placeBid,
  BLUFF,
  botMove,
  call,
  createGame,
  drain,
  isRaise,
  lowestRaise,
  seeded,
  settle,
  starsForTable,
  totalDice,
  type Bid,
  type BluffEvent,
  type BluffState,
  type Rng,
} from "@skaddosh/bluff";
import { badgeKey, gameOf, type RunAward } from "@skaddosh/play-core";
import { MinusIcon, PlusIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import { sound } from "../../lib/sound";
import {
  BoardFrame,
  Legend,
  Overlay,
  PlayButton,
  RunResult,
  useStartKeys,
} from "../shared/arcade-shell";
import { BRASS, Die, INK, RED } from "./dice";
import { Regular } from "./regular";

export const BLUFF_ID = "bluff";
export const FELT = "#1d4536";
export const DECO = '"Limelight", "Fraunces Variable", serif';

const FACE_WORDS = ["", "ones", "twos", "threes", "fours", "fives", "sixes"];

const FACE_WORD = ["", "one", "two", "three", "four", "five", "six"];

export function bidText(b: Bid): string {
  return `${b.count} ${b.count === 1 ? FACE_WORD[b.face] : FACE_WORDS[b.face]}`;
}

type Say = { text: string; tone: "bid" | "call" | "win" | "lose" };

/** The feats a finished run earned, as badge keys. */
export function featsOf(game: BluffState): string[] {
  const feats: string[] = [];
  if (game.goodCalls >= 3) feats.push("sharp-eye");
  if (game.cleared.some((c) => c.lost === 0)) feats.push("poker-face");
  if (game.cleared.length >= 3) feats.push("high-roller");
  return feats.map((id) => badgeKey(id, BLUFF_ID));
}

export function BluffPage() {
  const { state, finishRun } = usePlay();
  const gameRef = useRef<BluffState | null>(null);
  const rngRef = useRef<Rng>(seeded(1));
  const [, setVersion] = useState(0);
  const rerender = () => setVersion((v) => v + 1);
  const [phase, setPhase] = useState<"ready" | "play" | "between" | "over">(
    "ready",
  );
  const [says, setSays] = useState<Record<number, Say>>({});
  const [pick, setPick] = useState<Bid>({ count: 1, face: 2 });
  const [result, setResult] = useState<{
    game: BluffState;
    award: RunAward;
  } | null>(null);
  const [lifted, setLifted] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const best = gameOf(state, BLUFF_ID).best?.score ?? 0;
  const game = gameRef.current;

  const react = useCallback((events: BluffEvent[]) => {
    const g = gameRef.current!;
    for (const e of events) {
      if (e.type === "roll") {
        setSays({});
        setLifted(false);
        sound.play("rattle");
      } else if (e.type === "bid") {
        setSays((s) => ({
          ...s,
          [e.seat]: { text: bidText(e.bid), tone: "bid" },
        }));
        sound.play("place", { pitch: 0.9 + e.bid.count * 0.03 });
      } else if (e.type === "call") {
        setSays((s) => ({ ...s, [e.seat]: { text: "Liar!", tone: "call" } }));
        sound.play("slam");
        buzz(20);
      } else if (e.type === "reveal") {
        setTimeout(() => {
          setLifted(true);
          sound.play(e.loser === 0 ? "wrong" : "right");
          if (e.loser === 0) buzz([30, 40, 30]);
        }, 650);
      } else if (e.type === "table-won") {
        sound.play("clear");
        setBanner(`Table ${e.table} is yours`);
        setPhase("between");
        setTimeout(() => {
          setBanner(null);
          setPhase((p) => (p === "between" ? "play" : p));
        }, 2000);
      } else if (e.type === "over") {
        sound.play("over");
        const award = finishRef.current({
          gameId: BLUFF_ID,
          score: g.score,
          galaxy: g.table,
          stageName: "Tables",
          clears: g.cleared.map((c) => ({
            id: `table-${c.table}`,
            stars: starsForTable(c.lost),
          })),
          feats: featsOf(g),
        });
        setTimeout(() => {
          setResult({ game: g, award });
          setPhase("over");
        }, 900);
      }
    }
  }, []);

  const start = () => {
    rngRef.current = seeded((Date.now() * 17) & 0xfffffff);
    const g = createGame(rngRef.current);
    gameRef.current = g;
    setResult(null);
    setBanner(null);
    setPhase("play");
    react(drain(g));
    rerender();
    buzz(8);
  };
  useStartKeys(phase === "ready" || phase === "over", start);

  // The regulars take their turns, with a pause to think.
  useEffect(() => {
    const g = gameRef.current;
    if (phase !== "play" || !g || g.over || g.reveal || g.turn === 0) return;
    const think = 750 + Math.random() * 650 + (g.bid ? 0 : 300);
    const timer = setTimeout(() => {
      const move = botMove(g, g.turn, rngRef.current);
      if (move.type === "call") call(g, g.turn);
      else placeBid(g, g.turn, move.bid);
      react(drain(g));
      rerender();
    }, think);
    return () => clearTimeout(timer);
  });

  // The cups stay up a while, then the next hand starts by itself.
  const next = useCallback(() => {
    const g = gameRef.current;
    if (!g?.reveal) return;
    settle(g, rngRef.current);
    react(drain(g));
    rerender();
  }, [react]);
  useEffect(() => {
    if (phase !== "play" || !game?.reveal || !lifted) return;
    const timer = setTimeout(next, 3600);
    return () => clearTimeout(timer);
  });

  // On your turn, start the picker at the lowest raise.
  const yourTurn =
    phase === "play" && !!game && game.turn === 0 && !game.reveal && !game.over;
  const currentBid = game?.bid ?? null;
  useEffect(() => {
    if (!yourTurn) return;
    setPick((p) => {
      const low = lowestRaise(currentBid);
      // Keep the face you had if it can still be bid at a sensible count.
      const keep = {
        face: p.face,
        count: Math.max(
          low.count,
          currentBid && p.face <= currentBid.face
            ? currentBid.count + 1
            : low.count,
        ),
      };
      return isRaise(currentBid, keep) ? keep : low;
    });
    buzz(6);
  }, [yourTurn, currentBid]);

  const raise = () => {
    const g = gameRef.current;
    if (!g || !yourTurn) return;
    if (placeBid(g, 0, pick)) {
      react(drain(g));
      rerender();
    }
  };
  const doubt = () => {
    const g = gameRef.current;
    if (!g || !yourTurn || !g.bid) return;
    call(g, 0);
    react(drain(g));
    rerender();
  };

  const total = game ? totalDice(game) : BLUFF.PLAYERS * BLUFF.DICE;
  const legal = !!game && isRaise(game.bid, pick) && pick.count <= total;

  return (
    <BoardFrame
      label="Bluff Club"
      background={`radial-gradient(120% 80% at 50% 40%, #2a5e49 0%, ${FELT} 55%, #0f2a20 100%)`}
      mood="parlour"
      center={
        phase === "play" || phase === "between" ? (
          <span
            className="font-display text-3xl font-bold tabular-nums short:text-2xl"
            style={{ color: BRASS }}
          >
            {game?.score.toLocaleString()}
          </span>
        ) : null
      }
      bottom={
        game && (phase === "play" || phase === "between") ? (
          <div className="mx-auto flex max-w-md items-center justify-between px-4 text-sm font-semibold text-[#e9dcc0]">
            <span style={{ fontFamily: DECO }}>Table {game.table}</span>
            <span className="opacity-80">
              {total} dice on the table · ones are wild
            </span>
          </div>
        ) : null
      }
    >
      <Smoke />
      {game && (phase === "play" || phase === "between") ? (
        <div className="relative flex w-full flex-col items-center gap-3 text-[#f3ead6] short:gap-2">
          {/* The regulars. */}
          <div className="grid w-full grid-cols-3 gap-2">
            {([1, 2, 3] as const).map((seat) => {
              const s = game.seats[seat]!;
              const out = s.dice.length === 0;
              const reveal = game.reveal;
              const say = says[seat];
              return (
                <div
                  key={seat}
                  className={cn(
                    "relative flex flex-col items-center rounded-2xl border-2 px-1 pb-2 pt-1 transition-colors",
                    game.turn === seat && !reveal && !out
                      ? "border-[#d4a64a] bg-[#d4a64a]/10"
                      : "border-transparent",
                  )}
                >
                  <Regular
                    seat={seat}
                    size={52}
                    mood={
                      out
                        ? "out"
                        : say?.tone === "call"
                          ? "sharp"
                          : say?.tone === "bid" && game.bidder === seat
                            ? "sly"
                            : "calm"
                    }
                  />
                  <span
                    className="text-sm font-semibold"
                    style={{ fontFamily: DECO }}
                  >
                    {s.name}
                  </span>
                  <div className="mt-1 flex min-h-[22px] flex-wrap justify-center gap-0.5">
                    {s.dice.map((d, i) => (
                      <Die
                        key={i}
                        face={d}
                        size={20}
                        hidden={!lifted || !reveal}
                        lit={
                          lifted &&
                          !!reveal &&
                          (d === reveal.bid.face || d === 1)
                        }
                        dim={
                          lifted && !!reveal && d !== reveal.bid.face && d !== 1
                        }
                      />
                    ))}
                    {out ? (
                      <span className="text-xs opacity-60">out</span>
                    ) : null}
                  </div>
                  {say ? (
                    <span
                      key={say.text}
                      className={cn(
                        "animate-pop absolute -bottom-3 z-10 whitespace-nowrap rounded-full border-2 px-2 py-0.5 text-xs font-bold",
                        say.tone === "call"
                          ? "border-[#1b1410] bg-[#b8322a] text-white"
                          : "border-[#1b1410] bg-[#f3ead6] text-[#1b1410]",
                      )}
                    >
                      {say.text}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* The bid on the table, or what the cups showed. */}
          <div className="mt-3 flex min-h-[132px] w-full flex-col items-center justify-center rounded-3xl border-2 border-[#d4a64a]/60 bg-black/20 px-4 py-3 text-center short:min-h-[104px]">
            {banner ? (
              <p
                className="animate-pop text-3xl"
                style={{ fontFamily: DECO, color: BRASS }}
              >
                {banner}
              </p>
            ) : game.reveal && lifted ? (
              <RevealLine game={game} onNext={next} />
            ) : game.bid ? (
              <>
                <div className="flex items-center gap-3">
                  <span
                    className="text-5xl tabular-nums short:text-4xl"
                    style={{ fontFamily: DECO }}
                  >
                    {game.bid.count}
                  </span>
                  <span className="text-3xl opacity-70">×</span>
                  <Die face={game.bid.face} size={48} />
                </div>
                <p className="mt-1 text-sm opacity-80">
                  {game.bidder === 0
                    ? "Your bid"
                    : `${game.seats[game.bidder]!.name}'s bid`}
                  : at least {bidText(game.bid)} on the table
                </p>
              </>
            ) : (
              <p className="text-sm opacity-80">
                {game.turn === 0
                  ? "You open the bidding."
                  : `${game.seats[game.turn]!.name} opens the bidding…`}
              </p>
            )}
          </div>

          {/* Your cup and your move. */}
          <div className="flex flex-col items-center gap-2">
            <div className="flex gap-2">
              {game.seats[0]!.dice.map((d, i) => (
                <Die
                  key={i}
                  face={d}
                  size={46}
                  lit={
                    !!game.reveal &&
                    lifted &&
                    (d === game.reveal.bid.face || d === 1)
                  }
                  className="drop-shadow-[0_3px_0_rgba(0,0,0,0.35)]"
                />
              ))}
            </div>
            <span className="text-xs opacity-70">
              Your dice. Nobody else can see them.
            </span>
          </div>

          <div
            className={cn(
              "w-full max-w-sm transition-opacity",
              yourTurn ? "opacity-100" : "pointer-events-none opacity-40",
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1 rounded-full border-2 border-[#1b1410] bg-[#f3ead6] p-1 text-[#1b1410]">
                <button
                  type="button"
                  className="grid size-9 place-items-center rounded-full hover:bg-black/10"
                  aria-label="Fewer"
                  onClick={() =>
                    setPick((p) => ({ ...p, count: Math.max(1, p.count - 1) }))
                  }
                >
                  <MinusIcon className="size-4" />
                </button>
                <span
                  className="w-7 text-center text-2xl tabular-nums"
                  style={{ fontFamily: DECO }}
                >
                  {pick.count}
                </span>
                <button
                  type="button"
                  className="grid size-9 place-items-center rounded-full hover:bg-black/10"
                  aria-label="More"
                  onClick={() =>
                    setPick((p) => ({
                      ...p,
                      count: Math.min(total, p.count + 1),
                    }))
                  }
                >
                  <PlusIcon className="size-4" />
                </button>
              </div>
              <div className="flex gap-1" role="radiogroup" aria-label="Face">
                {[2, 3, 4, 5, 6].map((f) => (
                  <button
                    key={f}
                    type="button"
                    role="radio"
                    aria-checked={pick.face === f}
                    onClick={() => setPick((p) => ({ ...p, face: f }))}
                    className={cn(
                      "rounded-lg p-0.5 transition-transform",
                      pick.face === f ? "scale-110 bg-[#d4a64a]" : "opacity-80",
                    )}
                  >
                    <Die face={f} size={30} />
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!game.bid}
                onClick={doubt}
                className="rounded-full border-2 border-[#1b1410] py-3 text-lg font-bold text-white shadow-[0_4px_0_#1b1410] active:translate-y-0.5 active:shadow-[0_2px_0_#1b1410] disabled:opacity-40"
                style={{ background: RED, fontFamily: DECO }}
              >
                Liar!
              </button>
              <button
                type="button"
                disabled={!legal}
                onClick={raise}
                className="rounded-full border-2 border-[#1b1410] py-3 text-lg font-bold shadow-[0_4px_0_#1b1410] active:translate-y-0.5 active:shadow-[0_2px_0_#1b1410] disabled:opacity-40"
                style={{ background: BRASS, color: INK, fontFamily: DECO }}
              >
                Bid {bidText(pick)}
              </button>
            </div>
            {!legal && yourTurn ? (
              <p className="mt-2 text-center text-xs opacity-80">
                Raise the count, or keep it and pick a higher face.
              </p>
            ) : null}
          </div>
          {!yourTurn && !game.reveal && game.turn !== 0 ? (
            <p className="-mt-1 text-xs opacity-70">
              {game.seats[game.turn]!.name} is thinking…
            </p>
          ) : null}
        </div>
      ) : null}

      {phase === "ready" ? (
        <Overlay>
          <h1
            className="text-5xl leading-none sm:text-6xl short:text-4xl"
            style={{ fontFamily: DECO, color: BRASS }}
          >
            Bluff Club
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Bid how many of a face are under all the cups">
              <Die face={4} size={28} />
            </Legend>
            <Legend label="Ones are wild: they count as any face">
              <Die face={1} size={28} />
            </Legend>
            <Legend label="Call a bid a lie, and the cups come up">
              <span
                className="rounded-full px-2 py-0.5 text-sm font-bold text-white"
                style={{ background: RED }}
              >
                Liar!
              </span>
            </Legend>
          </div>
          <p className="mt-5 max-w-xs text-sm opacity-80 short:mt-2">
            Wrong call or caught bid: lose a die. Last one with dice wins the
            table.
          </p>
          <PlayButton onClick={start} label="Take a seat" />
          {best ? (
            <p className="mt-4 text-sm opacity-70 short:mt-2">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result ? (
        <RunResult
          title={`Table ${result.game.table}`}
          score={result.game.score}
          award={result.award}
          stars={
            result.game.cleared.length
              ? Math.max(
                  ...result.game.cleared.map((c) => starsForTable(c.lost)),
                )
              : 0
          }
          starLabel={`${result.game.cleared.length} ${result.game.cleared.length === 1 ? "table" : "tables"} won`}
          onAgain={start}
        />
      ) : null}
    </BoardFrame>
  );
}

function RevealLine({
  game,
  onNext,
}: {
  game: BluffState;
  onNext: () => void;
}) {
  const r = game.reveal!;
  const loser =
    r.loser === 0 ? "You lose" : `${game.seats[r.loser]!.name} loses`;
  return (
    <button
      type="button"
      onClick={onNext}
      className="animate-pop flex flex-col items-center"
    >
      <span className="text-2xl" style={{ fontFamily: DECO }}>
        {r.actual}{" "}
        {r.actual === 1 ? FACE_WORD[r.bid.face] : FACE_WORDS[r.bid.face]}{" "}
        showing
      </span>
      <span className="mt-1 text-sm">
        The bid was {r.bid.count}, so it {r.holds ? "holds" : "was a lie"}.{" "}
        <b className={r.loser === 0 ? "text-[#ff8a7a]" : "text-[#d4a64a]"}>
          {loser} a die.
        </b>
      </span>
      <span className="mt-2 text-xs opacity-60">Tap for the next hand</span>
    </button>
  );
}

/** Slow drifting haze under the lamp. */
function Smoke() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden"
      aria-hidden="true"
    >
      <div className="absolute -left-1/4 top-1/4 h-64 w-[150%] animate-[drift_22s_ease-in-out_infinite_alternate] rounded-full bg-white/[0.04] blur-3xl" />
      <div className="absolute -right-1/4 top-2/3 h-48 w-[120%] animate-[drift_30s_ease-in-out_infinite_alternate-reverse] rounded-full bg-white/[0.035] blur-3xl" />
    </div>
  );
}

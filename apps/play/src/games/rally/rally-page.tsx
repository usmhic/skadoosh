import { beachOf, starsForBeach, type RallyState } from "@skaddosh/rally";
import { badgeKey, gameOf, type RunAward } from "@skaddosh/play-core";
import { UsersIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import { sound } from "../../lib/sound";
import {
  ArcadeFrame,
  Legend,
  Overlay,
  PlayButton,
  RunResult,
  useStartKeys,
} from "../shared/arcade-shell";
import { CORAL, FONT, INK, RallyRunner, SAND, type Hud } from "./runner";

export const RALLY_ID = "rally";

type Phase = "ready" | "play" | "over";

interface Result {
  game: RallyState;
  award: RunAward | null;
}

const EMPTY_HUD: Hud = {
  score: 0,
  beach: 1,
  beachName: beachOf(1).name,
  me: 0,
  them: 0,
  rally: 0,
};

/** The feats a finished ladder run earned, as badge keys. */
export function featsOf(game: RallyState): string[] {
  const feats: string[] = [];
  if (game.bestRally >= 20) feats.push("long-rally");
  if (game.curveWins >= 5) feats.push("curveball");
  if (game.cleared.some((c) => c.conceded === 0)) feats.push("flawless");
  if (game.cleared.some((c) => c.beach >= 8)) feats.push("crab-cup");
  return feats.map((id) => badgeKey(id, RALLY_ID));
}

export function RallyPage() {
  const { state, finishRun } = usePlay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<RallyRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const [phase, setPhase] = useState<Phase>("ready");
  const [players, setPlayers] = useState<1 | 2>(1);
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const best = gameOf(state, RALLY_ID).best?.score ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new RallyRunner(canvas, {
      onHud: setHud,
      onOver: (game) => {
        // A friendly match between two players isn't a run: it scores nothing.
        const award =
          game.players === 1
            ? finishRef.current({
                gameId: RALLY_ID,
                score: game.score,
                galaxy: game.match.beach,
                stageName: "Beaches",
                clears: game.cleared.map((c) => ({
                  id: `beach-${c.beach}`,
                  stars: starsForBeach(c.conceded),
                })),
                feats: featsOf(game),
              })
            : null;
        setResult({ game, award });
        setPhase("over");
      },
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    });
    runnerRef.current = runner;
    return () => runner.destroy();
  }, []);

  const start = (who: 1 | 2 = players) => {
    setPlayers(who);
    runnerRef.current?.start(who);
    setResult(null);
    setHud(EMPTY_HUD);
    setPhase("play");
    buzz(8);
  };
  useStartKeys(phase !== "play", () => start());

  const cleared = result?.game.cleared ?? [];
  const two = players === 2;
  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="sea"
      tone="light"
      label="Crab Rally"
      background={SAND}
      center={
        phase === "play" ? (
          <>
            <span
              className="flex items-center gap-3 text-4xl tabular-nums short:text-3xl"
              style={{ fontFamily: FONT, fontWeight: 800 }}
              aria-label={`${hud.me} to ${hud.them}`}
            >
              <span style={{ color: CORAL }}>{hud.me}</span>
              <span className="text-2xl opacity-50">–</span>
              <span style={{ color: two ? "#1f9e89" : "#7a5cd0" }}>
                {hud.them}
              </span>
            </span>
            <span className="text-xs font-semibold opacity-70">
              {two ? "First to five" : hud.beachName}
            </span>
          </>
        ) : null
      }
      bottom={
        phase === "play" && !two ? (
          <div
            className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 text-sm font-bold"
            style={{ fontFamily: FONT }}
          >
            <span>Beach {hud.beach}</span>
            <span className="tabular-nums">{hud.score.toLocaleString()}</span>
            <span className="opacity-70">
              {hud.rally >= 3 ? `Rally ${hud.rally}` : ""}
            </span>
          </div>
        ) : null
      }
    >
      {phase === "ready" ? (
        <Overlay>
          <h1
            className="text-6xl leading-none sm:text-7xl short:text-5xl"
            style={{ fontFamily: FONT, fontWeight: 800, color: INK }}
          >
            Crab
            <br />
            <span style={{ color: CORAL }}>Rally</span>
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3 [&_[aria-hidden]]:text-2xl">
            <Legend label="Slide to move your crab">
              <span aria-hidden="true">↔</span>
            </Legend>
            <Legend label="Hit off the edge to angle it">
              <span aria-hidden="true">↗</span>
            </Legend>
            <Legend label="Move as you hit to curve it">
              <span aria-hidden="true">⤴</span>
            </Legend>
          </div>
          <PlayButton onClick={() => start(1)} label="Play" />
          <TwoPlayers onClick={() => start(2)} />
          {best ? (
            <p className="mt-4 text-sm opacity-70 short:mt-2">
              Best {best.toLocaleString()}
            </p>
          ) : null}
        </Overlay>
      ) : null}

      {phase === "over" && result?.award ? (
        <RunResult
          title={`Beach ${result.game.match.beach}`}
          score={result.game.score}
          award={result.award}
          stars={
            cleared.length
              ? Math.max(...cleared.map((c) => starsForBeach(c.conceded)))
              : 0
          }
          starLabel={`${cleared.length} ${cleared.length === 1 ? "beach" : "beaches"} won`}
          onAgain={() => start(1)}
        />
      ) : null}

      {phase === "over" && result && !result.award ? (
        <Overlay>
          <p className="text-sm font-semibold uppercase tracking-widest opacity-70">
            {result.game.match.score[0]} – {result.game.match.score[1]}
          </p>
          <p
            className="animate-pop mt-1 text-5xl"
            style={{
              fontFamily: FONT,
              fontWeight: 800,
              color: result.game.match.winner === 0 ? CORAL : "#1f9e89",
            }}
          >
            {result.game.match.winner === 0 ? "Coral wins!" : "Teal wins!"}
          </p>
          <PlayButton onClick={() => start(2)} label="Again" again />
          <button
            type="button"
            onClick={() => setPhase("ready")}
            className="mt-3 text-sm font-semibold underline underline-offset-4 opacity-80"
          >
            Back to the start
          </button>
        </Overlay>
      ) : null}
    </ArcadeFrame>
  );
}

/** The second way in: a friendly match on one screen, keys split or a finger each. */
function TwoPlayers({ onClick }: { onClick: () => void }) {
  const [fine] = useState(() => matchMedia("(pointer: fine)").matches);
  return (
    <button
      type="button"
      onClick={() => {
        sound.play("start");
        onClick();
      }}
      className="mt-3 inline-flex h-11 items-center gap-2 rounded-full border-2 border-[var(--ink)] px-6 text-base font-bold"
    >
      <UsersIcon className="size-5" /> Two players
      <span className="text-xs font-semibold opacity-70">
        {fine ? "A D vs ← →" : "a finger each"}
      </span>
    </button>
  );
}

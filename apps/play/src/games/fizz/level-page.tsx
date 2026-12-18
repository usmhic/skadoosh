import {
  beatOf,
  canTap,
  cheerOf,
  createGame,
  featsOf,
  FLAVOUR_NAMES,
  FLAVOURS,
  goalOf,
  goalsLeft,
  goneIn,
  groupAt,
  LEVEL_COUNT,
  levelSpec,
  LOOK,
  seeded,
  slotShapes,
  starsFor,
  suggestTap,
  tap,
  tileShapes,
  bottleShapes,
  crateShapes,
  type FizzState,
  type Frame,
  type Tile,
} from "@skaddosh/fizz";
import { badgeKey, PLAY_KUDOS, type RunAward } from "@skaddosh/play-core";
import { CheckIcon } from "lucide-react";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { NewBadges } from "../../components/badges";
import { KudosAmount, StarRow } from "../../components/kudos";
import { buzz } from "../../lib/haptics";
import { usePlay } from "../../lib/play-store";
import { href, navigate } from "../../lib/router";
import { sound } from "../../lib/sound";
import { BoardFrame, Overlay } from "../shared/arcade-shell";
import { Shapes } from "../shared/shapes";

const ID = "fizz";
const EXTRA_MOVES = 5;
const FONT = { fontFamily: "Sniglet", fontWeight: 800 } as const;

interface Snap {
  tiles: Array<Tile | null>;
  ice: number[];
  poured: number[];
  score: number;
  movesLeft: number;
}

const snapOf = (s: FizzState | Frame): Snap => ({
  tiles: s.tiles.map((t) => (t ? { ...t } : null)),
  ice: [...s.ice],
  poured: [...s.poured],
  score: s.score,
  movesLeft: s.movesLeft,
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type End = { won: true; stars: 1 | 2 | 3; award: RunAward } | { won: false };
type Fx = {
  key: string;
  cell: number;
  kind: "pop" | "blast" | "crack" | "melt";
};

/** One level of Fizz on the web: the same rules and beats as the phone app, drawn in the DOM. */
export function FizzLevelPage({ level }: { level: number }) {
  // Trying again starts a fresh crate on the same page.
  const [attempt, setAttempt] = useState(0);
  if (level < 1 || level > LEVEL_COUNT) return null;
  return (
    <Level
      key={attempt}
      level={level}
      onAgain={() => setAttempt((n) => n + 1)}
    />
  );
}

function Level({ level, onAgain }: { level: number; onAgain: () => void }) {
  const { finishRun, spendHint, state: progress } = usePlay();
  const spec = useMemo(() => levelSpec(level), [level]);
  const rng = useMemo(
    () => seeded((Date.now() ^ (level * 7919)) >>> 0),
    [level],
  );
  const game = useRef<FizzState | null>(null);
  game.current ??= createGame(spec, rng);
  const g = () => game.current!;
  const [view, setView] = useState<Snap>(() => snapOf(g()));
  const [drops, setDrops] = useState<Record<number, number>>(() =>
    Object.fromEntries(
      g().tiles.flatMap((t, i) =>
        t ? [[t.id, Math.floor(i / spec.cols) + 2]] : [],
      ),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [lit, setLit] = useState<number[]>([]);
  const [shake, setShake] = useState<{ cell: number; key: number } | null>(
    null,
  );
  const [hint, setHint] = useState<number[]>([]);
  const [fx, setFx] = useState<Fx[]>([]);
  const [ghosts, setGhosts] = useState<
    Array<{ key: string; tile: Tile; cell: number }>
  >([]);
  const [cheer, setCheer] = useState<{
    key: number;
    text: string;
    points: number;
  } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [end, setEnd] = useState<End | null>(null);
  const helped = useRef(false);
  const reported = useRef(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  // The crate fills the space it's given, in whole pixels per slot.
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(48);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      setSize(
        Math.max(
          28,
          Math.floor(
            Math.min(
              64,
              (r.width - 16) / spec.cols,
              (r.height - 16) / spec.rows,
            ),
          ),
        ),
      );
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [spec]);

  // A nudge after a quiet spell: the best tap wiggles.
  useEffect(() => {
    setHint([]);
    if (busy || end) return;
    const t = setTimeout(() => {
      const cell = suggestTap(g());
      if (cell === null) return;
      const group = groupAt(g(), cell);
      setHint(group.length ? group : [cell]);
    }, 6000);
    return () => clearTimeout(t);
  }, [busy, end, view]);

  const report = (won: boolean, stars?: 1 | 2 | 3): RunAward | null => {
    if (reported.current) return null;
    reported.current = true;
    return finishRun({
      gameId: ID,
      score: g().score,
      galaxy: level,
      stageName: "Crates",
      clears: won && stars ? [{ id: `level-${level}`, stars }] : [],
      feats: featsOf(g(), won).map((id) => badgeKey(id, ID)),
    });
  };

  const flash = (list: Fx[]) => {
    if (!list.length) return;
    setFx((all) => [...all, ...list]);
    setTimeout(
      () =>
        alive.current && setFx((all) => all.filter((x) => !list.includes(x))),
      560,
    );
  };

  const play = async (frames: Frame[]) => {
    setBusy(true);
    setLit([]);
    let before = view;
    for (let k = 0; k < frames.length; k++) {
      if (!alive.current) return;
      const f = frames[k]!;
      const step = f.step;
      const next = snapOf(f);
      const gone = goneIn(before.tiles, next.tiles).map((x) => ({
        ...x,
        key: `${k}-${x.tile.id}`,
      }));
      if (gone.length) {
        setGhosts((list) => [...list, ...gone]);
        setTimeout(
          () =>
            alive.current &&
            setGhosts((list) => list.filter((x) => !gone.includes(x))),
          280,
        );
      }
      if (step.type === "fall") setDrops(step.drops);
      if (step.type === "pop") {
        const blast = step.fired.length > 0;
        flash([
          ...step.cells.map(
            (cell): Fx => ({
              key: `${k}-${cell}`,
              cell,
              kind: blast ? "blast" : "pop",
            }),
          ),
          ...step.crates.map(
            (cell): Fx => ({ key: `${k}-c${cell}`, cell, kind: "crack" }),
          ),
          ...step.ice.map(
            (cell): Fx => ({ key: `${k}-i${cell}`, cell, kind: "melt" }),
          ),
        ]);
        sound.play(blast ? "cork" : step.made ? "fizz" : "bubble");
        if (step.crates.length) sound.play("crack");
        if (step.made) sound.play("cork");
        buzz(blast ? 20 : step.made ? 14 : 8);
        const text = cheerOf(step);
        if (text) setCheer({ key: k, text, points: step.points });
      }
      if (step.type === "charge") {
        flash(
          step.cells.map(
            (cell): Fx => ({ key: `${k}-g${cell}`, cell, kind: "blast" }),
          ),
        );
        sound.play("fizz");
      }
      if (step.type === "shuffle")
        setNote("No taps left, so the bottles swap places");
      if (step.type === "shower") sound.play("pick");
      setView(next);
      await wait(beatOf(step));
      before = next;
      if (step.type === "end") {
        await wait(step.result === "won" ? 500 : 400);
        if (!alive.current) return;
        if (step.result === "won") {
          const stars = starsFor(spec, g().spare);
          const award = report(true, stars);
          if (award) setEnd({ won: true, stars, award });
        } else {
          sound.play("over");
          setEnd({ won: false });
        }
      }
    }
    setNote(null);
    if (alive.current) setBusy(false);
  };

  const press = (cell: number) => {
    if (busy || end || cell < 0) return;
    if (!canTap(g(), cell)) {
      if (g().tiles[cell]?.crate) {
        setNote("Pour bottles beside a crate to break it");
      } else {
        setNote("Tap two or more touching bottles");
        setShake({ cell, key: Date.now() });
      }
      sound.play("wrong");
      return;
    }
    setNote(null);
    const frames = tap(g(), cell, rng);
    if (frames.length) void play(frames);
  };

  // Press shows the group that would pour; letting go on the same slot pours it.
  const cellAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const c = Math.floor((e.clientX - r.left) / size);
    const row = Math.floor((e.clientY - r.top) / size);
    if (c < 0 || row < 0 || c >= spec.cols || row >= spec.rows) return -1;
    return row * spec.cols + c;
  };
  const down = useRef<number>(-1);
  const light = (cell: number) => {
    if (busy || end || cell < 0) return setLit([]);
    const t = g().tiles[cell];
    setLit(t?.power ? [cell] : groupAt(g(), cell));
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    down.current = cellAt(e);
    light(down.current);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const cell = cellAt(e);
    if (e.pointerType === "mouse" && down.current < 0) return light(cell);
    if (down.current >= 0 && cell !== down.current) {
      down.current = cell;
      light(cell);
    }
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const cell = cellAt(e);
    const was = down.current;
    down.current = -1;
    if (e.pointerType !== "mouse") setLit([]);
    if (cell === was) press(cell);
  };

  const moreMoves = () => {
    if (!spendHint(ID, `moves-${level}`)) return;
    helped.current = true;
    g().result = null;
    g().movesLeft += EXTRA_MOVES;
    setView(snapOf(g()));
    setEnd(null);
  };

  const leave = (then: () => void) => {
    report(false);
    then();
  };

  const left = goalsLeft({ spec, ...view });
  const live = new Set(view.tiles.flatMap((t) => (t ? [t.id] : [])));
  const litSet = new Set(lit);
  const hintSet = new Set(hint);
  const low = view.movesLeft <= 3 && !end;
  const litCount =
    lit.length >= 2 || (lit.length === 1 && view.tiles[lit[0]!]?.power)
      ? lit.length
      : 0;

  return (
    <BoardFrame
      label={`Fizz, level ${level}`}
      background={`repeating-linear-gradient(90deg, ${LOOK.wall} 0 44px, ${LOOK.wallDark} 44px 88px)`}
      tone="light"
      mood="soda"
      back={{ path: "/fizz", label: "Back to the map" }}
      center={
        <div className="text-center leading-none" style={{ color: LOOK.ink }}>
          <p className="text-sm" style={{ fontFamily: "Sniglet" }}>
            Level {level}
          </p>
          <p className="text-3xl tabular-nums" style={FONT}>
            {view.score.toLocaleString()}
          </p>
        </div>
      }
      bottom={
        <p
          className="safe-x mx-auto max-w-md pb-1 text-center text-[15px] leading-snug"
          style={{ fontFamily: "Sniglet", color: LOOK.ink }}
        >
          {goalOf(spec)}
        </p>
      }
    >
      <div
        className="flex w-full items-center gap-3"
        style={{ color: LOOK.ink }}
      >
        <ul className="flex flex-1 flex-wrap gap-2" aria-label="Goals">
          {spec.pour.map((n, k) =>
            n ? (
              <Goal
                key={k}
                left={left.pour[k]!}
                label={`${FLAVOUR_NAMES[k]} to pour`}
                art={bottleShapes(k)}
              />
            ) : null,
          )}
          {spec.layout.join("").match(/[iI]/) ? (
            <Goal
              left={left.ice}
              label="layers of ice to melt"
              art={slotShapes(1).slice(2)}
            />
          ) : null}
          {spec.layout.join("").match(/[cC]/) ? (
            <Goal
              left={left.crates}
              label="crate knocks left"
              art={crateShapes(1)}
            />
          ) : null}
        </ul>
        <div
          key={view.movesLeft}
          className="animate-pop grid size-16 shrink-0 place-items-center rounded-full border-[3px] leading-none"
          style={{
            borderColor: LOOK.ink,
            background: low ? "#f6d3c5" : LOOK.cream,
            color: low ? "#b2381f" : LOOK.ink,
          }}
          aria-label={`${view.movesLeft} moves left`}
        >
          <span className="text-center">
            <span className="block text-[26px]" style={FONT}>
              {view.movesLeft}
            </span>
            <span
              className="block text-[11px]"
              style={{ fontFamily: "Sniglet" }}
            >
              moves
            </span>
          </span>
        </div>
      </div>

      <div
        ref={box}
        className="relative mt-3 grid h-[min(70dvh,calc(100dvh-16rem))] w-full place-items-center"
      >
        <div
          className="rounded-2xl border-4 p-1.5"
          style={{ background: LOOK.shelf, borderColor: LOOK.shelfDark }}
        >
          <div
            className="relative touch-none select-none overflow-hidden"
            style={{ width: size * spec.cols, height: size * spec.rows }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerLeave={() => {
              down.current = -1;
              setLit([]);
            }}
            onPointerCancel={() => {
              down.current = -1;
              setLit([]);
            }}
            role="grid"
            aria-label="The crate of bottles"
          >
            {view.ice.map((ice, i) =>
              g().cells[i] ? (
                <svg
                  key={`${i}-${ice}`}
                  viewBox="0 0 40 40"
                  width={size}
                  height={size}
                  className="absolute"
                  style={{
                    left: (i % spec.cols) * size,
                    top: Math.floor(i / spec.cols) * size,
                  }}
                  aria-hidden="true"
                >
                  <Shapes shapes={slotShapes(ice)} />
                </svg>
              ) : null,
            )}
            {fx.map((b) => (
              <span
                key={b.key}
                className="pointer-events-none absolute animate-[tile-ripple_500ms_ease-out_forwards] rounded-full"
                style={{
                  left: (b.cell % spec.cols) * size,
                  top: Math.floor(b.cell / spec.cols) * size,
                  width: size,
                  height: size,
                  border:
                    b.kind === "pop"
                      ? `4px dotted ${LOOK.cream}`
                      : b.kind === "melt"
                        ? `4px solid ${LOOK.iceDark}`
                        : undefined,
                  background:
                    b.kind === "blast"
                      ? "#fffbe0"
                      : b.kind === "crack"
                        ? LOOK.cork
                        : undefined,
                }}
              />
            ))}
            {view.tiles.map((t, cell) =>
              t ? (
                <TileView
                  key={t.id}
                  tile={t}
                  cell={cell}
                  cols={spec.cols}
                  size={size}
                  drop={drops[t.id] ?? 0}
                  lit={litSet.has(cell)}
                  hinted={hintSet.has(cell)}
                  shake={shake?.cell === cell ? shake.key : 0}
                />
              ) : null,
            )}
            {ghosts
              .filter((x) => !live.has(x.tile.id))
              .map((x) => (
                <span
                  key={x.key}
                  className="pointer-events-none absolute grid animate-[tile-gone_240ms_ease-in_forwards] place-items-center"
                  style={{
                    left: (x.cell % spec.cols) * size,
                    top: Math.floor(x.cell / spec.cols) * size,
                    width: size,
                    height: size,
                  }}
                >
                  <TileSvg tile={x.tile} size={size * 0.9} />
                </span>
              ))}
          </div>
        </div>
        {litCount ? (
          <p
            className="pointer-events-none absolute -top-1 rounded-full px-3 py-0.5 text-lg"
            style={{ ...FONT, background: LOOK.cream, color: LOOK.ink }}
          >
            {view.tiles[lit[0]!]?.power ? "Pop!" : `${litCount} bottles`}
            {litCount >= 9 ? " · fountain" : litCount >= 6 ? " · cork" : ""}
          </p>
        ) : null}
        {cheer ? (
          <p
            key={cheer.key}
            className="pointer-events-none absolute top-[38%] animate-[tile-cheer_1s_ease-out_forwards] text-center leading-none"
            style={{ ...FONT, color: LOOK.ink }}
          >
            <span
              className="block text-5xl text-white [text-shadow:0_3px_0_var(--fizz-ink)]"
              style={{ ["--fizz-ink" as string]: LOOK.ink }}
            >
              {cheer.text}
            </span>
            <span className="block text-2xl">+{cheer.points}</span>
          </p>
        ) : null}
        {note ? (
          <p
            className="animate-rise absolute bottom-0 rounded-full px-4 py-1.5"
            style={{
              fontFamily: "Sniglet",
              color: LOOK.ink,
              background: "#ffffffe6",
            }}
          >
            {note}
          </p>
        ) : null}
      </div>

      {end ? (
        <Overlay>
          <div
            className="w-[min(22rem,90vw)] rounded-3xl border-[3px] p-6"
            style={{
              background: LOOK.cream,
              borderColor: LOOK.ink,
              color: LOOK.ink,
            }}
          >
            <h2 className="text-3xl leading-tight" style={FONT}>
              {end.won ? "Cheers!" : "Out of moves"}
            </h2>
            {end.won ? (
              <>
                <div className="mt-3 flex justify-center">
                  <StarRow stars={end.stars} size="size-12" animate />
                </div>
                <p className="mt-2 text-4xl tabular-nums" style={FONT}>
                  {g().score.toLocaleString()}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                  {end.award.kudos > 0 ? (
                    <span className="rounded-full bg-white px-3 py-1">
                      <KudosAmount value={end.award.kudos} sign />
                    </span>
                  ) : null}
                  {end.award.rankUp ? (
                    <span className="rounded-full bg-white px-3 py-1">
                      You're now {end.award.rankUp.name}
                    </span>
                  ) : null}
                </div>
                <NewBadges keys={end.award.badges} />
                <div className="mt-5 grid gap-3">
                  {level < LEVEL_COUNT ? (
                    <SheetButton primary href={href(`/fizz/${level + 1}`)}>
                      Next level
                    </SheetButton>
                  ) : null}
                  <SheetButton href={href("/fizz")}>Map</SheetButton>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2" style={{ fontFamily: "Sniglet" }}>
                  {stillToDo(left)}
                </p>
                <div className="mt-5 grid gap-3">
                  {!helped.current ? (
                    <SheetButton
                      primary
                      onClick={moreMoves}
                      disabled={progress.kudos < PLAY_KUDOS.HINT_COST}
                    >
                      +{EXTRA_MOVES} moves for{" "}
                      <KudosAmount value={PLAY_KUDOS.HINT_COST} />
                    </SheetButton>
                  ) : null}
                  <SheetButton onClick={() => leave(onAgain)}>
                    Try again
                  </SheetButton>
                  <SheetButton onClick={() => leave(() => navigate("/fizz"))}>
                    Map
                  </SheetButton>
                </div>
              </>
            )}
          </div>
        </Overlay>
      ) : null}
    </BoardFrame>
  );
}

/** What a lost level still needed, in a sentence. */
function stillToDo(left: ReturnType<typeof goalsLeft>): string {
  const parts = [
    ...left.pour.flatMap((n, k) => (n ? [`${n} ${FLAVOUR_NAMES[k]}`] : [])),
    ...(left.ice ? [`${left.ice} ice`] : []),
    ...(left.crates
      ? [`${left.crates} crate ${left.crates === 1 ? "knock" : "knocks"}`]
      : []),
  ];
  return parts.length ? `Still to go: ${parts.join(", ")}.` : "So close.";
}

/** One goal: its picture and how many are left, ticked when done. */
function Goal({
  left,
  label,
  art,
}: {
  left: number;
  label: string;
  art: ReturnType<typeof tileShapes>;
}) {
  return (
    <li
      className="flex items-center gap-1 rounded-full border-2 py-0.5 pl-1 pr-2.5"
      style={{ borderColor: LOOK.ink, background: LOOK.cream }}
      aria-label={left ? `${left} ${label}` : `${label}: done`}
    >
      <svg viewBox="0 0 40 40" width={30} height={30} aria-hidden="true">
        <Shapes shapes={art} />
      </svg>
      {left ? (
        <span
          key={left}
          className="animate-pop text-xl tabular-nums"
          style={FONT}
        >
          {left}
        </span>
      ) : (
        <CheckIcon
          className="size-5"
          style={{ color: FLAVOURS[2] }}
          strokeWidth={3.5}
        />
      )}
    </li>
  );
}

function SheetButton({
  children,
  primary,
  href: to,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  primary?: boolean;
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const className =
    "inline-flex h-12 items-center justify-center gap-2 rounded-full border-2 text-xl shadow-[0_4px_0_var(--fizz-ink)] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_var(--fizz-ink)] disabled:opacity-50";
  const style = {
    ...FONT,
    borderColor: LOOK.ink,
    background: primary ? LOOK.go : "#fff",
    color: primary ? "#fff" : LOOK.ink,
    ["--fizz-ink" as string]: LOOK.ink,
  };
  return to ? (
    <a
      href={to}
      className={className}
      style={style}
      onClick={() => sound.play("tap")}
    >
      {children}
    </a>
  ) : (
    <button
      type="button"
      className={className}
      style={style}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function TileSvg({ tile, size }: { tile: Tile; size: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <Shapes shapes={tileShapes(tile.kind, tile.power, tile.crate)} />
    </svg>
  );
}

function nameOf(tile: Tile): string {
  if (tile.crate) return tile.crate > 1 ? "big crate" : "crate";
  const flavour = FLAVOUR_NAMES[tile.kind];
  return tile.power ? `${flavour} ${tile.power}` : `${flavour} bottle`;
}

/** A bottle that slides to its slot; a new one drops in from above the crate. */
const TileView = memo(function TileView({
  tile,
  cell,
  cols,
  size,
  drop,
  lit,
  hinted,
  shake,
}: {
  tile: Tile;
  cell: number;
  cols: number;
  size: number;
  drop: number;
  lit: boolean;
  hinted: boolean;
  shake: number;
}) {
  const col = cell % cols;
  const row = Math.floor(cell / cols);
  // First paint where it falls from, then slide to its place.
  const [placed, setPlaced] = useState(drop === 0);
  useEffect(() => {
    if (placed) return;
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => setPlaced(true)),
    );
    return () => cancelAnimationFrame(id);
  }, [placed]);
  const last = useRef(row);
  const fell = Math.abs(row - last.current) > 1 || !placed;
  last.current = row;
  const y = placed ? row : row - drop;
  const ms = fell ? 140 + Math.min(Math.max(drop, 1), 6) * 45 : 160;
  return (
    <div
      role="gridcell"
      aria-label={nameOf(tile)}
      className="absolute left-0 top-0 grid place-items-center"
      style={{
        width: size,
        height: size,
        transform: `translate(${col * size}px, ${y * size}px)`,
        transition: placed
          ? `transform ${ms}ms cubic-bezier(.3,0,.6,${fell ? 1.25 : 1})`
          : "none",
      }}
    >
      <div
        key={shake || "still"}
        className={
          hinted
            ? "relative animate-[tile-wiggle_440ms_ease-in-out_3]"
            : shake
              ? "relative animate-[tile-wiggle_300ms_ease-in-out_1]"
              : "relative"
        }
        style={{
          transform: lit ? "translateY(-8%) scale(1.08)" : undefined,
          transition: "transform 110ms",
        }}
      >
        {lit ? (
          <span className="absolute inset-0.5 rounded-xl bg-white/45" />
        ) : null}
        <span
          key={tile.power ?? "plain"}
          className={tile.power ? "animate-pop block" : "block"}
        >
          <TileSvg tile={tile} size={size * 0.9} />
        </span>
      </div>
    </div>
  );
});

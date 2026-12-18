import {
  beatOf,
  cheerOf,
  createGame,
  featsOf,
  findMove,
  FLOWER_NAMES,
  goalOf,
  goneIn,
  greenShare,
  LEVEL_COUNT,
  levelSpec,
  LOOK,
  seeded,
  soilShapes,
  starsFor,
  swap,
  tileShapes,
  type BloomState,
  type Frame,
  type Soil,
  type Tile,
} from "@skaddosh/bloom";
import { badgeKey, PLAY_KUDOS, type RunAward } from "@skaddosh/play-core";
import {
  memo,
  useCallback,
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

const ID = "bloom";
const EXTRA_MOVES = 5;
const FONT = { fontFamily: "Sniglet", fontWeight: 800 } as const;

interface Snap {
  tiles: Array<Tile | null>;
  soil: Soil[];
  score: number;
  movesLeft: number;
}

const snapOf = (s: BloomState | Frame): Snap => ({
  tiles: s.tiles.map((t) => (t ? { ...t } : null)),
  soil: [...s.soil],
  score: s.score,
  movesLeft: s.movesLeft,
});

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type End = { won: true; stars: 1 | 2 | 3; award: RunAward } | { won: false };

/** One level of Bloom on the web: the same rules and beats as the phone app, drawn in the DOM. */
export function BloomLevelPage({ level }: { level: number }) {
  // Trying again starts a fresh bed on the same page.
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
  const game = useRef<BloomState | null>(null);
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
  const [selected, setSelected] = useState<number | null>(null);
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [fx, setFx] = useState<
    Array<{ key: string; cell: number; kind: "water" | "root" | "weed" }>
  >([]);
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

  // The board fills the space it's given, in whole pixels per cell.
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

  useEffect(() => {
    setHint(null);
    if (busy || end) return;
    const t = setTimeout(() => setHint(findMove(g())), 6000);
    return () => clearTimeout(t);
  }, [busy, end, view]);

  const report = (won: boolean, stars?: 1 | 2 | 3): RunAward | null => {
    if (reported.current) return null;
    reported.current = true;
    return finishRun({
      gameId: ID,
      score: g().score,
      galaxy: level,
      stageName: "Beds",
      clears: won && stars ? [{ id: `level-${level}`, stars }] : [],
      feats: featsOf(g(), won).map((id) => badgeKey(id, ID)),
    });
  };

  const play = async (frames: Frame[]) => {
    setBusy(true);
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
          260,
        );
      }
      if (step.type === "fall") setDrops(step.drops);
      const bursts: typeof fx = [];
      if (step.type === "clear") {
        for (const cell of step.cells)
          bursts.push({ key: `${k}-${cell}`, cell, kind: "water" });
        sound.play(
          step.fired.length ? "splash" : step.combo > 1 ? "bubble" : "pick",
        );
        buzz(step.fired.length ? 18 : 8);
        const text = cheerOf(step);
        if (text) setCheer({ key: k, text, points: step.points });
      }
      if (step.type === "roots") {
        for (const cell of step.cells)
          bursts.push({ key: `${k}-r${cell}`, cell, kind: "root" });
        sound.play("pollen");
      }
      if (step.type === "weeds") {
        bursts.push({ key: `${k}-w`, cell: step.to, kind: "weed" });
        sound.play("wrong");
        setNote("A weed spread");
      }
      if (step.type === "shuffle")
        setNote("No moves left, so the flowers swap places");
      if (bursts.length) {
        setFx((list) => [...list, ...bursts]);
        setTimeout(
          () =>
            alive.current &&
            setFx((list) => list.filter((x) => !bursts.includes(x))),
          520,
        );
      }
      if (step.type === "swap" && step.back) {
        const swapped = [...before.tiles];
        [swapped[step.a], swapped[step.b]] = [
          swapped[step.b]!,
          swapped[step.a]!,
        ];
        setView({ ...before, tiles: swapped });
        sound.play("tap");
        await wait(170);
        setView(before);
        await wait(170);
        continue;
      }
      if (step.type === "swap") sound.play("place");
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

  const trySwap = (a: number, b: number) => {
    if (busy || end) return;
    setSelected(null);
    const frames = swap(g(), a, b, rng);
    if (frames.length) void play(frames);
  };

  const neighbours = (a: number, b: number) =>
    Math.abs((a % spec.cols) - (b % spec.cols)) +
      Math.abs(Math.floor(a / spec.cols) - Math.floor(b / spec.cols)) ===
    1;

  const tap = (cell: number) => {
    if (busy || end || cell < 0) return;
    if (selected !== null && selected !== cell && neighbours(selected, cell))
      return trySwap(selected, cell);
    setSelected(selected === cell ? null : cell);
    sound.play("tap");
  };

  // A drag swaps with the neighbour it heads toward; a tap selects, a second tap swaps.
  const drag = useRef<{
    cell: number;
    x: number;
    y: number;
    done: boolean;
  } | null>(null);
  const cellAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const c = Math.floor((e.clientX - r.left) / size);
    const row = Math.floor((e.clientY - r.top) / size);
    if (c < 0 || row < 0 || c >= spec.cols || row >= spec.rows) return -1;
    const i = row * spec.cols + c;
    return g().tiles[i] ? i : -1;
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { cell: cellAt(e), x: e.clientX, y: e.clientY, done: false };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.done || d.cell < 0) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < size * 0.38) return;
    d.done = true;
    const col = d.cell % spec.cols;
    const row = Math.floor(d.cell / spec.cols);
    const across = Math.abs(dx) > Math.abs(dy);
    const c2 = across ? col + Math.sign(dx) : col;
    const r2 = across ? row : row + Math.sign(dy);
    if (c2 < 0 || r2 < 0 || c2 >= spec.cols || r2 >= spec.rows) return;
    const other = r2 * spec.cols + c2;
    if (g().tiles[other]) trySwap(d.cell, other);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d && !d.done) tap(d.cell);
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

  const share = Math.round(
    greenShare({
      cols: spec.cols,
      rows: spec.rows,
      tiles: view.tiles,
      soil: view.soil,
    }) * 100,
  );
  const live = new Set(view.tiles.flatMap((t) => (t ? [t.id] : [])));
  const low = view.movesLeft <= 3 && !end;

  return (
    <BoardFrame
      label={`Bloom, level ${level}`}
      background={`repeating-linear-gradient(180deg, ${LOOK.lawn} 0 60px, ${LOOK.lawnDark} 60px 120px)`}
      tone="light"
      mood="garden"
      back={{ path: "/bloom", label: "Back to the map" }}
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
          {goalOf(level, view.soil)}
        </p>
      }
    >
      <div
        className="flex w-full items-center gap-3"
        style={{ color: LOOK.ink }}
      >
        <div
          className="relative h-6 flex-1 overflow-hidden rounded-full border-2"
          style={{ background: LOOK.dry, borderColor: LOOK.ink }}
          role="meter"
          aria-valuenow={share}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="How much of the bed is green"
        >
          <div
            className="absolute inset-y-0 left-0 transition-[width] duration-300"
            style={{ width: `${share}%`, background: LOOK.green }}
          />
          <span
            className="relative block text-center text-sm leading-5"
            style={{ fontFamily: "Sniglet" }}
          >
            {share}% green
          </span>
        </div>
        <div
          key={view.movesLeft}
          className="animate-pop grid size-16 shrink-0 place-items-center rounded-full border-[3px] leading-none"
          style={{
            borderColor: LOOK.ink,
            background: low ? "#f6d3c5" : "#fff",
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
          style={{ background: LOOK.fence, borderColor: LOOK.fenceDark }}
        >
          <div
            className="relative touch-none select-none overflow-hidden"
            style={{ width: size * spec.cols, height: size * spec.rows }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => (drag.current = null)}
            role="grid"
            aria-label="The flower bed"
          >
            {view.soil.map((s, i) =>
              s === "none" ? null : (
                <svg
                  key={i}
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
                  <Shapes shapes={soilShapes(s, i * 31)} />
                </svg>
              ),
            )}
            {fx.map((b) => (
              <span
                key={b.key}
                className="pointer-events-none absolute animate-[tile-ripple_480ms_ease-out_forwards] rounded-full"
                style={{
                  left: (b.cell % spec.cols) * size,
                  top: Math.floor(b.cell / spec.cols) * size,
                  width: size,
                  height: size,
                  border:
                    b.kind === "water" ? `4px solid ${LOOK.water}` : undefined,
                  background:
                    b.kind === "root"
                      ? "#e9f7a8"
                      : b.kind === "weed"
                        ? "#2c4419"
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
                  selected={selected === cell}
                  hinted={!!hint && (hint[0] === cell || hint[1] === cell)}
                />
              ) : null,
            )}
            {ghosts
              .filter((x) => !live.has(x.tile.id))
              .map((x) => (
                <span
                  key={x.key}
                  className="pointer-events-none absolute grid animate-[tile-gone_220ms_ease-in_forwards] place-items-center"
                  style={{
                    left: (x.cell % spec.cols) * size,
                    top: Math.floor(x.cell / spec.cols) * size,
                    width: size,
                    height: size,
                  }}
                >
                  <TileSvg tile={x.tile} size={size * 0.88} />
                </span>
              ))}
          </div>
        </div>
        {cheer ? (
          <p
            key={cheer.key}
            className="pointer-events-none absolute top-[38%] animate-[tile-cheer_1s_ease-out_forwards] text-center leading-none"
            style={{ ...FONT, color: LOOK.ink }}
          >
            <span
              className="block text-5xl text-white [text-shadow:0_3px_0_var(--bloom-ink)]"
              style={{ ["--bloom-ink" as string]: LOOK.ink }}
            >
              {cheer.text}
            </span>
            <span className="block text-2xl">+{cheer.points}</span>
          </p>
        ) : null}
        {note ? (
          <p
            className="animate-rise absolute bottom-0 rounded-full bg-white/90 px-4 py-1.5"
            style={{ fontFamily: "Sniglet", color: LOOK.ink }}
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
              background: LOOK.sky,
              borderColor: LOOK.ink,
              color: LOOK.ink,
            }}
          >
            <h2 className="text-3xl leading-tight" style={FONT}>
              {end.won ? "The bed's in bloom!" : "Out of moves"}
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
                    <span className="rounded-full bg-white/80 px-3 py-1">
                      <KudosAmount value={end.award.kudos} sign />
                    </span>
                  ) : null}
                  {end.award.rankUp ? (
                    <span className="rounded-full bg-white/80 px-3 py-1">
                      You're now {end.award.rankUp.name}
                    </span>
                  ) : null}
                </div>
                <NewBadges keys={end.award.badges} />
                <div className="mt-5 grid gap-3">
                  {level < LEVEL_COUNT ? (
                    <SheetButton primary href={href(`/bloom/${level + 1}`)}>
                      Next level
                    </SheetButton>
                  ) : null}
                  <SheetButton href={href("/bloom")}>Map</SheetButton>
                </div>
              </>
            ) : (
              <>
                <p className="mt-2" style={{ fontFamily: "Sniglet" }}>
                  {(() => {
                    const left = view.soil.filter(
                      (s) => s === "dry" || s === "weed",
                    ).length;
                    return `${left === 1 ? "One patch is" : `${left} patches are`} still dry.`;
                  })()}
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
                  <SheetButton onClick={() => leave(() => navigate("/bloom"))}>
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
    "inline-flex h-12 items-center justify-center gap-2 rounded-full border-2 text-xl shadow-[0_4px_0_var(--bloom-ink)] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_var(--bloom-ink)] disabled:opacity-50";
  const style = {
    ...FONT,
    borderColor: LOOK.ink,
    background: primary ? LOOK.green : "#fff",
    ["--bloom-ink" as string]: LOOK.ink,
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
      <Shapes shapes={tileShapes(tile.kind, tile.power)} />
    </svg>
  );
}

/** A flower that slides to its cell; a new one drops in from above the bed. */
const TileView = memo(function TileView({
  tile,
  cell,
  cols,
  size,
  drop,
  selected,
  hinted,
}: {
  tile: Tile;
  cell: number;
  cols: number;
  size: number;
  drop: number;
  selected: boolean;
  hinted: boolean;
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
  const name =
    tile.power === "rain"
      ? "rain cloud"
      : `${FLOWER_NAMES[tile.kind]}${tile.power ? (tile.power === "bee" ? " bee" : " sprinkler") : ""}`;
  return (
    <div
      role="gridcell"
      aria-label={name}
      aria-selected={selected}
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
        className={
          hinted
            ? "relative animate-[tile-wiggle_440ms_ease-in-out_3]"
            : "relative"
        }
        style={{
          transform: selected ? "scale(1.14)" : undefined,
          transition: "transform 120ms",
        }}
      >
        {selected ? (
          <span className="absolute inset-0.5 rounded-full border-[3px] border-white bg-white/35" />
        ) : null}
        <span
          key={tile.power ?? "plain"}
          className={tile.power ? "animate-pop block" : "block"}
        >
          <TileSvg tile={tile} size={size * 0.88} />
        </span>
      </div>
    </div>
  );
});

import type { Shape } from "@skaddosh/design";
import { badgeKey, type RunAward } from "@skaddosh/play-core";
import {
  beatOf,
  cheerOf,
  createGame,
  featsOf,
  findLines,
  goalOf,
  goalsLeft,
  goneIn,
  isLocked,
  KIND_NAMES,
  LEVEL_COUNT,
  levelSpec,
  lineCells,
  pinShapes,
  plateShapes,
  seeded,
  slide,
  slid,
  slotShapes,
  starsFor,
  suggestSlide,
  type Axis,
  type Frame,
  type GoalsLeft,
  type Slide,
  type SushiState,
  type Tile,
} from "@skaddosh/sushi";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { nav } from "../../nav";
import { finishRun, spendKudos } from "../../store";
import { buzz, IconButton, tick } from "../../ui";
import {
  Burst,
  Cheer,
  EndSheet,
  EXTRA_MOVES,
  Ghost,
  Moves,
  Note,
  noSelect,
  wait,
  type LevelEnd,
  type LevelLook,
} from "../../ui/level-kit";
import { Icon, SlotArt, SUSHI_LOOK as L, TileArt } from "./art";

const ID = "sushi";

const KIT: LevelLook = {
  ink: L.ink,
  font: L.font,
  fontBody: L.fontBody,
  paper: L.cream,
  go: L.go,
  goInk: "#ffffff",
};

interface Snap {
  tiles: Tile[];
  spills: number[];
  served: number[];
  score: number;
  movesLeft: number;
}

function snapOf(s: SushiState | Frame): Snap {
  return {
    tiles: s.tiles.map((t) => ({ ...t })),
    spills: [...s.spills],
    served: [...s.served],
    score: s.score,
    movesLeft: s.movesLeft,
  };
}

interface BurstFx {
  key: string;
  cell: number;
  kind: "serve" | "blast" | "wipe" | "pin";
}

const BURST_COLOUR: Record<BurstFx["kind"], string> = {
  serve: L.cream,
  blast: "#f4ffd8",
  wipe: L.soy,
  pin: L.stick,
};

/** The line being dragged: which one, and the slide it would make if let go now. */
interface Drag {
  axis: Axis;
  index: number;
}

/** One level of Sushi Slide: the belt, the orders, and the sheet at the end. */
export function SushiLevel({ level }: { level: number }) {
  const spec = useMemo(() => levelSpec(level), [level]);
  const rng = useMemo(
    () => seeded((Date.now() ^ (level * 7919)) >>> 0),
    [level],
  );
  const game = useRef<SushiState>(null as unknown as SushiState);
  if (!game.current) game.current = createGame(spec, rng);
  const [view, setView] = useState<Snap>(() => snapOf(game.current));
  const [drops, setDrops] = useState<Record<number, number>>(() => {
    // The first belt drops in from above.
    const out: Record<number, number> = {};
    game.current.tiles.forEach((t, i) => {
      out[t.id] = Math.floor(i / spec.cols) + 2;
    });
    return out;
  });
  const [jump, setJump] = useState<Set<number>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [lit, setLit] = useState<number[]>([]);
  /** The longest line the dragged slide would make, for the label over the belt. */
  const [longest, setLongest] = useState(0);
  const [shake, setShake] = useState<{ cells: number[]; key: number } | null>(
    null,
  );
  const [hint, setHint] = useState<Slide | null>(null);
  const [bursts, setBursts] = useState<BurstFx[]>([]);
  const [ghosts, setGhosts] = useState<
    Array<{ key: string; tile: Tile; cell: number }>
  >([]);
  const [cheer, setCheer] = useState<{
    key: number;
    text: string;
    points: number;
  } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [end, setEnd] = useState<LevelEnd | null>(null);
  const offset = useSharedValue(0);
  const helped = useRef(false);
  const alive = useRef(true);
  const reported = useRef(false);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const size = Math.floor(
    Math.min(
      58,
      (width - 40) / spec.cols,
      (height - insets.top - insets.bottom - 250) / spec.rows,
    ),
  );

  // A nudge when the player has been still a while: the best line shuffles the way to slide it.
  useEffect(() => {
    setHint(null);
    if (busy || end || drag) return;
    const t = setTimeout(() => setHint(suggestSlide(game.current)), 6000);
    return () => clearTimeout(t);
  }, [busy, end, drag, view]);

  const report = useCallback(
    (won: boolean, stars?: 1 | 2 | 3): RunAward | null => {
      if (reported.current) return null;
      reported.current = true;
      const g = game.current;
      return finishRun({
        gameId: ID,
        score: g.score,
        galaxy: level,
        stageName: "Belts",
        clears: won && stars ? [{ id: `level-${level}`, stars }] : [],
        feats: featsOf(g, won).map((id) => badgeKey(id, ID)),
      });
    },
    [level],
  );

  const flash = useCallback((fx: BurstFx[]) => {
    if (!fx.length) return;
    setBursts((b) => [...b, ...fx]);
    setTimeout(
      () => alive.current && setBursts((b) => b.filter((x) => !fx.includes(x))),
      520,
    );
  }, []);

  const play = useCallback(
    async (frames: Frame[], start: Snap) => {
      setBusy(true);
      setLit([]);
      let before = start;
      for (let k = 0; k < frames.length; k++) {
        if (!alive.current) return;
        const f = frames[k]!;
        const step = f.step;
        const next = snapOf(f);
        // Plates that went this beat shrink away where they stood.
        const gone = goneIn(before.tiles, next.tiles).map((g) => ({
          ...g,
          key: `${k}-${g.tile.id}`,
        }));
        if (gone.length) {
          setGhosts((g) => [...g, ...gone]);
          setTimeout(
            () =>
              alive.current &&
              setGhosts((g) => g.filter((x) => !gone.includes(x))),
            260,
          );
        }
        // The slid line lands where the finger left it, without gliding across the belt.
        setJump(
          step.type === "slide"
            ? new Set(
                lineCells(game.current, step.slide.axis, step.slide.index).map(
                  (cell) => next.tiles[cell]!.id,
                ),
              )
            : new Set(),
        );
        if (step.type === "fall") setDrops(step.drops);
        if (step.type === "serve") {
          const blast = step.fired.length > 0;
          flash([
            ...step.cells.map(
              (cell): BurstFx => ({
                key: `${k}-${cell}`,
                cell,
                kind: blast ? "blast" : "serve",
              }),
            ),
            ...step.spills.map(
              (cell): BurstFx => ({ key: `${k}-s${cell}`, cell, kind: "wipe" }),
            ),
            ...step.pins.map(
              (cell): BurstFx => ({ key: `${k}-p${cell}`, cell, kind: "pin" }),
            ),
          ]);
          tick(blast ? "heavy" : step.made.length ? "medium" : "light");
          const text = cheerOf(step);
          if (text) setCheer({ key: k, text, points: step.points });
        }
        if (step.type === "shuffle")
          setNote("No slides left, so the plates swap places");
        setView(next);
        await wait(beatOf(step));
        before = next;
        if (step.type === "end") {
          if (step.result === "won") {
            buzz("success");
            await wait(500);
            const stars = starsFor(spec, game.current.spare);
            const award = report(true, stars);
            if (award && alive.current) setEnd({ won: true, stars, award });
          } else {
            buzz("error");
            await wait(400);
            if (alive.current) setEnd({ won: false, helped: helped.current });
          }
        }
      }
      setNote(null);
      if (alive.current) setBusy(false);
    },
    [flash, report, spec],
  );

  // Dragging: the line locks to the way the finger first moves, follows it round the belt,
  // and lands on the nearest cell when let go. A slide that serves nothing springs back.
  const grab = useRef<{
    x: number;
    y: number;
    drag: Drag | null;
    dead: boolean;
    by: number;
  } | null>(null);

  const cellAt = useCallback(
    (x: number, y: number) => {
      const c = Math.floor(x / size);
      const r = Math.floor(y / size);
      if (c < 0 || r < 0 || c >= spec.cols || r >= spec.rows) return null;
      return { c, r };
    },
    [size, spec],
  );

  const settle = useCallback(() => {
    grab.current = null;
    setDrag(null);
    setLit([]);
  }, []);

  const begin = useCallback(
    (x: number, y: number) => {
      if (busy || end) return;
      grab.current = { x, y, drag: null, dead: false, by: 0 };
      offset.value = 0;
      setHint(null);
    },
    [busy, end, offset],
  );

  const move = useCallback(
    (dx: number, dy: number) => {
      const g = grab.current;
      if (!g || g.dead) return;
      if (!g.drag) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
        const at = cellAt(g.x, g.y);
        if (!at) {
          g.dead = true;
          return;
        }
        const axis: Axis = Math.abs(dx) > Math.abs(dy) ? "row" : "col";
        const index = axis === "row" ? at.r : at.c;
        if (isLocked(game.current, axis, index)) {
          g.dead = true;
          const pins = lineCells(game.current, axis, index).filter(
            (cell) => game.current.tiles[cell]!.pinned,
          );
          setShake({ cells: pins, key: Date.now() });
          setNote(
            `Chopsticks hold this ${axis === "row" ? "row" : "column"} in place`,
          );
          buzz("warning");
          return;
        }
        g.drag = { axis, index };
        setNote(null);
        setDrag(g.drag);
      }
      const along = g.drag.axis === "row" ? dx : dy;
      offset.value = along;
      const n = g.drag.axis === "row" ? spec.cols : spec.rows;
      let by = Math.round(along / size) % n;
      if (by > n / 2) by -= n;
      if (by <= -n / 2) by += n;
      if (by === g.by) return;
      g.by = by;
      tick("select");
      if (!by) return setLit([]);
      const s = game.current;
      const lines = findLines({ ...s, tiles: slid(s, { ...g.drag, by }) });
      setLit([...new Set(lines.flat())]);
      setLongest(Math.max(0, ...lines.map((l) => l.length)));
    },
    [cellAt, offset, size, spec],
  );

  const release = useCallback(() => {
    const g = grab.current;
    if (!g?.drag) {
      grab.current = null;
      return;
    }
    const { axis, index } = g.drag;
    const landed = Math.round(offset.value / size) * size;
    const start = view;
    const frames = g.by
      ? slide(game.current, { axis, index, by: g.by }, rng)
      : [];
    if (!frames.length) {
      offset.value = withSpring(0, { damping: 14, stiffness: 220 });
      if (g.by) {
        buzz("warning");
        setNote("Line up three of a kind to serve them");
      }
      grab.current = null;
      setLit([]);
      setTimeout(() => alive.current && setDrag(null), 240);
      return;
    }
    setBusy(true);
    offset.value = withTiming(landed, { duration: 90 }, () => {});
    setTimeout(() => {
      if (!alive.current) return;
      settle();
      void play(frames, start);
    }, 95);
  }, [offset, play, rng, settle, size, view]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .onBegin((e) => begin(e.x, e.y))
        .onUpdate((e) => move(e.translationX, e.translationY))
        .onEnd(() => release())
        .onFinalize(() => {
          if (grab.current && !grab.current.drag) grab.current = null;
        }),
    [begin, move, release],
  );

  const moreMoves = () => {
    if (!spendKudos(ID, `moves-${level}`)) return;
    helped.current = true;
    const g = game.current;
    g.result = null;
    g.movesLeft += EXTRA_MOVES;
    setView(snapOf(g));
    setEnd(null);
    tick("medium");
  };

  const giveUp = (then: () => void) => {
    report(false);
    then();
  };

  const left = goalsLeft({ spec, ...view });
  const letters = spec.layout.join("");
  const lowMoves = view.movesLeft <= 3 && !end;
  const tileIds = new Set(view.tiles.map((t) => t.id));
  const dragCells = drag ? lineCells(spec, drag.axis, drag.index) : [];
  const dragSet = new Set(dragCells);
  const hintSet = new Set(hint ? lineCells(spec, hint.axis, hint.index) : []);
  const shakeSet = new Set(shake?.cells ?? []);
  const litLabel =
    lit.length >= 3
      ? `${lit.length} plates${longest >= 5 ? " · gold" : longest >= 4 ? " · wasabi" : ""}`
      : null;

  return (
    <View
      style={[
        styles.fill,
        noSelect,
        {
          backgroundColor: L.wood,
          paddingTop: insets.top + 6,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      <Planks />
      <View style={styles.hud}>
        <IconButton
          name="back"
          label="Back to the map"
          onPress={() => nav.back()}
          tint="rgba(255,255,255,0.85)"
          color={L.ink}
        />
        <View style={styles.hudMid}>
          <Text style={[styles.level, { fontFamily: L.fontBody }]}>
            Level {level}
          </Text>
          <Text style={[styles.score, { fontFamily: L.font }]}>
            {view.score.toLocaleString()}
          </Text>
        </View>
        <Moves left={view.movesLeft} low={lowMoves} look={KIT} />
      </View>
      <View style={styles.goals} accessibilityLabel="Orders">
        {spec.orders.map((n, k) =>
          n ? (
            <Goal
              key={k}
              left={left.orders[k]!}
              label={`${KIND_NAMES[k]} to serve`}
              art={plateShapes(k)}
            />
          ) : null,
        )}
        {/[sS]/.test(letters) ? (
          <Goal
            left={left.spills}
            label="spills to wipe"
            art={slotShapes(1).slice(2)}
          />
        ) : null}
        {letters.includes("p") ? (
          <Goal left={left.pins} label="plates to free" art={pinShapes()} />
        ) : null}
      </View>

      <View style={styles.stage}>
        <View style={styles.lit}>
          {litLabel ? (
            <Text style={[styles.litText, { fontFamily: L.font }]}>
              {litLabel}
            </Text>
          ) : null}
        </View>
        <View style={styles.belt}>
          <GestureDetector gesture={gesture}>
            <View
              style={{
                width: size * spec.cols,
                height: size * spec.rows,
                overflow: "hidden",
              }}
            >
              {view.spills.map((spill, i) => (
                <View
                  key={i}
                  style={{
                    position: "absolute",
                    left: (i % spec.cols) * size,
                    top: Math.floor(i / spec.cols) * size,
                  }}
                >
                  <SlotArt spill={spill} size={size} />
                </View>
              ))}
              {lit.map((cell) => (
                <View
                  key={`g${cell}`}
                  pointerEvents="none"
                  style={[
                    styles.glow,
                    {
                      left: (cell % spec.cols) * size + 2,
                      top: Math.floor(cell / spec.cols) * size + 2,
                      width: size - 4,
                      height: size - 4,
                      borderRadius: size / 4,
                    },
                  ]}
                />
              ))}
              {bursts.map((b) => (
                <Burst
                  key={b.key}
                  cell={b.cell}
                  cols={spec.cols}
                  size={size}
                  colour={BURST_COLOUR[b.kind]}
                  ring={b.kind === "serve" || b.kind === "pin"}
                />
              ))}
              {view.tiles.map((t, cell) => (
                <TileView
                  key={t.id}
                  tile={t}
                  cell={cell}
                  cols={spec.cols}
                  size={size}
                  drop={drops[t.id] ?? 0}
                  jump={jump.has(t.id)}
                  hidden={dragSet.has(cell)}
                  nudge={
                    hint && hintSet.has(cell)
                      ? { axis: hint.axis, sign: Math.sign(hint.by) }
                      : null
                  }
                  shake={shakeSet.has(cell) ? shake!.key : 0}
                />
              ))}
              {drag ? (
                <Strip
                  drag={drag}
                  tiles={dragCells.map((cell) => view.tiles[cell]!)}
                  size={size}
                  offset={offset}
                />
              ) : null}
              {ghosts
                .filter((g) => !tileIds.has(g.tile.id))
                .map((g) => (
                  <Ghost key={g.key} cell={g.cell} cols={spec.cols} size={size}>
                    <TileArt
                      kind={g.tile.kind}
                      power={g.tile.power}
                      size={size * 0.92}
                    />
                  </Ghost>
                ))}
            </View>
          </GestureDetector>
        </View>
        {cheer ? (
          <Cheer
            key={cheer.key}
            text={cheer.text}
            points={cheer.points}
            look={KIT}
          />
        ) : null}
        {note ? <Note text={note} look={KIT} /> : null}
      </View>

      <Text style={[styles.goal, { fontFamily: L.fontBody }]}>
        {goalOf(spec)}
      </Text>

      {end ? (
        <EndSheet
          gameId={ID}
          look={KIT}
          end={end}
          wonTitle="Itadakimasu!"
          lostLine={stillToDo(left)}
          score={game.current.score}
          last={level >= LEVEL_COUNT}
          onNext={() =>
            nav.replace({
              name: "level",
              id: ID,
              level: Math.min(level + 1, LEVEL_COUNT),
            })
          }
          onAgain={() =>
            giveUp(() => nav.replace({ name: "level", id: ID, level }))
          }
          onMap={() => giveUp(() => nav.back())}
          onMore={moreMoves}
        />
      ) : null}
    </View>
  );
}

/** What a lost level still needed, in a sentence. */
function stillToDo(left: GoalsLeft): string {
  const parts = [
    ...left.orders.flatMap((n, k) => (n ? [`${n} ${KIND_NAMES[k]}`] : [])),
    ...(left.spills
      ? [`${left.spills} ${left.spills === 1 ? "spill" : "spills"}`]
      : []),
    ...(left.pins
      ? [`${left.pins} pinned ${left.pins === 1 ? "plate" : "plates"}`]
      : []),
  ];
  return parts.length ? `Still to go: ${parts.join(", ")}.` : "So close.";
}

/** Counter planks behind everything. */
function Planks() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: 12 }, (_, i) => (
        <View
          key={i}
          style={{ flex: 1, backgroundColor: i % 2 ? L.wood : L.woodDark }}
        />
      ))}
    </View>
  );
}

/**
 * The line under the finger, drawn twice end to end so a plate pushed off one end shows coming
 * back on at the other while it's dragged.
 */
function Strip({
  drag,
  tiles,
  size,
  offset,
}: {
  drag: Drag;
  tiles: Tile[];
  size: number;
  offset: SharedValue<number>;
}) {
  const row = drag.axis === "row";
  const span = tiles.length * size;
  const style = useAnimatedStyle(() => {
    const w = ((offset.value % span) + span) % span;
    return {
      transform: row ? [{ translateX: w }] : [{ translateY: w }],
    };
  });
  return (
    <View
      pointerEvents="none"
      style={[
        styles.strip,
        row
          ? { top: drag.index * size, left: 0, width: span, height: size }
          : { left: drag.index * size, top: 0, width: size, height: span },
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        {[-1, 0].flatMap((copy) =>
          tiles.map((t, k) => {
            const at = k * size + copy * span;
            return (
              <View
                key={`${copy}-${t.id}`}
                style={[
                  styles.tile,
                  { width: size, height: size },
                  row ? { left: at } : { top: at },
                ]}
              >
                <TileArt
                  kind={t.kind}
                  power={t.power}
                  pinned={t.pinned}
                  size={size * 0.92}
                />
              </View>
            );
          }),
        )}
      </Animated.View>
    </View>
  );
}

/** One order: its picture and how many are left, ticked when done. */
function Goal({
  left,
  label,
  art,
}: {
  left: number;
  label: string;
  art: Shape[];
}) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withSequence(withTiming(1.2, { duration: 90 }), withSpring(1));
  }, [left, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View
      style={[styles.chip, style]}
      accessibilityLabel={left ? `${left} ${label}` : `${label}: done`}
    >
      <Icon shapes={art} size={28} />
      <Text style={[styles.chipText, { fontFamily: L.font }]}>
        {left ? left : "✓"}
      </Text>
    </Animated.View>
  );
}

function nameOf(tile: Tile): string {
  const kind = KIND_NAMES[tile.kind];
  const what = tile.power === "gold" ? `gold ${kind} plate` : `${kind} plate`;
  return [
    what,
    tile.power === "wasabi" ? "with wasabi" : "",
    tile.pinned ? "held by chopsticks" : "",
  ]
    .filter(Boolean)
    .join(", ");
}

const TileView = memo(function TileView({
  tile,
  cell,
  cols,
  size,
  drop,
  jump,
  hidden,
  nudge,
  shake,
}: {
  tile: Tile;
  cell: number;
  cols: number;
  size: number;
  drop: number;
  jump: boolean;
  hidden: boolean;
  nudge: { axis: Axis; sign: number } | null;
  shake: number;
}) {
  const col = cell % cols;
  const row = Math.floor(cell / cols);
  const x = useSharedValue(col * size);
  const y = useSharedValue((row - drop) * size);
  const pop = useSharedValue(1);
  const wig = useSharedValue(0);
  const push = useSharedValue(0);
  useEffect(() => {
    if (jump) {
      x.value = col * size;
      y.value = row * size;
      return;
    }
    x.value = withTiming(col * size, {
      duration: 160,
      easing: Easing.out(Easing.quad),
    });
    const rows = Math.abs(y.value / size - row);
    y.value = withTiming(row * size, {
      duration: rows > 1.1 ? 140 + Math.min(rows, 6) * 45 : 160,
      easing:
        rows > 1.1 ? Easing.bezier(0.3, 0, 0.6, 1.25) : Easing.out(Easing.quad),
    });
  }, [col, row, size, x, y, jump]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (tile.power)
      pop.value = withSequence(
        withTiming(1.35, { duration: 130 }),
        withSpring(1, { damping: 8 }),
      );
  }, [tile.power, pop]);
  useEffect(() => {
    if (!nudge) {
      push.value = withTiming(0, { duration: 80 });
      return;
    }
    const d = size * 0.16 * (nudge.sign || 1);
    push.value = withRepeat(
      withSequence(
        withTiming(d, { duration: 220, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 260 }),
      ),
      3,
    );
  }, [nudge, push, size]);
  useEffect(() => {
    if (shake)
      wig.value = withSequence(
        withTiming(-12, { duration: 70 }),
        withTiming(12, { duration: 140 }),
        withTiming(0, { duration: 70 }),
      );
  }, [shake, wig]);
  const along = nudge?.axis;
  const style = useAnimatedStyle(() => ({
    opacity: hidden ? 0 : 1,
    transform: [
      { translateX: x.value + (along === "row" ? push.value : 0) },
      { translateY: y.value + (along === "col" ? push.value : 0) },
      { scale: pop.value },
      { rotate: `${wig.value}deg` },
    ],
  }));
  return (
    <Animated.View
      accessible
      accessibilityLabel={nameOf(tile)}
      style={[styles.tile, { width: size, height: size }, style]}
    >
      <TileArt
        kind={tile.kind}
        power={tile.power}
        pinned={tile.pinned}
        size={size * 0.92}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hud: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  hudMid: { alignItems: "center" },
  level: { fontSize: 15, color: L.ink, opacity: 0.75 },
  score: { fontSize: 28, lineHeight: 32, color: L.ink },
  goals: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
    paddingHorizontal: 14,
    minHeight: 40,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 2,
    borderColor: L.ink,
    backgroundColor: L.cream,
    borderRadius: 999,
    paddingLeft: 4,
    paddingRight: 12,
    paddingVertical: 2,
  },
  chipText: { fontSize: 20, color: L.ink, minWidth: 18, textAlign: "center" },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  lit: { height: 34, justifyContent: "center" },
  litText: {
    fontSize: 18,
    color: L.ink,
    backgroundColor: L.cream,
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  belt: {
    borderRadius: 14,
    borderWidth: 4,
    borderColor: L.beltDark,
    backgroundColor: L.belt,
    padding: 6,
  },
  strip: {
    position: "absolute",
    overflow: "hidden",
    backgroundColor: "rgba(255,250,241,0.35)",
  },
  goal: {
    textAlign: "center",
    fontSize: 15,
    lineHeight: 20,
    color: L.ink,
    paddingHorizontal: 28,
    minHeight: 40,
  },
  tile: {
    position: "absolute",
    left: 0,
    top: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  glow: {
    position: "absolute",
    backgroundColor: "rgba(255,255,255,0.75)",
    borderWidth: 3,
    borderColor: L.gold,
  },
});

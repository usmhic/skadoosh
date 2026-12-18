import type { Shape } from "@skaddosh/design";
import { badgeKey, type RunAward } from "@skaddosh/play-core";
import {
  BEAD_NAMES,
  BEADS,
  beadShapes,
  beatOf,
  buttonShapes,
  canGo,
  cheerOf,
  createGame,
  featsOf,
  goalOf,
  goalsLeft,
  goneIn,
  isBead,
  isLoop,
  LEVEL_COUNT,
  levelSpec,
  seeded,
  slotShapes,
  starsFor,
  STITCH,
  stitch,
  suggestThread,
  threadCells,
  type Frame,
  type GoalsLeft,
  type StitchState,
  type Tile,
} from "@skaddosh/stitch";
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
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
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
import { Icon, SlotArt, STITCH_LOOK as L, TileArt } from "./art";

const ID = "stitch";

const KIT: LevelLook = {
  ink: L.ink,
  font: L.font,
  fontBody: L.fontBody,
  paper: L.cloth,
  go: L.go,
  goInk: "#ffffff",
};

interface Snap {
  tiles: Tile[];
  tears: number[];
  sewn: number[];
  score: number;
  movesLeft: number;
}

function snapOf(s: StitchState | Frame): Snap {
  return {
    tiles: s.tiles.map((t) => ({ ...t })),
    tears: [...s.tears],
    sewn: [...s.sewn],
    score: s.score,
    movesLeft: s.movesLeft,
  };
}

interface BurstFx {
  key: string;
  cell: number;
  kind: "sew" | "needle" | "mend" | "button";
}

const BURST_COLOUR: Record<BurstFx["kind"], string> = {
  sew: L.cloth,
  needle: L.steel,
  mend: L.patch,
  button: L.button,
};

/** One level of Stitch: the hoop, the goals, and the sheet at the end. */
export function StitchLevel({ level }: { level: number }) {
  const spec = useMemo(() => levelSpec(level), [level]);
  const rng = useMemo(
    () => seeded((Date.now() ^ (level * 7919)) >>> 0),
    [level],
  );
  const game = useRef<StitchState>(null as unknown as StitchState);
  if (!game.current) game.current = createGame(spec, rng);
  const [view, setView] = useState<Snap>(() => snapOf(game.current));
  const [drops, setDrops] = useState<Record<number, number>>(() => {
    // The first beads drop in from above.
    const out: Record<number, number> = {};
    game.current.tiles.forEach((t, i) => {
      out[t.id] = Math.floor(i / spec.cols) + 2;
    });
    return out;
  });
  const [busy, setBusy] = useState(false);
  /** The thread under the finger, and where the finger is. */
  const [path, setPath] = useState<number[]>([]);
  const [finger, setFinger] = useState<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState<number[]>([]);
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
      (width - 44) / spec.cols,
      (height - insets.top - insets.bottom - 250) / spec.rows,
    ),
  );

  // A nudge when the player has been still a while: the best thread's beads bob.
  const threading = path.length > 0;
  useEffect(() => {
    setHint([]);
    if (busy || end || threading) return;
    const t = setTimeout(
      () => setHint(suggestThread(game.current) ?? []),
      6000,
    );
    return () => clearTimeout(t);
  }, [busy, end, threading, view]);

  const report = useCallback(
    (won: boolean, stars?: 1 | 2 | 3): RunAward | null => {
      if (reported.current) return null;
      reported.current = true;
      const g = game.current;
      return finishRun({
        gameId: ID,
        score: g.score,
        galaxy: level,
        stageName: "Hoops",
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
      let before = start;
      for (let k = 0; k < frames.length; k++) {
        if (!alive.current) return;
        const f = frames[k]!;
        const step = f.step;
        const next = snapOf(f);
        // Beads that went this beat shrink away where they stood.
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
        if (step.type === "fall") setDrops(step.drops);
        if (step.type === "sew") {
          flash([
            ...step.cells.map(
              (cell): BurstFx => ({ key: `${k}-${cell}`, cell, kind: "sew" }),
            ),
            ...step.needles.map(
              (cell): BurstFx => ({
                key: `${k}-n${cell}`,
                cell,
                kind: "needle",
              }),
            ),
            ...step.tears.map(
              (cell): BurstFx => ({ key: `${k}-t${cell}`, cell, kind: "mend" }),
            ),
            ...step.loosened.map(
              (cell): BurstFx => ({
                key: `${k}-b${cell}`,
                cell,
                kind: "button",
              }),
            ),
          ]);
          tick(
            step.loop || step.needles.length
              ? "heavy"
              : step.made !== null
                ? "medium"
                : "light",
          );
          const text = cheerOf(step);
          if (text) setCheer({ key: k, text, points: step.points });
        }
        if (step.type === "shuffle")
          setNote("No threads left, so the beads swap places");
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

  // Threading: press on a bead, drag through touching beads of its colour (back a step to undo
  // one), and let go to sew. The finger has to reach well into a cell to pick its bead, so a
  // diagonal swipe past a corner doesn't catch the wrong one.
  const thread = useRef<number[]>([]);

  const cellAt = useCallback(
    (x: number, y: number, strict: boolean) => {
      const c = Math.floor(x / size);
      const r = Math.floor(y / size);
      if (c < 0 || r < 0 || c >= spec.cols || r >= spec.rows) return -1;
      if (strict) {
        const dx = x - (c + 0.5) * size;
        const dy = y - (r + 0.5) * size;
        if (dx * dx + dy * dy > (size * 0.42) ** 2) return -1;
      }
      return r * spec.cols + c;
    },
    [size, spec],
  );

  const begin = useCallback(
    (x: number, y: number) => {
      if (busy || end) return;
      const cell = cellAt(x, y, false);
      const t = game.current.tiles[cell];
      if (t?.button) {
        setNote("Sew beads off next to a button to loosen it");
        buzz("warning");
        return;
      }
      if (!isBead(t)) return;
      thread.current = [cell];
      setPath([cell]);
      setFinger({ x, y });
      setHint([]);
      setNote(null);
      tick("select");
    },
    [busy, cellAt, end],
  );

  const move = useCallback(
    (x: number, y: number) => {
      const p = thread.current;
      if (!p.length) return;
      setFinger({ x, y });
      const cell = cellAt(x, y, true);
      if (cell < 0 || cell === p[p.length - 1]) return;
      // Back over the last step takes a bead off the thread.
      if (cell === p[p.length - 2]) {
        thread.current = p.slice(0, -1);
        setPath(thread.current);
        tick("light");
        return;
      }
      const go = canGo(game.current, p, cell);
      if (go === "no") return;
      thread.current = [...p, cell];
      setPath(thread.current);
      if (go === "loop") tick("heavy");
      else tick("select");
    },
    [cellAt],
  );

  const release = useCallback(() => {
    const p = thread.current;
    thread.current = [];
    setFinger(null);
    if (p.length < 2) {
      setPath([]);
      if (p.length === 1) setNote("Drag to a touching bead of the same colour");
      return;
    }
    const start = view;
    const frames = stitch(game.current, p, rng);
    setPath([]);
    if (frames.length) void play(frames, start);
  }, [play, rng, view]);

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .onBegin((e) => begin(e.x, e.y))
        .onUpdate((e) => move(e.x, e.y))
        .onEnd(() => release())
        .onFinalize(() => {
          if (thread.current.length) release();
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
  const loop = isLoop(path);
  const kind = path.length ? view.tiles[path[0]!]!.kind : -1;
  // What letting go would sew: the thread, or for a loop every bead of its colour.
  const lit = new Set(
    path.length >= 2
      ? threadCells({ ...game.current, tiles: view.tiles }, path)
      : path,
  );
  const hintSet = new Set(hint);
  const beads = new Set(path).size;
  const label = loop
    ? `Loop · every ${BEAD_NAMES[kind]}`
    : beads >= 2
      ? `${beads} beads${beads >= STITCH.NEEDLE_AT ? " · needle" : ""}`
      : null;
  const centre = (cell: number) =>
    `${(cell % spec.cols) * size + size / 2} ${Math.floor(cell / spec.cols) * size + size / 2}`;
  const threadD =
    path.length > 0
      ? `M${path.map(centre).join(" L")}${finger && !loop ? ` L${finger.x} ${finger.y}` : ""}`
      : "";

  return (
    <View
      style={[
        styles.fill,
        noSelect,
        {
          backgroundColor: L.table,
          paddingTop: insets.top + 6,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      <Gingham />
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
      <View style={styles.goals} accessibilityLabel="Goals">
        {spec.orders.map((n, k) =>
          n ? (
            <Goal
              key={k}
              left={left.orders[k]!}
              label={`${BEAD_NAMES[k]} beads to sew`}
              art={beadShapes(k)}
            />
          ) : null,
        )}
        {/[tT]/.test(letters) ? (
          <Goal
            left={left.tears}
            label="tears to mend"
            art={slotShapes(1).slice(2)}
          />
        ) : null}
        {/[bB]/.test(letters) ? (
          <Goal
            left={left.buttons}
            label="button loosenings left"
            art={buttonShapes(1)}
          />
        ) : null}
      </View>

      <View style={styles.stage}>
        <View style={styles.lit}>
          {label ? (
            <Text
              style={[
                styles.litText,
                { fontFamily: L.font },
                loop ? { backgroundColor: BEADS[kind], color: "#fff" } : null,
              ]}
            >
              {label}
            </Text>
          ) : null}
        </View>
        <View style={styles.hoop}>
          <GestureDetector gesture={gesture}>
            <View
              style={{
                width: size * spec.cols,
                height: size * spec.rows,
                overflow: "hidden",
              }}
            >
              {view.tears.map((tear, i) => (
                <View
                  key={i}
                  style={{
                    position: "absolute",
                    left: (i % spec.cols) * size,
                    top: Math.floor(i / spec.cols) * size,
                  }}
                >
                  <SlotArt tear={tear} size={size} />
                </View>
              ))}
              {[...lit].map((cell) => (
                <View
                  key={`g${cell}`}
                  pointerEvents="none"
                  style={[
                    styles.glow,
                    {
                      left: (cell % spec.cols) * size + 3,
                      top: Math.floor(cell / spec.cols) * size + 3,
                      width: size - 6,
                      height: size - 6,
                      borderRadius: size / 2,
                      borderColor: BEADS[kind] ?? L.gold,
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
                  ring={b.kind !== "mend"}
                />
              ))}
              {threadD ? (
                <Svg
                  pointerEvents="none"
                  width={size * spec.cols}
                  height={size * spec.rows}
                  style={StyleSheet.absoluteFill}
                >
                  <Path
                    d={threadD}
                    stroke={L.ink}
                    strokeWidth={size * 0.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                    opacity={0.35}
                  />
                  <Path
                    d={threadD}
                    stroke={BEADS[kind] ?? L.go}
                    strokeWidth={size * 0.13}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </Svg>
              ) : null}
              {view.tiles.map((t, cell) => (
                <TileView
                  key={t.id}
                  tile={t}
                  cell={cell}
                  cols={spec.cols}
                  size={size}
                  drop={drops[t.id] ?? 0}
                  on={path.includes(cell)}
                  hinted={hintSet.has(cell)}
                />
              ))}
              {ghosts
                .filter((g) => !tileIds.has(g.tile.id))
                .map((g) => (
                  <Ghost key={g.key} cell={g.cell} cols={spec.cols} size={size}>
                    <TileArt
                      kind={g.tile.kind}
                      needle={g.tile.needle}
                      size={size * 0.82}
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
          wonTitle="Sewn up!"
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
    ...left.orders.flatMap((n, k) => (n ? [`${n} ${BEAD_NAMES[k]}`] : [])),
    ...(left.tears
      ? [`${left.tears} ${left.tears === 1 ? "tear" : "tears"}`]
      : []),
    ...(left.buttons
      ? [
          `${left.buttons} button ${left.buttons === 1 ? "loosening" : "loosenings"}`,
        ]
      : []),
  ];
  return parts.length ? `Still to go: ${parts.join(", ")}.` : "So close.";
}

/** A gingham tablecloth behind everything. */
function Gingham() {
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.gingham]}
      pointerEvents="none"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <View
          key={i}
          style={{ flex: 1, backgroundColor: i % 2 ? L.table : L.tableDark }}
        />
      ))}
    </View>
  );
}

/** One goal: its picture and how many are left, ticked when done. */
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
  if (tile.button) return tile.button > 1 ? "big button" : "button";
  const colour = BEAD_NAMES[tile.kind];
  return tile.needle ? `${colour} bead with a needle` : `${colour} bead`;
}

const TileView = memo(function TileView({
  tile,
  cell,
  cols,
  size,
  drop,
  on,
  hinted,
}: {
  tile: Tile;
  cell: number;
  cols: number;
  size: number;
  drop: number;
  on: boolean;
  hinted: boolean;
}) {
  const col = cell % cols;
  const row = Math.floor(cell / cols);
  const x = useSharedValue(col * size);
  const y = useSharedValue((row - drop) * size);
  const pop = useSharedValue(1);
  const bob = useSharedValue(1);
  useEffect(() => {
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
  }, [col, row, size, x, y]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.value = withSequence(
      withTiming(1.3, { duration: 130 }),
      withSpring(1, { damping: 8 }),
    );
  }, [tile.needle, tile.button, pop]);
  useEffect(() => {
    if (hinted)
      bob.value = withRepeat(
        withSequence(
          withTiming(1.14, { duration: 220 }),
          withTiming(1, { duration: 260 }),
        ),
        3,
      );
    else bob.value = withTiming(1, { duration: 80 });
  }, [hinted, bob]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: pop.value * bob.value * (on ? 1.12 : 1) },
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
        needle={tile.needle}
        button={tile.button}
        size={size * 0.82}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  gingham: { flexDirection: "row" },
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
    backgroundColor: L.cloth,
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
    backgroundColor: L.cloth,
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  hoop: {
    borderRadius: 22,
    borderWidth: 6,
    borderColor: L.hoop,
    backgroundColor: L.cloth,
    padding: 6,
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
    backgroundColor: "rgba(255,255,255,0.6)",
    borderWidth: 3,
  },
});

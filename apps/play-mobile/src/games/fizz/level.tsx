import {
  beatOf,
  bottleShapes,
  canTap,
  cheerOf,
  crateShapes,
  createGame,
  featsOf,
  FLAVOUR_NAMES,
  goalOf,
  goalsLeft,
  goneIn,
  groupAt,
  LEVEL_COUNT,
  levelSpec,
  seeded,
  slotShapes,
  starsFor,
  suggestTap,
  tap,
  type FizzState,
  type Frame,
  type GoalsLeft,
  type Tile,
} from "@skaddosh/fizz";
import type { Shape } from "@skaddosh/design";
import { badgeKey, type RunAward } from "@skaddosh/play-core";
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
import { FIZZ_LOOK as L, Icon, SlotArt, TileArt } from "./art";

const ID = "fizz";

const KIT: LevelLook = {
  ink: L.ink,
  font: L.font,
  fontBody: L.fontBody,
  paper: L.cream,
  go: L.go,
  goInk: "#ffffff",
};

interface Snap {
  tiles: Array<Tile | null>;
  ice: number[];
  poured: number[];
  score: number;
  movesLeft: number;
}

function snapOf(s: FizzState | Frame): Snap {
  return {
    tiles: s.tiles.map((t) => (t ? { ...t } : null)),
    ice: [...s.ice],
    poured: [...s.poured],
    score: s.score,
    movesLeft: s.movesLeft,
  };
}

interface BurstFx {
  key: string;
  cell: number;
  kind: "pop" | "blast" | "crack" | "melt";
}

interface GhostTile {
  key: string;
  tile: Tile;
  cell: number;
}

const BURST_COLOUR: Record<BurstFx["kind"], string> = {
  pop: L.cream,
  blast: "#fffbe0",
  crack: L.cork,
  melt: L.iceDark,
};

/** One level of Fizz: the crate, the goals, and the sheet at the end. */
export function FizzLevel({ level }: { level: number }) {
  const spec = useMemo(() => levelSpec(level), [level]);
  const rng = useMemo(
    () => seeded((Date.now() ^ (level * 7919)) >>> 0),
    [level],
  );
  const game = useRef<FizzState>(null as unknown as FizzState);
  if (!game.current) game.current = createGame(spec, rng);
  const [view, setView] = useState<Snap>(() => snapOf(game.current));
  const [drops, setDrops] = useState<Record<number, number>>(() => {
    // The first crate falls in from above.
    const out: Record<number, number> = {};
    game.current.tiles.forEach((t, i) => {
      if (t) out[t.id] = Math.floor(i / spec.cols) + 2;
    });
    return out;
  });
  const [busy, setBusy] = useState(false);
  const [lit, setLit] = useState<number[]>([]);
  const [shake, setShake] = useState<{ cell: number; key: number } | null>(
    null,
  );
  const [hint, setHint] = useState<number[]>([]);
  const [bursts, setBursts] = useState<BurstFx[]>([]);
  const [ghosts, setGhosts] = useState<GhostTile[]>([]);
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
      (width - 32) / spec.cols,
      (height - insets.top - insets.bottom - 240) / spec.rows,
    ),
  );

  // A nudge when the player has been still a while: the best tap wiggles.
  useEffect(() => {
    setHint([]);
    if (busy || end) return;
    const t = setTimeout(() => {
      const cell = suggestTap(game.current);
      if (cell === null) return;
      const group = groupAt(game.current, cell);
      setHint(group.length ? group : [cell]);
    }, 6000);
    return () => clearTimeout(t);
  }, [busy, end, view]);

  const report = useCallback(
    (won: boolean, stars?: 1 | 2 | 3): RunAward | null => {
      if (reported.current) return null;
      reported.current = true;
      const g = game.current;
      return finishRun({
        gameId: ID,
        score: g.score,
        galaxy: level,
        stageName: "Crates",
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
    async (frames: Frame[]) => {
      setBusy(true);
      setLit([]);
      let before = view;
      for (let k = 0; k < frames.length; k++) {
        if (!alive.current) return;
        const f = frames[k]!;
        const step = f.step;
        const next = snapOf(f);
        // Bottles that went this beat shrink away where they stood.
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
        if (step.type === "pop") {
          const blast = step.fired.length > 0;
          flash([
            ...step.cells.map(
              (cell): BurstFx => ({
                key: `${k}-${cell}`,
                cell,
                kind: blast ? "blast" : "pop",
              }),
            ),
            ...step.crates.map(
              (cell): BurstFx => ({
                key: `${k}-c${cell}`,
                cell,
                kind: "crack",
              }),
            ),
            ...step.ice.map(
              (cell): BurstFx => ({ key: `${k}-i${cell}`, cell, kind: "melt" }),
            ),
          ]);
          tick(blast ? "heavy" : step.made ? "medium" : "light");
          const text = cheerOf(step);
          if (text) setCheer({ key: k, text, points: step.points });
        }
        if (step.type === "charge") {
          flash(
            step.cells.map(
              (cell): BurstFx => ({
                key: `${k}-g${cell}`,
                cell,
                kind: "blast",
              }),
            ),
          );
          tick("heavy");
        }
        if (step.type === "shuffle")
          setNote("No taps left, so the bottles swap places");
        if (step.type === "shower") tick("light");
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
    [flash, report, spec, view],
  );

  const press = useCallback(
    (cell: number) => {
      if (busy || end || cell < 0) return;
      const g = game.current;
      if (!canTap(g, cell)) {
        if (g.tiles[cell]?.crate)
          setNote("Pour bottles beside a crate to break it");
        else {
          setNote("Tap two or more touching bottles");
          setShake({ cell, key: Date.now() });
        }
        buzz("warning");
        return;
      }
      setNote(null);
      const frames = tap(g, cell, rng);
      if (frames.length) void play(frames);
    },
    [busy, end, play, rng],
  );

  const cellAt = useCallback(
    (x: number, y: number) => {
      const c = Math.floor(x / size);
      const r = Math.floor(y / size);
      if (c < 0 || r < 0 || c >= spec.cols || r >= spec.rows) return -1;
      return r * spec.cols + c;
    },
    [size, spec],
  );

  // Pressing shows the group that would pour; letting go on the same slot pours it.
  const light = useCallback(
    (cell: number) => {
      if (busy || end || cell < 0) return setLit([]);
      const g = game.current;
      const t = g.tiles[cell];
      const group = t?.power ? [cell] : groupAt(g, cell);
      if (group.length >= 2 || t?.power) tick("select");
      setLit(group);
    },
    [busy, end],
  );
  const touch = useRef(-1);
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .onBegin((e) => {
          touch.current = cellAt(e.x, e.y);
          light(touch.current);
        })
        .onUpdate((e) => {
          const cell = cellAt(e.x, e.y);
          if (cell === touch.current) return;
          touch.current = cell;
          light(cell);
        })
        .onEnd(() => press(touch.current))
        .onFinalize(() => {
          touch.current = -1;
          setLit([]);
        }),
    [cellAt, light, press],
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
  const tileIds = new Set(view.tiles.flatMap((t) => (t ? [t.id] : [])));
  const litSet = new Set(lit);
  const hintSet = new Set(hint);
  const litPower = lit.length === 1 && !!view.tiles[lit[0]!]?.power;
  const litLabel = litPower
    ? "Pop!"
    : lit.length >= 2
      ? `${lit.length} bottles${lit.length >= 9 ? " · fountain" : lit.length >= 6 ? " · cork" : ""}`
      : null;

  return (
    <View
      style={[
        styles.fill,
        noSelect,
        {
          backgroundColor: L.wall,
          paddingTop: insets.top + 6,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      <Wallpaper />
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
        {/[iI]/.test(letters) ? (
          <Goal
            left={left.ice}
            label="layers of ice to melt"
            art={slotShapes(1).slice(2)}
          />
        ) : null}
        {/[cC]/.test(letters) ? (
          <Goal
            left={left.crates}
            label="crate knocks left"
            art={crateShapes(1)}
          />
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
        <View style={styles.shelf}>
          <GestureDetector gesture={gesture}>
            <View
              style={{
                width: size * spec.cols,
                height: size * spec.rows,
                overflow: "hidden",
              }}
            >
              {view.ice.map((ice, i) =>
                game.current.cells[i] ? (
                  <View
                    key={i}
                    style={{
                      position: "absolute",
                      left: (i % spec.cols) * size,
                      top: Math.floor(i / spec.cols) * size,
                    }}
                  >
                    <SlotArt ice={ice} size={size} />
                  </View>
                ) : null,
              )}
              {bursts.map((b) => (
                <Burst
                  key={b.key}
                  cell={b.cell}
                  cols={spec.cols}
                  size={size}
                  colour={BURST_COLOUR[b.kind]}
                  ring={b.kind === "pop" || b.kind === "melt"}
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
                .filter((g) => !tileIds.has(g.tile.id))
                .map((g) => (
                  <Ghost key={g.key} cell={g.cell} cols={spec.cols} size={size}>
                    <TileArt
                      kind={g.tile.kind}
                      power={g.tile.power}
                      crate={g.tile.crate}
                      size={size * 0.9}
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
          wonTitle="Cheers!"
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
    ...left.pour.flatMap((n, k) => (n ? [`${n} ${FLAVOUR_NAMES[k]}`] : [])),
    ...(left.ice ? [`${left.ice} ice`] : []),
    ...(left.crates
      ? [`${left.crates} crate ${left.crates === 1 ? "knock" : "knocks"}`]
      : []),
  ];
  return parts.length ? `Still to go: ${parts.join(", ")}.` : "So close.";
}

/** Soda-shop stripes behind everything. */
function Wallpaper() {
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.stripes]}
      pointerEvents="none"
    >
      {Array.from({ length: 10 }, (_, i) => (
        <View
          key={i}
          style={{ flex: 1, backgroundColor: i % 2 ? L.wall : L.wallDark }}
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
  if (tile.crate) return tile.crate > 1 ? "big crate" : "crate";
  const flavour = FLAVOUR_NAMES[tile.kind];
  return tile.power ? `${flavour} ${tile.power}` : `${flavour} bottle`;
}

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
  const x = useSharedValue(col * size);
  const y = useSharedValue((row - drop) * size);
  const pop = useSharedValue(1);
  const wig = useSharedValue(0);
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
    if (tile.power)
      pop.value = withSequence(
        withTiming(1.35, { duration: 130 }),
        withSpring(1, { damping: 8 }),
      );
  }, [tile.power, pop]);
  useEffect(() => {
    if (hinted)
      wig.value = withRepeat(
        withSequence(
          withTiming(-10, { duration: 110 }),
          withTiming(10, { duration: 220 }),
          withTiming(0, { duration: 110 }),
        ),
        3,
      );
    else if (shake)
      wig.value = withSequence(
        withTiming(-12, { duration: 70 }),
        withTiming(12, { duration: 140 }),
        withTiming(0, { duration: 70 }),
      );
    else wig.value = withTiming(0, { duration: 80 });
  }, [hinted, shake, wig]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: pop.value * (lit ? 1.08 : 1) },
      { rotate: `${wig.value}deg` },
    ],
  }));
  return (
    <Animated.View
      accessible
      accessibilityLabel={nameOf(tile)}
      style={[styles.tile, { width: size, height: size }, style]}
    >
      {lit ? (
        <View
          style={[
            styles.glow,
            { width: size - 4, height: size - 4, borderRadius: size / 4 },
          ]}
        />
      ) : null}
      <TileArt
        kind={tile.kind}
        power={tile.power}
        crate={tile.crate}
        size={size * 0.9}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  stripes: { flexDirection: "row" },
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
  shelf: {
    borderRadius: 14,
    borderWidth: 4,
    borderColor: L.shelfDark,
    backgroundColor: L.shelf,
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
    backgroundColor: "rgba(255,255,255,0.5)",
  },
});

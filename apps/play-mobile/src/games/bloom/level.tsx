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
  levelSpec,
  seeded,
  starsFor,
  swap,
  type BloomState,
  type Frame,
  type Soil,
  type Tile,
} from "@skaddosh/bloom";
import { badgeKey, gameInfo, type RunAward } from "@skaddosh/play-core";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { nav } from "../../nav";
import { finishRun, HELP_COST, playState, spendKudos } from "../../store";
import { buzz, IconButton, KudosMark, PrintButton, Star, tick } from "../../ui";
import { BLOOM_LOOK as L, SoilArt, TileArt } from "./art";

const ID = "bloom";
const EXTRA_MOVES = 5;

interface Snap {
  tiles: Array<Tile | null>;
  soil: Soil[];
  score: number;
  movesLeft: number;
}

function snapOf(s: BloomState | Frame): Snap {
  return {
    tiles: s.tiles.map((t) => (t ? { ...t } : null)),
    soil: [...s.soil],
    score: s.score,
    movesLeft: s.movesLeft,
  };
}

interface Burst {
  key: string;
  cell: number;
  kind: "water" | "root" | "weed";
}

interface Ghost {
  key: string;
  tile: Tile;
  cell: number;
}

/** One level of Bloom: the bed, the moves, and the sheet at the end. */
export function BloomLevel({ level }: { level: number }) {
  const spec = useMemo(() => levelSpec(level), [level]);
  const rng = useMemo(
    () => seeded((Date.now() ^ (level * 7919)) >>> 0),
    [level],
  );
  const game = useRef<BloomState>(null as unknown as BloomState);
  if (!game.current) game.current = createGame(spec, rng);
  const [view, setView] = useState<Snap>(() => snapOf(game.current));
  const [drops, setDrops] = useState<Record<number, number>>(() => {
    // The first board falls in from above.
    const out: Record<number, number> = {};
    game.current.tiles.forEach((t, i) => {
      if (t) out[t.id] = Math.floor(i / spec.cols) + 2;
    });
    return out;
  });
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [hint, setHint] = useState<[number, number] | null>(null);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const [cheer, setCheer] = useState<{
    key: number;
    text: string;
    points: number;
  } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [end, setEnd] = useState<
    | { won: true; stars: 1 | 2 | 3; award: RunAward }
    | { won: false; helped: boolean }
    | null
  >(null);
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
      (height - insets.top - insets.bottom - 230) / spec.rows,
    ),
  );

  // A nudge when the player has been still a while: two flowers wiggle.
  useEffect(() => {
    setHint(null);
    if (busy || end) return;
    const t = setTimeout(() => setHint(findMove(game.current)), 6000);
    return () => clearTimeout(t);
  }, [busy, end, view]);

  const report = useCallback(
    (won: boolean, stars?: 1 | 2 | 3): RunAward | null => {
      if (reported.current) return null;
      reported.current = true;
      const g = game.current;
      const feats = featsOf(g, won).map((id) => badgeKey(id, ID));
      return finishRun({
        gameId: ID,
        score: g.score,
        galaxy: level,
        stageName: "Beds",
        clears: won && stars ? [{ id: `level-${level}`, stars }] : [],
        feats,
      });
    },
    [level],
  );

  const play = useCallback(
    async (frames: Frame[]) => {
      setBusy(true);
      let before = view;
      for (let k = 0; k < frames.length; k++) {
        if (!alive.current) return;
        const f = frames[k]!;
        const step = f.step;
        const next = snapOf(f);
        // Flowers that went this beat shrink away where they stood.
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
        const fx: Burst[] = [];
        if (step.type === "clear") {
          for (const cell of step.cells)
            fx.push({ key: `${k}-${cell}`, cell, kind: "water" });
          if (step.fired.length) tick("heavy");
          else tick(step.combo > 1 ? "medium" : "light");
          const text = cheerOf(step);
          if (text) setCheer({ key: k, text, points: step.points });
        }
        if (step.type === "roots") {
          for (const cell of step.cells)
            fx.push({ key: `${k}-r${cell}`, cell, kind: "root" });
          tick("select");
        }
        if (step.type === "weeds") {
          fx.push({ key: `${k}-w`, cell: step.to, kind: "weed" });
          buzz("warning");
          setNote("A weed spread");
        }
        if (step.type === "shuffle")
          setNote("No moves left, so the flowers swap places");
        if (step.type === "shower") tick("light");
        if (fx.length) {
          setBursts((b) => [...b, ...fx]);
          setTimeout(
            () =>
              alive.current &&
              setBursts((b) => b.filter((x) => !fx.includes(x))),
            520,
          );
        }
        if (step.type === "swap" && step.back) {
          // Not a match: the two trade places and come straight back.
          const swapped = [...before.tiles];
          [swapped[step.a], swapped[step.b]] = [
            swapped[step.b]!,
            swapped[step.a]!,
          ];
          setView({ ...before, tiles: swapped });
          tick("select");
          await wait(170);
          setView(before);
          await wait(170);
          continue;
        }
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
    [report, spec, view],
  );

  const trySwap = useCallback(
    (a: number, b: number) => {
      if (busy || end) return;
      setSelected(null);
      const frames = swap(game.current, a, b, rng);
      if (frames.length) void play(frames);
    },
    [busy, end, play, rng],
  );

  const cellAt = useCallback(
    (x: number, y: number) => {
      const c = Math.floor(x / size);
      const r = Math.floor(y / size);
      if (c < 0 || r < 0 || c >= spec.cols || r >= spec.rows) return -1;
      const i = r * spec.cols + c;
      return game.current.tiles[i] ? i : -1;
    },
    [size, spec],
  );

  const tap = useCallback(
    (cell: number) => {
      if (busy || end || cell < 0) return;
      if (selected === null || selected === cell) {
        setSelected(selected === cell ? null : cell);
        tick("select");
        return;
      }
      const sc = selected % spec.cols;
      const sr = Math.floor(selected / spec.cols);
      const cc = cell % spec.cols;
      const cr = Math.floor(cell / spec.cols);
      if (Math.abs(sc - cc) + Math.abs(sr - cr) === 1) trySwap(selected, cell);
      else {
        setSelected(cell);
        tick("select");
      }
    },
    [busy, end, selected, spec.cols, trySwap],
  );

  const drag = useRef<{ cell: number; done: boolean }>({
    cell: -1,
    done: false,
  });
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .runOnJS(true)
        .minDistance(0)
        .onBegin((e) => {
          drag.current = { cell: cellAt(e.x, e.y), done: false };
        })
        .onUpdate((e) => {
          const d = drag.current;
          if (d.done || d.cell < 0) return;
          const reach = size * 0.38;
          if (
            Math.abs(e.translationX) < reach &&
            Math.abs(e.translationY) < reach
          )
            return;
          d.done = true;
          const horizontal =
            Math.abs(e.translationX) > Math.abs(e.translationY);
          const col = d.cell % spec.cols;
          const row = Math.floor(d.cell / spec.cols);
          const c2 = horizontal ? col + Math.sign(e.translationX) : col;
          const r2 = horizontal ? row : row + Math.sign(e.translationY);
          if (c2 < 0 || r2 < 0 || c2 >= spec.cols || r2 >= spec.rows) return;
          const other = r2 * spec.cols + c2;
          if (game.current.tiles[other]) trySwap(d.cell, other);
        })
        .onEnd(() => {
          const d = drag.current;
          if (!d.done) tap(d.cell);
        }),
    [cellAt, size, spec, tap, trySwap],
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

  const share = greenShare({
    cols: spec.cols,
    rows: spec.rows,
    tiles: view.tiles,
    soil: view.soil,
  });
  const lowMoves = view.movesLeft <= 3 && !end;
  const tileIds = new Set(view.tiles.flatMap((t) => (t ? [t.id] : [])));

  return (
    <View
      style={[
        styles.fill,
        styles.noSelect,
        {
          backgroundColor: L.lawn,
          paddingTop: insets.top + 6,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      <Lawn />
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
        <Moves left={view.movesLeft} low={lowMoves} />
      </View>
      <View
        style={styles.meter}
        accessibilityLabel={`${Math.round(share * 100)} percent of the bed is green`}
      >
        <View
          style={[styles.meterFill, { width: `${Math.round(share * 100)}%` }]}
        />
        <Text style={[styles.meterText, { fontFamily: L.fontBody }]}>
          {Math.round(share * 100)}% green
        </Text>
      </View>

      <View style={styles.stage}>
        <View style={[styles.fence, { padding: 6 }]}>
          <GestureDetector gesture={gesture}>
            <View
              style={{
                width: size * spec.cols,
                height: size * spec.rows,
                overflow: "hidden",
              }}
            >
              {view.soil.map((s, i) =>
                s === "none" ? null : (
                  <View
                    key={i}
                    style={{
                      position: "absolute",
                      left: (i % spec.cols) * size,
                      top: Math.floor(i / spec.cols) * size,
                    }}
                  >
                    <SoilArt soil={s} size={size} seed={i * 31} />
                  </View>
                ),
              )}
              {bursts.map((b) => (
                <BurstView key={b.key} burst={b} size={size} cols={spec.cols} />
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
                .filter((g) => !tileIds.has(g.tile.id))
                .map((g) => (
                  <GhostView
                    key={g.key}
                    ghost={g}
                    cols={spec.cols}
                    size={size}
                  />
                ))}
            </View>
          </GestureDetector>
        </View>
        {cheer ? (
          <Cheer key={cheer.key} text={cheer.text} points={cheer.points} />
        ) : null}
        {note ? (
          <Animated.View
            entering={FadeIn}
            exiting={FadeOut}
            style={styles.note}
          >
            <Text style={[styles.noteText, { fontFamily: L.fontBody }]}>
              {note}
            </Text>
          </Animated.View>
        ) : null}
      </View>

      <Text style={[styles.goal, { fontFamily: L.fontBody }]}>
        {goalOf(level, view.soil)}
      </Text>

      {end ? (
        <EndSheet
          end={end}
          level={level}
          score={game.current.score}
          left={view.soil.filter((s) => s === "dry" || s === "weed").length}
          onNext={() =>
            nav.replace({
              name: "level",
              id: ID,
              level: Math.min(level + 1, 40),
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

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Grass stripes behind everything, like a mown lawn. */
function Lawn() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: 14 }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            backgroundColor: i % 2 ? L.lawn : L.lawnDark,
            opacity: 0.55,
          }}
        />
      ))}
    </View>
  );
}

function Moves({ left, low }: { left: number; low: boolean }) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withSequence(withTiming(1.18, { duration: 90 }), withSpring(1));
  }, [left, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View
      style={[
        styles.moves,
        { backgroundColor: low ? "#f6d3c5" : "#ffffff" },
        style,
      ]}
      accessibilityLabel={`${left} moves left`}
    >
      <Text
        style={[
          styles.movesNum,
          { fontFamily: L.font, color: low ? "#b2381f" : L.ink },
        ]}
      >
        {left}
      </Text>
      <Text style={[styles.movesLabel, { fontFamily: L.fontBody }]}>moves</Text>
    </Animated.View>
  );
}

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
    wig.value = hinted
      ? withRepeat(
          withSequence(
            withTiming(-10, { duration: 110 }),
            withTiming(10, { duration: 220 }),
            withTiming(0, { duration: 110 }),
          ),
          3,
        )
      : withTiming(0, { duration: 80 });
  }, [hinted, wig]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: pop.value * (selected ? 1.14 : 1) },
      { rotate: `${wig.value}deg` },
    ],
  }));
  return (
    <Animated.View
      accessible
      accessibilityLabel={
        tile.power === "rain"
          ? "rain cloud"
          : `${FLOWER_NAMES[tile.kind]}${tile.power ? ` ${tile.power === "bee" ? "bee" : "sprinkler"}` : ""}`
      }
      style={[styles.tile, { width: size, height: size }, style]}
    >
      {selected ? (
        <View
          style={[
            styles.ring,
            { width: size - 2, height: size - 2, borderRadius: size / 2 },
          ]}
        />
      ) : null}
      <TileArt kind={tile.kind} power={tile.power} size={size * 0.88} />
    </Animated.View>
  );
});

/** A flower that was just cleared, shrinking and spinning away where it stood. */
function GhostView({
  ghost,
  cols,
  size,
}: {
  ghost: Ghost;
  cols: number;
  size: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 220, easing: Easing.in(Easing.quad) });
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value,
    transform: [
      { scale: 1 + t.value * 0.25 - t.value * t.value * 1.1 },
      { rotate: `${t.value * 50}deg` },
    ],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          left: (ghost.cell % cols) * size,
          top: Math.floor(ghost.cell / cols) * size,
        },
        style,
      ]}
    >
      <TileArt
        kind={ghost.tile.kind}
        power={ghost.tile.power}
        size={size * 0.88}
      />
    </Animated.View>
  );
}

/** Water soaking in, roots greening, or a weed creeping. */
function BurstView({
  burst,
  size,
  cols,
}: {
  burst: Burst;
  size: number;
  cols: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.quad) });
  }, [t]);
  const colour =
    burst.kind === "water"
      ? L.water
      : burst.kind === "root"
        ? "#e9f7a8"
        : "#2c4419";
  const style = useAnimatedStyle(() => ({
    opacity: 0.9 * (1 - t.value),
    transform: [{ scale: 0.3 + t.value * 1.1 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: (burst.cell % cols) * size,
          top: Math.floor(burst.cell / cols) * size,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: burst.kind === "water" ? 4 : 0,
          borderColor: colour,
          backgroundColor: burst.kind === "water" ? "transparent" : colour,
        },
        style,
      ]}
    />
  );
}

function Cheer({ text, points }: { text: string; points: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withSequence(
      withTiming(1, { duration: 200 }),
      withDelay(500, withTiming(2, { duration: 300 })),
    );
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value <= 1 ? t.value : 2 - t.value,
    transform: [
      { translateY: -t.value * 14 },
      { scale: 0.8 + Math.min(t.value, 1) * 0.2 },
    ],
  }));
  return (
    <Animated.View pointerEvents="none" style={[styles.cheer, style]}>
      <Text style={[styles.cheerText, { fontFamily: L.font }]}>{text}</Text>
      <Text style={[styles.cheerPoints, { fontFamily: L.font }]}>
        +{points}
      </Text>
    </Animated.View>
  );
}

function EndSheet({
  end,
  level,
  score,
  left,
  onNext,
  onAgain,
  onMap,
  onMore,
}: {
  end:
    | { won: true; stars: 1 | 2 | 3; award: RunAward }
    | { won: false; helped: boolean };
  level: number;
  score: number;
  left: number;
  onNext: () => void;
  onAgain: () => void;
  onMap: () => void;
  onMore: () => void;
}) {
  const kudos = playState().kudos;
  const badges = end.won
    ? (gameInfo(ID).badges ?? []).filter((b) =>
        end.award.badges.includes(badgeKey(b.id, ID)),
      )
    : [];
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.scrim}>
      <Animated.View
        entering={ZoomIn.springify().damping(14)}
        style={styles.sheet}
      >
        <Text style={[styles.sheetTitle, { fontFamily: L.font }]}>
          {end.won ? "The bed's in bloom!" : "Out of moves"}
        </Text>
        {end.won ? (
          <>
            <View style={styles.bigStars}>
              {[0, 1, 2].map((i) => (
                <Animated.View
                  key={i}
                  entering={ZoomIn.delay(250 + i * 220).springify()}
                >
                  <Star
                    lit={i < end.stars}
                    size={i === 1 ? 64 : 50}
                    ink={L.ink}
                  />
                </Animated.View>
              ))}
            </View>
            <Text style={[styles.sheetScore, { fontFamily: L.font }]}>
              {score.toLocaleString()}
            </Text>
            <View style={styles.award}>
              <KudosMark size={18} />
              <Text style={[styles.awardText, { fontFamily: L.font }]}>
                +{end.award.kudos} Kudos
              </Text>
            </View>
            {end.award.rankUp ? (
              <Text style={[styles.line, { fontFamily: L.fontBody }]}>
                You're now {end.award.rankUp.name}
              </Text>
            ) : null}
            {badges.map((b) => (
              <Text
                key={b.id}
                style={[styles.line, { fontFamily: L.fontBody }]}
              >
                New badge: {b.name}
              </Text>
            ))}
            <View style={styles.buttons}>
              {level < 40 ? (
                <PrintButton
                  onPress={onNext}
                  fill={L.green}
                  ink={L.ink}
                  label="Next level"
                >
                  <Text style={[styles.buttonText, { fontFamily: L.font }]}>
                    Next level
                  </Text>
                </PrintButton>
              ) : null}
              <PrintButton
                onPress={onMap}
                fill="#ffffff"
                ink={L.ink}
                label="Back to the map"
              >
                <Text style={[styles.buttonText, { fontFamily: L.font }]}>
                  Map
                </Text>
              </PrintButton>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.line, { fontFamily: L.fontBody }]}>
              {left === 1 ? "One patch is" : `${left} patches are`} still dry.
            </Text>
            <View style={styles.buttons}>
              {!end.helped ? (
                <PrintButton
                  onPress={onMore}
                  disabled={kudos < HELP_COST}
                  fill={L.green}
                  ink={L.ink}
                  label={`${EXTRA_MOVES} more moves for ${HELP_COST} Kudos`}
                >
                  <Text style={[styles.buttonText, { fontFamily: L.font }]}>
                    +{EXTRA_MOVES} moves
                  </Text>
                  <KudosMark size={16} />
                  <Text style={[styles.buttonText, { fontFamily: L.font }]}>
                    {HELP_COST}
                  </Text>
                </PrintButton>
              ) : null}
              <PrintButton
                onPress={onAgain}
                fill="#ffffff"
                ink={L.ink}
                label="Try again"
              >
                <Text style={[styles.buttonText, { fontFamily: L.font }]}>
                  Try again
                </Text>
              </PrintButton>
              <PrintButton
                onPress={onMap}
                fill="#ffffff"
                ink={L.ink}
                label="Back to the map"
              >
                <Text style={[styles.buttonText, { fontFamily: L.font }]}>
                  Map
                </Text>
              </PrintButton>
            </View>
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Dragging flowers with a mouse shouldn't select the text around them.
  noSelect: Platform.OS === "web" ? ({ userSelect: "none" } as object) : {},
  hud: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  hudMid: { alignItems: "center" },
  level: { fontSize: 15, color: L.ink, opacity: 0.75 },
  score: { fontSize: 28, lineHeight: 32, color: L.ink },
  moves: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: L.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  movesNum: { fontSize: 26, lineHeight: 28 },
  movesLabel: { fontSize: 11, lineHeight: 12, color: L.ink },
  meter: {
    marginTop: 10,
    marginHorizontal: 18,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: L.ink,
    backgroundColor: L.dry,
    overflow: "hidden",
    justifyContent: "center",
  },
  meterFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: L.green,
  },
  meterText: { textAlign: "center", fontSize: 13, color: L.ink },
  stage: { flex: 1, alignItems: "center", justifyContent: "center" },
  goal: {
    textAlign: "center",
    fontSize: 15,
    lineHeight: 20,
    color: L.ink,
    paddingHorizontal: 28,
    minHeight: 40,
  },
  fence: {
    borderRadius: 14,
    borderWidth: 4,
    borderColor: L.fenceDark,
    backgroundColor: L.fence,
  },
  tile: {
    position: "absolute",
    left: 0,
    top: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    borderWidth: 3,
    borderColor: "#ffffff",
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  cheer: { position: "absolute", top: "38%", alignItems: "center" },
  cheerText: {
    fontSize: 40,
    color: "#ffffff",
    textShadowColor: L.ink,
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0,
  },
  cheerPoints: { fontSize: 22, color: L.ink },
  note: {
    position: "absolute",
    bottom: 4,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  noteText: { fontSize: 15, color: L.ink },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(40,30,20,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  sheet: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: L.sky,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: L.ink,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },
  sheetTitle: {
    fontSize: 28,
    lineHeight: 32,
    color: L.ink,
    textAlign: "center",
  },
  bigStars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    height: 70,
  },
  sheetScore: { fontSize: 34, color: L.ink },
  award: { flexDirection: "row", alignItems: "center", gap: 6 },
  awardText: { fontSize: 18, color: L.ink },
  line: { fontSize: 16, color: L.ink, textAlign: "center" },
  buttons: { alignSelf: "stretch", gap: 10, marginTop: 8 },
  buttonText: { fontSize: 20, color: L.ink, paddingVertical: 10 },
});

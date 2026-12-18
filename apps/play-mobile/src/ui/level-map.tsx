import { useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { nav } from "../nav";
import { levelStars, unlockedLevel, usePlayState } from "../store";
import { Icon, IconButton, KudosMark, Stars, tick } from "./index";

/** How a game dresses its map. Every native game shares the layout and the rules. */
export interface MapLook {
  /** The ground behind the path. */
  ground: string;
  /** The path itself and its darker edge. */
  path: string;
  pathEdge: string;
  /** A finished level's disc, the next one's, and a locked one's. */
  done: string;
  next: string;
  locked: string;
  ink: string;
  /** The game's display face, for the level numbers. */
  font: string;
  /** A plainer face for the title, where the display face is too heavy for words. */
  titleFont?: string;
  /** Scenery beside the path, drawn on the map's own grid; `i` is the level beside it. */
  decor?: (i: number, side: -1 | 1) => ReactNode;
}

const STEP = 104;
const NODE = 62;

/**
 * The level map: a winding path climbing up the screen, level 1 at the bottom, one disc per
 * level with its stars, the next unplayed level pulsing. Opens scrolled to the level you're on.
 */
export function LevelMap({
  gameId,
  title,
  count,
  look,
}: {
  gameId: string;
  title: string;
  count: number;
  look: MapLook;
}) {
  usePlayState();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const open = Math.min(count, unlockedLevel(gameId));
  const height = count * STEP + 160;
  const amp = Math.min(110, width * 0.26);
  const spots = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: width / 2 + Math.sin(i * 0.95) * amp,
        y: height - 110 - i * STEP,
      })),
    [count, width, amp, height],
  );
  const d = useMemo(() => {
    let out = `M ${spots[0]!.x} ${spots[0]!.y + 60}`;
    out += ` L ${spots[0]!.x} ${spots[0]!.y}`;
    for (let i = 1; i < spots.length; i++) {
      const a = spots[i - 1]!;
      const b = spots[i]!;
      const midY = (a.y + b.y) / 2;
      out += ` C ${a.x} ${midY} ${b.x} ${midY} ${b.x} ${b.y}`;
    }
    return out;
  }, [spots]);
  let stars = 0;
  for (let i = 1; i <= count; i++) stars += levelStars(gameId, i);

  useEffect(() => {
    const target = spots[open - 1]!.y - 420;
    const t = setTimeout(
      () =>
        scroll.current?.scrollTo({ y: Math.max(0, target), animated: false }),
      0,
    );
    return () => clearTimeout(t);
  }, [open, spots]);

  return (
    <View style={[styles.fill, { backgroundColor: look.ground }]}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ height }}
        showsVerticalScrollIndicator={false}
      >
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Path
            d={d}
            stroke={look.pathEdge}
            strokeWidth={34}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d={d}
            stroke={look.path}
            strokeWidth={26}
            fill="none"
            strokeLinecap="round"
          />
          <Path
            d={d}
            stroke={look.pathEdge}
            strokeWidth={3}
            strokeDasharray="2 14"
            fill="none"
            strokeLinecap="round"
            opacity={0.5}
          />
        </Svg>
        {look.decor
          ? spots.map((s, i) => {
              const side = Math.sin(i * 0.95) > 0 ? -1 : 1;
              return (
                <View
                  key={`d${i}`}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: s.x + side * (amp * 0.9 + 30) - 30,
                    top: s.y - 30,
                    width: 60,
                    height: 60,
                  }}
                >
                  {look.decor!(i + 1, side)}
                </View>
              );
            })
          : null}
        {spots.map((s, i) => (
          <Node
            key={i}
            level={i + 1}
            x={s.x}
            y={s.y}
            stars={levelStars(gameId, i + 1)}
            state={i + 1 < open ? "done" : i + 1 === open ? "next" : "locked"}
            look={look}
            onPress={() =>
              nav.push({ name: "level", id: gameId, level: i + 1 })
            }
          />
        ))}
      </ScrollView>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <IconButton
          name="back"
          label="Back to games"
          onPress={() => nav.back()}
          tint="rgba(255,255,255,0.85)"
          color={look.ink}
        />
        <View style={[styles.title, { borderColor: look.ink }]}>
          <Text
            style={{
              fontFamily: look.titleFont ?? look.font,
              fontSize: 22,
              color: look.ink,
            }}
          >
            {title}
          </Text>
        </View>
        <View style={[styles.count, { borderColor: look.ink }]}>
          <Stars count={1} size={16} />
          <Text
            style={{ fontFamily: look.font, fontSize: 16, color: look.ink }}
          >
            {stars}/{count * 3}
          </Text>
        </View>
      </View>
    </View>
  );
}

function Node({
  level,
  x,
  y,
  stars,
  state,
  look,
  onPress,
}: {
  level: number;
  x: number;
  y: number;
  stars: number;
  state: "done" | "next" | "locked";
  look: MapLook;
  onPress: () => void;
}) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (state !== "next") return;
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 620, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
  }, [state, pulse]);
  const ring = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));
  const fill =
    state === "done" ? look.done : state === "next" ? look.next : look.locked;
  return (
    <View
      style={{
        position: "absolute",
        left: x - NODE / 2,
        top: y - NODE / 2,
        width: NODE,
        alignItems: "center",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          state === "locked"
            ? `Level ${level}, locked`
            : `Level ${level}, ${stars} stars`
        }
        disabled={state === "locked"}
        onPressIn={() => tick("light")}
        onPress={onPress}
      >
        {({ pressed }) => (
          <Animated.View style={state === "next" ? ring : undefined}>
            <View style={{ paddingBottom: 5 }}>
              <View
                style={[
                  styles.disc,
                  styles.shadow,
                  { backgroundColor: look.ink },
                ]}
              />
              <View
                style={[
                  styles.disc,
                  {
                    backgroundColor: fill,
                    borderColor: look.ink,
                    transform: [{ translateY: pressed ? 4 : 0 }],
                  },
                ]}
              >
                {state === "locked" ? (
                  <Icon name="lock" size={22} color={look.ink} />
                ) : (
                  <Text
                    style={{
                      fontFamily: look.font,
                      fontSize: 24,
                      color: look.ink,
                    }}
                  >
                    {level}
                  </Text>
                )}
              </View>
            </View>
          </Animated.View>
        )}
      </Pressable>
      {state === "done" ? (
        <View style={styles.stars}>
          <Stars count={stars} size={15} ink={look.ink} />
        </View>
      ) : null}
    </View>
  );
}

/** A small Kudos count for a game's top bar. */
export function KudosCount({
  kudos,
  ink,
  font,
}: {
  kudos: number;
  ink: string;
  font: string;
}) {
  return (
    <View style={[styles.count, { borderColor: ink }]}>
      <KudosMark size={16} />
      <Text style={{ fontFamily: font, fontSize: 16, color: ink }}>
        {kudos}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
  },
  title: {
    backgroundColor: "rgba(255,255,255,0.9)",
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  count: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 10,
    height: 34,
  },
  disc: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  shadow: { position: "absolute", top: 5, left: 0 },
  stars: {
    marginTop: 2,
    backgroundColor: "rgba(255,255,255,0.85)",
    borderRadius: 999,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
});

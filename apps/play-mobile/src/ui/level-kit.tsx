import { badgeKey, gameInfo, type RunAward } from "@skaddosh/play-core";
import { useEffect, type ReactNode } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { HELP_COST, playState } from "../store";
import { KudosMark, PrintButton, Star } from "./index";

/**
 * The parts every tile game's level shares on the phone: the moves counter, the cheer that
 * floats up, a tile shrinking away, the note under the board, and the sheet at the end. Each
 * game passes its own colours and fonts.
 */
export interface LevelLook {
  ink: string;
  font: string;
  fontBody: string;
  /** The end sheet's paper, and the main button's fill and text. */
  paper: string;
  go: string;
  goInk: string;
}

export type LevelEnd =
  | { won: true; stars: 1 | 2 | 3; award: RunAward }
  | { won: false; helped: boolean };

export const EXTRA_MOVES = 5;

export function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Dragging or pressing tiles with a mouse shouldn't select the text around them. */
export const noSelect =
  Platform.OS === "web" ? ({ userSelect: "none" } as object) : {};

export function Moves({
  left,
  low,
  look,
}: {
  left: number;
  low: boolean;
  look: LevelLook;
}) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withSequence(withTiming(1.18, { duration: 90 }), withSpring(1));
  }, [left, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View
      style={[
        styles.moves,
        {
          borderColor: look.ink,
          backgroundColor: low ? "#f6d3c5" : "#ffffff",
        },
        style,
      ]}
      accessibilityLabel={`${left} moves left`}
    >
      <Text
        style={[
          styles.movesNum,
          { fontFamily: look.font, color: low ? "#b2381f" : look.ink },
        ]}
      >
        {left}
      </Text>
      <Text
        style={[
          styles.movesLabel,
          { fontFamily: look.fontBody, color: look.ink },
        ]}
      >
        moves
      </Text>
    </Animated.View>
  );
}

/** A tile that just went, shrinking and spinning away where it stood. */
export function Ghost({
  cell,
  cols,
  size,
  children,
}: {
  cell: number;
  cols: number;
  size: number;
  children: ReactNode;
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
          left: (cell % cols) * size,
          top: Math.floor(cell / cols) * size,
        },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** A ring or splash spreading from a slot. */
export function Burst({
  cell,
  cols,
  size,
  colour,
  ring,
}: {
  cell: number;
  cols: number;
  size: number;
  colour: string;
  ring: boolean;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.quad) });
  }, [t]);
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
          left: (cell % cols) * size,
          top: Math.floor(cell / cols) * size,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring ? 4 : 0,
          borderColor: colour,
          backgroundColor: ring ? "transparent" : colour,
        },
        style,
      ]}
    />
  );
}

export function Cheer({
  text,
  points,
  look,
}: {
  text: string;
  points: number;
  look: LevelLook;
}) {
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
      <Text
        style={[
          styles.cheerText,
          { fontFamily: look.font, textShadowColor: look.ink },
        ]}
      >
        {text}
      </Text>
      <Text
        style={[styles.cheerPoints, { fontFamily: look.font, color: look.ink }]}
      >
        +{points}
      </Text>
    </Animated.View>
  );
}

/** A short line over the bottom of the board, like "A weed spread". */
export function Note({ text, look }: { text: string; look: LevelLook }) {
  return (
    <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.note}>
      <Text
        style={[
          styles.noteText,
          { fontFamily: look.fontBody, color: look.ink },
        ]}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

export function EndSheet({
  gameId,
  look,
  end,
  wonTitle,
  lostLine,
  score,
  last,
  onNext,
  onAgain,
  onMap,
  onMore,
}: {
  gameId: string;
  look: LevelLook;
  end: LevelEnd;
  wonTitle: string;
  /** What a lost level still needed, in a sentence. */
  lostLine: string;
  score: number;
  /** Whether this was the last level, so there's no next one. */
  last: boolean;
  onNext: () => void;
  onAgain: () => void;
  onMap: () => void;
  onMore: () => void;
}) {
  const kudos = playState().kudos;
  const badges = end.won
    ? (gameInfo(gameId).badges ?? []).filter((b) =>
        end.award.badges.includes(badgeKey(b.id, gameId)),
      )
    : [];
  const font = { fontFamily: look.font, color: look.ink };
  const body = { fontFamily: look.fontBody, color: look.ink };
  const label = (text: string, primary = false) => (
    <Text style={[styles.buttonText, font, primary && { color: look.goInk }]}>
      {text}
    </Text>
  );
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.scrim}>
      <Animated.View
        entering={ZoomIn.springify().damping(14)}
        style={[
          styles.sheet,
          { backgroundColor: look.paper, borderColor: look.ink },
        ]}
      >
        <Text style={[styles.sheetTitle, font]}>
          {end.won ? wonTitle : "Out of moves"}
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
                    ink={look.ink}
                  />
                </Animated.View>
              ))}
            </View>
            <Text style={[styles.sheetScore, font]}>
              {score.toLocaleString()}
            </Text>
            <View style={styles.award}>
              <KudosMark size={18} />
              <Text style={[styles.awardText, font]}>
                +{end.award.kudos} Kudos
              </Text>
            </View>
            {end.award.rankUp ? (
              <Text style={[styles.line, body]}>
                You're now {end.award.rankUp.name}
              </Text>
            ) : null}
            {badges.map((b) => (
              <Text key={b.id} style={[styles.line, body]}>
                New badge: {b.name}
              </Text>
            ))}
            <View style={styles.buttons}>
              {!last ? (
                <PrintButton
                  onPress={onNext}
                  fill={look.go}
                  ink={look.ink}
                  label="Next level"
                >
                  {label("Next level", true)}
                </PrintButton>
              ) : null}
              <PrintButton
                onPress={onMap}
                fill="#ffffff"
                ink={look.ink}
                label="Back to the map"
              >
                {label("Map")}
              </PrintButton>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.line, body]}>{lostLine}</Text>
            <View style={styles.buttons}>
              {!end.helped ? (
                <PrintButton
                  onPress={onMore}
                  disabled={kudos < HELP_COST}
                  fill={look.go}
                  ink={look.ink}
                  label={`${EXTRA_MOVES} more moves for ${HELP_COST} Kudos`}
                >
                  {label(`+${EXTRA_MOVES} moves`, true)}
                  <KudosMark size={16} />
                  {label(String(HELP_COST), true)}
                </PrintButton>
              ) : null}
              <PrintButton
                onPress={onAgain}
                fill="#ffffff"
                ink={look.ink}
                label="Try again"
              >
                {label("Try again")}
              </PrintButton>
              <PrintButton
                onPress={onMap}
                fill="#ffffff"
                ink={look.ink}
                label="Back to the map"
              >
                {label("Map")}
              </PrintButton>
            </View>
          </>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  moves: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  movesNum: { fontSize: 26, lineHeight: 28 },
  movesLabel: { fontSize: 11, lineHeight: 12 },
  tile: {
    position: "absolute",
    left: 0,
    top: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  cheer: { position: "absolute", top: "38%", alignItems: "center" },
  cheerText: {
    fontSize: 40,
    color: "#ffffff",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 0,
  },
  cheerPoints: { fontSize: 22 },
  note: {
    position: "absolute",
    bottom: 4,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  noteText: { fontSize: 15 },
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
    borderRadius: 24,
    borderWidth: 3,
    padding: 22,
    alignItems: "center",
    gap: 10,
  },
  sheetTitle: { fontSize: 28, lineHeight: 32, textAlign: "center" },
  bigStars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    height: 70,
  },
  sheetScore: { fontSize: 34 },
  award: { flexDirection: "row", alignItems: "center", gap: 6 },
  awardText: { fontSize: 18 },
  line: { fontSize: 16, textAlign: "center" },
  buttons: { alignSelf: "stretch", gap: 10, marginTop: 8 },
  buttonText: { fontSize: 20, paddingVertical: 10 },
});

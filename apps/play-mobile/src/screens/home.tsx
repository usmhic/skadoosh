import {
  byRecent,
  CATALOGUE,
  platformsOf,
  rankOf,
  totalStars,
  type GameInfo,
} from "@skaddosh/play-core";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NATIVE_GAMES } from "../games";
import { nav } from "../nav";
import { serverUrl, usePlayer } from "../player";
import { openGame, unlockedLevel, usePlayState } from "../store";
import { font, radius, space, useTheme } from "../theme";
import { Chip, KudosMark, Star, T, tick } from "../ui";

const onPhone = (g: GameInfo) =>
  platformsOf(g).some((p) => p === "ios" || p === "android");

/** True for plates dark enough to want light lettering. */
function darkPlate(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 120;
}

/**
 * The home screen: the games made for phones up top as big cards, then every other game that
 * plays in the app, most recently opened first. The header carries Kudos and the rank.
 */
export function Home() {
  const state = usePlayState();
  const { guest } = usePlayer();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const rank = rankOf(state);
  const live = CATALOGUE.filter((g) => g.status === "live" && onPhone(g));
  const native = live.filter((g) => NATIVE_GAMES[g.id]);
  // Web games need the server; without one the app shows only what plays offline.
  const others = serverUrl()
    ? byRecent(
        live.filter((g) => !NATIVE_GAMES[g.id]),
        state,
      )
    : [];
  const column = (Math.min(width, 640) - space[4] * 2 - space[3]) / 2;

  const openNative = (id: string) => {
    openGame(id);
    nav.push({ name: "game", id });
  };
  const openWeb = (id: string) => {
    openGame(id);
    nav.push({ name: "web", id });
  };

  return (
    <View style={[styles.fill, { backgroundColor: c.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, borderColor: c.border },
        ]}
      >
        <View style={styles.brand}>
          <Image
            source={require("../../assets/mark.png")}
            style={styles.mark}
            accessibilityIgnoresInvertColors
          />
          <T display variant="title">
            skadoosh
          </T>
        </View>
        <View style={styles.chips}>
          <Chip
            label={`${state.kudos} Kudos`}
            onPress={() => nav.push({ name: "you" })}
          >
            <KudosMark size={18} />
            <T bold variant="small">
              {state.kudos}
            </T>
          </Chip>
          <Chip
            label={`${rank.rank.name}, your rank`}
            onPress={() => nav.push({ name: "you" })}
          >
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: rank.rank.colour,
                  borderColor: c.foreground,
                },
              ]}
            />
            <T bold variant="small">
              {rank.rank.name}
            </T>
          </Chip>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: insets.bottom + 32 },
        ]}
      >
        <T variant="lead" color={c.mutedForeground}>
          {guest
            ? `Hi ${guest.name.split(" ")[0]}, what are we playing?`
            : "What are we playing?"}
        </T>

        <View style={styles.section}>
          <T display variant="title">
            Made for your phone
          </T>
          {native.map((g) => {
            const game = NATIVE_GAMES[g.id]!;
            const level = Math.min(game.levels, unlockedLevel(g.id));
            const stars = totalStars(state, g.id);
            return (
              <Pressable
                key={g.id}
                accessibilityRole="button"
                accessibilityLabel={`${g.name}. ${g.tagline}`}
                onPressIn={() => tick("light")}
                onPress={() => openNative(g.id)}
              >
                {({ pressed }) => (
                  <View style={{ paddingBottom: 4 }}>
                    <View
                      style={[
                        styles.cardShadow,
                        { backgroundColor: c.foreground },
                      ]}
                    />
                    <View
                      style={[
                        styles.card,
                        {
                          borderColor: c.foreground,
                          backgroundColor: c.card,
                          transform: [{ translateY: pressed ? 3 : 0 }],
                        },
                      ]}
                    >
                      <View
                        style={[styles.cover, { backgroundColor: game.plate }]}
                      >
                        <game.Cover
                          width={Math.min(width, 640) - space[4] * 2 - 4}
                          height={150}
                        />
                      </View>
                      <View style={styles.cardText}>
                        <View style={styles.cardRow}>
                          <T display variant="title">
                            {g.name}
                          </T>
                          <View style={styles.cardStats}>
                            <Star size={16} />
                            <T bold variant="small">
                              {stars}
                            </T>
                            <T variant="small" color={c.mutedForeground}>
                              · Level {level}
                            </T>
                          </View>
                        </View>
                        <T variant="small" color={c.mutedForeground}>
                          {g.tagline}
                        </T>
                      </View>
                    </View>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {others.length ? (
          <View style={styles.section}>
            <T display variant="title">
              More games
            </T>
            <View style={styles.grid}>
              {others.map((g) => {
                const plate = g.plate ?? c.muted;
                const light = darkPlate(plate);
                const ink = light ? "#f6efe4" : "#2a211b";
                const best = state.games[g.id]?.best?.score ?? 0;
                return (
                  <Pressable
                    key={g.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${g.name}. ${g.tagline}`}
                    onPressIn={() => tick("light")}
                    onPress={() => openWeb(g.id)}
                    style={({ pressed }) => [
                      styles.tile,
                      {
                        width: column,
                        backgroundColor: plate,
                        borderColor: c.foreground,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.tileName, { color: ink }]}
                      numberOfLines={2}
                    >
                      {g.name}
                    </Text>
                    <Text style={[styles.tileMeta, { color: ink }]}>
                      {best ? `Best ${best.toLocaleString()}` : g.minutes}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space[4],
    paddingBottom: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  mark: { width: 30, height: 30 },
  chips: { flexDirection: "row", gap: 8 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  body: {
    padding: space[4],
    gap: space[5],
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  section: { gap: space[3] },
  cardShadow: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 4,
    bottom: 0,
    borderRadius: radius.xl,
  },
  card: { borderWidth: 2, borderRadius: radius.xl, overflow: "hidden" },
  cover: { height: 150, overflow: "hidden" },
  cardText: { padding: space[3], gap: 2 },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardStats: { flexDirection: "row", alignItems: "center", gap: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space[3] },
  tile: {
    height: 116,
    borderRadius: radius.lg,
    borderWidth: 2,
    padding: space[3],
    justifyContent: "space-between",
  },
  tileName: { fontFamily: font.display, fontSize: 21, lineHeight: 24 },
  tileMeta: { fontFamily: font.sansMedium, fontSize: 13, opacity: 0.85 },
});

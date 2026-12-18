import { rankOf, totalStars } from "@skaddosh/play-core";
import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Provider } from "../bridge";
import { nav } from "../nav";
import {
  countryName,
  fetchBoard,
  flag,
  pullProgress,
  rename,
  serverUrl,
  signIn,
  signOut,
  startOver,
  usePlayer,
  type BoardRow,
} from "../player";
import { playState, replaceState, usePlayState } from "../store";
import { font, radius, space, type, useTheme } from "../theme";
import { CountryPicker } from "./welcome";
import { IconButton, KudosMark, PrintButton, Star, T } from "../ui";

/** You: rank, stars and Kudos, the world leaderboard, and who you're signed in as. */
export function You() {
  const state = usePlayState();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { guest, account, providers } = usePlayer();
  const info = rankOf(state);
  const stars = totalStars(state);
  const online = !!serverUrl();

  return (
    <View style={[styles.fill, { backgroundColor: c.background }]}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <IconButton name="back" label="Back" onPress={() => nav.back()} />
        <T display variant="title">
          You
        </T>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: insets.bottom + 40 },
        ]}
      >
        <View
          style={[
            styles.card,
            { borderColor: c.foreground, backgroundColor: c.card },
          ]}
        >
          <View style={styles.rankRow}>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: info.rank.colour,
                  borderColor: c.foreground,
                },
              ]}
            />
            <View style={styles.grow}>
              <T variant="caption" color={c.mutedForeground}>
                Rank {info.level}
              </T>
              <T display variant="headline">
                {info.rank.name}
              </T>
            </View>
          </View>
          {info.next ? (
            <View style={{ gap: 6 }}>
              <View style={[styles.bar, { backgroundColor: c.muted }]}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.round(info.progress * 100)}%`,
                      backgroundColor: c.primary,
                    },
                  ]}
                />
              </View>
              <T variant="small" color={c.mutedForeground}>
                {info.missing.points > 0 ? `${info.missing.points} points` : ""}
                {info.missing.points > 0 && info.missing.stars ? " and " : ""}
                {info.missing.stars
                  ? `${info.missing.stars.count} ${info.missing.stars.type} stars`
                  : ""}{" "}
                to {info.next.name}
              </T>
            </View>
          ) : (
            <T variant="small" color={c.mutedForeground}>
              The top of the ladder.
            </T>
          )}
          <View style={styles.stats}>
            <Stat label="Points" value={info.points.toLocaleString()} />
            <Stat
              label="Stars"
              value={String(stars)}
              icon={<Star size={18} />}
            />
            <Stat
              label="Kudos"
              value={String(state.kudos)}
              icon={<KudosMark size={18} />}
            />
          </View>
        </View>

        {online ? <Board /> : null}

        {guest ? <Profile name={guest.name} country={guest.country} /> : null}

        {online ? (
          <View style={styles.section}>
            {account ? (
              <>
                <T variant="small" color={c.mutedForeground} center>
                  Signed in{account.email ? ` as ${account.email}` : ""}. Your
                  progress follows you.
                </T>
                <PrintButton label="Sign out" onPress={() => void signOut()}>
                  <T bold style={styles.pad}>
                    Sign out
                  </T>
                </PrintButton>
              </>
            ) : (
              providers.map((p) => <SignIn key={p} provider={p} />)
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => confirmStartOver()}
              style={styles.link}
            >
              <T variant="small" color={c.destructive} center>
                {account
                  ? "Delete my account and start over"
                  : "Start over as someone new"}
              </T>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.stat}>
      <View style={styles.statValue}>
        {icon}
        <T display variant="title">
          {value}
        </T>
      </View>
      <T variant="caption" color={c.mutedForeground}>
        {label}
      </T>
    </View>
  );
}

function SignIn({ provider }: { provider: Provider }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const label = `Sign in with ${provider === "google" ? "Google" : "Apple"}`;
  return (
    <>
      <PrintButton
        label={label}
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          setFailed(false);
          const ok = await signIn(provider);
          if (ok) {
            // A returning player's progress from another device wins over this phone's.
            const saved = await pullProgress().catch(() => null);
            if (
              saved &&
              (saved.ledger?.length ?? 0) > playState().ledger.length
            )
              replaceState(saved);
            else replaceState(playState(), true);
          }
          setFailed(!ok);
          setBusy(false);
        }}
      >
        <T bold style={styles.pad}>
          {busy ? "Opening…" : label}
        </T>
      </PrintButton>
      {failed ? (
        <T variant="small" center>
          Sign-in didn't finish. Try again when you're ready.
        </T>
      ) : null}
    </>
  );
}

function confirmStartOver() {
  const go = () => {
    void startOver()
      .then(() => nav.home())
      .catch((e: Error) => {
        if (Platform.OS === "web") window.alert(e.message);
        else Alert.alert("Couldn't start over", e.message);
      });
  };
  const text =
    "Your name leaves the leaderboard. Stars and Kudos on this phone stay.";
  if (Platform.OS === "web") {
    if (window.confirm(text)) go();
    return;
  }
  Alert.alert("Start over?", text, [
    { text: "Cancel", style: "cancel" },
    { text: "Start over", style: "destructive", onPress: go },
  ]);
}

function Profile({ name, country }: { name: string; country: string }) {
  const { c } = useTheme();
  const [draft, setDraft] = useState(name);
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => setDraft(name), [name]);
  const save = (next: string, code: string) => {
    const clean = next.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!clean || (clean === name && code === country)) return;
    rename(clean, code).then(
      () => setProblem(null),
      (e: Error) => setProblem(e.message),
    );
  };
  return (
    <View style={styles.section}>
      <T display variant="title">
        On the leaderboard
      </T>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onEndEditing={() => save(draft, country)}
        maxLength={24}
        autoCorrect={false}
        accessibilityLabel="Your name"
        style={[
          styles.input,
          {
            borderColor: c.foreground,
            color: c.foreground,
            backgroundColor: c.card,
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Country: ${countryName(country)}. Change`}
        onPress={() => setPicking(true)}
        style={[
          styles.input,
          styles.country,
          { borderColor: c.foreground, backgroundColor: c.card },
        ]}
      >
        <T variant="lead">{flag(country)}</T>
        <T style={styles.grow}>{countryName(country)}</T>
        <T variant="small" color={c.mutedForeground}>
          Change
        </T>
      </Pressable>
      {problem ? (
        <T variant="small" color={c.destructive}>
          {problem}
        </T>
      ) : null}
      <CountryPicker
        open={picking}
        current={country}
        onClose={() => setPicking(false)}
        onPick={(code) => {
          setPicking(false);
          save(draft, code);
        }}
      />
    </View>
  );
}

/** The world leaderboard for all games, by rank points, with a switch for your country. */
function Board() {
  const { c } = useTheme();
  const { guest } = usePlayer();
  const [scope, setScope] = useState<"all" | "country">("all");
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [me, setMe] = useState<BoardRow | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const country = guest?.country ?? "US";
  useEffect(() => {
    let live = true;
    setRows(null);
    fetchBoard({
      game: "all",
      country: scope === "all" ? "all" : country,
      range: "all",
    }).then(
      (b) => {
        if (!live) return;
        setRows(b.rows.slice(0, 10));
        setMe(b.me);
        setProblem(null);
      },
      (e: Error) => live && setProblem(e.message),
    );
    return () => {
      live = false;
    };
  }, [scope, country]);
  const shown = rows ?? [];
  const extra = me && !shown.some((r) => r.me) ? me : null;
  return (
    <View style={styles.section}>
      <View style={styles.boardTop}>
        <T display variant="title">
          Leaderboard
        </T>
        <View style={[styles.toggle, { backgroundColor: c.muted }]}>
          {(["all", "country"] as const).map((s) => (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityState={{ selected: scope === s }}
              onPress={() => setScope(s)}
              style={[
                styles.toggleItem,
                scope === s && { backgroundColor: c.card },
              ]}
            >
              <T variant="small" bold={scope === s}>
                {s === "all" ? "World" : flag(country)}
              </T>
            </Pressable>
          ))}
        </View>
      </View>
      <View
        style={[
          styles.card,
          {
            borderColor: c.border,
            backgroundColor: c.card,
            gap: 0,
            padding: 0,
          },
        ]}
      >
        {problem ? (
          <T
            variant="small"
            center
            style={{ padding: space[4] }}
            color={c.mutedForeground}
          >
            {problem}
          </T>
        ) : !rows ? (
          <T
            variant="small"
            center
            style={{ padding: space[4] }}
            color={c.mutedForeground}
          >
            Loading…
          </T>
        ) : !shown.length ? (
          <T
            variant="small"
            center
            style={{ padding: space[4] }}
            color={c.mutedForeground}
          >
            Nobody here yet. Play a level to be first.
          </T>
        ) : (
          [...shown, ...(extra ? [extra] : [])].map((r, i) => (
            <View
              key={`${r.place}-${i}`}
              style={[
                styles.boardRow,
                {
                  borderTopColor: c.border,
                  borderTopWidth: i ? StyleSheet.hairlineWidth : 0,
                },
                r.me && { backgroundColor: c.hotSoft },
              ]}
            >
              <T bold style={styles.place}>
                {r.place}
              </T>
              <T>{flag(r.country)}</T>
              <T style={styles.grow} numberOfLines={1} bold={r.me}>
                {r.name}
              </T>
              <T display bold={false}>
                {r.value.toLocaleString()}
              </T>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space[4],
    paddingBottom: space[2],
  },
  body: {
    padding: space[4],
    gap: space[6],
    maxWidth: 640,
    width: "100%",
    alignSelf: "center",
  },
  card: {
    borderWidth: 2,
    borderRadius: radius.xl,
    padding: space[4],
    gap: space[3],
  },
  rankRow: { flexDirection: "row", alignItems: "center", gap: space[3] },
  badge: { width: 48, height: 48, borderRadius: 24, borderWidth: 2 },
  grow: { flex: 1 },
  bar: { height: 10, borderRadius: 5, overflow: "hidden" },
  barFill: { height: 10, borderRadius: 5 },
  stats: { flexDirection: "row", justifyContent: "space-between" },
  stat: { alignItems: "center", flex: 1 },
  statValue: { flexDirection: "row", alignItems: "center", gap: 4 },
  section: { gap: space[3] },
  pad: { paddingVertical: 14 },
  link: { paddingVertical: space[2] },
  input: {
    height: 52,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    fontFamily: font.sansMedium,
    fontSize: type.lead.size,
  },
  country: { flexDirection: "row", alignItems: "center", gap: space[2] },
  boardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggle: { flexDirection: "row", borderRadius: radius.pill, padding: 3 },
  toggleItem: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  boardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  place: { width: 28 },
});

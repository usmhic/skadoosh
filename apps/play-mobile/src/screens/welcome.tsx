import { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Provider } from "../bridge";
import {
  COUNTRY_CODES,
  countryName,
  flag,
  guessCountry,
  signIn,
  suggestName,
  usePlayer,
  welcome,
} from "../player";
import { font, radius, space, type, useTheme } from "../theme";
import { IconButton, PrintButton, T, tick } from "../ui";

/** The first launch: pick a name and a country to show on the leaderboard, or sign in. */
export function Welcome() {
  const { c } = useTheme();
  const { providers } = usePlayer();
  const [name, setName] = useState(suggestName);
  const [country, setCountry] = useState(guessCountry);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<Provider | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const clean = name.trim().replace(/\s+/g, " ").slice(0, 24);

  const go = async (provider: Provider) => {
    setBusy(provider);
    setProblem(null);
    // Sign-in starts from a guest, so their name and country come along.
    welcome(clean || suggestName(), country);
    const ok = await signIn(provider);
    setBusy(null);
    if (!ok)
      setProblem("Sign-in didn't finish. You're playing as a guest for now.");
  };

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.body}
      >
        <View style={styles.top}>
          <Image
            source={require("../../assets/mark.png")}
            style={styles.mark}
            accessibilityIgnoresInvertColors
          />
          <T display variant="hero" center>
            skadoosh
          </T>
          <T variant="lead" center color={c.mutedForeground}>
            Small games, big streaks. Pick a name for the leaderboard.
          </T>
        </View>

        <View style={styles.form}>
          <T bold variant="small" color={c.mutedForeground}>
            Your name
          </T>
          <View style={styles.row}>
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={24}
              autoCorrect={false}
              accessibilityLabel="Your name"
              style={[
                styles.input,
                styles.name,
                {
                  borderColor: c.foreground,
                  color: c.foreground,
                  backgroundColor: c.card,
                },
              ]}
            />
            <IconButton
              name="replay"
              label="Another name"
              onPress={() => setName(suggestName())}
            />
          </View>
          <T bold variant="small" color={c.mutedForeground}>
            Where you play from
          </T>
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
        </View>

        <View style={styles.actions}>
          <PrintButton
            fill={c.primary}
            label="Let's play"
            disabled={!clean || !!busy}
            onPress={() => {
              tick("medium");
              welcome(clean, country);
            }}
          >
            <T
              bold
              variant="lead"
              color={c.primaryForeground}
              style={styles.pad}
            >
              Let's play
            </T>
          </PrintButton>
          {providers.map((p) => (
            <PrintButton
              key={p}
              label={`Sign in with ${p === "google" ? "Google" : "Apple"}`}
              disabled={!!busy}
              onPress={() => void go(p)}
            >
              <T bold style={styles.pad}>
                {busy === p
                  ? "Opening…"
                  : `Sign in with ${p === "google" ? "Google" : "Apple"}`}
              </T>
            </PrintButton>
          ))}
          {providers.length ? (
            <T variant="caption" center color={c.mutedForeground}>
              Signing in keeps your stars and Kudos on every device.
            </T>
          ) : null}
          {problem ? (
            <T variant="small" center color={c.destructive}>
              {problem}
            </T>
          ) : null}
        </View>
      </KeyboardAvoidingView>
      <CountryPicker
        open={picking}
        current={country}
        onClose={() => setPicking(false)}
        onPick={(code) => {
          setCountry(code);
          setPicking(false);
        }}
      />
    </SafeAreaView>
  );
}

/** A searchable list of countries, in a sheet. */
export function CountryPicker({
  open,
  current,
  onPick,
  onClose,
}: {
  open: boolean;
  current: string;
  onPick: (code: string) => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const [query, setQuery] = useState("");
  const all = useMemo(
    () =>
      COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort(
        (a, b) => a.name.localeCompare(b.name),
      ),
    [],
  );
  const q = query.trim().toLowerCase();
  const list = q
    ? all.filter(
        (x) => x.name.toLowerCase().includes(q) || x.code.toLowerCase() === q,
      )
    : all;
  return (
    <Modal
      visible={open}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="pageSheet"
    >
      <SafeAreaView style={[styles.fill, { backgroundColor: c.background }]}>
        <View style={styles.sheetTop}>
          <T display variant="title">
            Your country
          </T>
          <IconButton name="close" label="Close" onPress={onClose} />
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search"
          placeholderTextColor={c.mutedForeground}
          autoCorrect={false}
          accessibilityLabel="Search countries"
          style={[
            styles.input,
            styles.search,
            {
              borderColor: c.border,
              color: c.foreground,
              backgroundColor: c.card,
            },
          ]}
        />
        <FlatList
          data={list}
          keyExtractor={(x) => x.code}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => onPick(item.code)}
              style={({ pressed }) => [
                styles.option,
                {
                  backgroundColor:
                    item.code === current
                      ? c.muted
                      : pressed
                        ? c.muted
                        : "transparent",
                },
              ]}
            >
              <T variant="lead">{flag(item.code)}</T>
              <T>{item.name}</T>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: {
    flex: 1,
    padding: space[5],
    justifyContent: "space-between",
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  top: { alignItems: "center", gap: space[2], marginTop: space[6] },
  mark: { width: 72, height: 72, marginBottom: space[2] },
  form: { gap: space[2] },
  row: { flexDirection: "row", alignItems: "center", gap: space[2] },
  input: {
    height: 52,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space[3],
    fontFamily: font.sansMedium,
    fontSize: type.lead.size,
  },
  country: { flexDirection: "row", alignItems: "center", gap: space[2] },
  name: { flex: 1 },
  grow: { flex: 1 },
  actions: { gap: space[3], marginBottom: space[2] },
  pad: { paddingVertical: 14 },
  sheetTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: space[4],
  },
  search: { marginHorizontal: space[4], marginBottom: space[2] },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
});

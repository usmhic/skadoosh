import { Fraunces_600SemiBold } from "@expo-google-fonts/fraunces/600SemiBold";
import { Fraunces_700Bold } from "@expo-google-fonts/fraunces/700Bold";
import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold";
import { Sniglet_400Regular } from "@expo-google-fonts/sniglet/400Regular";
import { Sniglet_800ExtraBold } from "@expo-google-fonts/sniglet/800ExtraBold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { playUrl } from "./src/bridge";
import { NATIVE_GAMES } from "./src/games";
import { Navigator, type Route } from "./src/nav";
import { connect, usePlayer } from "./src/player";
import { Home } from "./src/screens/home";
import { WebGame } from "./src/screens/web-game";
import { Welcome } from "./src/screens/welcome";
import { You } from "./src/screens/you";
import { useTheme } from "./src/theme";
import { T } from "./src/ui";

function server(): URL | null {
  try {
    return playUrl(process.env.EXPO_PUBLIC_PLAY_URL);
  } catch {
    // No server set: the native games still play, offline, with no leaderboard.
    return null;
  }
}

function screen(route: Route) {
  switch (route.name) {
    case "home":
      return <Home />;
    case "you":
      return <You />;
    case "web":
      return <WebGame id={route.id} />;
    case "game": {
      const Map = NATIVE_GAMES[route.id]?.Map;
      return Map ? <Map /> : <Missing />;
    }
    case "level": {
      const Level = NATIVE_GAMES[route.id]?.Level;
      return Level ? (
        <Level key={route.level} level={route.level} />
      ) : (
        <Missing />
      );
    }
  }
}

function Missing() {
  return (
    <View style={styles.center}>
      <T center>This game isn't in this version of the app.</T>
    </View>
  );
}

export default function App() {
  const { dark, c } = useTheme();
  const url = useMemo(server, []);
  const { guest, ready } = usePlayer();
  const [loaded] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Geist_400Regular,
    Geist_500Medium,
    Geist_700Bold,
    Sniglet_400Regular,
    Sniglet_800ExtraBold,
  });

  useEffect(() => {
    if (url) void connect(url);
  }, [url]);

  const waiting = !loaded || (url && !ready);
  return (
    <GestureHandlerRootView
      style={[styles.fill, { backgroundColor: c.background }]}
    >
      <SafeAreaProvider>
        <StatusBar style={dark ? "light" : "dark"} />
        {waiting ? (
          <View style={styles.center}>
            <ActivityIndicator color={c.primary} />
          </View>
        ) : guest ? (
          <Navigator render={screen} />
        ) : (
          <Welcome />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
});

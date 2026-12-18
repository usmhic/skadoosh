import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { isOwnPage, playUrl, readMessage, shellScript } from "./src/bridge";
import { createSession } from "./src/session";

const PAPER = "#FAF7F2";
const INK = "#1F1A17";

function config(): { home: URL } | { problem: string } {
  try {
    return { home: playUrl(process.env.EXPO_PUBLIC_PLAY_URL) };
  } catch (error) {
    return { problem: (error as Error).message };
  }
}

/** Shown when the games can't load: no network, or the server is down. */
function Problem({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>skadoosh</Text>
      <Text style={styles.body}>{text}</Text>
      {onRetry && (
        <Pressable style={styles.button} onPress={onRetry}>
          <Text style={styles.buttonText}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
}

function Games({ home }: { home: URL }) {
  const session = useMemo(() => createSession(home), [home]);
  const web = useRef<WebView>(null);
  // undefined while the saved token is read; null for a new player.
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [page, setPage] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const back = useRef(false);

  useEffect(() => {
    session.load().then(
      (saved) => setToken(saved),
      () => setToken(null),
    );
  }, [session]);

  // Android's back button walks back through the games before leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!back.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => sub.remove();
  }, []);

  /** Loads the games again with a new token. */
  const restart = useCallback((next: string | null) => {
    setToken(next);
    setPage((n) => n + 1);
  }, []);

  const onMessage = useCallback(
    async (event: WebViewMessageEvent) => {
      const message = readMessage(event.nativeEvent.data);
      if (!message) return;
      if (message.type === "token") {
        // The page made a guest; keep it so the guest survives restarts.
        await session.save(message.token);
        setToken(message.token);
        return;
      }
      if (message.type === "sign-in") {
        setBusy(true);
        try {
          restart(await session.signIn(message.provider, token ?? null));
        } catch {
          // Closed the browser or sign-in failed: carry on as before.
        } finally {
          setBusy(false);
        }
        return;
      }
      if (message.type === "sign-out") await session.signOut(token ?? null);
      else await session.forget();
      restart(null);
    },
    [restart, session, token],
  );

  if (token === undefined) return <ActivityIndicator style={styles.center} />;
  if (failed)
    return (
      <Problem
        text="The games can't be reached. Check your connection."
        onRetry={() => {
          setFailed(false);
          setPage((n) => n + 1);
        }}
      />
    );

  return (
    <View style={styles.fill}>
      <WebView
        // The token is only read when the page loads, so a new token means a fresh load.
        key={page}
        ref={web}
        source={{ uri: home.href }}
        style={styles.fill}
        injectedJavaScriptBeforeContentLoaded={shellScript(token, Platform.OS)}
        onMessage={onMessage}
        onNavigationStateChange={(state) => {
          back.current = state.canGoBack;
        }}
        onShouldStartLoadWithRequest={(request) => {
          if (isOwnPage(request.url, home)) return true;
          void Linking.openURL(request.url);
          return false;
        }}
        onError={() => setFailed(true)}
        onHttpError={(event) => {
          if (event.nativeEvent.url.replace(/#.*$/, "") === home.href)
            setFailed(true);
        }}
        // Sign-in uses the bearer token, never the web view's cookies.
        sharedCookiesEnabled={false}
        thirdPartyCookiesEnabled={false}
        domStorageEnabled
        javaScriptEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsBackForwardNavigationGestures
        overScrollMode="never"
        bounces={false}
        setSupportMultipleWindows={false}
        textZoom={100}
        startInLoadingState
        renderLoading={() => <ActivityIndicator style={styles.cover} />}
      />
      {busy && <ActivityIndicator style={styles.cover} />}
    </View>
  );
}

export default function App() {
  const dark = useColorScheme() === "dark";
  const setup = useMemo(config, []);
  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.fill, { backgroundColor: dark ? INK : PAPER }]}
        edges={["top", "bottom"]}
      >
        <StatusBar style={dark ? "light" : "dark"} />
        {"home" in setup ? (
          <Games home={setup.home} />
        ) : (
          <Problem text={setup.problem} />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(250,247,242,0.6)",
  },
  title: { fontSize: 28, fontWeight: "800", color: INK },
  body: { fontSize: 16, textAlign: "center", color: INK },
  button: {
    backgroundColor: INK,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  buttonText: { color: PAPER, fontWeight: "700", fontSize: 16 },
});

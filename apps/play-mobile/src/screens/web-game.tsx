import { gameInfo, loadState, type PlayState } from "@skaddosh/play-core";
import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { isOwnPage, readMessage, shellScript } from "../bridge";
import { nav } from "../nav";
import { adoptToken, player, serverUrl } from "../player";
import { playState, replaceState } from "../store";
import { useTheme } from "../theme";
import { IconButton, PrintButton, T } from "../ui";

/**
 * A game built for the web, played inside the app. The page gets the app's player, sign-in
 * token and progress before it loads, hides its own header, and sends its progress back as it
 * changes, so Kudos and stars earned here show up everywhere else in the app.
 */
export function WebGame({ id }: { id: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const home = serverUrl();
  const web = useRef<WebView>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(0);

  // Read once: the page owns the progress while it is open and reports back.
  const script = useMemo(() => {
    const p = player();
    const guest = p.guest
      ? {
          name: p.guest.name,
          country: p.guest.country,
          ...(p.guest.id ? { id: p.guest.id } : {}),
        }
      : null;
    return shellScript(p.token, Platform.OS, {
      player: guest,
      progress: playState(),
    });
  }, []);

  const onMessage = (event: WebViewMessageEvent) => {
    const message = readMessage(event.nativeEvent.data);
    if (!message) return;
    if (message.type === "close") nav.back();
    else if (message.type === "progress") {
      // Read through play-core so a malformed save can't break the app's own.
      const next: PlayState = loadState({
        getItem: () => JSON.stringify(message.state),
        setItem: () => undefined,
      });
      replaceState(next);
    } else if (message.type === "token") void adoptToken(message.token);
  };

  if (!home) return null;
  const url = `${home.origin}${home.pathname}#/${encodeURIComponent(id)}`;
  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: gameInfo(id).plate ?? c.background,
          paddingTop: insets.top,
        },
      ]}
    >
      {failed ? (
        <View style={styles.center}>
          <T display variant="title" center>
            {gameInfo(id).name} can't load
          </T>
          <T center color={c.mutedForeground}>
            Check your connection and try again.
          </T>
          <PrintButton
            label="Try again"
            onPress={() => {
              setFailed(false);
              setPage((n) => n + 1);
            }}
          >
            <T bold style={{ paddingVertical: 12, paddingHorizontal: 24 }}>
              Try again
            </T>
          </PrintButton>
          <IconButton name="back" label="Back" onPress={() => nav.back()} />
        </View>
      ) : (
        <WebView
          key={page}
          ref={web}
          source={{ uri: url }}
          style={styles.fill}
          injectedJavaScriptBeforeContentLoaded={script}
          onMessage={onMessage}
          onShouldStartLoadWithRequest={(request) => {
            if (isOwnPage(request.url, home)) return true;
            void Linking.openURL(request.url);
            return false;
          }}
          onError={() => setFailed(true)}
          // Sign-in uses the bearer token, never the web view's cookies.
          sharedCookiesEnabled={false}
          thirdPartyCookiesEnabled={false}
          domStorageEnabled
          javaScriptEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          overScrollMode="never"
          bounces={false}
          setSupportMultipleWindows={false}
          textZoom={100}
          startInLoadingState
          renderLoading={() => (
            <ActivityIndicator style={styles.cover} color={c.primary} />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 24,
  },
  cover: { ...StyleSheet.absoluteFillObject },
});

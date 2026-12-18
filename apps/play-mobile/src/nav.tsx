import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { BackHandler, Platform, StyleSheet, View } from "react-native";
import Animated, { SlideInRight, SlideOutRight } from "react-native-reanimated";

/**
 * A small stack of screens: push to open, back to close, Android's back button walks back.
 * Screens below the top stay mounted, so a level map keeps its scroll when a level closes.
 */
export type Route =
  | { name: "home" }
  | { name: "game"; id: string }
  | { name: "level"; id: string; level: number }
  | { name: "web"; id: string }
  | { name: "you" };

let stack: Array<{ key: number; route: Route }> = [
  { key: 0, route: { name: "home" } },
];
let nextKey = 1;
const listeners = new Set<() => void>();

function set(next: typeof stack) {
  stack = next;
  listeners.forEach((fn) => fn());
}

export const nav = {
  push(route: Route) {
    set([...stack, { key: nextKey++, route }]);
  },
  /** Swaps the top screen, as when "Next level" replaces the level just won. */
  replace(route: Route) {
    set([...stack.slice(0, -1), { key: nextKey++, route }]);
  },
  back(): boolean {
    if (stack.length <= 1) return false;
    set(stack.slice(0, -1));
    return true;
  },
  home() {
    set(stack.slice(0, 1));
  },
};

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useStack() {
  return useSyncExternalStore(subscribe, () => stack);
}

export function Navigator({ render }: { render: (route: Route) => ReactNode }) {
  const entries = useStack();
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () =>
      nav.back(),
    );
    return () => sub.remove();
  }, []);
  return (
    <View style={styles.fill}>
      {entries.map((entry, i) => (
        <Animated.View
          key={entry.key}
          entering={i === 0 ? undefined : SlideInRight.duration(240)}
          exiting={SlideOutRight.duration(200)}
          style={[
            StyleSheet.absoluteFill,
            i < entries.length - 2 && styles.hidden,
          ]}
          pointerEvents={i === entries.length - 1 ? "auto" : "none"}
          accessibilityElementsHidden={i < entries.length - 1}
          importantForAccessibility={
            i < entries.length - 1 ? "no-hide-descendants" : "auto"
          }
        >
          {render(entry.route)}
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Screens further down stay mounted but unseen; the one just below shows while the top slides in.
  hidden: { opacity: 0 },
});

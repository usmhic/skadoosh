import * as Haptics from "expo-haptics";
import type { ReactNode } from "react";
import {
  Platform,
  Pressable,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { font, print, radius, type, useTheme } from "../theme";

type Variant = keyof typeof type;

/** Text in the app's type scale: display (the serif) for names and numbers, sans for the rest. */
export function T({
  variant = "body",
  display,
  bold,
  color,
  center,
  style,
  ...rest
}: TextProps & {
  variant?: Variant;
  display?: boolean;
  bold?: boolean;
  color?: string;
  center?: boolean;
}) {
  const { c } = useTheme();
  const size = type[variant];
  const family = display
    ? bold === false
      ? font.displaySemi
      : font.display
    : bold
      ? font.sansBold
      : font.sans;
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: family,
          fontSize: size.size,
          lineHeight: size.line,
          color: color ?? c.foreground,
          textAlign: center ? "center" : undefined,
        },
        style as StyleProp<TextStyle>,
      ]}
    />
  );
}

/** A light tap on the phone, for presses and swaps. Quiet where haptics don't exist. */
export function tick(kind: "light" | "medium" | "heavy" | "select" = "light") {
  if (Platform.OS === "web") return;
  if (kind === "select") void Haptics.selectionAsync();
  else
    void Haptics.impactAsync(
      kind === "heavy"
        ? Haptics.ImpactFeedbackStyle.Heavy
        : kind === "medium"
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Light,
    );
}

export function buzz(kind: "success" | "warning" | "error") {
  if (Platform.OS === "web") return;
  void Haptics.notificationAsync(
    kind === "success"
      ? Haptics.NotificationFeedbackType.Success
      : kind === "warning"
        ? Haptics.NotificationFeedbackType.Warning
        : Haptics.NotificationFeedbackType.Error,
  );
}

/**
 * A printed sticker you can press: ink outline and a hard shadow underneath that the face
 * presses down into. The same look as `.print-press` on the web.
 */
export function PrintButton({
  onPress,
  children,
  fill,
  ink,
  style,
  disabled,
  label,
  round = radius.pill,
}: {
  onPress?: () => void;
  children: ReactNode;
  fill?: string;
  ink?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  label?: string;
  round?: number;
}) {
  const { c } = useTheme();
  const edge = ink ?? c.foreground;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPressIn={() => tick("light")}
      onPress={onPress}
      style={[{ opacity: disabled ? 0.45 : 1 }, style]}
    >
      {({ pressed }) => (
        <View style={{ paddingBottom: print.drop }}>
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: print.drop,
              bottom: 0,
              borderRadius: round,
              backgroundColor: edge,
            }}
          />
          <View
            style={{
              borderWidth: print.border,
              borderColor: edge,
              borderRadius: round,
              backgroundColor: fill ?? c.card,
              transform: [
                { translateY: pressed ? print.drop - print.pressed : 0 },
              ],
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "row",
              gap: 8,
            }}
          >
            {children}
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** The Kudos coin: an italic K in ember. */
export function KudosMark({ size = 16 }: { size?: number }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: c.hot,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          fontFamily: font.display,
          fontStyle: "italic",
          fontSize: size * 0.62,
          lineHeight: size * 0.8,
          color: c.hotForeground,
        }}
      >
        K
      </Text>
    </View>
  );
}

const STAR =
  "M12 1.5c.6 4.9 2.2 8.4 10.5 10.5-8.3 2.1-9.9 5.6-10.5 10.5C11.4 17.6 9.8 14.1 1.5 12 9.8 9.9 11.4 6.4 12 1.5Z";

/** A Supernova star: amber with an ink outline when earned, an outline when not. */
export function Star({
  lit = true,
  size = 16,
  ink,
}: {
  lit?: boolean;
  size?: number;
  ink?: string;
}) {
  const { c } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={STAR}
        fill={lit ? c.brand3 : "none"}
        stroke={lit ? c.ink : (ink ?? c.mutedForeground)}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function Stars({
  count,
  size = 16,
  ink,
}: {
  count: number;
  size?: number;
  ink?: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {[0, 1, 2].map((i) => (
        <Star key={i} lit={i < count} size={size} ink={ink} />
      ))}
    </View>
  );
}

/** A rounded chip with a soft shadow, for the header's counts. */
export function Chip({
  children,
  onPress,
  label,
}: {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
}) {
  const { c } = useTheme();
  const body = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 10,
        height: 32,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.card,
      }}
    >
      {children}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
    >
      {body}
    </Pressable>
  ) : (
    body
  );
}

/** Line icons, drawn on a 24 grid like the web's. */
export function Icon({
  name,
  size = 22,
  color,
}: {
  name: "back" | "lock" | "trophy" | "play" | "close" | "replay" | "user";
  size?: number;
  color?: string;
}) {
  const { c } = useTheme();
  const stroke = color ?? c.foreground;
  const d = {
    back: "M15 18l-6-6 6-6",
    lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
    trophy:
      "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
    play: "M7 4l13 8-13 8z",
    close: "M6 6l12 12M18 6L6 18",
    replay: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  }[name];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={d}
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={name === "play" ? stroke : "none"}
      />
    </Svg>
  );
}

/** A round icon button for the top of a screen. */
export function IconButton({
  name,
  onPress,
  label,
  color,
  tint,
}: {
  name: Parameters<typeof Icon>[0]["name"];
  onPress: () => void;
  label: string;
  color?: string;
  tint?: string;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick("select");
        onPress();
      }}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: tint ?? c.muted,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={name} color={color} />
    </Pressable>
  );
}

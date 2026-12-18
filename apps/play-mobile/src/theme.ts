import {
  motion,
  palette,
  print,
  radius,
  space,
  type,
  type Palette,
} from "@skaddosh/design";
import { useColorScheme } from "react-native";

export { motion, print, radius, space, type };

/** The app's fonts, loaded in App.tsx: the same faces as the web, from the shared tokens. */
export const font = {
  display: "Fraunces_700Bold",
  displaySemi: "Fraunces_600SemiBold",
  sans: "Geist_400Regular",
  sansMedium: "Geist_500Medium",
  sansBold: "Geist_700Bold",
} as const;

export interface Theme {
  dark: boolean;
  c: Palette;
}

export function useTheme(): Theme {
  const dark = useColorScheme() === "dark";
  return { dark, c: palette(dark ? "dark" : "light") };
}

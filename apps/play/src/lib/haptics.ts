/** A light tap of vibration on phones that support it. Desktop browsers ignore it. */
export function buzz(pattern: number | number[] = 8) {
  try {
    if (
      typeof navigator !== "undefined" &&
      "vibrate" in navigator &&
      matchMedia("(pointer: coarse)").matches
    ) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Some webviews throw; vibration is only a nicety.
  }
}

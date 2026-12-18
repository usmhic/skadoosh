import { useCallback, useEffect, useState } from "react";

/**
 * Full screen play. Uses the Fullscreen API where the browser has it, and always marks the page
 * immersive so the layout fills the window even where it doesn't (iPhone Safari, some webviews).
 */
const ATTR = "data-immersive";

function isOn(): boolean {
  return document.documentElement.hasAttribute(ATTR);
}

function setOn(on: boolean) {
  if (on) document.documentElement.setAttribute(ATTR, "");
  else document.documentElement.removeAttribute(ATTR);
  window.dispatchEvent(new Event("immersivechange"));
}

export function enterImmersive() {
  setOn(true);
  const el = document.documentElement;
  if (el.requestFullscreen && !document.fullscreenElement) {
    el.requestFullscreen({ navigationUI: "hide" }).catch(() => {
      // Not allowed here; the immersive layout still fills the window.
    });
  }
}

export function exitImmersive() {
  if (!isOn()) return;
  setOn(false);
  if (document.fullscreenElement && document.exitFullscreen)
    document.exitFullscreen().catch(() => {});
}

export function useImmersive() {
  const [on, setState] = useState(isOn);
  useEffect(() => {
    const sync = () => setState(isOn());
    // Leaving browser full screen (Esc, a swipe) also leaves immersive play.
    const onFullscreen = () => {
      if (!document.fullscreenElement && isOn()) setOn(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOn() && !document.fullscreenElement)
        setOn(false);
    };
    window.addEventListener("immersivechange", sync);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("immersivechange", sync);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const toggle = useCallback(
    () => (isOn() ? exitImmersive() : enterImmersive()),
    [],
  );
  return { immersive: on, toggle };
}

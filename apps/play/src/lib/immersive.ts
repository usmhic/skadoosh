import { useCallback, useEffect, useState } from "react";

/**
 * Full screen play. Uses the Fullscreen API where the browser has it (with the webkit-prefixed
 * names older Safari and iPad use), and always marks the page immersive so the game fills the
 * whole window even where it doesn't. iPhone Safari has no Fullscreen API for anything but
 * video, so there the game covers the page edge to edge, and players who want the browser bars
 * gone too can add the site to their Home Screen, which opens it as a full-screen app.
 */
const ATTR = "data-immersive";

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: (
    options?: FullscreenOptions,
  ) => Promise<void> | void;
};

function fullscreenElement(): Element | null {
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

/** True when this browser can take the page truly full screen (not on iPhone). */
export function canFullscreen(): boolean {
  const el = document.documentElement as FullscreenElement;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

/** True when the site runs from the Home Screen as an app, where there are no browser bars. */
export function isStandalone(): boolean {
  return (
    matchMedia("(display-mode: standalone)").matches ||
    matchMedia("(display-mode: fullscreen)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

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
  if (fullscreenElement()) return;
  const el = document.documentElement as FullscreenElement;
  try {
    const request = el.requestFullscreen
      ? el.requestFullscreen({ navigationUI: "hide" })
      : el.webkitRequestFullscreen?.();
    Promise.resolve(request).catch(() => {
      // Not allowed here; the immersive layout still fills the window.
    });
  } catch {
    // Same: the layout still fills the window.
  }
}

export function exitImmersive() {
  if (!isOn()) return;
  setOn(false);
  if (!fullscreenElement()) return;
  const doc = document as FullscreenDocument;
  try {
    const exit = doc.exitFullscreen
      ? doc.exitFullscreen()
      : doc.webkitExitFullscreen?.();
    Promise.resolve(exit).catch(() => {});
  } catch {
    // Already out.
  }
}

export function useImmersive() {
  const [on, setState] = useState(isOn);
  useEffect(() => {
    const sync = () => setState(isOn());
    // Leaving browser full screen (Esc, a swipe) also leaves immersive play.
    const onFullscreen = () => {
      if (!fullscreenElement() && isOn()) setOn(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOn() && !fullscreenElement()) setOn(false);
    };
    window.addEventListener("immersivechange", sync);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("webkitfullscreenchange", onFullscreen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("immersivechange", sync);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("webkitfullscreenchange", onFullscreen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const toggle = useCallback(
    () => (isOn() ? exitImmersive() : enterImmersive()),
    [],
  );
  return { immersive: on, toggle };
}

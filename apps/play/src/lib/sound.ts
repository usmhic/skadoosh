import { SoundBoard, type Settings } from "@skaddosh/sound";
import { useSyncExternalStore } from "react";

/** The one sound board for the whole app. */
export const sound = new SoundBoard();

/** The sound and music switches, kept in step with the board. */
export function useSoundSettings(): Settings {
  return useSyncExternalStore(
    (fn) => sound.subscribe(fn),
    () => sound.state,
  );
}

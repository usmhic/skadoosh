import { MusicIcon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { cn } from "../lib/cn";
import { sound, useSoundSettings } from "../lib/sound";

/** Two small round switches: sound effects, and the background tune. */
export function SoundToggles({ className }: { className?: string }) {
  const { sound: on, music } = useSoundSettings();
  return (
    <div className={cn("flex gap-2", className)}>
      <button
        type="button"
        onClick={() => sound.set({ music: !music })}
        aria-pressed={music}
        aria-label={music ? "Turn music off" : "Turn music on"}
        title={music ? "Music on" : "Music off"}
        className={cn(
          "pointer-events-auto relative grid size-11 place-items-center rounded-full hud-chip backdrop-blur",
          !music && "opacity-60",
        )}
      >
        <MusicIcon className="size-5" />
        {!music ? <Slash /> : null}
      </button>
      <button
        type="button"
        onClick={() => {
          sound.set({ sound: !on });
          if (!on) sound.play("tap");
        }}
        aria-pressed={on}
        aria-label={on ? "Mute sound" : "Turn sound on"}
        title={on ? "Sound on" : "Sound off"}
        className="pointer-events-auto grid size-11 place-items-center rounded-full hud-chip backdrop-blur"
      >
        {on ? (
          <Volume2Icon className="size-5" />
        ) : (
          <VolumeXIcon className="size-5" />
        )}
      </button>
    </div>
  );
}

function Slash() {
  return (
    <span
      aria-hidden="true"
      className="absolute h-0.5 w-6 rotate-45 rounded-full bg-current"
    />
  );
}

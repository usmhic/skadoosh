import type { Rank, RunAward } from "@skaddosh/play-core";
import type { MoodName } from "@skaddosh/sound";
import {
  ArrowLeftIcon,
  Maximize2Icon,
  Minimize2Icon,
  PlayIcon,
  RotateCcwIcon,
  ShareIcon,
} from "lucide-react";
import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import { NewBadges } from "../../components/badges";
import { KudosAmount, StarRow, SupernovaStar } from "../../components/kudos";
import { SoundToggles } from "../../components/sound-toggle";
import { cn } from "../../lib/cn";
import {
  canFullscreen,
  enterImmersive,
  isStandalone,
  useImmersive,
} from "../../lib/immersive";
import { href } from "../../lib/router";
import { sound } from "../../lib/sound";

interface FrameProps {
  label: string;
  background: string;
  /** "light" for a daylight scene: ink text and a paper scrim instead of white on dark. */
  tone?: "light" | "dark";
  /** The background tune while this game is open, if music is on. */
  mood?: MoodName;
  /** The score and anything else that sits between the top buttons. */
  center?: ReactNode;
  /** A strip along the bottom edge: level, progress, lives. */
  bottom?: ReactNode;
  /** Where the back button goes, if not the gallery (a level goes back to its map). */
  back?: { path: string; label: string };
  children?: ReactNode;
}

/**
 * The frame every game shares: it fills the screen (or the whole window in full screen), with a
 * top bar holding the way back, the score, the sound switches and the expand button. Controls
 * keep clear of the notch and the home bar with safe-area insets. Arcade games draw on a canvas
 * under it (ArcadeFrame); board games put their own pieces in `children` (BoardFrame).
 */
function GameFrame({
  label,
  background,
  tone = "dark",
  mood,
  center,
  bottom,
  back = { path: "/", label: "All games" },
  children,
  canvas,
}: FrameProps & { canvas?: ReactNode }) {
  const { immersive, toggle } = useImmersive();
  useEffect(() => {
    sound.music(mood ?? null);
    return () => sound.music(null);
  }, [mood]);
  return (
    <div
      className={cn(
        "relative select-none overflow-hidden overscroll-none",
        tone === "light" ? "text-[var(--ink)]" : "text-white",
        immersive
          ? "fixed inset-0 z-30 h-dvh"
          : "h-[calc(100dvh-var(--header-h))]",
      )}
      style={{ background }}
      data-tone={tone}
      role="region"
      aria-label={label}
    >
      {canvas}

      {bottom ? (
        <div className="safe-bottom safe-x pointer-events-none absolute inset-x-0 bottom-0 z-10 pt-4">
          {bottom}
        </div>
      ) : null}

      {children}
      <div className="safe-top safe-x pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 pb-3">
        <a
          href={href(back.path)}
          className="pointer-events-auto grid size-11 place-items-center hud-chip rounded-full backdrop-blur"
          aria-label={back.label}
        >
          <ArrowLeftIcon className="size-5" />
        </a>
        <div className="flex min-w-0 flex-col items-center" aria-live="off">
          {center}
        </div>
        <div className="flex gap-2">
          <SoundToggles className="max-[359px]:hidden" />
          <button
            type="button"
            onClick={toggle}
            className="pointer-events-auto grid size-11 place-items-center hud-chip rounded-full backdrop-blur"
            aria-label={immersive ? "Leave full screen" : "Full screen"}
            title={immersive ? "Leave full screen" : "Full screen"}
          >
            {immersive ? (
              <Minimize2Icon className="size-5" />
            ) : (
              <Maximize2Icon className="size-5" />
            )}
          </button>
        </div>
      </div>
      {immersive ? <HomeScreenTip /> : null}
    </div>
  );
}

/** An arcade game: a canvas that fills the frame, drawn by the game's runner. */
export const ArcadeFrame = forwardRef<HTMLCanvasElement, FrameProps>(
  function ArcadeFrame(props, ref) {
    return (
      <GameFrame
        {...props}
        canvas={
          <canvas
            ref={ref}
            className="absolute inset-0 size-full touch-none"
            aria-label={props.label}
          />
        }
      />
    );
  },
);

/**
 * A board game: its pieces are ordinary elements, laid out in the space between the top bar
 * and the bottom strip, centred and kept to a comfortable width on big screens.
 */
export function BoardFrame({ children, ...props }: FrameProps) {
  return (
    <GameFrame {...props}>
      <div className="safe-x absolute inset-x-0 bottom-14 top-16 flex flex-col items-center justify-center overflow-y-auto">
        <div className="flex w-full max-w-xl flex-col items-center px-3">
          {children}
        </div>
      </div>
    </GameFrame>
  );
}

/**
 * iPhone Safari can't hide its own bars for a web page. When full screen was asked for there,
 * say once how to get it: add the game to the Home Screen, which opens it as a full-screen app.
 */
function HomeScreenTip() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (canFullscreen() || isStandalone()) return;
    try {
      if (sessionStorage.getItem("skaddosh.play.tip")) return;
      sessionStorage.setItem("skaddosh.play.tip", "1");
    } catch {
      // Private mode: show it anyway.
    }
    setShow(true);
    const timer = window.setTimeout(() => setShow(false), 6000);
    return () => window.clearTimeout(timer);
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      onClick={() => setShow(false)}
      className="animate-rise absolute inset-x-16 top-[max(0.75rem,env(safe-area-inset-top))] z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-black/70 p-3 text-left text-sm text-white backdrop-blur"
    >
      <ShareIcon className="size-5 shrink-0" />
      <span>
        For full screen with no browser bars, tap Share, then Add to Home
        Screen.
      </span>
    </button>
  );
}

export function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="animate-rise safe-x absolute inset-0 grid place-items-center scrim overflow-y-auto pb-6 pt-16 text-center">
      <div className="flex flex-col items-center">{children}</div>
    </div>
  );
}

export function PlayButton({
  onClick,
  label,
  again,
}: {
  onClick: () => void;
  label: string;
  again?: boolean;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => {
        // On a phone, a run fills the screen from the first tap: that's where the game plays best.
        if (isPhone()) enterImmersive();
        sound.play("start");
        onClick();
      }}
      className="mt-6 inline-flex h-16 items-center gap-3 rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] px-10 font-display text-2xl font-bold text-[var(--ink)] shadow-[0_5px_0_var(--ink)] transition-[transform,box-shadow] duration-100 hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_var(--ink)] short:mt-3 short:h-12"
    >
      {again ? (
        <RotateCcwIcon className="size-6" />
      ) : (
        <PlayIcon className="size-6 fill-current" />
      )}{" "}
      {label}
    </button>
  );
}

function isPhone(): boolean {
  return (
    matchMedia("(pointer: coarse)").matches &&
    Math.min(window.innerWidth, window.innerHeight) < 600
  );
}

/** Space or Enter starts and restarts, whenever a run isn't going. */
export function useStartKeys(active: boolean, start: () => void) {
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        startRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active]);
}

/**
 * The end of a run: the score, how it compares with the best, the Kudos it paid, and the stars
 * earned. Saying how close the best is gives the next run a clear, honest goal.
 */
export function RunResult({
  title,
  score,
  award,
  stars,
  starLabel,
  onAgain,
}: {
  title: string;
  score: number;
  award: RunAward;
  /** Best star rating this run earned, or 0. */
  stars: number;
  starLabel?: string;
  onAgain: () => void;
}) {
  const gap = award.bestScore - score;
  useEffect(() => {
    sound.play(stars > 0 || (award.best && score > 0) ? "clear" : "over");
    const later: Array<ReturnType<typeof setTimeout>> = [];
    if (award.kudos > 0) later.push(setTimeout(() => sound.play("coin"), 350));
    if (stars > 0) later.push(setTimeout(() => sound.play("star"), 500));
    if (award.rankUp) later.push(setTimeout(() => sound.play("rankUp"), 800));
    if (award.badges.length)
      later.push(setTimeout(() => sound.play("star"), 950));
    return () => later.forEach(clearTimeout);
    // Once per result card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Overlay>
      <p className="text-sm font-semibold uppercase tracking-widest opacity-70">
        {title}
      </p>
      <p className="animate-pop mt-1 font-display text-6xl font-extrabold tabular-nums short:text-5xl">
        {score.toLocaleString()}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
        {award.best && score > 0 ? (
          <span
            className="animate-pop brand-gradient rounded-full px-3 py-1 font-bold"
            style={{ animationDelay: "200ms" }}
          >
            New best
          </span>
        ) : (
          <span className="hud-chip rounded-full px-3 py-1">
            {gap > 0
              ? `${gap.toLocaleString()} to beat your best`
              : `Best ${award.bestScore.toLocaleString()}`}
          </span>
        )}
        {award.kudos > 0 ? (
          <span
            className="animate-pop hud-chip rounded-full px-3 py-1"
            style={{ animationDelay: "350ms" }}
          >
            <KudosAmount value={award.kudos} sign />
          </span>
        ) : null}
        {stars > 0 ? (
          <span
            className="animate-pop inline-flex items-center gap-1.5 hud-chip rounded-full px-3 py-1"
            style={{ animationDelay: "500ms" }}
          >
            <StarRow stars={stars} size="size-3.5" />
            {starLabel}
          </span>
        ) : null}
        {award.supernovas.map((group, i) => (
          <span
            key={group.id}
            className="animate-pop brand-gradient inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold"
            style={{ animationDelay: `${650 + i * 120}ms` }}
          >
            <SupernovaStar className="size-3.5" /> {group.label} went supernova
          </span>
        ))}
        {award.rankUp ? <RankUp rank={award.rankUp} delay={800} /> : null}
        <NewBadges keys={award.badges} />
      </div>
      <PlayButton onClick={onAgain} label="Again" again />
    </Overlay>
  );
}

/** A chip for a new rank, linking to the rank page. */
export function RankUp({ rank, delay = 0 }: { rank: Rank; delay?: number }) {
  return (
    <a
      href={href("/rank")}
      className="animate-pop inline-flex items-center gap-1.5 rounded-full border-2 border-[var(--ink)] bg-[var(--paper)] px-3 py-1 font-bold text-[var(--ink)]"
      style={{ animationDelay: `${delay}ms` }}
    >
      <span
        aria-hidden="true"
        className="size-3 rounded-full"
        style={{ background: rank.colour, border: "1.5px solid var(--ink)" }}
      />
      New rank: {rank.name}
    </a>
  );
}

/** One line of a start screen's how-to-play row: a small picture over a few words. */
export function Legend({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <span className="flex flex-col items-center gap-2">
      <span className="grid h-6 place-items-center">{children}</span>
      {label}
    </span>
  );
}

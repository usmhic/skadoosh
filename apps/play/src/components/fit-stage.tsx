import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../lib/cn";

export type StageMode = "tall" | "wide";

export interface StageSize {
  w: number;
  h: number;
}

/**
 * Fits a game to any screen, the way console games letterbox: the game is laid out at a fixed
 * design size, one tall (phones held upright) and one wide (phones on their side, tablets,
 * desktops), and scaled as a whole to fill the space it has. Whichever design ends up larger on
 * this screen wins, so nothing scrolls and nothing is cut off at any width or height.
 */
export function FitStage({
  tall,
  wide,
  maxScale = 1.6,
  className,
  children,
}: {
  tall: StageSize;
  wide: StageSize;
  /** Stops a game from blowing up past this on very large screens. */
  maxScale?: number;
  className?: string;
  children: (mode: StageMode) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<StageSize>({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fit = (size: StageSize) => Math.min(box.w / size.w, box.h / size.h);
  const mode: StageMode = fit(wide) > fit(tall) ? "wide" : "tall";
  const size = mode === "wide" ? wide : tall;
  const scale = Math.min(maxScale, fit(size));

  return (
    <div
      ref={ref}
      className={cn("relative min-h-0 flex-1 overflow-hidden", className)}
      data-stage={mode}
    >
      {box.w > 0 && box.h > 0 ? (
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            width: size.w,
            height: size.h,
            transform: `translate(-50%, -50%) scale(${scale})`,
          }}
        >
          {children(mode)}
        </div>
      ) : null}
    </div>
  );
}

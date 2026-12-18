import { colorName, PAINTS, type Color, type Grid } from "@skaddosh/frames";
import { EraserIcon } from "lucide-react";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "../../lib/cn";

// Static class names so Tailwind keeps them.
export const PAINT_BG: Record<Color, string> = {
  0: "bg-paint-0",
  1: "bg-paint-1",
  2: "bg-paint-2",
  3: "bg-paint-3",
  4: "bg-paint-4",
  5: "bg-paint-5",
};

/** A small framed picture, read-only. */
export function Picture({ grid, label, className }: { grid: Grid; label: string; className?: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("grid aspect-square gap-[2px]", className)}
      style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))` }}
    >
      {grid.flatMap((row, r) => row.map((v, c) => <span key={`${r}-${c}`} className={cn("rounded-[2px]", PAINT_BG[v])} />))}
    </div>
  );
}

/** Describes a picture for screen readers, row by row. */
export function describeGrid(grid: Grid): string {
  return grid
    .map((row, r) => {
      const painted = row.map((v, c) => (v ? `${colorName(v)} in column ${c + 1}` : null)).filter(Boolean);
      return `Row ${r + 1}: ${painted.length ? painted.join(", ") : "bare"}`;
    })
    .join(". ");
}

/**
 * The player's canvas. Tap a cell to paint it with the chosen paint (tap again to clear it),
 * or drag across cells to paint a stroke.
 */
export function Canvas({
  grid,
  selected,
  onPaint,
  hinted,
  disabled,
}: {
  grid: Grid;
  selected: Color;
  onPaint: (r: number, c: number, color: Color) => void;
  hinted: Set<string>;
  disabled?: boolean;
}) {
  const stroke = useRef<Color | null>(null);

  const cellAt = (x: number, y: number): [number, number] | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const cell = el?.closest<HTMLElement>("[data-cell]");
    if (!cell) return null;
    return [Number(cell.dataset.r), Number(cell.dataset.c)];
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button > 0) return;
    const at = cellAt(e.clientX, e.clientY);
    if (!at) return;
    e.preventDefault();
    const [r, c] = at;
    // Tapping a cell that already holds the chosen paint clears it; the stroke keeps that choice.
    stroke.current = grid[r]![c] === selected ? 0 : selected;
    onPaint(r, c, stroke.current);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (stroke.current === null) return;
    const at = cellAt(e.clientX, e.clientY);
    if (at && grid[at[0]]![at[1]] !== stroke.current) onPaint(at[0], at[1], stroke.current);
  };
  const end = () => {
    stroke.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, r: number, c: number) => {
    if (disabled || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    onPaint(r, c, grid[r]![c] === selected ? 0 : selected);
  };

  return (
    <div
      role="grid"
      aria-label="Your canvas"
      className={cn("grid aspect-square touch-none select-none gap-1", disabled && "pointer-events-none")}
      style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerLeave={end}
    >
      {grid.map((row, r) => (
        <div role="row" key={r} className="contents">
          {row.map((v, c) => (
            <button
              key={c}
              type="button"
              role="gridcell"
              data-cell
              data-r={r}
              data-c={c}
              tabIndex={disabled ? -1 : 0}
              onKeyDown={(e) => onKeyDown(e, r, c)}
              aria-label={`Row ${r + 1}, column ${c + 1}: ${colorName(v)}`}
              className={cn(
                "aspect-square rounded-md transition-[transform,background-color] duration-100 active:scale-95",
                PAINT_BG[v],
                v === 0 && "shadow-[inset_0_0_0_1px_var(--border)]",
                hinted.has(`${r},${c}`) && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-[var(--mat)]",
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Palette({ selected, onSelect }: { selected: Color; onSelect: (c: Color) => void }) {
  const options: Color[] = [...PAINTS, 0];
  return (
    <div role="radiogroup" aria-label="Paint" className="flex flex-wrap items-center justify-center gap-2">
      {options.map((color, i) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={selected === color}
          aria-label={color === 0 ? "Eraser (0)" : `${colorName(color)} (${i + 1})`}
          title={color === 0 ? "Eraser (0)" : `${colorName(color)} (${i + 1})`}
          onClick={() => onSelect(color)}
          className={cn(
            "grid size-10 place-items-center rounded-full border-2 transition-transform",
            color === 0 ? "border-border bg-card text-muted-foreground" : cn(PAINT_BG[color], "border-transparent"),
            selected === color ? "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-background" : "hover:scale-105",
          )}
        >
          {color === 0 ? <EraserIcon className="size-4" /> : null}
        </button>
      ))}
    </div>
  );
}

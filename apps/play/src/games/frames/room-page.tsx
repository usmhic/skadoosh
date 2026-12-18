import {
  cloneGrid,
  emptyGrid,
  gridsEqual,
  roomIdsOf,
  shareText,
  wingOfRoom,
  type Color,
  type Exhibit,
  type Grid,
  type Room,
} from "@skaddosh/frames";
import { gameOf, PLAY_KUDOS, type Award } from "@skaddosh/play-core";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  LightbulbIcon,
  Maximize2Icon,
  Minimize2Icon,
  RotateCcwIcon,
  Share2Icon,
  Trash2Icon,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  KudosAmount,
  KudosMark,
  StarRow,
  SupernovaStar,
} from "../../components/kudos";
import { cn } from "../../lib/cn";
import { buzz } from "../../lib/haptics";
import { useImmersive } from "../../lib/immersive";
import { usePlay } from "../../lib/play-store";
import { href } from "../../lib/router";
import { Canvas, describeGrid, Palette, Picture } from "./grid";
import {
  friendlyDate,
  GAME_ID,
  isWingOpen,
  nextRoomId,
  roomLabel,
} from "./progress";

const ROMAN = ["I", "II", "III"];

/** Perfect solves in a row this visit. Lives only in memory: close the tab and it's gone. */
let perfectRun = 0;

export function RoomPage({
  room,
  dailyKey,
}: {
  room: Room;
  dailyKey?: string;
}) {
  const { state, solve, spendHint } = usePlay();
  const { immersive, toggle } = useImmersive();
  const found = wingOfRoom(room.id);
  const locked = found ? !isWingOpen(state, found.wing) : false;
  const game = gameOf(state, GAME_ID);
  const best = game.rooms[room.id]?.stars ?? 0;
  const firstTime = Object.keys(game.rooms).length === 0;
  const size = room.test.length;

  const [canvas, setCanvas] = useState<Grid>(() => emptyGrid(size));
  const [selected, setSelected] = useState<Color>(1);
  const [attempts, setAttempts] = useState<Grid[]>([]);
  const [hints, setHints] = useState(0);
  const [hinted, setHinted] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [rows, setRows] = useState<boolean[] | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [award, setAward] = useState<Award | null>(null);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState(false);

  const reset = () => {
    setCanvas(emptyGrid(size));
    setAttempts([]);
    setHints(0);
    setHinted(new Set());
    setFeedback(null);
    setRows(null);
    setAward(null);
    setCopied(false);
  };
  // A new room starts with a clean canvas.
  useEffect(reset, [room.id, size]);

  const solved = award !== null;

  const touched = () => {
    setFeedback(null);
    setRows(null);
  };

  const paint = (r: number, c: number, color: Color) => {
    touched();
    buzz(6);
    setCanvas((g) => {
      const next = cloneGrid(g);
      next[r]![c] = color;
      return next;
    });
  };

  const check = () => {
    if (solved) return;
    const tries = [...attempts, cloneGrid(canvas)];
    setAttempts(tries);
    if (gridsEqual(canvas, room.answer)) {
      setFeedback(null);
      setRows(null);
      const result = solve({
        gameId: GAME_ID,
        roomId: room.id,
        checks: tries.length,
        hints,
        dailyKey,
        group: found
          ? { id: found.wing.id, roomIds: roomIdsOf(found.wing) }
          : undefined,
      });
      perfectRun = result.stars === 3 ? perfectRun + 1 : 0;
      setRun(perfectRun);
      setAward(result);
      buzz([14, 50, 22]);
      return;
    }
    const matched = canvas.map((row, r) =>
      row.every((v, c) => v === room.answer[r]![c]),
    );
    const right = matched.filter(Boolean).length;
    setRows(matched);
    setFeedback(
      right === 0 ? "No rows match yet" : `${right} of ${size} rows right`,
    );
    setShakeKey((k) => k + 1);
    buzz(35);
  };

  const hint = () => {
    const wrong: Array<[number, number]> = [];
    canvas.forEach((row, r) =>
      row.forEach((v, c) => v !== room.answer[r]![c] && wrong.push([r, c])),
    );
    if (!wrong.length) return;
    if (!spendHint(GAME_ID, room.id)) {
      setFeedback(`A hint costs ${PLAY_KUDOS.HINT_COST} Kudos`);
      return;
    }
    const [r, c] = wrong[0]!;
    paint(r, c, room.answer[r]![c]!);
    setHints((h) => h + 1);
    setHinted((s) => new Set(s).add(`${r},${c}`));
  };

  // Number keys pick paint, Enter checks.
  const checkRef = useRef(check);
  checkRef.current = check;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (solved || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-5]$/.test(e.key)) setSelected(Number(e.key) as Color);
      const onControl = (e.target as HTMLElement | null)?.closest(
        "button, a, input",
      );
      if (e.key === "Enter" && !onControl) checkRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [solved]);

  const share = async () => {
    const text = shareText({
      label: dailyKey
        ? `Today's Room · ${friendlyDate(dailyKey)}`
        : roomLabel(room.id),
      attempts,
      answer: room.answer,
      solved,
      stars: award?.stars ?? 0,
      hintsUsed: hints,
    });
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches)
        await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // The player closed the share sheet.
    }
  };

  if (locked && found) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">
          {found.wing.name} is still closed
        </h1>
        <a
          href={href("/frames")}
          className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground"
        >
          Back to Frames
        </a>
      </div>
    );
  }

  const next = dailyKey ? null : nextRoomId(room.id);

  return (
    <div
      className={cn(
        immersive ? "fixed inset-0 z-30 overflow-y-auto bg-background" : "",
      )}
    >
      <div
        className={cn(
          "mx-auto flex max-w-5xl flex-col px-3 sm:px-4",
          immersive ? "min-h-dvh py-3" : "pb-12 pt-4",
        )}
      >
        <div className="flex items-center gap-2">
          <a
            href={href("/frames")}
            className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-muted"
            aria-label="Back to Frames"
          >
            <ArrowLeftIcon className="size-5" />
          </a>
          <h1 className="min-w-0 flex-1 truncate font-display text-xl font-bold tracking-tight sm:text-2xl">
            {dailyKey ? "Today" : room.title}
          </h1>
          {best ? <StarRow stars={best} /> : null}
          <button
            type="button"
            onClick={toggle}
            className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-muted"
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

        <section
          aria-label="Three pictures and how each one changed"
          className="mt-3 grid grid-cols-3 gap-2 sm:gap-4"
        >
          {room.exhibits.map((ex, i) => (
            <ExhibitCard key={`${room.id}-${i}`} exhibit={ex} index={i} />
          ))}
        </section>

        <section
          aria-label="Your picture"
          className={cn(
            "mt-3 rounded-3xl bg-wall p-3 sm:mt-4 sm:p-5",
            immersive && "flex-1",
          )}
        >
          {firstTime && !solved ? (
            <p className="mb-3 text-center text-sm text-muted-foreground">
              Tap a picture to watch it change. Then paint what happens to
              yours.
            </p>
          ) : null}
          <div className="mx-auto grid max-w-2xl grid-cols-[2fr_3fr] items-center gap-3 sm:grid-cols-[2fr_auto_3fr] sm:gap-5">
            <div className="gallery-frame p-1.5 sm:p-2.5">
              <Picture
                grid={room.test}
                label={`Your picture before the change. ${describeGrid(room.test)}`}
              />
            </div>
            <ArrowRightIcon
              className="hidden size-5 text-muted-foreground sm:block"
              aria-hidden="true"
            />
            <div className="relative">
              <div
                key={shakeKey}
                className={cn(
                  "gallery-frame p-2 sm:p-3",
                  shakeKey > 0 && !solved && "animate-shake",
                  solved && "animate-glow ring-4 ring-verified/70",
                )}
              >
                <Canvas
                  grid={canvas}
                  selected={selected}
                  onPaint={paint}
                  hinted={hinted}
                  disabled={solved}
                  rows={rows}
                  celebrate={solved}
                />
              </div>
              {award ? <StarBurst big={!!award.supernova} /> : null}
            </div>
          </div>
        </section>

        {!solved ? (
          <div className="mx-auto mt-4 flex w-full max-w-xl flex-col items-center gap-4">
            <Palette selected={selected} onSelect={setSelected} />
            <div className="flex w-full items-center justify-center gap-2">
              <ToolButton
                label="Copy your picture"
                onClick={() => (
                  touched(),
                  setCanvas(cloneGrid(room.test)),
                  setHinted(new Set())
                )}
              >
                <CopyIcon className="size-5" />
              </ToolButton>
              <ToolButton
                label="Clear"
                onClick={() => (
                  touched(), setCanvas(emptyGrid(size)), setHinted(new Set())
                )}
              >
                <Trash2Icon className="size-5" />
              </ToolButton>
              <ToolButton
                label={`Hint, costs ${PLAY_KUDOS.HINT_COST} Kudos`}
                onClick={hint}
              >
                <LightbulbIcon className="size-5" />
                <span className="absolute -right-1 -top-1">
                  <KudosMark />
                </span>
              </ToolButton>
              <button
                type="button"
                onClick={check}
                className="ml-1 inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 font-display text-lg font-bold text-primary-foreground shadow-soft transition-transform hover:scale-[1.02] active:scale-95 sm:max-w-52"
              >
                <CheckIcon className="size-5" /> Check
              </button>
            </div>
            <p
              aria-live="polite"
              className="min-h-5 text-center text-sm font-medium text-muted-foreground"
            >
              {feedback}
            </p>
          </div>
        ) : (
          <ResultCard
            room={room}
            award={award}
            run={run}
            next={next}
            isDaily={!!dailyKey}
            onShare={share}
            copied={copied}
            onReplay={reset}
            wingName={found?.wing.name}
          />
        )}
      </div>
    </div>
  );
}

/**
 * One exhibit: the picture before and after the hidden change. The "after" plays the change as a
 * sweep of colour when the room opens, and again whenever it's tapped.
 */
function ExhibitCard({ exhibit, index }: { exhibit: Exhibit; index: number }) {
  const [rewound, setRewound] = useState(true);
  const timer = useRef<number | undefined>(undefined);
  const play = (delay: number) => {
    window.clearTimeout(timer.current);
    setRewound(true);
    timer.current = window.setTimeout(() => setRewound(false), delay);
  };
  useEffect(() => {
    play(450 + index * 650);
    return () => window.clearTimeout(timer.current);
  }, [exhibit, index]);

  return (
    <button
      type="button"
      onClick={() => {
        buzz(5);
        play(260);
      }}
      aria-label={`Exhibit ${ROMAN[index]}. Before: ${describeGrid(exhibit.before)}. After: ${describeGrid(exhibit.after)}. Tap to watch it change.`}
      className="group rounded-2xl bg-wall p-2 transition-transform duration-150 active:scale-95 sm:p-3"
    >
      <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-2">
        <div className="gallery-frame w-full p-1 sm:p-1.5">
          <Picture grid={exhibit.before} label="" />
        </div>
        <ArrowRightIcon
          className="size-3.5 shrink-0 rotate-90 text-muted-foreground sm:size-4 sm:rotate-0"
          aria-hidden="true"
        />
        <div className="gallery-frame w-full p-1 transition-transform group-hover:scale-[1.03] sm:p-1.5">
          <Picture
            grid={rewound ? exhibit.before : exhibit.after}
            label=""
            morph={!rewound}
          />
        </div>
      </div>
    </button>
  );
}

function ToolButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="relative grid size-12 shrink-0 place-items-center rounded-full border bg-card text-muted-foreground transition-transform hover:text-foreground active:scale-90"
    >
      {children}
    </button>
  );
}

/** Supernova stars fly out of the canvas when a room is solved. */
function StarBurst({ big }: { big?: boolean }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: big ? 26 : 16 }, (_, i) => {
        const angle = (i / (big ? 26 : 16)) * Math.PI * 2 + Math.random() * 0.4;
        const dist = (big ? 150 : 110) + Math.random() * 70;
        return {
          dx: `${Math.cos(angle) * dist}px`,
          dy: `${Math.sin(angle) * dist}px`,
          rot: `${Math.round(Math.random() * 360 - 180)}deg`,
          size: 10 + Math.random() * 14,
          delay: Math.random() * 120,
        };
      }),
    [big],
  );
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 size-0"
    >
      {pieces.map((p, i) => (
        <span
          key={i}
          className="animate-fly absolute left-0 top-0"
          style={
            {
              "--dx": p.dx,
              "--dy": p.dy,
              "--rot": p.rot,
              animationDelay: `${p.delay}ms`,
            } as CSSProperties
          }
        >
          <SupernovaStar style={{ width: p.size, height: p.size }} />
        </span>
      ))}
    </div>
  );
}

function ResultCard({
  room,
  award,
  run,
  next,
  isDaily,
  onShare,
  copied,
  onReplay,
  wingName,
}: {
  room: Room;
  award: Award;
  run: number;
  next: string | null;
  isDaily: boolean;
  onShare: () => void;
  copied: boolean;
  onReplay: () => void;
  wingName?: string;
}) {
  const earned = award.lines.reduce((sum, line) => sum + line.amount, 0);
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current
      ?.closest("section")
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);
  return (
    <section
      aria-live="polite"
      className="animate-rise mx-auto mt-4 w-full max-w-xl rounded-3xl border bg-card p-5 text-center shadow-lift"
    >
      <StarRow stars={award.stars} size="size-10" animate className="gap-2" />
      <h2 className="mt-2 font-display text-2xl font-bold">{room.ruleTitle}</h2>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm">
        {earned > 0 ? (
          <span
            className="animate-pop rounded-full bg-hot-soft px-3 py-1 text-hot"
            style={{ animationDelay: "450ms" }}
          >
            <KudosAmount value={earned} sign />
          </span>
        ) : null}
        {run >= 2 ? (
          <span
            className="animate-pop rounded-full bg-muted px-3 py-1 font-semibold"
            style={{ animationDelay: "600ms" }}
          >
            {run} perfect in a row
          </span>
        ) : null}
        {award.supernova && wingName ? (
          <span
            className="animate-pop inline-flex items-center gap-1.5 rounded-full brand-gradient px-3 py-1 font-semibold text-white"
            style={{ animationDelay: "750ms" }}
          >
            <SupernovaStar className="size-4" /> {wingName} went supernova
          </span>
        ) : null}
      </div>

      <div className="mt-5 flex items-center justify-center gap-2">
        {isDaily ? (
          <button
            type="button"
            onClick={onShare}
            className="inline-flex h-12 items-center gap-2 rounded-full border px-5 font-medium hover:bg-muted active:scale-95"
          >
            <Share2Icon className="size-5" /> {copied ? "Copied" : "Share"}
          </button>
        ) : (
          <button
            type="button"
            onClick={onReplay}
            aria-label="Play again"
            title="Play again"
            className="grid size-12 place-items-center rounded-full border hover:bg-muted active:scale-90"
          >
            <RotateCcwIcon className="size-5" />
          </button>
        )}
        <a
          ref={ref}
          href={href(next ? `/frames/${next}` : "/frames")}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 font-display text-lg font-bold text-primary-foreground shadow-soft transition-transform hover:scale-[1.02] active:scale-95 sm:max-w-60"
        >
          {next ? "Next room" : "More rooms"}{" "}
          <ArrowRightIcon className="size-5" />
        </a>
      </div>
    </section>
  );
}

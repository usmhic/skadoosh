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
import { NewBadges } from "../../components/badges";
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
import { FitStage } from "../../components/fit-stage";
import { cn } from "../../lib/cn";
import { buzz } from "../../lib/haptics";
import { sound } from "../../lib/sound";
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
    sound.play("place");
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
      sound.play("clear");
      if (result.stars > 0) setTimeout(() => sound.play("star"), 350);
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
    sound.play("wrong");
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

  const exhibits = (layout: "stack" | "row") =>
    room.exhibits.map((ex, i) => (
      <ExhibitCard
        key={`${room.id}-${i}`}
        exhibit={ex}
        index={i}
        layout={layout}
      />
    ));

  const work = (wide: boolean) => (
    <section
      aria-label="Your picture"
      className={cn(
        "flex min-h-0 flex-col justify-center rounded-3xl bg-wall",
        wide ? "p-5" : "flex-1 p-3",
      )}
    >
      {firstTime && !solved ? (
        <p className="mb-3 text-center text-sm text-muted-foreground">
          Tap a picture to watch it change. Then paint what happens to yours.
        </p>
      ) : null}
      <div
        className={cn(
          "grid items-center",
          wide ? "grid-cols-[2fr_auto_3fr] gap-4" : "grid-cols-[2fr_3fr] gap-3",
        )}
      >
        <div className="gallery-frame p-2">
          <Picture
            grid={room.test}
            label={`Your picture before the change. ${describeGrid(room.test)}`}
          />
        </div>
        {wide ? (
          <ArrowRightIcon
            className="size-5 text-muted-foreground"
            aria-hidden="true"
          />
        ) : null}
        <div className="relative">
          <div
            key={shakeKey}
            className={cn(
              "gallery-frame p-2.5",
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
  );

  const tools = (
    <>
      <ToolButton
        label="Copy your picture"
        onClick={() => (
          touched(), setCanvas(cloneGrid(room.test)), setHinted(new Set())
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
    </>
  );

  const checkButton = (
    <button
      type="button"
      onClick={check}
      className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary px-6 font-display text-lg font-bold text-primary-foreground shadow-soft transition-transform hover:scale-[1.02] active:scale-95"
    >
      <CheckIcon className="size-5" /> Check
    </button>
  );

  const controls = (wide: boolean) =>
    solved ? (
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
    ) : (
      <div className="flex w-full flex-col items-center gap-3">
        <Palette selected={selected} onSelect={setSelected} />
        {wide ? (
          <>
            <div className="flex items-center gap-2">{tools}</div>
            <div className="flex w-full">{checkButton}</div>
          </>
        ) : (
          <div className="flex w-full items-center gap-2">
            {tools}
            <span className="w-1" />
            {checkButton}
          </div>
        )}
        <p
          aria-live="polite"
          className="min-h-5 text-center text-sm font-medium text-muted-foreground"
        >
          {feedback}
        </p>
      </div>
    );

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden",
        immersive
          ? "fixed inset-0 z-30 bg-background"
          : "h-[calc(100dvh-var(--header-h))]",
      )}
    >
      <div className="mx-auto flex w-full max-w-5xl shrink-0 items-center gap-2 px-3 pt-2 sm:px-4">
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

      <FitStage
        tall={{ w: 420, h: 820 }}
        wide={{ w: 1040, h: 540 }}
        className="m-2"
      >
        {(mode) =>
          mode === "wide" ? (
            <div className="grid h-full grid-cols-[250px_1fr_210px] gap-4">
              <section
                aria-label="Three pictures and how each one changed"
                className="grid grid-rows-3 gap-3"
              >
                {exhibits("row")}
              </section>
              {work(true)}
              <div className="flex flex-col justify-center">
                {controls(true)}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col gap-3">
              <section
                aria-label="Three pictures and how each one changed"
                className="grid shrink-0 grid-cols-3 gap-2"
              >
                {exhibits("stack")}
              </section>
              {work(false)}
              <div className="flex h-[200px] shrink-0 flex-col justify-center">
                {controls(false)}
              </div>
            </div>
          )
        }
      </FitStage>
    </div>
  );
}

/**
 * One exhibit: the picture before and after the hidden change. The "after" plays the change as a
 * sweep of colour when the room opens, and again whenever it's tapped.
 */
function ExhibitCard({
  exhibit,
  index,
  layout,
}: {
  exhibit: Exhibit;
  index: number;
  /** Before above after (tall screens) or beside it (wide screens). */
  layout: "stack" | "row";
}) {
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
        sound.play("pick");
        play(260);
      }}
      aria-label={`Exhibit ${ROMAN[index]}. Before: ${describeGrid(exhibit.before)}. After: ${describeGrid(exhibit.after)}. Tap to watch it change.`}
      className="group flex items-center rounded-2xl bg-wall p-2 transition-transform duration-150 active:scale-95"
    >
      <div
        className={cn(
          "flex w-full items-center gap-1.5",
          layout === "stack" ? "flex-col" : "flex-row",
        )}
      >
        <div
          className={cn(
            "gallery-frame p-1.5",
            layout === "stack" ? "w-full" : "min-w-0 flex-1",
          )}
        >
          <Picture grid={exhibit.before} label="" />
        </div>
        <ArrowRightIcon
          className={cn(
            "size-4 shrink-0 text-muted-foreground",
            layout === "stack" && "rotate-90",
          )}
          aria-hidden="true"
        />
        <div
          className={cn(
            "gallery-frame p-1.5 transition-transform group-hover:scale-[1.03]",
            layout === "stack" ? "w-full" : "min-w-0 flex-1",
          )}
        >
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
  }, []);
  return (
    <section
      aria-live="polite"
      className="animate-rise w-full rounded-3xl border bg-card p-4 text-center shadow-lift"
    >
      <StarRow stars={award.stars} size="size-8" animate className="gap-2" />
      <h2 className="mt-1 font-display text-xl font-bold leading-tight">
        {room.ruleTitle}
      </h2>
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
        {award.rankUp ? (
          <a
            href={href("/rank")}
            className="animate-pop inline-flex items-center gap-1.5 rounded-full bg-foreground px-3 py-1 font-semibold text-background"
            style={{ animationDelay: "900ms" }}
          >
            <span
              aria-hidden="true"
              className="size-3 rounded-full"
              style={{ background: award.rankUp.colour }}
            />
            New rank: {award.rankUp.name}
          </a>
        ) : null}
        <NewBadges keys={award.badges} delay={1000} />
      </div>

      <div className="mt-3 flex items-center justify-center gap-2">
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
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-primary px-4 font-display text-lg font-bold text-primary-foreground shadow-soft transition-transform hover:scale-[1.02] active:scale-95"
        >
          {next ? "Next room" : "More rooms"}{" "}
          <ArrowRightIcon className="size-5" />
        </a>
      </div>
    </section>
  );
}

import {
  diffCount,
  emptyGrid,
  cloneGrid,
  gridsEqual,
  roomIdsOf,
  shareText,
  wingOfRoom,
  type Color,
  type Grid,
  type Room,
} from "@skaddosh/frames";
import { gameOf, PLAY_KUDOS, type Award } from "@skaddosh/play-core";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CopyIcon, LightbulbIcon, RotateCcwIcon, Share2Icon, Trash2Icon } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { KudosAmount, KudosMark, StarRow, SupernovaStar } from "../../components/kudos";
import { cn } from "../../lib/cn";
import { usePlay } from "../../lib/play-store";
import { href } from "../../lib/router";
import { Canvas, describeGrid, Palette, Picture } from "./grid";
import { DIFFICULTY_LABEL, friendlyDate, GAME_ID, isWingOpen, nextRoomId, roomLabel } from "./progress";

const ROMAN = ["I", "II", "III"];

const REASON_LABEL: Record<Award["lines"][number]["reason"], string> = {
  stars: "New stars",
  daily: "Today's room",
  streak: "Streak bonus",
  supernova: "Wing went supernova",
  starter: "Welcome",
  hint: "Hint",
};

export function RoomPage({ room, dailyKey }: { room: Room; dailyKey?: string }) {
  const { state, solve, spendHint } = usePlay();
  const found = wingOfRoom(room.id);
  const locked = found ? !isWingOpen(state, found.wing) : false;
  const best = gameOf(state, GAME_ID).rooms[room.id]?.stars ?? 0;
  const size = room.test.length;

  const [canvas, setCanvas] = useState<Grid>(() => emptyGrid(size));
  const [selected, setSelected] = useState<Color>(1);
  const [attempts, setAttempts] = useState<Grid[]>([]);
  const [hints, setHints] = useState(0);
  const [hinted, setHinted] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [award, setAward] = useState<Award | null>(null);
  const [copied, setCopied] = useState(false);

  const reset = () => {
    setCanvas(emptyGrid(size));
    setAttempts([]);
    setHints(0);
    setHinted(new Set());
    setFeedback(null);
    setAward(null);
    setCopied(false);
  };
  // A new room starts with a clean canvas.
  useEffect(reset, [room.id, size]);

  const solved = award !== null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (solved || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-5]$/.test(e.key)) setSelected(Number(e.key) as Color);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [solved]);

  const paint = (r: number, c: number, color: Color) => {
    setFeedback(null);
    setCanvas((g) => {
      const next = cloneGrid(g);
      next[r]![c] = color;
      return next;
    });
  };

  const check = () => {
    const tries = [...attempts, cloneGrid(canvas)];
    setAttempts(tries);
    if (gridsEqual(canvas, room.answer)) {
      setFeedback(null);
      setAward(
        solve({
          gameId: GAME_ID,
          roomId: room.id,
          checks: tries.length,
          hints,
          dailyKey,
          group: found ? { id: found.wing.id, roomIds: roomIdsOf(found.wing) } : undefined,
        }),
      );
      return;
    }
    const off = diffCount(canvas, room.answer);
    setFeedback(off === 1 ? "Close. One cell is off." : `Not quite. ${off} cells are off.`);
    setShakeKey((k) => k + 1);
  };

  const hint = () => {
    const wrong: Array<[number, number]> = [];
    canvas.forEach((row, r) => row.forEach((v, c) => v !== room.answer[r]![c] && wrong.push([r, c])));
    if (!wrong.length) return;
    if (!spendHint(GAME_ID, room.id)) {
      setFeedback(`A hint costs ${PLAY_KUDOS.HINT_COST} Kudos, and your balance is lower than that.`);
      return;
    }
    const [r, c] = wrong[0]!;
    paint(r, c, room.answer[r]![c]!);
    setHints((h) => h + 1);
    setHinted((s) => new Set(s).add(`${r},${c}`));
    setFeedback("One cell is now painted the way the rule paints it.");
  };

  const shareLabel = dailyKey ? `Today's Room · ${friendlyDate(dailyKey)}` : roomLabel(room.id);
  const share = async () => {
    const text = shareText({
      label: shareLabel,
      attempts,
      answer: room.answer,
      solved,
      stars: award?.stars ?? 0,
      hintsUsed: hints,
    });
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // The player closed the share sheet.
    }
  };

  const next = nextRoomId(room.id);
  const title = dailyKey ? `${friendlyDate(dailyKey)} · a new room for everyone, every day` : roomLabel(room.id);

  if (locked && found) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">{found.wing.name} is still closed</h1>
        <p className="mt-2 text-muted-foreground">Solve a few more rooms in the wing before it, and this one opens.</p>
        <a href={href("/frames")} className="mt-6 inline-flex rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground">
          Back to the gallery
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href={href("/frames")} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-4" /> Frames
        </a>
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <span className="rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider">{DIFFICULTY_LABEL[room.difficulty]}</span>
          {best ? <StarRow stars={best} /> : null}
        </span>
      </div>

      <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">{room.title}</h1>
      <p className="mt-1 text-muted-foreground">{title}</p>

      <section aria-labelledby="exhibits" className="mt-8">
        <h2 id="exhibits" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Three pictures, one hidden rule
        </h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          {room.exhibits.map((ex, i) => (
            <figure key={i} className="rounded-2xl bg-wall p-4">
              <div className="mx-auto flex max-w-72 items-center gap-2 sm:max-w-none">
                <div className="gallery-frame flex-1 p-2">
                  <Picture grid={ex.before} label={`Exhibit ${ROMAN[i]}, before. ${describeGrid(ex.before)}`} />
                </div>
                <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="gallery-frame flex-1 p-2">
                  <Picture grid={ex.after} label={`Exhibit ${ROMAN[i]}, after. ${describeGrid(ex.after)}`} />
                </div>
              </div>
              <figcaption className="mt-3 text-center text-xs font-medium uppercase tracking-widest text-muted-foreground">Exhibit {ROMAN[i]}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section aria-labelledby="your-frame" className="mt-10">
        <h2 id="your-frame" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Your frame: paint what the rule does to this picture
        </h2>
        <div className="mt-4 grid items-start gap-6 rounded-2xl bg-wall p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.6fr)]">
          <div className="mx-auto w-full max-w-56">
            <div className="gallery-frame p-2.5">
              <Picture grid={room.test} label={`The fourth picture, before. ${describeGrid(room.test)}`} />
            </div>
            <p className="mt-2 text-center text-xs font-medium uppercase tracking-widest text-muted-foreground">Before</p>
          </div>
          <ArrowRightIcon className="mx-auto hidden size-5 self-center text-muted-foreground md:block" aria-hidden="true" />
          <div className="mx-auto w-full max-w-sm">
            <div key={shakeKey} className={cn("gallery-frame p-3", shakeKey > 0 && !solved && "animate-shake", solved && "ring-4 ring-verified/60")}>
              <Canvas grid={canvas} selected={selected} onPaint={paint} hinted={hinted} disabled={solved} />
            </div>
            <p className="mt-2 text-center text-xs font-medium uppercase tracking-widest text-muted-foreground">After, painted by you</p>
          </div>
        </div>

        {!solved ? (
          <div className="mx-auto mt-6 flex max-w-xl flex-col items-center gap-5">
            <Palette selected={selected} onSelect={setSelected} />
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCanvas(cloneGrid(room.test));
                  setHinted(new Set());
                  setFeedback(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                <CopyIcon className="size-4" /> Copy the before
              </button>
              <button
                type="button"
                onClick={() => {
                  setCanvas(emptyGrid(size));
                  setHinted(new Set());
                  setFeedback(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                <Trash2Icon className="size-4" /> Clear
              </button>
              <button
                type="button"
                onClick={hint}
                className="inline-flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                <LightbulbIcon className="size-4" /> Hint <span className="inline-flex items-center gap-1 text-muted-foreground">· {PLAY_KUDOS.HINT_COST} <KudosMark /></span>
              </button>
              <button
                type="button"
                onClick={check}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground shadow-soft hover:opacity-90"
              >
                <CheckIcon className="size-4" /> Check
              </button>
            </div>
            <p aria-live="polite" className="min-h-6 text-center text-sm text-muted-foreground">
              {feedback ?? (attempts.length ? `${attempts.length} ${attempts.length === 1 ? "check" : "checks"} so far.` : "Solve on the first check, with no hints, for three stars.")}
            </p>
          </div>
        ) : null}
      </section>

      {award ? (
        <SolvedPanel
          room={room}
          award={award}
          checks={attempts.length}
          hints={hints}
          next={dailyKey ? null : next}
          onShare={share}
          copied={copied}
          onReplay={reset}
          isDaily={!!dailyKey}
        />
      ) : null}
    </div>
  );
}

function SolvedPanel(props: SolvedPanelProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);
  return <SolvedCard {...props} panelRef={ref} />;
}

interface SolvedPanelProps {
  room: Room;
  award: Award;
  checks: number;
  hints: number;
  next: string | null;
  onShare: () => void;
  copied: boolean;
  onReplay: () => void;
  isDaily: boolean;
}

function SolvedCard({
  room,
  award,
  checks,
  hints,
  next,
  onShare,
  copied,
  onReplay,
  isDaily,
  panelRef,
}: SolvedPanelProps & { panelRef: RefObject<HTMLElement | null> }) {
  const found = useMemo(() => wingOfRoom(room.id), [room.id]);
  return (
    <section ref={panelRef} aria-live="polite" className="animate-rise relative mx-auto mt-8 max-w-xl overflow-hidden rounded-2xl border bg-card p-6 text-center shadow-lift">
      {award.supernova ? (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
          <span className="animate-burst size-40 rounded-full brand-gradient opacity-60 blur-2xl" />
        </div>
      ) : null}
      <div className="relative">
        <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">The hidden rule</p>
        <h2 className="mt-1 font-display text-2xl font-bold">{room.ruleTitle}</h2>
        <StarRow stars={award.stars} size="size-9" animate className="mt-4 gap-2" />
        <p className="mt-2 text-sm text-muted-foreground">
          Solved in {checks} {checks === 1 ? "check" : "checks"}
          {hints ? ` with ${hints} ${hints === 1 ? "hint" : "hints"}` : ""}.
        </p>

        {award.supernova && found ? (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full brand-gradient px-4 py-1.5 text-sm font-semibold text-white">
            <SupernovaStar className="size-4" /> {found.wing.name} went supernova
          </p>
        ) : null}

        {award.lines.length ? (
          <ul className="mx-auto mt-5 max-w-xs space-y-1.5 text-sm">
            {award.lines.map((line) => (
              <li key={line.reason} className="flex items-center justify-between">
                <span className="text-muted-foreground">{line.reason === "streak" && award.streak ? `Streak bonus, day ${award.streak}` : REASON_LABEL[line.reason]}</span>
                <KudosAmount value={line.amount} sign />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 text-sm text-muted-foreground">You've already earned these stars, so this replay adds no Kudos.</p>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {isDaily ? (
            <button type="button" onClick={onShare} className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium hover:bg-muted">
              <Share2Icon className="size-4" /> {copied ? "Copied" : "Share result"}
            </button>
          ) : (
            <button type="button" onClick={onReplay} className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium hover:bg-muted">
              <RotateCcwIcon className="size-4" /> Play again
            </button>
          )}
          <a
            href={href(next ? `/frames/${next}` : "/frames")}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
          >
            {next ? "Next room" : "Back to the gallery"} <ArrowRightIcon className="size-4" />
          </a>
        </div>
      </div>
    </section>
  );
}

import {
  chapterEndedBy,
  CHAPTERS,
  firstShiftOf,
  shiftSpec,
  starsForShift,
  type Cleared,
  type ConveyorState,
  type Trait,
  type Tree,
} from '@skaddosh/conveyor';
import { dueChapter, FIELDS, isRevealed, recallQuestion } from '@skaddosh/fields';
import { badgeKey, gameOf, type RunAward } from '@skaddosh/play-core';
import { useEffect, useRef, useState } from 'react';
import {
  FieldNotes,
  FieldReport,
  RecallCard,
  type ReportLook,
} from '../../components/field-report';
import { useFields } from '../../lib/fields';
import { buzz } from '../../lib/haptics';
import { usePlay } from '../../lib/play-store';
import { sound } from '../../lib/sound';
import {
  ArcadeFrame,
  Legend,
  Overlay,
  PlayButton,
  RunResult,
  useStartKeys,
} from '../shared/arcade-shell';
import { BLACK, ConveyorRunner, FLOOR, HAZARD, STENCIL, type Hud } from './runner';

export const CONVEYOR_ID = 'conveyor';
/**
 * The field notes have their own id: the binary notes this game used to teach are kept under
 * 'conveyor', and their reveals mean nothing for decision trees.
 */
const NOTES_ID = 'conveyor-trees';
const FIELD = FIELDS[NOTES_ID]!;
const LOOK: ReportLook = { ink: BLACK, paper: '#f4efe3', accent: '#b4561a', font: STENCIL };

interface Result {
  game: ConveyorState;
  award: RunAward;
}

/** A chapter this run revealed, with the numbers its report quotes. */
interface Report {
  chapter: number;
  values: Record<string, string | number>;
}

const EMPTY_HUD: Hud = {
  score: 0,
  shift: 1,
  lives: 3,
  delivered: 0,
  total: 10,
  streak: 0,
  held: true,
};

/** The feats a finished run earned, as badge keys. */
export function featsOf(game: ConveyorState, allNotes: boolean): string[] {
  const feats: string[] = [];
  if (game.cleared.some((c) => c.shift >= 3 && c.mistakes === 0)) feats.push('clean-shift');
  if (game.bestStreak >= 50) feats.push('streak-50');
  if (game.cleared.some((c) => c.shift >= 8)) feats.push('night-shift');
  if (allNotes) feats.push('field-notes');
  return feats.map((id) => badgeKey(id, CONVEYOR_ID));
}

/** The numbers a chapter's report quotes, from the shift that ended it. */
export function valuesOf(cleared: Cleared): Record<string, string | number> {
  return {
    shift: cleared.shift,
    tree: cleared.tree,
    questions: cleared.questions,
    depth: cleared.depth,
    ignored: cleared.ignored.length
      ? cleared.ignored.map((t) => NAMES[t]).join(' and ')
      : 'nothing',
    right: cleared.delivered - cleared.mistakes,
  };
}

/** Each trait as a question, and in plain words. */
const ASKS: Record<Trait, string> = {
  big: 'Big?',
  heavy: 'Heavy?',
  red: 'Red?',
  fragile: 'Fragile?',
};
const NAMES: Record<Trait, string> = {
  big: 'size',
  heavy: 'weight',
  red: 'colour',
  fragile: 'fragility',
};

export function ConveyorPage() {
  const { state, finishRun } = usePlay();
  const fields = useFields();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runnerRef = useRef<ConveyorRunner | null>(null);
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  // A question from an earlier chapter, once, before the first shift.
  const [recall] = useState(() => dueChapter(fields.state, NOTES_ID));
  const [phase, setPhase] = useState<'recall' | 'ready' | 'play' | 'over' | 'report' | 'notes'>(
    recall ? 'recall' : 'ready',
  );
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [maths, setMaths] = useState(false);
  const best = gameOf(state, CONVEYOR_ID).best?.score ?? 0;
  const known = (n: number) => isRevealed(fields.state, NOTES_ID, n);
  const shown = FIELD.chapters.filter((c) => known(c.n)).length;
  // A chapter can be started from once the one before it has been revealed.
  const starts = FIELD.chapters.filter((c) => c.n === 1 || known(c.n - 1)).map((c) => c.n);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const runner = new ConveyorRunner(canvas, {
      onHud: setHud,
      onOver: (game) => {
        // Every chapter this run finished for the first time reveals its report.
        const f = fieldsRef.current;
        const fresh: Report[] = [];
        for (const cleared of game.cleared) {
          const chapter = chapterEndedBy(cleared.shift);
          if (!chapter || isRevealed(f.state, NOTES_ID, chapter)) continue;
          const values = valuesOf(cleared);
          f.reveal(NOTES_ID, chapter, values);
          fresh.push({ chapter, values });
        }
        const revealed =
          FIELD.chapters.filter((c) => isRevealed(f.state, NOTES_ID, c.n)).length + fresh.length;
        const award = finishRef.current({
          gameId: CONVEYOR_ID,
          score: game.score,
          galaxy: game.shift,
          stageName: 'Shifts',
          clears: game.cleared.map((c) => ({
            id: `shift-${c.shift}`,
            stars: starsForShift(c.mistakes),
          })),
          feats: featsOf(game, revealed === CHAPTERS),
        });
        setReports(fresh);
        setResult({ game, award });
        setPhase('over');
      },
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    runnerRef.current = runner;
    return () => runner.destroy();
  }, []);

  useEffect(() => runnerRef.current?.setMaths(maths), [maths]);

  const start = (chapter = 1) => {
    runnerRef.current?.start(firstShiftOf(chapter));
    setResult(null);
    setReports([]);
    setHud({ ...EMPTY_HUD, shift: firstShiftOf(chapter) });
    setPhase('play');
    buzz(8);
  };
  useStartKeys(phase === 'ready' || phase === 'over', () => start());

  const cleared = result?.game.cleared ?? [];
  const report = reports[0];
  const pill = 'rounded-sm border-2 px-2.5 py-1 text-sm font-bold';
  return (
    <ArcadeFrame
      ref={canvasRef}
      mood="factory"
      tone="light"
      label="Conveyor Panic"
      background={FLOOR}
      center={
        phase === 'play' ? (
          <>
            <span className="text-4xl tabular-nums short:text-3xl" style={{ fontFamily: STENCIL }}>
              {hud.score.toLocaleString()}
            </span>
            {hud.streak >= 5 ? (
              <span
                className="mt-0.5 rounded-sm px-2 py-0.5 text-xs font-bold"
                style={{ background: BLACK, color: HAZARD }}
              >
                {hud.streak} in a row
              </span>
            ) : null}
          </>
        ) : null
      }
      bottom={
        phase === 'play' ? (
          <div className="mx-auto flex max-w-md flex-col gap-2 px-4">
            {hud.held ? (
              <button
                type="button"
                onClick={() => runnerRef.current?.run()}
                className="animate-pop mx-auto rounded-sm border-2 px-5 py-1.5 text-lg uppercase"
                style={{ borderColor: BLACK, background: HAZARD, fontFamily: STENCIL }}
              >
                Run the belt
              </button>
            ) : (
              <div className="flex items-center gap-3 text-sm font-bold">
                <span className="shrink-0 uppercase" style={{ fontFamily: STENCIL }}>
                  Shift {hud.shift}
                </span>
                <span
                  className="relative h-3 flex-1 overflow-hidden rounded-sm border-2"
                  style={{ borderColor: BLACK, background: '#ece6d8' }}
                  aria-label={`${hud.delivered} of ${hud.total} crates`}
                >
                  <span
                    className="absolute inset-y-0 left-0 transition-[width] duration-200"
                    style={{
                      width: `${(100 * hud.delivered) / Math.max(1, hud.total)}%`,
                      background: HAZARD,
                    }}
                  />
                </span>
                <span className="flex shrink-0 gap-1.5" aria-label={`${hud.lives} lives`}>
                  {[0, 1, 2].map((i) => (
                    <Lamp key={i} lit={i < hud.lives} />
                  ))}
                </span>
              </div>
            )}
          </div>
        ) : null
      }
    >
      {phase === 'recall' && recall ? (
        <Overlay>
          <RecallCard
            question={recallQuestion(
              FIELD.chapters[recall - 1]!,
              fields.state.cards[`${NOTES_ID}:${recall}`]!,
            )}
            look={LOOK}
            onAnswer={(right) => fields.answer(NOTES_ID, recall, right)}
            onDone={() => setPhase('ready')}
            onLater={() => {
              fields.snooze(NOTES_ID, recall);
              setPhase('ready');
            }}
          />
        </Overlay>
      ) : null}

      {phase === 'ready' ? (
        <Overlay>
          <h1
            className="text-5xl uppercase leading-none tracking-tight sm:text-6xl short:text-4xl"
            style={{ fontFamily: STENCIL }}
          >
            Conveyor
            <br />
            <span className="mt-1 inline-block px-2" style={{ background: BLACK, color: HAZARD }}>
              Panic
            </span>
          </h1>
          <div className="mt-6 grid grid-cols-3 gap-5 text-xs font-semibold sm:text-sm short:mt-3">
            <Legend label="Tap a point to change its question">
              <span
                className="grid h-7 place-items-center rounded-md border-2 px-1.5 text-sm font-bold"
                style={{ background: '#f4efe3', borderColor: BLACK }}
              >
                Big?
              </span>
            </Legend>
            <Legend label="Each crate to the bay that fits it">
              <span
                className="grid size-7 place-items-center rounded-sm border-2"
                style={{ background: '#c99d62', borderColor: BLACK }}
              >
                <span
                  className="size-3 rounded-full border-[1.5px]"
                  style={{ background: '#d8452b', borderColor: BLACK }}
                />
              </span>
            </Legend>
            <Legend label="Three wrong bays and the line stops">
              <Lamp lit />
            </Legend>
          </div>
          <PlayButton onClick={() => start(starts[starts.length - 1] ?? 1)} label="Clock in" />
          {starts.length > 1 ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 short:mt-2">
              <span className="text-sm opacity-70">Start at</span>
              {starts.map((n, i) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => start(n)}
                  className={pill}
                  // The last one is where Clock in starts.
                  style={{
                    borderColor: BLACK,
                    background: i === starts.length - 1 ? BLACK : '#fff',
                    color: i === starts.length - 1 ? HAZARD : BLACK,
                    fontFamily: STENCIL,
                  }}
                >
                  Shift {firstShiftOf(n)}
                </button>
              ))}
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm short:mt-2">
            {best ? <span className="opacity-70">Best {best.toLocaleString()}</span> : null}
            {shown ? (
              <button
                type="button"
                onClick={() => {
                  sound.play('tap');
                  setPhase('notes');
                }}
                className={pill}
                style={{ borderColor: BLACK, background: '#fff' }}
                aria-label={`Field notes, ${shown} of ${CHAPTERS}`}
              >
                Notes {shown}/{CHAPTERS}
              </button>
            ) : null}
            {shown ? (
              <button
                type="button"
                aria-pressed={maths}
                onClick={() => setMaths((m) => !m)}
                className={pill}
                style={{
                  borderColor: BLACK,
                  background: maths ? BLACK : '#fff',
                  color: maths ? HAZARD : BLACK,
                }}
              >
                Show the maths
              </button>
            ) : null}
          </div>
        </Overlay>
      ) : null}

      {phase === 'notes' ? (
        <Overlay>
          <FieldNotes
            field={FIELD}
            state={fields.state}
            look={LOOK}
            sealed={(n) => `Sealed until shift ${n * 3} is done`}
            intro="Every three shifts end with a report on what you were really building."
            replay={replayOf}
            onClose={() => setPhase('ready')}
          />
        </Overlay>
      ) : null}

      {phase === 'over' && result ? (
        <RunResult
          title={`Shift ${result.game.shift}`}
          score={result.game.score}
          award={result.award}
          stars={cleared.length ? Math.max(...cleared.map((c) => starsForShift(c.mistakes))) : 0}
          starLabel={`${cleared.length} ${cleared.length === 1 ? 'shift' : 'shifts'} done`}
          onAgain={() => start(starts[starts.length - 1] ?? 1)}
          extra={
            report ? (
              <button
                type="button"
                onClick={() => {
                  sound.play('tap');
                  setPhase('report');
                }}
                className="animate-pop mt-5 rounded-sm border-2 px-4 py-2 text-lg"
                style={{
                  borderColor: BLACK,
                  background: HAZARD,
                  fontFamily: STENCIL,
                  animationDelay: '900ms',
                }}
              >
                Read your field report
              </button>
            ) : null
          }
        />
      ) : null}

      {phase === 'report' && report ? (
        <Overlay>
          <FieldReport
            key={report.chapter}
            field={FIELD}
            chapter={FIELD.chapters[report.chapter - 1]!}
            values={report.values}
            replay={replayOf(report.chapter, report.values)}
            look={LOOK}
            onAnswer={() => {}}
            onDone={() => {
              setReports((r) => r.slice(1));
              setPhase(reports.length > 1 ? 'report' : 'ready');
            }}
            doneLabel={reports.length > 1 ? 'Next report' : 'Back to the line'}
          />
        </Overlay>
      ) : null}
    </ArcadeFrame>
  );
}

/** A report's figure: the tree that sorted the shift which ended the chapter. */
function replayOf(_chapter: number, values: Record<string, string | number>) {
  const shift = Number(values.shift);
  return Number.isInteger(shift) && shift >= 1 ? <TreeFigure tree={shiftSpec(shift).tree} /> : null;
}

/** Where a tree's questions and leaves sit, row by row, with leaves spread evenly. */
interface Placed {
  x: number;
  row: number;
  ask?: Trait;
  kids: Placed[];
  side?: 'no' | 'yes';
}

function place(tree: Tree | undefined, row: number, next: { leaf: number }): Placed {
  if (!tree) return { x: next.leaf++, row, kids: [] };
  const no = { ...place(tree.no, row + 1, next), side: 'no' as const };
  const yes = { ...place(tree.yes, row + 1, next), side: 'yes' as const };
  return { x: (no.x + yes.x) / 2, row, ask: tree.ask, kids: [no, yes] };
}

function flatten(p: Placed): Placed[] {
  return [p, ...p.kids.flatMap(flatten)];
}

/** A decision tree as a diagram: questions in boxes, no to the left, yes to the right, bays below. */
function TreeFigure({ tree }: { tree: Tree }) {
  const next = { leaf: 0 };
  const root = place(tree, 0, next);
  const all = flatten(root);
  const rows = Math.max(...all.map((p) => p.row)) + 1;
  const W = 260;
  const step = W / next.leaf;
  const X = (p: Placed) => (p.x + 0.5) * step;
  const Y = (p: Placed) => 18 + p.row * 44;
  const H = 18 + (rows - 1) * 44 + 22;
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full rounded-2xl border-2 bg-white"
        style={{ borderColor: BLACK }}
        role="img"
        aria-label={`A decision tree with ${all.filter((p) => p.ask).length} questions`}
      >
        {all.flatMap((p) =>
          p.kids.map((k) => (
            <g key={`${X(p)}-${Y(p)}-${k.side}`}>
              <line x1={X(p)} y1={Y(p)} x2={X(k)} y2={Y(k)} stroke="#9a9384" strokeWidth={1.5} />
              <text
                x={(X(p) + X(k)) / 2 + (k.side === 'yes' ? 9 : -9)}
                y={(Y(p) + Y(k)) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={9}
                fill="#7a7466"
              >
                {k.side}
              </text>
            </g>
          )),
        )}
        {all.map((p) =>
          p.ask ? (
            <g key={`n${X(p)}-${Y(p)}`}>
              <rect
                x={X(p) - 26}
                y={Y(p) - 10}
                width={52}
                height={20}
                rx={6}
                fill={HAZARD}
                stroke={BLACK}
                strokeWidth={1.5}
              />
              <text
                x={X(p)}
                y={Y(p) + 0.5}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10}
                fontWeight={700}
              >
                {ASKS[p.ask]}
              </text>
            </g>
          ) : (
            <rect
              key={`l${X(p)}-${Y(p)}`}
              x={X(p) - 9}
              y={Y(p) - 8}
              width={18}
              height={14}
              rx={2}
              fill="#9aa0a3"
              stroke={BLACK}
              strokeWidth={1.2}
            />
          ),
        )}
      </svg>
      <figcaption className="mt-2 text-center text-sm">
        One tree that sorts this shift: every crate answers its way down to one bay.
      </figcaption>
    </figure>
  );
}

function Lamp({ lit }: { lit?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
      <circle
        cx={8}
        cy={8}
        r={6.5}
        fill={lit ? '#f28a1e' : 'transparent'}
        stroke={BLACK}
        strokeWidth={2}
      />
      {lit ? <circle cx={6} cy={6} r={1.8} fill="#ffd9a0" /> : null}
    </svg>
  );
}

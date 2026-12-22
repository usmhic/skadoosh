import {
  bitsOf,
  chapterEndedBy,
  CHAPTERS,
  firstShiftOf,
  starsForShift,
  type Cleared,
  type ConveyorState,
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
import { BLACK, ConveyorRunner, FLOOR, HAZARD, LAMP, STENCIL, type Hud } from './runner';

export const CONVEYOR_ID = 'conveyor';
const FIELD = FIELDS[CONVEYOR_ID]!;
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
  const example = cleared.example ?? { value: 0, depth: 1 };
  const bits = bitsOf(example.value, example.depth);
  return {
    right: cleared.delivered - cleared.mistakes,
    depth: example.depth,
    flips: cleared.autoFlips,
    exValue: example.value,
    exBits: bits.map((b) => (b ? '1' : '0')).join(''),
    exLamps: bits.map((b) => (b ? '●' : '○')).join(''),
    exRoute: bits.map((b) => (b ? 'right' : 'left')).join(', '),
    exSum: `${bits.map((b, i) => (b ? 2 ** (bits.length - 1 - i) : 0)).join(' + ')} = ${example.value}`,
  };
}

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
  const [recall] = useState(() => dueChapter(fields.state, CONVEYOR_ID));
  const [phase, setPhase] = useState<'recall' | 'ready' | 'play' | 'over' | 'report' | 'notes'>(
    recall ? 'recall' : 'ready',
  );
  const [hud, setHud] = useState<Hud>(EMPTY_HUD);
  const [result, setResult] = useState<Result | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [maths, setMaths] = useState(false);
  const best = gameOf(state, CONVEYOR_ID).best?.score ?? 0;
  const known = (n: number) => isRevealed(fields.state, CONVEYOR_ID, n);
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
          if (!chapter || isRevealed(f.state, CONVEYOR_ID, chapter)) continue;
          const values = valuesOf(cleared);
          f.reveal(CONVEYOR_ID, chapter, values);
          fresh.push({ chapter, values });
        }
        const revealed =
          FIELD.chapters.filter((c) => isRevealed(f.state, CONVEYOR_ID, c.n)).length + fresh.length;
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
          <div className="mx-auto flex max-w-md items-center gap-3 px-4 text-sm font-bold">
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
        ) : null
      }
    >
      {phase === 'recall' && recall ? (
        <Overlay>
          <RecallCard
            question={recallQuestion(
              FIELD.chapters[recall - 1]!,
              fields.state.cards[`${CONVEYOR_ID}:${recall}`]!,
            )}
            look={LOOK}
            onAnswer={(right) => fields.answer(CONVEYOR_ID, recall, right)}
            onDone={() => setPhase('ready')}
            onLater={() => {
              fields.snooze(CONVEYOR_ID, recall);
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
            <Legend label="Tap a yellow point to swing it">
              <span
                className="grid size-7 place-items-center rounded-full border-2 text-sm"
                style={{ background: HAZARD, borderColor: BLACK }}
              >
                ↓
              </span>
            </Legend>
            <Legend label="Each crate to its own bay">
              <span
                className="flex h-6 items-center gap-1 rounded-sm border-2 px-1"
                style={{ background: '#2f6fb3', borderColor: BLACK }}
              >
                <Bulb lit />
                <Bulb />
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
            intro="Every three shifts end with a report on what you were really doing."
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

/** A report's figure, from the numbers it quotes. */
function replayOf(chapter: number, values: Record<string, string | number>) {
  if (chapter === 4) return <Counter />;
  const value = Number(values.exValue);
  const depth = Number(values.depth);
  return Number.isInteger(value) && depth >= 1 && depth <= 3 ? (
    <Replay value={value} depth={depth} />
  ) : null;
}

/**
 * The example crate's trip redrawn as a binary tree: each fork marked 0 and 1, its route lit, the
 * bays numbered, and the lamps read off as a number.
 */
function Replay({ value, depth }: { value: number; depth: number }) {
  const bits = bitsOf(value, depth);
  const bays = 2 ** depth;
  const W = 240;
  const rowH = 34;
  const xOf = (row: number, i: number) => ((i + 0.5) * W) / 2 ** row;
  const yOf = (row: number) => 14 + row * rowH;
  // The index, along each row, of the node the crate passed.
  const path = bits.reduce<number[]>((p, b) => [...p, p[p.length - 1]! * 2 + (b ? 1 : 0)], [0]);
  const edges: Array<{ row: number; i: number; side: 0 | 1; on: boolean }> = [];
  for (let row = 0; row < depth; row++)
    for (let i = 0; i < 2 ** row; i++)
      for (const side of [0, 1] as const)
        edges.push({
          row,
          i,
          side,
          on: path[row] === i && path[row + 1] === i * 2 + side,
        });
  const H = yOf(depth) + 26;
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full rounded-2xl border-2 bg-white"
        style={{ borderColor: BLACK }}
        role="img"
        aria-label={`The route to bay ${value}: ${bits.map((b) => (b ? 1 : 0)).join('')}`}
      >
        {edges.map(({ row, i, side, on }) => {
          const x1 = xOf(row, i);
          const x2 = xOf(row + 1, i * 2 + side);
          return (
            <g key={`${row}-${i}-${side}`}>
              <line
                x1={x1}
                y1={yOf(row)}
                x2={x2}
                y2={yOf(row + 1)}
                stroke={on ? LAMP : '#bdb6a6'}
                strokeWidth={on ? 3.5 : 1.5}
                strokeLinecap="round"
              />
              <text
                x={(x1 + x2) / 2 + (side ? 5 : -5)}
                y={(yOf(row) + yOf(row + 1)) / 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={9}
                fontWeight={700}
                fill={on ? BLACK : '#9a9384'}
              >
                {side}
              </text>
            </g>
          );
        })}
        {Array.from({ length: depth }, (_, row) =>
          Array.from({ length: 2 ** row }, (_, i) => (
            <circle
              key={`n${row}-${i}`}
              cx={xOf(row, i)}
              cy={yOf(row)}
              r={4.5}
              fill={path[row] === i ? HAZARD : '#e8e2d4'}
              stroke={BLACK}
              strokeWidth={1.5}
            />
          )),
        )}
        {Array.from({ length: bays }, (_, i) => (
          <text
            key={`b${i}`}
            x={xOf(depth, i)}
            y={yOf(depth) + 12}
            textAnchor="middle"
            fontSize={11}
            fontWeight={i === value ? 800 : 500}
            fill={i === value ? BLACK : '#7a7466'}
          >
            {i}
          </text>
        ))}
      </svg>
      <figcaption className="mt-2 text-center text-sm">
        <span className="inline-flex gap-1 align-middle">
          {bits.map((b, i) => (
            <Bulb key={i} lit={b} />
          ))}
        </span>
        {' → '}
        <span className="font-mono font-bold">{bits.map((b) => (b ? '1' : '0')).join('')}</span>
        {' → '}
        {bits
          .map((b, i) => (b ? 2 ** (depth - 1 - i) : 0))
          .join(' + ')} = <b>{value}</b>
      </figcaption>
    </figure>
  );
}

/**
 * Three toggles counting 0 to 7, as lamps: the 1s row flips on every count, the 2s on every
 * second and the 4s on every fourth, as the red points flipped on every crate.
 */
function Counter() {
  const counts = Array.from({ length: 8 }, (_, n) => n);
  const places = [4, 2, 1];
  const W = 240;
  const col = (W - 34) / 8;
  const x = (n: number) => 34 + col * (n + 0.5);
  const y = (row: number) => 30 + row * 24;
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} 104`}
        className="w-full rounded-2xl border-2 bg-white"
        style={{ borderColor: BLACK }}
        role="img"
        aria-label="Counting from 0 to 7 in binary with three lamps"
      >
        {counts.map((n) => (
          <text key={`c${n}`} x={x(n)} y={13} textAnchor="middle" fontSize={11} fontWeight={700}>
            {n}
          </text>
        ))}
        {places.map((p, row) => (
          <g key={p}>
            <text
              x={14}
              y={y(row)}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={10}
              fill="#7a7466"
            >
              {p}s
            </text>
            {counts.map((n) => (
              <circle
                key={n}
                cx={x(n)}
                cy={y(row)}
                r={6}
                fill={n & p ? LAMP : '#f4efe3'}
                stroke={BLACK}
                strokeWidth={1.5}
              />
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="mt-2 text-center text-sm">
        Three toggles count to 7: the 1s flip every count, the 2s every second, the 4s every fourth.
      </figcaption>
    </figure>
  );
}

function Bulb({ lit }: { lit?: boolean }) {
  return (
    <span
      className="inline-block size-2.5 rounded-full border-[1.5px]"
      style={{ background: lit ? LAMP : '#f4efe3', borderColor: BLACK }}
    />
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

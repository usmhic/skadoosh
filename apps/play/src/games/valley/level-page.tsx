import { dueChapter, FIELDS, isRevealed, recallQuestion } from '@skaddosh/fields';
import { badgeKey, type RunAward } from '@skaddosh/play-core';
import {
  bestCost,
  chapterOf,
  costOf,
  endsChapter,
  height,
  hike,
  LEVEL_COUNT,
  levelSpec,
  lowest,
  starsFor,
  stepsFor,
  type Choice,
  type Hike,
  type LevelSpec,
} from '@skaddosh/valley';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { FieldReport, RecallCard } from '../../components/field-report';
import { useFields } from '../../lib/fields';
import { buzz } from '../../lib/haptics';
import { usePlay } from '../../lib/play-store';
import { href, navigate } from '../../lib/router';
import { sound } from '../../lib/sound';
import { BoardFrame, Overlay } from '../shared/arcade-shell';
import { ResultSheet, SheetButton, type SheetLook } from '../shared/lesson-kit';
import { BODY, FONT, LOOK } from './art';
import { REPORT_LOOK } from './map-page';

const ID = 'valley';
const FIELD = FIELDS.valley!;
const SHEET: SheetLook = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.jacket,
  heading: FONT,
  body: BODY,
};
/** Milliseconds per step of the hike. */
const STEP_MS = 110;

type Phase = 'recall' | 'play' | 'walk' | 'result' | 'report';

/** One lesson of Foggy Valley. */
export function ValleyLevelPage({ level }: { level: number }) {
  const [attempt, setAttempt] = useState(0);
  if (level < 1 || level > LEVEL_COUNT) return null;
  return (
    <Lesson
      key={attempt}
      level={level}
      first={attempt === 0}
      onAgain={() => setAttempt((n) => n + 1)}
    />
  );
}

interface Outcome {
  hike: Hike;
  cost: number;
  stars: 0 | 1 | 2 | 3;
  score: number;
}

function Lesson({ level, first, onAgain }: { level: number; first: boolean; onAgain: () => void }) {
  const { finishRun } = usePlay();
  const fields = useFields();
  const spec = useMemo(() => levelSpec(level), [level]);
  const best = useMemo(() => bestCost(spec), [spec]);
  const [choice, setChoice] = useState<Choice>({
    stride: spec.strides[0]!,
    run: spec.runs[0]!,
    batch: spec.batches[spec.batches.length - 1]!,
  });
  const [recall] = useState(() => (first ? dueChapter(fields.state, ID) : null));
  const [phase, setPhase] = useState<Phase>(recall ? 'recall' : 'play');
  const [shown, setShown] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [award, setAward] = useState<RunAward | null>(null);
  const [revealedNow, setRevealedNow] = useState(false);
  const [maths, setMaths] = useState(false);
  const canShowMaths = isRevealed(fields.state, ID, 1);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );

  const steps = stepsFor(spec, choice.batch);
  const walking = phase === 'walk';
  const path = outcome && phase !== 'play' ? outcome.hike.path.slice(0, shown + 1) : [spec.start];

  const start = () => {
    if (phase !== 'play') return;
    const h = hike(spec, choice);
    const cost = costOf(spec, h, choice);
    const stars = starsFor(cost, best);
    const score = stars ? stars * 100 + Math.round(50 * (1 - cost / spec.budget)) : 0;
    const result = { hike: h, cost, stars, score };
    setOutcome(result);
    setShown(0);
    setPhase('walk');
    sound.play('whoosh');
    let i = 0;
    timer.current = window.setInterval(() => {
      i++;
      setShown(i);
      if (i % 2 === 0) sound.play('tick', { pitch: 0.9 + (i % 7) * 0.04 });
      if (i >= h.path.length - 1) {
        clearInterval(timer.current!);
        timer.current = null;
        window.setTimeout(() => finish(result), 450);
      }
    }, STEP_MS);
  };

  const finish = (result: Outcome) => {
    const pass = result.stars > 0;
    sound.play(pass ? 'star' : 'over');
    buzz(pass ? 20 : [30, 40, 30]);
    const chapter = chapterOf(level);
    const reveals = pass && endsChapter(level) && !isRevealed(fields.state, ID, chapter);
    if (reveals) {
      fields.reveal(ID, chapter, valuesOf(spec, choice, result));
      setRevealedNow(true);
    }
    const all =
      FIELD.chapters.filter(
        (c) => isRevealed(fields.state, ID, c.n) || (reveals && c.n === chapter),
      ).length === FIELD.chapters.length;
    const feats: string[] = [];
    if (pass && result.hike.arrived === 1) feats.push('one-stride');
    if (pass && spec.chapter === 2 && choice.run > 0) feats.push('rolling-stone');
    if (result.stars === 3 && spec.land.kind === 'fit' && choice.batch < Math.max(...spec.batches))
      feats.push('small-batches');
    if (all) feats.push('field-notes');
    setAward(
      finishRun({
        gameId: ID,
        score: result.score,
        galaxy: level,
        stageName: 'Lessons',
        clears: result.stars ? [{ id: `level-${level}`, stars: result.stars }] : [],
        feats: feats.map((f) => badgeKey(f, ID)),
      }),
    );
    setPhase('result');
  };

  const done = phase !== 'play';
  return (
    <BoardFrame
      label={`Foggy Valley, lesson ${level}`}
      background={`repeating-linear-gradient(180deg, ${LOOK.mist} 0 56px, ${LOOK.mistDark} 56px 112px)`}
      tone="light"
      mood="meadow"
      back={{ path: '/valley', label: 'Back to the map' }}
      center={
        <div className="text-center leading-none" style={{ color: LOOK.ink }}>
          <p className="text-sm" style={BODY}>
            Lesson {level}
          </p>
          <p className="max-w-[46vw] truncate text-lg" style={FONT}>
            {chapterTitle(spec.chapter)}
          </p>
        </div>
      }
      bottom={
        <p
          className="safe-x mx-auto max-w-md pb-1 text-center text-[15px] leading-snug"
          style={{ ...BODY, color: LOOK.ink }}
        >
          {hintOf(spec)}
        </p>
      }
    >
      <div className="flex w-full max-w-md flex-col items-center gap-2" style={{ color: LOOK.ink }}>
        <p className="text-center text-[15px]" style={BODY}>
          {spec.land.kind === 'fit' ? (
            <>
              You can feel <b>{spec.budget}</b> points in all: <b>{steps}</b> steps at{' '}
              {choice.batch} a step.
            </>
          ) : (
            <>
              Night falls after <b>{spec.budget}</b> steps.
            </>
          )}
        </p>

        <Scene spec={spec} path={path} reveal={done || maths} walking={walking} maths={maths} />

        <div className="grid w-full gap-1.5 text-sm" style={BODY}>
          <ChipRow label={maths ? 'Learning rate' : 'Stride'}>
            {spec.strides.map((s) => (
              <Chip
                key={s}
                on={choice.stride === s}
                disabled={done}
                onClick={() => setChoice({ ...choice, stride: s })}
              >
                {s}
              </Chip>
            ))}
          </ChipRow>
          {spec.runs.length > 1 ? (
            <ChipRow label={maths ? 'Momentum' : 'Run-up'}>
              {spec.runs.map((r) => (
                <Chip
                  key={r}
                  on={choice.run === r}
                  disabled={done}
                  onClick={() => setChoice({ ...choice, run: r })}
                >
                  {maths ? r : r === 0 ? 'None' : r < 0.7 ? 'Some' : 'Lots'}
                </Chip>
              ))}
            </ChipRow>
          ) : null}
          {spec.batches.length > 1 ? (
            <ChipRow label={maths ? 'Batch size' : 'Points felt each step'}>
              {spec.batches.map((b) => (
                <Chip
                  key={b}
                  on={choice.batch === b}
                  disabled={done}
                  onClick={() => setChoice({ ...choice, batch: b })}
                >
                  {b === (spec.land.kind === 'fit' ? spec.land.points.length : 0) ? `All ${b}` : b}
                </Chip>
              ))}
            </ChipRow>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={start}
            disabled={done}
            className="h-12 rounded-full border-2 px-6 text-xl text-white shadow-[0_3px_0_var(--ink)] disabled:opacity-50"
            style={{
              ...FONT,
              background: LOOK.jacket,
              borderColor: LOOK.ink,
              ['--ink' as string]: LOOK.ink,
            }}
          >
            Start walking
          </button>
          {canShowMaths ? (
            <button
              type="button"
              onClick={() => setMaths((m) => !m)}
              aria-pressed={maths}
              className="h-9 rounded-full border-2 px-3 text-sm"
              style={{
                ...BODY,
                borderColor: LOOK.ink,
                background: maths ? LOOK.ink : '#ffffffcc',
                color: maths ? '#fff' : LOOK.ink,
              }}
            >
              Show the maths
            </button>
          ) : null}
        </div>
      </div>

      {phase === 'recall' && recall ? (
        <Overlay>
          <RecallCard
            question={recallQuestion(
              FIELD.chapters[recall - 1]!,
              fields.state.cards[`${ID}:${recall}`]!,
            )}
            look={REPORT_LOOK}
            onAnswer={(right) => fields.answer(ID, recall, right)}
            onDone={() => setPhase('play')}
            onLater={() => {
              fields.snooze(ID, recall);
              setPhase('play');
            }}
          />
        </Overlay>
      ) : null}

      {phase === 'result' && outcome && award ? (
        <ResultSheet
          look={SHEET}
          title={
            outcome.stars
              ? 'Made it to the village!'
              : outcome.hike.lost
                ? 'Thrown off the hill'
                : 'Night fell first'
          }
          stars={outcome.stars}
          score={outcome.score}
          award={award}
          tip={tipOf(spec, outcome)}
          actions={
            <>
              {revealedNow ? (
                <SheetButton look={SHEET} primary onClick={() => setPhase('report')}>
                  Read your field report
                </SheetButton>
              ) : outcome.stars && level < LEVEL_COUNT ? (
                <SheetButton look={SHEET} primary href={href(`/valley/${level + 1}`)}>
                  Next lesson
                </SheetButton>
              ) : null}
              <SheetButton look={SHEET} primary={!outcome.stars} onClick={onAgain}>
                Try again
              </SheetButton>
              <SheetButton look={SHEET} onClick={() => navigate('/valley')}>
                Map
              </SheetButton>
            </>
          }
        >
          <p>
            {outcome.stars
              ? spec.land.kind === 'fit'
                ? `Arrived after feeling ${outcome.cost} points (${outcome.hike.arrived} ${outcome.hike.arrived === 1 ? 'step' : 'steps'}).`
                : `Arrived in ${outcome.cost} ${outcome.cost === 1 ? 'step' : 'steps'}.`
              : outcome.hike.lost
                ? 'The strides were so long the hiker flew off the map.'
                : 'The hiker never settled in the village.'}
          </p>
        </ResultSheet>
      ) : null}

      {phase === 'report' && outcome ? (
        <Overlay>
          <FieldReport
            field={FIELD}
            chapter={FIELD.chapters[spec.chapter - 1]!}
            values={valuesOf(spec, choice, outcome)}
            replay={<LossCurve spec={spec} hike={outcome.hike} />}
            look={REPORT_LOOK}
            onAnswer={() => {}}
            onDone={() =>
              level < LEVEL_COUNT ? navigate(`/valley/${level + 1}`) : navigate('/valley')
            }
            doneLabel={level < LEVEL_COUNT ? 'Next lesson' : 'Back to the map'}
          />
        </Overlay>
      ) : null}
    </BoardFrame>
  );
}

/** The valley: a side view along one line, a map from above for two directions, or the data. */
function Scene({
  spec,
  path,
  reveal,
  walking,
  maths,
}: {
  spec: LevelSpec;
  path: number[][];
  reveal: boolean;
  walking: boolean;
  maths: boolean;
}) {
  const land = spec.land;
  const here = path[path.length - 1]!;
  const box = 'w-full max-w-[min(28rem,calc(100dvh-24rem))] rounded-2xl border-2 bg-white/70';

  if (land.kind === 'bowl') {
    const levels = [4, 16, 36, 64, 100, 160];
    return (
      <svg
        viewBox="0 0 100 100"
        className={box}
        style={{ borderColor: LOOK.ink }}
        role="img"
        aria-label="A map of the valley from above"
      >
        <rect width={100} height={100} fill={LOOK.hill} opacity={0.25} />
        {levels.map((h) => (
          <ellipse
            key={h}
            cx={land.mx}
            cy={land.my}
            rx={Math.sqrt(h / land.a)}
            ry={Math.sqrt(h / land.b)}
            fill="none"
            stroke={LOOK.hillDark}
            strokeWidth={0.5}
            opacity={reveal ? 0.9 : 0.25}
          />
        ))}
        <Village x={land.mx} y={land.my} />
        <polyline
          points={path.map(([x, y]) => `${x},${y}`).join(' ')}
          fill="none"
          stroke={LOOK.trail}
          strokeWidth={0.8}
          strokeDasharray="1.5 1"
        />
        {path.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={0.9} fill={LOOK.trail} />
        ))}
        <Hiker x={here[0]!} y={here[1]!} walking={walking} />
        {reveal ? null : (
          <rect width={100} height={100} fill={LOOK.fog} opacity={0.45} pointerEvents="none" />
        )}
      </svg>
    );
  }

  // A side view: x across, height down the page.
  const span = land.kind === 'fit' ? [0, 5] : [0, 100];
  const xs = Array.from({ length: 101 }, (_, i) => span[0]! + ((span[1]! - span[0]!) * i) / 100);
  const hs = xs.map((x) => height(land, [x]));
  const low = Math.min(...hs);
  const top = Math.min(Math.max(...hs), low + (land.kind === 'fit' ? 40 : 70));
  const sx = (x: number) => ((x - span[0]!) / (span[1]! - span[0]!)) * 100;
  const sy = (h: number) => 6 + ((Math.min(h, top) - low) / (top - low)) * -46 + 46;
  const curve = xs.map((x, i) => `${sx(x)},${sy(hs[i]!)}`).join(' ');
  const hx = here[0]!;
  const fogged = (x: number) => !reveal && Math.abs(sx(x) - sx(hx)) > 9;
  const lowAt = lowest(land).at[0]!;

  return (
    <div className="grid w-full justify-items-center gap-2">
      <svg
        viewBox="0 0 100 58"
        className={box}
        style={{ borderColor: LOOK.ink }}
        role="img"
        aria-label="The valley from the side"
      >
        <polygon points={`0,58 ${curve} 100,58`} fill={LOOK.hill} opacity={reveal ? 0.55 : 0.18} />
        <polyline
          points={xs
            .filter((x) => !fogged(x))
            .map((x) => `${sx(x)},${sy(height(land, [x]))}`)
            .join(' ')}
          fill="none"
          stroke={LOOK.hillDark}
          strokeWidth={0.9}
        />
        <Village x={sx(lowAt)} y={sy(lowest(land).height) - 1} />
        {path.map(([x], i) => (
          <circle key={i} cx={sx(x!)} cy={sy(height(land, [x!])) - 1.2} r={0.7} fill={LOOK.trail} />
        ))}
        <Hiker x={sx(hx)} y={sy(height(land, [hx])) - 2.4} walking={walking} />
        {maths ? (
          <text x={2} y={6} fontSize={3.2} fontFamily="monospace" fill={LOOK.ink}>
            {land.kind === 'fit' ? `w = ${hx.toFixed(2)}` : `x = ${hx.toFixed(1)}`}, loss ={' '}
            {height(land, here).toFixed(2)}
          </text>
        ) : null}
      </svg>
      {land.kind === 'fit' ? <Fit points={land.points} w={hx} /> : null}
    </div>
  );
}

/** The data for a fit lesson, with the line the hiker's place stands for. */
function Fit({ points, w }: { points: Array<[number, number]>; w: number }) {
  const sx = (x: number) => 6 + (x / 4.5) * 90;
  const sy = (y: number) => 44 - (y / 12) * 40;
  return (
    <svg
      viewBox="0 0 100 48"
      className="w-full max-w-[min(28rem,calc(100dvh-24rem))] rounded-2xl border-2 bg-white/80"
      style={{ borderColor: LOOK.ink }}
      role="img"
      aria-label={`The points and a line of slope ${w.toFixed(2)}`}
    >
      <line
        x1={sx(0)}
        y1={sy(0)}
        x2={sx(4.5)}
        y2={sy(Math.min(12, w * 4.5))}
        stroke={LOOK.jacket}
        strokeWidth={1}
      />
      {points.map(([x, y], i) => (
        <circle key={i} cx={sx(x)} cy={sy(y)} r={1} fill={LOOK.ink} />
      ))}
      <text x={4} y={6} fontSize={3.4} fill={LOOK.ink} style={BODY}>
        The line your spot stands for
      </text>
    </svg>
  );
}

function Hiker({ x, y, walking }: { x: number; y: number; walking: boolean }) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      style={{ transition: walking ? `transform ${STEP_MS}ms linear` : undefined }}
    >
      <circle r={2} fill={LOOK.jacket} stroke={LOOK.ink} strokeWidth={0.6} />
      <circle cy={-2.6} r={1} fill="#f3d2b3" stroke={LOOK.ink} strokeWidth={0.4} />
    </g>
  );
}

function Village({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        x={-2.2}
        y={-2.4}
        width={4.4}
        height={3}
        fill="#f3e9d8"
        stroke={LOOK.ink}
        strokeWidth={0.4}
      />
      <path d="M-3 -2.2 L0 -4.6 L3 -2.2 Z" fill={LOOK.roof} stroke={LOOK.ink} strokeWidth={0.4} />
    </g>
  );
}

/** The report's figure: the loss after each step, the curve every training run is judged by. */
function LossCurve({ spec, hike: h }: { spec: LevelSpec; hike: Hike }) {
  const low = lowest(spec.land).height;
  const hs = h.heights.map((v) => v - low);
  const max = Math.max(...hs, 1e-9);
  const pts = hs
    .map((v, i) => `${8 + (i / Math.max(1, hs.length - 1)) * 88},${46 - (v / max) * 38}`)
    .join(' ');
  return (
    <figure
      className="rounded-2xl border-2 bg-white p-3 text-sm"
      style={{ borderColor: LOOK.ink, ...BODY }}
    >
      <svg viewBox="0 0 100 52" className="w-full" role="img" aria-label="Loss after each step">
        <line x1={8} y1={46} x2={96} y2={46} stroke={LOOK.ink} strokeWidth={0.4} />
        <line x1={8} y1={6} x2={8} y2={46} stroke={LOOK.ink} strokeWidth={0.4} />
        <polyline points={pts} fill="none" stroke={LOOK.jacket} strokeWidth={1.2} />
        <text x={9} y={5} fontSize={3.4} fill={LOOK.ink}>
          loss
        </text>
        <text x={96} y={51} fontSize={3.4} textAnchor="end" fill={LOOK.ink}>
          step
        </text>
      </svg>
      <figcaption className="mt-1">Your hike as a training run: the loss, step by step.</figcaption>
    </figure>
  );
}

function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-full text-xs font-semibold uppercase tracking-wide opacity-70">
        {label}
      </span>
      {children}
    </div>
  );
}

function Chip({
  children,
  on,
  disabled,
  onClick,
}: {
  children: ReactNode;
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={() => {
        sound.play('tap');
        onClick();
      }}
      className="min-w-11 rounded-full border-2 px-3 py-1 text-[15px] tabular-nums disabled:opacity-40"
      style={{
        borderColor: LOOK.ink,
        background: on ? LOOK.ink : '#fff',
        color: on ? '#fff' : LOOK.ink,
      }}
    >
      {children}
    </button>
  );
}

function chapterTitle(chapter: number): string {
  return ['Feel the slope', 'Hollows', 'The long valley', 'Learning from data'][chapter - 1] ?? '';
}

function hintOf(spec: LevelSpec): string {
  if (spec.level === 1) return 'Each step goes downhill, as long as the slope times your stride.';
  if (spec.level === 2) return 'A steep valley: long strides overshoot.';
  if (spec.level === 3) return 'A gentle valley: short strides get nowhere before night.';
  if (spec.level === 5) return 'A hollow on the way. A run-up keeps some speed from step to step.';
  if (spec.level === 9) return 'From above now: the valley runs two ways.';
  if (spec.level === 10) return 'Steep across, gentle along. One stride has to suit both.';
  if (spec.level === 13)
    return 'Your spot is a line’s slope; the height is how badly it fits the points.';
  if (spec.level === 14)
    return 'Feel a few points a step, or all of them: same budget, different walk.';
  return 'Pick a stride, then start walking.';
}

function tipOf(spec: LevelSpec, o: Outcome): string {
  if (o.hike.lost) return 'Shorter strides: each overshoot made the next one bigger.';
  if (!o.stars) {
    if (spec.chapter === 2) return 'Stuck in a hollow, or still swinging? Try a different run-up.';
    if (spec.land.kind === 'fit')
      return 'Too small a stride, or too few steps for your batch size.';
    return 'Too short, and night came first; too long, and the hiker kept bouncing past the village.';
  }
  return o.stars === 3 ? 'About as quick as it can be done.' : 'There is a quicker way down.';
}

/** The numbers a chapter's report quotes. */
function valuesOf(spec: LevelSpec, choice: Choice, o: Outcome): Record<string, string | number> {
  return {
    stride: choice.stride,
    steps: o.hike.arrived ?? o.hike.path.length - 1,
    run: choice.run,
    batch: choice.batch,
    points: spec.budget,
  };
}

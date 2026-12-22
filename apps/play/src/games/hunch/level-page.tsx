import { dueChapter, FIELDS, isRevealed, recallQuestion } from '@skaddosh/fields';
import {
  chance,
  chapterOf,
  endsChapter,
  LEVEL_COUNT,
  levelSpec,
  likelihood,
  outOf,
  prior,
  scoreFor,
  starsFor,
  truth,
  type Kind,
  type LevelSpec,
} from '@skaddosh/hunch';
import { badgeKey, type RunAward } from '@skaddosh/play-core';
import { useMemo, useState } from 'react';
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

const ID = 'hunch';
const FIELD = FIELDS.hunch!;
const SHEET: SheetLook = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.accent,
  heading: FONT,
  body: BODY,
};
const pct = (p: number) => Math.round(p * 100);

type Phase = 'recall' | 'play' | 'result' | 'report';

/** One lesson of Hunch. */
export function HunchLevelPage({ level }: { level: number }) {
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

function Lesson({ level, first, onAgain }: { level: number; first: boolean; onAgain: () => void }) {
  const { finishRun } = usePlay();
  const fields = useFields();
  const spec = useMemo(() => levelSpec(level), [level]);
  const actual = useMemo(() => truth(spec), [spec]);
  const [guess, setGuess] = useState(50);
  const [recall] = useState(() => (first ? dueChapter(fields.state, ID) : null));
  const [phase, setPhase] = useState<Phase>(recall ? 'recall' : 'play');
  const [award, setAward] = useState<RunAward | null>(null);
  const [revealedNow, setRevealedNow] = useState(false);
  const [maths, setMaths] = useState(false);
  const canShowMaths = isRevealed(fields.state, ID, 1);
  const stars = starsFor(guess / 100, actual);

  const lockIn = () => {
    if (phase !== 'play') return;
    const score = scoreFor(guess / 100, actual);
    sound.play(stars ? 'star' : 'over');
    buzz(stars ? 20 : [30, 40, 30]);
    const chapter = chapterOf(level);
    const reveals = stars > 0 && endsChapter(level) && !isRevealed(fields.state, ID, chapter);
    if (reveals) {
      fields.reveal(ID, chapter, valuesOf(spec, guess, actual));
      setRevealedNow(true);
    }
    const all =
      FIELD.chapters.filter(
        (c) => isRevealed(fields.state, ID, c.n) || (reveals && c.n === chapter),
      ).length === FIELD.chapters.length;
    const feats: string[] = [];
    if (Math.abs(guess - actual * 100) <= 1) feats.push('bullseye');
    if (stars === 3 && spec.chapter === 2) feats.push('base-rate');
    if (stars === 3 && spec.chapter === 4) feats.push('cool-reader');
    if (all) feats.push('field-notes');
    setAward(
      finishRun({
        gameId: ID,
        score,
        galaxy: level,
        stageName: 'Lessons',
        clears: stars ? [{ id: `level-${level}`, stars }] : [],
        feats: feats.map((f) => badgeKey(f, ID)),
      }),
    );
    setPhase('result');
  };

  return (
    <BoardFrame
      label={`Hunch, lesson ${level}`}
      background={`repeating-linear-gradient(180deg, ${LOOK.counter} 0 56px, ${LOOK.counterDark} 56px 112px)`}
      tone="light"
      mood="meadow"
      back={{ path: '/hunch', label: 'Back to the map' }}
      center={
        <div className="text-center leading-none" style={{ color: LOOK.ink }}>
          <p className="text-sm" style={BODY}>
            Lesson {level}
          </p>
          <p className="max-w-[46vw] truncate text-lg" style={FONT}>
            {FIELD.chapters[spec.chapter - 1]!.title}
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
      <div className="flex w-full max-w-md flex-col items-center gap-3" style={{ color: LOOK.ink }}>
        {spec.story ? (
          <p
            className="rounded-2xl border-2 bg-white px-3 py-2 text-[15px] leading-snug"
            style={{ ...BODY, borderColor: LOOK.ink }}
          >
            {spec.story}
          </p>
        ) : (
          <p className="text-center text-[15px]" style={BODY}>
            One jar was taken from this shelf without you seeing which. Each bead was put back after
            it was drawn.
          </p>
        )}

        <Shelf spec={spec} />

        <div className="flex flex-wrap items-center justify-center gap-1.5 text-sm" style={BODY}>
          <span className="font-semibold">{spec.story ? 'Seen:' : 'Drawn:'}</span>
          {spec.seen.map((o, i) => {
            const out = spec.outcomes.find((x) => x.id === o)!;
            return spec.story ? (
              <span
                key={i}
                className="rounded-full px-2.5 py-0.5 font-semibold text-white"
                style={{ background: out.colour }}
              >
                {out.label}
              </span>
            ) : (
              <span
                key={i}
                className="size-5 rounded-full border-2"
                style={{ background: out.colour, borderColor: LOOK.ink }}
                aria-label={out.label}
              />
            );
          })}
        </div>

        <section
          className="w-full rounded-2xl border-2 bg-white/90 p-3"
          style={{ borderColor: LOOK.ink }}
        >
          <p className="text-[16px] font-semibold" style={BODY}>
            {spec.question}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={guess}
              disabled={phase !== 'play'}
              onChange={(e) => setGuess(Number(e.target.value))}
              aria-label={spec.question}
              className="flex-1 accent-[#a8445a]"
            />
            <span className="w-16 text-right text-3xl tabular-nums" style={FONT}>
              {guess}%
            </span>
          </div>
          {maths ? <Maths spec={spec} /> : null}
        </section>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={lockIn}
            disabled={phase !== 'play'}
            className="h-12 rounded-full border-2 px-6 text-xl text-white shadow-[0_3px_0_var(--ink)] disabled:opacity-50"
            style={{
              ...FONT,
              background: LOOK.accent,
              borderColor: LOOK.ink,
              ['--ink' as string]: LOOK.ink,
            }}
          >
            Lock it in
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

      {phase === 'result' && award ? (
        <ResultSheet
          look={SHEET}
          title={stars === 3 ? 'Spot on!' : stars ? 'Close' : 'Way off'}
          stars={stars}
          score={scoreFor(guess / 100, actual)}
          award={award}
          tip={tipOf(spec, guess / 100, actual)}
          actions={
            <>
              {revealedNow ? (
                <SheetButton look={SHEET} primary onClick={() => setPhase('report')}>
                  Read your field report
                </SheetButton>
              ) : stars && level < LEVEL_COUNT ? (
                <SheetButton look={SHEET} primary href={href(`/hunch/${level + 1}`)}>
                  Next lesson
                </SheetButton>
              ) : null}
              <SheetButton look={SHEET} primary={!stars} onClick={onAgain}>
                Try again
              </SheetButton>
              <SheetButton look={SHEET} onClick={() => navigate('/hunch')}>
                Map
              </SheetButton>
            </>
          }
        >
          <p>
            You said <b>{guess}%</b>. The true chance was <b>{pct(actual)}%</b>.
          </p>
          <Tries spec={spec} />
        </ResultSheet>
      ) : null}

      {phase === 'report' ? (
        <Overlay>
          <FieldReport
            field={FIELD}
            chapter={FIELD.chapters[spec.chapter - 1]!}
            values={valuesOf(spec, guess, actual)}
            replay={
              <figure
                className="rounded-2xl border-2 bg-white p-3"
                style={{ borderColor: LOOK.ink }}
              >
                <Maths spec={spec} />
                <Tries spec={spec} />
              </figure>
            }
            look={REPORT_LOOK}
            onAnswer={() => {}}
            onDone={() =>
              level < LEVEL_COUNT ? navigate(`/hunch/${level + 1}`) : navigate('/hunch')
            }
            doneLabel={level < LEVEL_COUNT ? 'Next lesson' : 'Back to the map'}
          />
        </Overlay>
      ) : null}
    </BoardFrame>
  );
}

/** The shelf: each jar with its beads, or, for big counts, a hundred dots. */
function Shelf({ spec }: { spec: LevelSpec }) {
  const total = spec.kinds.reduce((s, k) => s + k.count, 0);
  if (spec.story) {
    // A hundred of whatever the story is about, coloured by kind.
    const dots: string[] = [];
    for (const k of spec.kinds)
      for (let i = 0; i < Math.round((k.count / total) * 100); i++) dots.push(k.colour);
    return (
      <div className="w-full">
        <div
          className="mx-auto grid w-fit grid-cols-[repeat(20,minmax(0,1fr))] gap-1"
          role="img"
          aria-label="A hundred of them, coloured by kind"
        >
          {dots.slice(0, 100).map((c, i) => (
            <span key={i} className="size-3 rounded-full" style={{ background: c }} />
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap justify-center gap-3 text-sm" style={BODY}>
          {spec.kinds.map((k) => (
            <span key={k.id} className="flex items-center gap-1">
              <span className="size-3 rounded-full" style={{ background: k.colour }} />
              {capital(k.label)}: {Math.round((k.count / total) * 100)} in 100
            </span>
          ))}
        </div>
      </div>
    );
  }
  const jars = spec.kinds.flatMap((k) => Array.from({ length: k.count }, () => k));
  const size = jars.length > 12 ? 30 : jars.length > 5 ? 40 : 64;
  return (
    <div
      className="flex max-w-full flex-wrap justify-center gap-1.5"
      role="img"
      aria-label={describe(spec)}
    >
      {jars.map((k, i) => (
        <Jar key={i} kind={k} size={size} />
      ))}
    </div>
  );
}

function Jar({ kind, size }: { kind: Kind; size: number }) {
  const red = kind.weights.red ?? 0;
  const blue = kind.weights.blue ?? 0;
  const scale = Math.min(1, 10 / Math.max(1, red + blue));
  const beads = [
    ...Array.from({ length: Math.round(red * scale) }, () => LOOK.red),
    ...Array.from({ length: Math.round(blue * scale) }, () => LOOK.blue),
  ];
  return (
    <svg viewBox="0 0 30 40" width={size} height={(size * 4) / 3} aria-hidden="true">
      <rect
        x={2}
        y={7}
        width={26}
        height={31}
        rx={7}
        fill={LOOK.glass}
        stroke={LOOK.ink}
        strokeWidth={1.4}
      />
      <rect
        x={5}
        y={2}
        width={20}
        height={6}
        rx={2}
        fill={kind.colour}
        stroke={LOOK.ink}
        strokeWidth={1.2}
      />
      {beads.map((c, i) => (
        <circle key={i} cx={8 + (i % 4) * 4.7} cy={33 - Math.floor(i / 4) * 5} r={2.2} fill={c} />
      ))}
    </svg>
  );
}

/** "Picture it a thousand times": how many picks of each kind would also show what was seen. */
function Tries({ spec }: { spec: LevelSpec }) {
  const n = spec.kinds.reduce((s, k) => s + k.count, 0) > 20 ? 1000 : 100;
  const rows = outOf(spec, n);
  const matching = rows.reduce((s, r) => s + r.matching, 0);
  const round = (v: number) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);
  return (
    <div className="mt-3 text-sm" style={BODY}>
      <p>Picture it {n.toLocaleString()} times. These would show what you saw:</p>
      <div
        className="mt-1 flex h-4 w-full overflow-hidden rounded-full border"
        style={{ borderColor: LOOK.ink }}
      >
        {rows.map((r) => {
          const kind = spec.kinds.find((k) => k.id === r.id)!;
          return (
            <span
              key={r.id}
              style={{ width: `${(r.matching / matching) * 100}%`, background: kind.colour }}
            />
          );
        })}
      </div>
      <ul className="mt-1 grid gap-0.5">
        {rows.map((r) => {
          const kind = spec.kinds.find((k) => k.id === r.id)!;
          return (
            <li key={r.id}>
              <b>{round(r.matching)}</b> of the {round(r.picked)}{' '}
              {spec.story ? kind.label : `picks of ${kind.label}`}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Bayes' rule with the lesson's numbers in it. */
function Maths({ spec }: { spec: LevelSpec }) {
  const before = prior(spec);
  const like = likelihood(spec);
  const top = before[spec.ask]! * like[spec.ask]!;
  const bottom = spec.kinds.reduce((s, k) => s + before[k.id]! * like[k.id]!, 0);
  const f = (v: number) => (v < 0.01 ? v.toPrecision(2) : v.toFixed(3));
  return (
    <div className="mt-2 rounded-xl bg-black/5 p-2 font-mono text-[12px] leading-relaxed">
      <p>P(it | seen) = P(it) × P(seen | it) / P(seen)</p>
      <p>
        P(it) = {f(before[spec.ask]!)}, P(seen | it) ={' '}
        {spec.seen.map((o) => f(chance(spec.kinds.find((k) => k.id === spec.ask)!, o))).join(' × ')}
      </p>
      <p>
        = {f(top)} / {f(bottom)} = {f(top / bottom)}
      </p>
    </div>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function describe(spec: LevelSpec): string {
  return spec.kinds
    .map(
      (k) =>
        `${k.count} ${k.count === 1 ? 'jar' : 'jars'} like ${k.label}, with ${k.weights.red} red and ${k.weights.blue} blue beads`,
    )
    .join('; ');
}

function hintOf(spec: LevelSpec): string {
  if (spec.level === 1) return 'Which jar gives red beads more often? By how much?';
  if (spec.level === 5) return 'Count the jars too: there are more of one kind.';
  if (spec.level === 9) return 'Each bead changes the odds again.';
  if (spec.level === 13)
    return 'Imagine 1,000 people. How many test positive, and how many of those are ill?';
  return 'Slide to your best guess, then lock it in.';
}

function tipOf(spec: LevelSpec, guess: number, actual: number): string {
  if (Math.abs(guess - actual) <= 0.05)
    return 'That is exactly how far the evidence should move you.';
  const high = guess > actual;
  if (spec.chapter === 2 || spec.chapter === 4)
    return high
      ? 'The rarer kind is outnumbered. Its matches are few even if each one fits well.'
      : 'The evidence fits it far better than the others.';
  return high
    ? 'The evidence points that way, but not that strongly.'
    : 'That evidence is stronger than it looks.';
}

/** The numbers a chapter's report quotes. */
function valuesOf(spec: LevelSpec, guess: number, actual: number): Record<string, string | number> {
  return {
    guess,
    truth: pct(actual),
    before: pct(prior(spec)[spec.ask]!),
    beads: spec.seen.length,
  };
}

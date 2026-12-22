import { dueChapter, FIELDS, isRevealed, recallQuestion } from '@skaddosh/fields';
import {
  chapterOf,
  contextOf,
  endsChapter,
  END,
  fewestReads,
  judge,
  LEVEL_COUNT,
  levelSpec,
  modelFor,
  nextCounts,
  oddsOf,
  oddsOfSaying,
  say,
  seeded,
  speak,
  starsFor,
  TEMPERATURES,
  tokens,
  tryTask,
  words,
  type LevelSpec,
  type Model,
  type Task,
} from '@skaddosh/parrot';
import { badgeKey, type RunAward } from '@skaddosh/play-core';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NewBadges } from '../../components/badges';
import { FieldReport, RecallCard } from '../../components/field-report';
import { KudosAmount, StarRow } from '../../components/kudos';
import { useFields } from '../../lib/fields';
import { buzz } from '../../lib/haptics';
import { usePlay } from '../../lib/play-store';
import { href, navigate } from '../../lib/router';
import { sound } from '../../lib/sound';
import { BoardFrame, Overlay } from '../shared/arcade-shell';
import { BODY, FONT, LOOK, Pip } from './art';
import { REPORT_LOOK } from './map-page';

const ID = 'parrot';
const FIELD = FIELDS.parrot!;
/** Milliseconds between Pip's words. */
const WORD_MS = 320;
/** What each temperature feels like, for players who haven't met the word yet. */
const MOODS = ['Calm', 'Steady', 'Lively', 'Bold', 'Wild'];

type Phase = 'recall' | 'play' | 'talk' | 'result' | 'report';

/** One lesson of Parrot School. */
export function ParrotLevelPage({ level }: { level: number }) {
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
  pass: boolean;
  stars: 0 | 1 | 2 | 3;
  score: number;
  /** What Pip said, one line per task. */
  lines: Array<{ prompt: string; said: string; ok: boolean }>;
  odds: number[];
}

function Lesson({ level, first, onAgain }: { level: number; first: boolean; onAgain: () => void }) {
  const { finishRun } = usePlay();
  const fields = useFields();
  const spec = useMemo(() => levelSpec(level), [level]);
  const fewest = useMemo(() => fewestReads(spec) ?? 0, [spec]);
  const [reads, setReads] = useState<number[]>([]);
  const [temps, setTemps] = useState<number[]>(() =>
    spec.goal.kind === 'tune' ? spec.goal.tasks.map(() => 2) : [],
  );
  const [recall] = useState(() => (first ? dueChapter(fields.state, ID) : null));
  const [phase, setPhase] = useState<Phase>(recall ? 'recall' : 'play');
  const [spoken, setSpoken] = useState<string[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [award, setAward] = useState<RunAward | null>(null);
  const [revealedNow, setRevealedNow] = useState(false);
  const [maths, setMaths] = useState(false);
  const canShowMaths = isRevealed(fields.state, ID, 1);
  const model = useMemo(() => modelFor(spec, reads), [spec, reads]);
  const left = spec.reads - reads.length;
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const read = (i: number) => {
    if (left <= 0 || phase !== 'play') return;
    setReads((r) => [...r, i].sort((a, b) => a - b));
    sound.play('place');
    buzz(6);
  };
  const unread = (i: number) => {
    const at = reads.indexOf(i);
    if (at < 0 || phase !== 'play') return;
    setReads((r) => r.filter((_, k) => k !== at));
    sound.play('tap');
  };

  const talk = () => {
    if (phase !== 'play') return;
    const rng = seeded((Date.now() ^ (level * 7919)) >>> 0);
    const temperatures = temps.map((t) => TEMPERATURES[t]!);
    const verdict = judge(spec, reads, temperatures);
    const goal = spec.goal;
    let lines: Outcome['lines'];
    if (goal.kind === 'say') {
      lines = [{ prompt: '', said: say(verdict.said), ok: verdict.pass }];
    } else if (goal.kind === 'odds') {
      const said = say(speak(model, goal.temperature, rng).said);
      lines = [{ prompt: '', said, ok: said === say(tokens(spec.target!)) }];
    } else {
      const heard = [...spec.heard, ...reads.map((i) => spec.shelf[i]!)];
      lines = goal.tasks.map((task, i) => {
        const said = speak(model, temperatures[i]!, rng, task.prompt);
        const text = say(said.said);
        const ok =
          task.want === 'exact'
            ? text === say(tokens(task.line))
            : said.ended && !heard.some((h) => say(tokens(h)) === text);
        return { prompt: task.prompt, said: text, ok };
      });
    }
    const stars = verdict.pass ? (goal.kind === 'tune' ? 3 : starsFor(reads.length, fewest)) : 0;
    const score = stars ? stars * 100 + left * 20 : 0;
    const result: Outcome = { pass: verdict.pass, stars, score, lines, odds: verdict.odds };
    setOutcome(result);
    setPhase('talk');
    setSpoken([]);
    sound.play('whoosh');

    // Pip says each line a word at a time, then the verdict.
    const all = lines.flatMap((l, i) => [
      ...(i ? ['·'] : []),
      ...l.said.split(' ').filter(Boolean),
    ]);
    all.forEach((w, i) =>
      timers.current.push(
        window.setTimeout(
          () => {
            setSpoken((s) => [...s, w]);
            sound.play('tick', { pitch: 1 + (i % 5) * 0.06 });
          },
          (i + 1) * WORD_MS,
        ),
      ),
    );
    timers.current.push(window.setTimeout(() => finish(result), (all.length + 2) * WORD_MS));
  };

  const finish = (result: Outcome) => {
    sound.play(result.pass ? 'star' : 'over');
    buzz(result.pass ? 20 : [30, 40, 30]);
    const chapter = chapterOf(level);
    const reveals = result.pass && endsChapter(level) && !isRevealed(fields.state, ID, chapter);
    if (reveals) {
      fields.reveal(ID, chapter, valuesOf(spec, reads, temps));
      setRevealedNow(true);
    }
    const all =
      FIELD.chapters.filter(
        (c) => isRevealed(fields.state, ID, c.n) || (reveals && c.n === chapter),
      ).length === FIELD.chapters.length;
    const feats: string[] = [];
    if (result.pass) feats.push('first-words');
    if (result.pass && spec.goal.kind === 'tune') feats.push('cool-head');
    if (result.stars === 3 && spec.chapter === 4) feats.push('word-smith');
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

  const chapter = FIELD.chapters[spec.chapter - 1]!;
  const talking = phase === 'talk';

  return (
    <BoardFrame
      label={`Parrot School, lesson ${level}`}
      background={`repeating-linear-gradient(180deg, ${LOOK.sky} 0 56px, ${LOOK.skyDark} 56px 112px)`}
      tone="light"
      mood="meadow"
      back={{ path: '/parrot', label: 'Back to the map' }}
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
          {goalOf(spec)}
        </p>
      }
    >
      <div className="flex w-full max-w-md flex-col gap-3" style={{ color: LOOK.ink }}>
        {/* Pip and what it is saying */}
        <div className="flex items-end gap-2">
          <Pip talking={talking && spoken.length % 2 === 1} size={68} />
          <div
            className="relative mb-6 min-h-11 flex-1 rounded-2xl border-2 bg-white px-3 py-2 text-[17px] leading-snug"
            style={{ borderColor: LOOK.ink, ...BODY }}
            aria-live="polite"
          >
            {talking || phase === 'result' ? (
              spoken.length ? (
                <span className="font-semibold">{spoken.join(' ')}</span>
              ) : (
                <span className="opacity-60">…</span>
              )
            ) : spec.target ? (
              <span>
                <span className="opacity-60">Say: </span>
                <Line text={spec.target} />
              </span>
            ) : (
              <span className="opacity-70">Set how bold Pip is for each task.</span>
            )}
          </div>
        </div>

        {spec.goal.kind === 'tune' ? (
          <TuneBoard
            spec={spec}
            model={model}
            temps={temps}
            setTemps={setTemps}
            maths={maths}
            disabled={phase !== 'play'}
          />
        ) : (
          <Thinking spec={spec} model={model} maths={maths} />
        )}

        {spec.shelf.length ? (
          <section>
            <div className="mb-1.5 flex items-baseline justify-between">
              <h2 className="text-lg" style={FONT}>
                Read to Pip
              </h2>
              <span className="text-sm" style={BODY}>
                {left} {left === 1 ? 'read' : 'reads'} left
              </span>
            </div>
            <ul className="grid gap-1.5">
              {spec.shelf.map((card, i) => {
                const n = reads.filter((r) => r === i).length;
                return (
                  <li
                    key={card}
                    className="flex items-center gap-2 rounded-xl border-2 bg-white py-1 pl-3 pr-1"
                    style={{ borderColor: n ? LOOK.leaf : '#cfd6d2' }}
                  >
                    <span className="flex-1 text-[15px]" style={BODY}>
                      <Line text={card} />
                    </span>
                    {n ? (
                      <span className="text-sm font-bold tabular-nums" style={{ color: LOOK.leaf }}>
                        ×{n}
                      </span>
                    ) : null}
                    <IconButton
                      label={`Take back a read of “${say(tokens(card))}”`}
                      disabled={!n || phase !== 'play'}
                      onClick={() => unread(i)}
                    >
                      <MinusIcon className="size-4" />
                    </IconButton>
                    <IconButton
                      label={`Read “${say(tokens(card))}” to Pip`}
                      primary
                      disabled={left <= 0 || phase !== 'play'}
                      onClick={() => read(i)}
                    >
                      <PlusIcon className="size-4" />
                    </IconButton>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <details className="rounded-xl bg-white/60 px-3 py-1.5 text-sm" style={BODY}>
          <summary className="cursor-pointer select-none font-semibold">
            Pip has heard {spec.heard.length} {spec.heard.length === 1 ? 'line' : 'lines'}
          </summary>
          <ul className="mt-1 grid gap-0.5 pb-1">
            {spec.heard.map((h, i) => (
              <li key={i}>
                <Line text={h} />
              </li>
            ))}
          </ul>
        </details>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={talk}
            disabled={phase !== 'play'}
            className="h-12 rounded-full border-2 px-6 text-xl text-white shadow-[0_3px_0_var(--ink)] disabled:opacity-50"
            style={{
              ...FONT,
              background: LOOK.red,
              borderColor: LOOK.ink,
              ['--ink' as string]: LOOK.ink,
            }}
          >
            Let Pip talk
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
        <Overlay>
          <div
            className="w-[min(22rem,90vw)] rounded-3xl border-[3px] p-6"
            style={{ background: LOOK.paper, borderColor: LOOK.ink, color: LOOK.ink }}
          >
            <h2 className="text-3xl leading-tight" style={FONT}>
              {outcome.pass ? 'Pip got it!' : 'Not quite'}
            </h2>
            <div className="mt-3 flex justify-center">
              <StarRow stars={outcome.stars} size="size-12" animate />
            </div>
            <ul className="mt-3 grid gap-1.5 text-[15px]" style={BODY}>
              {outcome.lines.map((l, i) => (
                <li key={i}>
                  Pip said <b>“{l.said || '…'}”</b>
                  {spec.goal.kind !== 'say' ? (
                    <span className="opacity-80"> ({oddsLine(spec, i, outcome.odds[i] ?? 0)})</span>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm italic leading-snug" style={BODY}>
              {tipOf(spec, outcome, reads.length, fewest)}
            </p>
            {outcome.score ? (
              <p className="mt-2 text-3xl tabular-nums" style={FONT}>
                {outcome.score.toLocaleString()}
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {award.kudos > 0 ? (
                <span className="rounded-full bg-white/80 px-3 py-1">
                  <KudosAmount value={award.kudos} sign />
                </span>
              ) : null}
              {award.rankUp ? (
                <span className="rounded-full bg-white/80 px-3 py-1">
                  You're now {award.rankUp.name}
                </span>
              ) : null}
            </div>
            <NewBadges keys={award.badges} />
            <div className="mt-5 grid gap-3">
              {revealedNow ? (
                <SheetButton primary onClick={() => setPhase('report')}>
                  Read your field report
                </SheetButton>
              ) : outcome.pass && level < LEVEL_COUNT ? (
                <SheetButton primary href={href(`/parrot/${level + 1}`)}>
                  Next lesson
                </SheetButton>
              ) : null}
              <SheetButton primary={!outcome.pass} onClick={onAgain}>
                Try again
              </SheetButton>
              <SheetButton onClick={() => navigate('/parrot')}>Map</SheetButton>
            </div>
          </div>
        </Overlay>
      ) : null}

      {phase === 'report' ? (
        <Overlay>
          <FieldReport
            field={FIELD}
            chapter={chapter}
            values={valuesOf(spec, reads, temps)}
            replay={<Replay spec={spec} model={model} temps={temps} />}
            look={REPORT_LOOK}
            onAnswer={() => {}}
            onDone={() =>
              level < LEVEL_COUNT ? navigate(`/parrot/${level + 1}`) : navigate('/parrot')
            }
            doneLabel={level < LEVEL_COUNT ? 'Next lesson' : 'Back to the map'}
          />
        </Overlay>
      ) : null}
    </BoardFrame>
  );
}

/** A line as Pip hears it: words, with the joins inside a word drawn as thin bars. */
function Line({ text }: { text: string }) {
  const parts = tokens(text);
  return (
    <>
      {parts.map((t, i) => {
        const joined = t.startsWith('~');
        return (
          <span key={i}>
            {i && !joined ? ' ' : ''}
            {joined ? (
              <span
                className="mx-px inline-block h-[0.9em] w-px align-[-0.1em] opacity-50"
                style={{ background: LOOK.ink }}
              />
            ) : null}
            {t.replace(/^~/, '')}
          </span>
        );
      })}
    </>
  );
}

/**
 * What Pip is thinking: for each step of the target, whether the word it wants comes out on top,
 * and, for the first step that goes wrong (or the one tapped), what Pip is weighing there.
 */
function Thinking({ spec, model, maths }: { spec: LevelSpec; model: Model; maths: boolean }) {
  const goal = spec.goal;
  const target = [...tokens(spec.target!), END];
  const temperature = goal.kind === 'odds' ? goal.temperature : 0;
  const steps = target.map((want, i) => {
    const counts = nextCounts(model, target.slice(0, i));
    const odds = oddsOf(counts, temperature);
    const mine = counts.find(([t]) => t === want)?.[1] ?? 0;
    const top = counts[0]?.[1] ?? 0;
    const p = odds.find(([t]) => t === want)?.[1] ?? 0;
    const state: 'good' | 'close' | 'bad' =
      goal.kind === 'odds'
        ? p >= 0.85
          ? 'good'
          : p > 0
            ? 'close'
            : 'bad'
        : mine && mine === top && counts.filter(([, c]) => c === top).length === 1
          ? 'good'
          : mine && mine === top
            ? 'close'
            : 'bad';
    return { want, counts, odds, p, state, context: contextOf(target.slice(0, i), spec.memory) };
  });
  const firstWrong = steps.findIndex((s) => s.state !== 'good');
  const [picked, setPicked] = useState<number | null>(null);
  const focus = picked ?? (firstWrong >= 0 ? firstWrong : steps.length - 1);
  const step = steps[focus]!;
  const total = goal.kind === 'odds' ? oddsOfSaying(model, spec.target!, temperature) : null;
  const colour = { good: LOOK.good, close: LOOK.close, bad: LOOK.bad };

  return (
    <section className="rounded-2xl border-2 bg-white/90 p-3" style={{ borderColor: LOOK.ink }}>
      <div
        className="flex flex-wrap gap-1"
        role="list"
        aria-label="How each word of the line is going"
      >
        {steps.map((s, i) => (
          <button
            key={i}
            type="button"
            role="listitem"
            onClick={() => setPicked(i)}
            aria-pressed={i === focus}
            aria-label={`${label(s.want)}: ${s.state === 'good' ? 'Pip will say it' : s.state === 'close' ? 'a toss-up' : 'Pip would say something else'}`}
            className="rounded-lg border-2 px-2 py-0.5 text-[15px] font-semibold text-white"
            style={{
              ...BODY,
              background: colour[s.state],
              borderColor: i === focus ? LOOK.ink : 'transparent',
            }}
          >
            {label(s.want)}
            {goal.kind === 'odds' ? (
              <span className="ml-1 text-xs opacity-90">{Math.round(s.p * 100)}%</span>
            ) : null}
          </button>
        ))}
      </div>
      <div className="mt-2 text-sm" style={BODY}>
        <p>
          {maths ? 'Context ' : 'After '}
          <b>“{step.context.map((t) => (t === '^' ? '(start)' : t)).join(' ')}”</b>
          {maths ? ', next-word probabilities:' : ', Pip has heard next:'}
        </p>
        {step.counts.length ? (
          <ul className="mt-1 grid gap-1">
            {step.counts.slice(0, 4).map(([t, c], k) => {
              const p = step.odds[k]![1];
              const width = maths || goal.kind === 'odds' ? p : c / step.counts[0]![1];
              return (
                <li key={t} className="flex items-center gap-2">
                  <span
                    className="w-20 truncate text-right"
                    style={{ fontWeight: t === step.want ? 700 : 400 }}
                  >
                    {label(t)}
                  </span>
                  <span className="h-3 flex-1 rounded-full bg-black/10">
                    <span
                      className="block h-full rounded-full transition-[width] duration-300"
                      style={{
                        width: `${Math.max(4, width * 100)}%`,
                        background: t === step.want ? LOOK.leaf : '#9aa5a0',
                      }}
                    />
                  </span>
                  <span className="w-12 text-right tabular-nums">
                    {maths || goal.kind === 'odds' ? `${Math.round(p * 100)}%` : `×${c}`}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-1 opacity-70">Nothing yet: Pip has never heard anything follow this.</p>
        )}
        {total !== null && goal.kind === 'odds' ? (
          <p className="mt-2">
            Pip says the whole line <b>{Math.round(total * 100)}%</b> of the time. It needs{' '}
            {Math.round(goal.odds * 100)}%.
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** The tune lesson: each task with its own boldness, and how often Pip gets it. */
function TuneBoard({
  spec,
  model,
  temps,
  setTemps,
  maths,
  disabled,
}: {
  spec: LevelSpec;
  model: Model;
  temps: number[];
  setTemps: (t: number[]) => void;
  maths: boolean;
  disabled: boolean;
}) {
  if (spec.goal.kind !== 'tune') return null;
  return (
    <div className="grid gap-2">
      {spec.goal.tasks.map((task, i) => {
        const t = TEMPERATURES[temps[i]!]!;
        const { odds, pass } = tryTask(model, task, t, spec.heard);
        return (
          <section
            key={i}
            className="rounded-2xl border-2 bg-white/90 p-3"
            style={{ borderColor: LOOK.ink, ...BODY }}
          >
            <p className="text-[15px]">{taskLine(task)}</p>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="range"
                min={0}
                max={TEMPERATURES.length - 1}
                step={1}
                value={temps[i]}
                disabled={disabled}
                onChange={(e) =>
                  setTemps(temps.map((v, k) => (k === i ? Number(e.target.value) : v)))
                }
                aria-label={`How bold Pip is for task ${i + 1}`}
                className="flex-1 accent-[#e0483a]"
              />
              <span className="w-28 text-right text-sm font-semibold">
                {MOODS[temps[i]!]}
                {maths ? ` · T ${t}` : ''}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-sm">
              <span className="relative h-3 flex-1 rounded-full bg-black/10">
                <span
                  className="block h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${Math.max(3, odds * 100)}%`,
                    background: pass ? LOOK.good : LOOK.close,
                  }}
                />
                <span
                  className="absolute -top-1 h-5 w-0.5"
                  style={{ left: `${task.odds * 100}%`, background: LOOK.ink }}
                  aria-hidden="true"
                />
              </span>
              <span className="w-24 text-right tabular-nums">
                {Math.round(odds * 100)}% · needs {Math.round(task.odds * 100)}%
              </span>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** A chapter's figure: Pip's odds for each word of the line it said, or each task's odds by boldness. */
function Replay({ spec, model, temps }: { spec: LevelSpec; model: Model; temps: number[] }) {
  if (spec.goal.kind === 'tune') {
    const goal = spec.goal;
    return (
      <figure
        className="rounded-2xl border-2 bg-white p-3 text-sm"
        style={{ borderColor: LOOK.ink, ...BODY }}
      >
        <table className="w-full text-center tabular-nums">
          <thead>
            <tr>
              <th className="text-left font-semibold">Temperature</th>
              {TEMPERATURES.map((t) => (
                <th key={t} className="font-semibold">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {goal.tasks.map((task, i) => (
              <tr key={i}>
                <td className="text-left">{task.want === 'exact' ? 'Right sum' : 'New song'}</td>
                {TEMPERATURES.map((t, k) => {
                  const { odds, pass } = tryTask(model, task, t, spec.heard);
                  return (
                    <td
                      key={t}
                      style={{
                        color: pass ? LOOK.good : undefined,
                        fontWeight: k === temps[i] ? 800 : 400,
                      }}
                    >
                      {Math.round(odds * 100)}%
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <figcaption className="mt-2">
          How often Pip got each task at each temperature. Bold is where you set it.
        </figcaption>
      </figure>
    );
  }
  const target = [...tokens(spec.target!), END];
  const temperature = spec.goal.kind === 'odds' ? spec.goal.temperature : 0;
  return (
    <figure
      className="rounded-2xl border-2 bg-white p-3 text-sm"
      style={{ borderColor: LOOK.ink, ...BODY }}
    >
      <ol className="grid gap-0.5 font-mono text-[13px]">
        {target.map((want, i) => {
          const context = contextOf(target.slice(0, i), spec.memory).map((t) =>
            t === '^' ? '⟨start⟩' : t,
          );
          const p = oddsOf(
            nextCounts(model, target.slice(0, i)),
            temperature === 0 ? 1 : temperature,
          ).find(([t]) => t === want)?.[1];
          return (
            <li key={i}>
              P({label(want)} | {context.join(' ')}) = {(p ?? 0).toFixed(2)}
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-2">
        The line in a language model’s terms: the probability of each next token given the context.
      </figcaption>
    </figure>
  );
}

const label = (t: string) => (t === END ? '(end)' : t.replace(/^~/, '-'));

function taskLine(task: Task): ReactNode {
  return task.want === 'exact' ? (
    <>
      Finish <b>“{task.prompt} …”</b> with the right answer:{' '}
      <b>{say(tokens(task.line)).slice(task.prompt.length).trim()}</b>
    </>
  ) : (
    <>
      Make up a new line starting <b>“{task.prompt} …”</b>, not one Pip has heard
    </>
  );
}

function oddsLine(spec: LevelSpec, i: number, odds: number): string {
  const goal = spec.goal;
  const need = goal.kind === 'odds' ? goal.odds : goal.kind === 'tune' ? goal.tasks[i]!.odds : 1;
  return `it gets this ${Math.round(odds * 100)}% of the time; needed ${Math.round(need * 100)}%`;
}

/** The numbers a chapter's report quotes. */
function valuesOf(
  spec: LevelSpec,
  reads: number[],
  temps: number[],
): Record<string, string | number> {
  const known = new Set([...spec.heard, ...spec.shelf].flatMap((s) => words(tokens(s))));
  const fresh = spec.target ? words(tokens(spec.target)).find((w) => !known.has(w)) : undefined;
  const mood = (i: number) =>
    temps[i] === undefined
      ? ''
      : `${MOODS[temps[i]!]!.toLowerCase()} (temperature ${TEMPERATURES[temps[i]!]})`;
  return {
    reads: reads.length,
    factTemp: mood(0),
    songTemp: mood(1),
    newWord: fresh ?? '',
  };
}

function chapterTitle(chapter: number): string {
  return (
    ['Heard it before', 'Two words back', 'Rolling the dice', 'Pieces of words'][chapter - 1] ?? ''
  );
}

function goalOf(spec: LevelSpec): string {
  const goal = spec.goal;
  if (spec.level === 1) return 'Pip says what it has heard most. Read it a card, then let it talk.';
  if (spec.level === 2) return 'Pip picks what came next most often. Outnumber the cracker.';
  if (spec.level === 6)
    return 'Pip now looks back two words, not one. A green word is one Pip will say.';
  if (spec.level === 11) return 'Pip now rolls the dice: more reads, better odds.';
  if (spec.level === 13) return 'Pip is calm today: the favourite wins more often than its share.';
  if (spec.level === 16) return 'Pip hears long words in pieces: un + lock.';
  if (spec.level === 18) return 'Pip has never heard this word whole. Build it from pieces.';
  if (goal.kind === 'tune') return 'Sums want a calm Pip. Songs want a bold one.';
  if (goal.kind === 'odds')
    return `Get the odds of the whole line to ${Math.round(goal.odds * 100)}%.`;
  if (spec.chapter === 2) return 'Two words back: what came after this pair of words?';
  if (spec.chapter === 4) return 'Join pieces Pip has heard in other words.';
  return 'Turn every word green, then let Pip talk.';
}

function tipOf(spec: LevelSpec, outcome: Outcome, used: number, fewest: number): string {
  if (outcome.pass)
    return used > fewest
      ? `It can be done in ${fewest} ${fewest === 1 ? 'read' : 'reads'}.`
      : 'As few reads as it takes. Well taught.';
  if (spec.goal.kind === 'tune')
    return 'Facts need Pip calm. New songs need Pip bold enough to take a chance.';
  if (spec.goal.kind === 'odds')
    return 'Each read makes the line likelier. Reading it again counts again.';
  return 'Tap a red or yellow word to see what Pip would say there instead.';
}

function IconButton({
  children,
  label: name,
  onClick,
  disabled,
  primary,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={name}
      className="grid size-9 place-items-center rounded-full border-2 disabled:opacity-30"
      style={{
        borderColor: LOOK.ink,
        background: primary ? LOOK.leaf : '#fff',
        color: primary ? '#fff' : LOOK.ink,
      }}
    >
      {children}
    </button>
  );
}

function SheetButton({
  children,
  primary,
  href: to,
  onClick,
}: {
  children: ReactNode;
  primary?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const style = {
    ...FONT,
    borderColor: LOOK.ink,
    background: primary ? LOOK.red : '#fff',
    color: primary ? '#fff' : LOOK.ink,
  };
  const className = 'grid h-12 place-items-center rounded-full border-2 text-lg';
  return to ? (
    <a href={to} className={className} style={style}>
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={className} style={style}>
      {children}
    </button>
  );
}

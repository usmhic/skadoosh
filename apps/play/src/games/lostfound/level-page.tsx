import { dueChapter, FIELDS, isRevealed, recallQuestion } from '@skaddosh/fields';
import {
  chapterOf,
  dist,
  endsChapter,
  itemOf,
  judge,
  LEVEL_COUNT,
  levelSpec,
  nearest,
  walk,
  type Item,
  type LevelSpec,
  type Move,
  type Pt,
  type Verdict,
} from '@skaddosh/lostfound';
import { badgeKey, type RunAward } from '@skaddosh/play-core';
import { MinusIcon, PlusIcon } from 'lucide-react';
import { useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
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

const ID = 'lostfound';
const FIELD = FIELDS.lostfound!;
const SHEET: SheetLook = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.tagDark,
  heading: FONT,
  body: BODY,
};

type Phase = 'recall' | 'play' | 'result' | 'report';

/** One lesson of Lost & Found. */
export function LostFoundLevelPage({ level }: { level: number }) {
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
  const goal = spec.goal;
  const [probe, setProbe] = useState<Pt | null>(null);
  const [k, setK] = useState(1);
  const [start, setStart] = useState(goal.kind === 'arrow' ? goal.starts[0]! : '');
  const [arrows, setArrows] = useState<Array<[string, string]>>([]);
  const [recall] = useState(() => (first ? dueChapter(fields.state, ID) : null));
  const [phase, setPhase] = useState<Phase>(recall ? 'recall' : 'play');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [award, setAward] = useState<RunAward | null>(null);
  const [revealedNow, setRevealedNow] = useState(false);
  const [maths, setMaths] = useState(false);
  const canShowMaths = isRevealed(fields.state, ID, 1);
  const done = phase !== 'play' && phase !== 'recall';

  const move: Move = { probe: probe ?? undefined, k, start, arrows };
  const live = goal.kind === 'arrow' || probe ? judge(spec, move) : null;

  const go = () => {
    if (phase !== 'play' || !live) return;
    const v = live;
    setVerdict(v);
    sound.play(v.pass ? 'star' : 'over');
    buzz(v.pass ? 20 : [30, 40, 30]);
    const chapter = chapterOf(level);
    const reveals = v.pass && endsChapter(level) && !isRevealed(fields.state, ID, chapter);
    if (reveals) {
      fields.reveal(ID, chapter, valuesOf(spec, move, v));
      setRevealedNow(true);
    }
    const all =
      FIELD.chapters.filter(
        (c) => isRevealed(fields.state, ID, c.n) || (reveals && c.n === chapter),
      ).length === FIELD.chapters.length;
    const feats: string[] = [];
    if (goal.kind === 'place' && v.pass && dist(v.at, goal.truth) <= 3) feats.push('spot-on');
    if (goal.kind === 'arrow' && v.stars === 3) feats.push('straight-arrow');
    if (goal.kind === 'ask' && v.stars === 3) feats.push('no-guessing');
    if (all) feats.push('field-notes');
    setAward(
      finishRun({
        gameId: ID,
        score: v.stars * 100,
        galaxy: level,
        stageName: 'Lessons',
        clears: v.stars ? [{ id: `level-${level}`, stars: v.stars }] : [],
        feats: feats.map((f) => badgeKey(f, ID)),
      }),
    );
    setPhase('result');
  };

  return (
    <BoardFrame
      label={`Lost & Found, lesson ${level}`}
      background={`repeating-linear-gradient(180deg, ${LOOK.floor} 0 56px, ${LOOK.floorDark} 56px 112px)`}
      tone="light"
      mood="meadow"
      back={{ path: '/lostfound', label: 'Back to the map' }}
      center={
        <div className="text-center leading-none" style={{ color: LOOK.ink }}>
          <p className="text-sm" style={BODY}>
            Lesson {level}
          </p>
          <p className="max-w-[46vw] truncate text-lg" style={FONT}>
            {FIELD.chapters[spec.chapter - 1] && chapterTitle(spec.chapter)}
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
        <p
          className="rounded-2xl border-2 bg-white px-3 py-1.5 text-center text-[16px] leading-snug"
          style={{ ...BODY, borderColor: LOOK.ink }}
        >
          {askOf(spec)}
        </p>

        <Board
          spec={spec}
          probe={probe}
          setProbe={done ? undefined : setProbe}
          live={live}
          start={start}
          arrows={arrows}
          verdict={verdict}
          maths={maths}
        />

        {goal.kind === 'arrow' ? (
          <div className="grid w-full gap-1.5 text-sm" style={BODY}>
            <ChipRow label="Start at">
              {goal.starts.map((s) => (
                <Chip key={s} on={start === s} disabled={done} onClick={() => setStart(s)}>
                  {s}
                </Chip>
              ))}
            </ChipRow>
            <ChipRow label={goal.most === 1 ? 'Take a step' : `Take up to ${goal.most} steps`}>
              {goal.arrows.map((a) => {
                const on = arrows.some((x) => x[0] === a[0] && x[1] === a[1]);
                return (
                  <Chip
                    key={a.join('>')}
                    on={on}
                    disabled={done || (!on && arrows.length >= goal.most)}
                    onClick={() =>
                      setArrows((list) =>
                        on ? list.filter((x) => x.join() !== a.join()) : [...list, a],
                      )
                    }
                  >
                    {a[0]} → {a[1]}
                  </Chip>
                );
              })}
            </ChipRow>
          </div>
        ) : null}

        {goal.kind === 'fetch' || goal.kind === 'ask' ? (
          <div className="flex items-center gap-2 text-[15px]" style={BODY}>
            <span>Bring back the nearest</span>
            <StepButton
              label="One fewer"
              disabled={done || k <= 1}
              onClick={() => setK((n) => n - 1)}
            >
              <MinusIcon className="size-4" />
            </StepButton>
            <span className="w-6 text-center text-xl tabular-nums" style={FONT}>
              {k}
            </span>
            <StepButton
              label="One more"
              disabled={done || k >= goal.most}
              onClick={() => setK((n) => n + 1)}
            >
              <PlusIcon className="size-4" />
            </StepButton>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={go}
            disabled={phase !== 'play' || !live}
            className="h-12 rounded-full border-2 px-6 text-xl text-white shadow-[0_3px_0_var(--ink)] disabled:opacity-50"
            style={{
              ...FONT,
              background: LOOK.tagDark,
              borderColor: LOOK.ink,
              ['--ink' as string]: LOOK.ink,
            }}
          >
            {goal.kind === 'place'
              ? 'Shelve it'
              : goal.kind === 'arrow'
                ? 'Walk there'
                : goal.kind === 'ask'
                  ? 'Hand the notes over'
                  : 'Fetch'}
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

      {phase === 'result' && verdict && award ? (
        <ResultSheet
          look={SHEET}
          title={verdict.pass ? 'Found it!' : 'Not that one'}
          stars={verdict.stars}
          score={verdict.stars * 100}
          award={award}
          tip={tipOf(spec, verdict)}
          actions={
            <>
              {revealedNow ? (
                <SheetButton look={SHEET} primary onClick={() => setPhase('report')}>
                  Read your field report
                </SheetButton>
              ) : verdict.pass && level < LEVEL_COUNT ? (
                <SheetButton look={SHEET} primary href={href(`/lostfound/${level + 1}`)}>
                  Next lesson
                </SheetButton>
              ) : null}
              <SheetButton look={SHEET} primary={!verdict.pass} onClick={onAgain}>
                Try again
              </SheetButton>
              <SheetButton look={SHEET} onClick={() => navigate('/lostfound')}>
                Map
              </SheetButton>
            </>
          }
        >
          {outcomeOf(spec, verdict)}
        </ResultSheet>
      ) : null}

      {phase === 'report' && verdict ? (
        <Overlay>
          <FieldReport
            field={FIELD}
            chapter={FIELD.chapters[spec.chapter - 1]!}
            values={valuesOf(spec, move, verdict)}
            replay={<Replay spec={spec} move={move} verdict={verdict} />}
            look={REPORT_LOOK}
            onAnswer={() => {}}
            onDone={() =>
              level < LEVEL_COUNT ? navigate(`/lostfound/${level + 1}`) : navigate('/lostfound')
            }
            doneLabel={level < LEVEL_COUNT ? 'Next lesson' : 'Back to the map'}
          />
        </Overlay>
      ) : null}
    </BoardFrame>
  );
}

/** The office floor: every thing at its place, the lamp or the walk, and what it finds. */
function Board({
  spec,
  probe,
  setProbe,
  live,
  start,
  arrows,
  verdict,
  maths,
}: {
  spec: LevelSpec;
  probe: Pt | null;
  setProbe?: (p: Pt) => void;
  live: Verdict | null;
  start: string;
  arrows: Array<[string, string]>;
  verdict: Verdict | null;
  maths: boolean;
}) {
  const goal = spec.goal;
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const notes = goal.kind === 'ask';
  const shown = verdict ?? live;
  const found = new Set(shown?.found.map((f) => f.word) ?? []);
  const wanted = goal.kind === 'fetch' || goal.kind === 'ask' ? goal.wanted : [];

  const toMap = (e: PointerEvent<SVGSVGElement>): Pt | null => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return null;
    const x = ((e.clientX - box.left) / box.width) * 112 - 6;
    const y = ((e.clientY - box.top) / box.height) * 112 - 6;
    return { x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) };
  };
  const put = (e: PointerEvent<SVGSVGElement>) => {
    const p = toMap(e);
    if (p && setProbe) setProbe({ x: Math.round(p.x), y: Math.round(p.y) });
  };

  // How far the lamp reaches: out to the last thing it brings back.
  const reach =
    probe && shown?.found.length && goal.kind !== 'place' && goal.kind !== 'arrow'
      ? dist(probe, shown.found[shown.found.length - 1]!)
      : 0;

  // The walk, arrow by arrow.
  const steps: Pt[] =
    goal.kind === 'arrow'
      ? arrows.reduce<Pt[]>(
          (path, _, i) => [...path, walk(spec.items, start, arrows.slice(0, i + 1))],
          [itemOf(spec.items, start)],
        )
      : [];

  return (
    <svg
      ref={svg}
      viewBox="-6 -6 112 112"
      className="w-full max-w-[min(28rem,calc(100dvh-22rem))] touch-none select-none rounded-2xl border-2 bg-white/70"
      style={{
        borderColor: LOOK.ink,
        cursor: setProbe && goal.kind !== 'arrow' ? 'crosshair' : 'default',
      }}
      role="img"
      aria-label={`The office floor map with ${spec.items.length} things`}
      onPointerDown={(e) => {
        if (goal.kind === 'arrow' || !setProbe) return;
        dragging.current = true;
        (e.target as Element).setPointerCapture?.(e.pointerId);
        put(e);
      }}
      onPointerMove={(e) => dragging.current && put(e)}
      onPointerUp={() => {
        if (dragging.current) sound.play('place');
        dragging.current = false;
      }}
    >
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v} stroke={LOOK.grid} strokeWidth={0.4}>
          <line x1={v} y1={0} x2={v} y2={100} />
          <line x1={0} y1={v} x2={100} y2={v} />
        </g>
      ))}
      {reach ? (
        <circle
          cx={probe!.x}
          cy={probe!.y}
          r={reach + 1.5}
          fill={LOOK.lamp}
          opacity={0.25}
          stroke={LOOK.lamp}
          strokeWidth={0.6}
        />
      ) : null}
      {verdict && goal.kind === 'place' ? (
        <g>
          <circle
            cx={goal.truth.x}
            cy={goal.truth.y}
            r={4}
            fill="none"
            stroke={LOOK.good}
            strokeWidth={0.8}
            strokeDasharray="1.5 1.2"
          />
          <text
            x={goal.truth.x}
            y={goal.truth.y - 5.5}
            textAnchor="middle"
            fontSize={3.4}
            fill={LOOK.good}
            fontWeight={700}
          >
            where it belongs
          </text>
        </g>
      ) : null}

      {spec.items.map((item) => (
        <Thing
          key={item.word}
          item={item}
          notes={notes}
          lit={found.has(item.word)}
          tone={
            verdict &&
            found.has(item.word) &&
            (wanted.length
              ? wanted.includes(item.word)
                ? 'good'
                : 'bad'
              : verdict.pass
                ? 'good'
                : 'bad')
          }
          start={goal.kind === 'arrow' && item.word === start}
          maths={maths}
        />
      ))}

      {/* What the lamp or the walk lands on */}
      {shown && (goal.kind === 'place' || goal.kind === 'arrow') && shown.found[0] ? (
        <line
          x1={shown.at.x}
          y1={shown.at.y}
          x2={shown.found[0].x}
          y2={shown.found[0].y}
          stroke={LOOK.ink}
          strokeWidth={0.6}
          strokeDasharray="1.4 1"
        />
      ) : null}
      {goal.kind === 'arrow'
        ? steps
            .slice(1)
            .map((p, i) => (
              <line
                key={i}
                x1={steps[i]!.x}
                y1={steps[i]!.y}
                x2={p.x}
                y2={p.y}
                stroke={LOOK.arrow}
                strokeWidth={1.4}
                markerEnd="url(#lf-head)"
              />
            ))
        : null}
      <defs>
        <marker
          id="lf-head"
          viewBox="0 0 6 6"
          refX={5}
          refY={3}
          markerWidth={4}
          markerHeight={4}
          orient="auto"
        >
          <path d="M0 0 L6 3 L0 6 Z" fill={LOOK.arrow} />
        </marker>
      </defs>
      {goal.kind === 'arrow' && shown ? (
        <Marker p={shown.at} label="you land here" colour={LOOK.arrow} />
      ) : null}
      {goal.kind === 'place' && probe ? (
        <Marker p={probe} label={goal.query} colour={LOOK.tag} tag />
      ) : null}
      {(goal.kind === 'fetch' || goal.kind === 'ask') && probe ? <Lamp p={probe} /> : null}
      {maths && probe && goal.kind !== 'arrow' ? (
        <text
          x={probe.x}
          y={probe.y + 7}
          textAnchor="middle"
          fontSize={3.2}
          fill={LOOK.ink}
          fontFamily="monospace"
        >
          ({Math.round(probe.x)}, {Math.round(probe.y)})
        </text>
      ) : null}
    </svg>
  );
}

function Thing({
  item,
  notes,
  lit,
  tone,
  start,
  maths,
}: {
  item: Item;
  notes: boolean;
  lit: boolean;
  tone: false | 'good' | 'bad' | null | undefined;
  start: boolean;
  maths: boolean;
}) {
  const fill = tone === 'good' ? LOOK.good : tone === 'bad' ? LOOK.bad : lit ? LOOK.lamp : LOOK.tag;
  return (
    <g>
      {notes ? (
        <rect
          x={item.x - 2.6}
          y={item.y - 3}
          width={5.2}
          height={6}
          rx={0.8}
          fill={lit ? LOOK.lamp : LOOK.manila}
          stroke={LOOK.ink}
          strokeWidth={0.6}
        />
      ) : (
        <circle
          cx={item.x}
          cy={item.y}
          r={start ? 3.4 : 2.4}
          fill={fill}
          stroke={LOOK.ink}
          strokeWidth={start ? 1 : 0.6}
        />
      )}
      <text
        x={item.x}
        y={item.y + (notes ? 7 : 6.4)}
        textAnchor="middle"
        fontSize={notes ? 3.3 : 3.8}
        fontWeight={lit || start ? 800 : 600}
        fill={LOOK.ink}
        stroke="#fff"
        strokeWidth={0.9}
        paintOrder="stroke"
        style={BODY}
      >
        {item.word}
      </text>
      {maths ? (
        <text
          x={item.x}
          y={item.y - 4}
          textAnchor="middle"
          fontSize={2.6}
          fill={LOOK.ink}
          opacity={0.7}
          fontFamily="monospace"
        >
          ({item.x}, {item.y})
        </text>
      ) : null}
    </g>
  );
}

function Marker({
  p,
  label,
  colour,
  tag,
}: {
  p: Pt;
  label: string;
  colour: string;
  tag?: boolean;
}) {
  return (
    <g pointerEvents="none">
      {tag ? (
        <path
          d={`M${p.x - 3} ${p.y - 2.4} h5 l2 2.4 l-2 2.4 h-5 z`}
          fill={colour}
          stroke={LOOK.ink}
          strokeWidth={0.6}
        />
      ) : (
        <circle cx={p.x} cy={p.y} r={2.2} fill={colour} stroke={LOOK.ink} strokeWidth={0.6} />
      )}
      <text
        x={tag ? p.x : p.x + 3.6}
        y={tag ? p.y - 4 : p.y - 2.6}
        textAnchor={tag ? 'middle' : 'start'}
        fontSize={3.6}
        fontWeight={800}
        fill={colour}
        stroke="#fff"
        strokeWidth={0.9}
        paintOrder="stroke"
      >
        {label}
      </text>
    </g>
  );
}

function Lamp({ p }: { p: Pt }) {
  return (
    <g pointerEvents="none">
      <circle cx={p.x} cy={p.y} r={2.6} fill={LOOK.lamp} stroke={LOOK.ink} strokeWidth={0.7} />
      <circle cx={p.x} cy={p.y} r={1} fill={LOOK.ink} />
    </g>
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
      className="rounded-full border-2 px-3 py-1 text-[15px] disabled:opacity-40"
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

function StepButton({
  children,
  label,
  disabled,
  onClick,
}: {
  children: ReactNode;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full border-2 bg-white disabled:opacity-30"
      style={{ borderColor: LOOK.ink }}
    >
      {children}
    </button>
  );
}

/** The figure in a chapter's report: the lesson written the way a vector search would see it. */
function Replay({ spec, move, verdict }: { spec: LevelSpec; move: Move; verdict: Verdict }) {
  const goal = spec.goal;
  const v = (p: Pt) => `(${Math.round(p.x)}, ${Math.round(p.y)})`;
  const lines: string[] = [];
  if (goal.kind === 'place') {
    lines.push(`embed("${goal.query}") = ${v(verdict.at)}`);
    for (const n of nearest(spec.items, verdict.at, 3))
      lines.push(`distance to ${n.word}: ${dist(n, verdict.at).toFixed(1)}`);
  } else if (goal.kind === 'arrow') {
    const path = (move.arrows ?? []).map(([a, b]) => ` − ${a} + ${b}`).join('');
    lines.push(`${move.start}${path}`);
    lines.push(`= ${v(verdict.at)}`);
    lines.push(`nearest: ${verdict.found[0]?.word ?? '—'}`);
  } else {
    lines.push(`query = ${v(verdict.at)}, k = ${verdict.found.length}`);
    for (const n of verdict.found)
      lines.push(`${n.word}: distance ${dist(n, verdict.at).toFixed(1)}`);
    if (goal.kind === 'ask') lines.push(`prompt = notes above + “${goal.question}”`);
  }
  return (
    <figure
      className="rounded-2xl border-2 bg-white p-3 text-sm"
      style={{ borderColor: LOOK.ink, ...BODY }}
    >
      <ol className="grid gap-0.5 font-mono text-[13px]">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ol>
      <figcaption className="mt-2">
        Your lesson as a vector search writes it: points, distances and the nearest.
      </figcaption>
    </figure>
  );
}

function outcomeOf(spec: LevelSpec, v: Verdict): ReactNode {
  const goal = spec.goal;
  const names = v.found.map((f) => f.word).join(', ');
  if (goal.kind === 'place')
    return (
      <p>
        You shelved the {goal.query} next to <b>{v.found[0]?.word}</b>.{' '}
        {v.pass
          ? `It belongs ${Math.round(dist(v.at, goal.truth))} steps from where you put it.`
          : `It's most like the ${goal.target}.`}
      </p>
    );
  if (goal.kind === 'arrow')
    return (
      <p>
        The walk landed nearest <b>{v.found[0]?.word}</b>.
      </p>
    );
  if (goal.kind === 'fetch')
    return (
      <p>
        You brought back <b>{names}</b>.
      </p>
    );
  return (
    <>
      <p>
        The clerk read <b>{names}</b> and said:
      </p>
      <p className="mt-1 rounded-xl bg-white px-3 py-2 italic">“{v.answer}”</p>
    </>
  );
}

function tipOf(spec: LevelSpec, v: Verdict): string {
  const goal = spec.goal;
  if (goal.kind === 'place')
    return v.pass
      ? v.stars < 3
        ? 'Close. The dashed ring shows exactly where it belongs.'
        : 'Right where it belongs.'
      : 'Put it next to the thing it is most like.';
  if (goal.kind === 'arrow')
    return v.pass
      ? v.stars < 3
        ? 'There is a shorter walk.'
        : 'Straight there.'
      : 'Each step moves you the same way it moves between its two words.';
  const extra = v.found.filter((f) => !goal.wanted.includes(f.word)).length;
  if (goal.kind === 'ask' && v.found.some((f) => goal.traps.includes(f.word)))
    return 'A note that only looked right came along, and the clerk believed it.';
  if (!v.pass)
    return goal.kind === 'ask'
      ? 'Without the right note, the clerk guessed.'
      : 'Some of what was asked for stayed on the shelf.';
  return extra
    ? `${extra} extra came along. Move the lamp or bring back fewer.`
    : 'Exactly what was asked for.';
}

function askOf(spec: LevelSpec): string {
  const goal = spec.goal;
  if (goal.kind === 'place')
    return `Someone handed in a ${goal.query}. Shelve it beside what it's most like.`;
  if (goal.kind === 'arrow') return `Find the ${goal.target}, by walking the map.`;
  if (goal.kind === 'fetch')
    return `A visitor wants ${goal.request}. Bring back those, and nothing else.`;
  return `“${goal.question}” Fetch the notes the clerk needs.`;
}

function hintOf(spec: LevelSpec): string {
  if (spec.level === 1) return 'Tap the floor to put it down. Alike things sit together.';
  if (spec.level === 5)
    return 'A step moves you the way it moves from its first word to its second.';
  if (spec.level === 9) return 'Tap to put the lamp down, then choose how many to bring back.';
  if (spec.level === 13) return 'The clerk answers from the notes you hand over, and nothing else.';
  return spec.goal.kind === 'arrow'
    ? 'Pick where to start, then the steps.'
    : 'Drag to move. The lit things are what comes back.';
}

function chapterTitle(chapter: number): string {
  return (
    ['Near means alike', 'Directions', 'How many to fetch', 'Look it up first'][chapter - 1] ?? ''
  );
}

/** The numbers a chapter's report quotes. */
function valuesOf(spec: LevelSpec, move: Move, v: Verdict): Record<string, string | number> {
  const goal = spec.goal;
  return {
    query: goal.kind === 'place' ? goal.query : '',
    target: goal.kind === 'place' || goal.kind === 'arrow' ? goal.target : '',
    start: move.start ?? '',
    path: (move.arrows ?? []).map(([a, b]) => `${a} → ${b}`).join(', then '),
    request: goal.kind === 'fetch' ? goal.request : '',
    question: goal.kind === 'ask' ? goal.question : '',
    k: v.found.length,
  };
}

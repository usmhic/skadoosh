import { dueChapter, FIELDS, isRevealed, recallQuestion } from '@skaddosh/fields';
import {
  addPost,
  chapterOf,
  closeGate,
  createGame,
  darkSide,
  dayCount,
  endsChapter,
  fenceLine,
  fenceSide,
  FLOCK,
  LEVEL_COUNT,
  levelSpec,
  lightLantern,
  placePost,
  predict,
  removePost,
  seeded,
  truthPath,
  visible,
  type FlockState,
  type NightResult,
  type Pt,
} from '@skaddosh/flock';
import { badgeKey, type RunAward } from '@skaddosh/play-core';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { NewBadges } from '../../components/badges';
import { FieldReport, RecallCard } from '../../components/field-report';
import { KudosAmount, StarRow } from '../../components/kudos';
import { useFields } from '../../lib/fields';
import { buzz } from '../../lib/haptics';
import { usePlay } from '../../lib/play-store';
import { href, navigate } from '../../lib/router';
import { sound } from '../../lib/sound';
import { BoardFrame, Overlay } from '../shared/arcade-shell';
import { FenceLine, FONT, LOOK, SheepMark } from './art';

const ID = 'flock';
const FIELD = FIELDS.flock!;
const REPORT_LOOK = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.accent,
  font: 'Sniglet',
};
/** Milliseconds between night sheep coming in. */
const STAGGER = 22;

type Phase = 'recall' | 'day' | 'night' | 'result' | 'report';

/** One meadow of Night Flock. */
export function FlockLevelPage({ level }: { level: number }) {
  const [attempt, setAttempt] = useState(0);
  if (level < 1 || level > LEVEL_COUNT) return null;
  return (
    <Level
      key={attempt}
      level={level}
      first={attempt === 0}
      onAgain={() => setAttempt((n) => n + 1)}
    />
  );
}

/** What the player's run looked like, for the field report's {placeholders}. */
function valuesOf(state: FlockState, night: NightResult) {
  return {
    dayRight: night.dayRight,
    dayOf: night.dayOf,
    held: night.held,
    night: night.night.length,
    lost: night.night.length - night.best,
    posts: night.posts,
    seenFirst: state.spec.seen,
    lanterns: night.lanternsUsed,
    lanternsMax: state.spec.lanterns,
  };
}

function Level({ level, first, onAgain }: { level: number; first: boolean; onAgain: () => void }) {
  const { finishRun } = usePlay();
  const fields = useFields();
  const spec = useMemo(() => levelSpec(level), [level]);
  const rng = useMemo(() => seeded((Date.now() ^ (level * 7919)) >>> 0), [level]);
  const game = useRef<FlockState | null>(null);
  game.current ??= createGame(spec, rng);
  const g = () => game.current!;
  const [posts, setPosts] = useState<Pt[]>(() => g().posts);
  const [seen, setSeen] = useState(() => g().seen);
  const [selected, setSelected] = useState<number | null>(null);
  const [night, setNight] = useState<NightResult | null>(null);
  const [award, setAward] = useState<RunAward | null>(null);
  const [revealedNow, setRevealedNow] = useState(false);
  const [maths, setMaths] = useState(false);
  /** The result sheet tucked away, to look at the night meadow and the true edge. */
  const [peek, setPeek] = useState(false);
  // A question from an earlier chapter, once, before the first try at a meadow.
  const [recall] = useState(() => (first ? dueChapter(fields.state, ID) : null));
  const [phase, setPhase] = useState<Phase>(recall ? 'recall' : 'day');
  const canShowMaths = isRevealed(fields.state, ID, 1);

  g().posts = posts;
  const tally = dayCount(g());
  const flock = visible(g());
  const dark = useMemo(() => darkSide(posts, flock), [flock, posts]);
  const line = useMemo(() => fenceLine(posts), [posts]);
  const side = useMemo(() => fenceSide(posts), [posts]);

  // Dragging a post moves it; a tap on the fence between posts adds one there.
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<number | null>(null);
  const toMeadow = (e: PointerEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    };
  };
  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    if (phase !== 'day') return;
    const p = toMeadow(e);
    let near = -1;
    let best = 6;
    posts.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < best) {
        best = d;
        near = i;
      }
    });
    if (near >= 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = near;
      setSelected(near);
      sound.play('pick');
      return;
    }
    // On the fence between two posts: a new post there.
    if (posts.length >= spec.maxPosts) return;
    for (let i = 0; i < posts.length - 1; i++) {
      if (distToSegment(p, posts[i]!, posts[i + 1]!) < 3) {
        const next = [...posts.slice(0, i + 1), placePost(p), ...posts.slice(i + 1)];
        setPosts(next);
        setSelected(i + 1);
        drag.current = i + 1;
        e.currentTarget.setPointerCapture(e.pointerId);
        sound.play('place');
        buzz(8);
        return;
      }
    }
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const i = drag.current;
    if (i === null) return;
    const p = placePost(toMeadow(e));
    setPosts((list) => list.map((q, j) => (j === i ? p : q)));
  };
  const onUp = () => {
    if (drag.current !== null) sound.play('place');
    drag.current = null;
  };

  const add = () => {
    if (posts.length >= spec.maxPosts) return;
    const next = addPost(posts);
    setPosts(next);
    setSelected(next.findIndex((p) => !posts.includes(p)));
    sound.play('place');
    buzz(8);
  };
  const remove = () => {
    if (posts.length <= 2) return;
    const i = selected ?? posts.length - 2;
    setPosts(removePost(posts, Math.max(0, Math.min(i, posts.length - 1))));
    setSelected(null);
    sound.play('pick');
  };
  const lantern = () => {
    if (!lightLantern(g())) return;
    setSeen(g().seen);
    sound.play('pollen');
    buzz(10);
  };

  const shut = () => {
    if (phase !== 'day') return;
    setSelected(null);
    const result = closeGate(g(), rng);
    setNight(result);
    setPhase('night');
    sound.play('whoosh');
    const total = result.night.length * STAGGER + 700;
    window.setTimeout(() => {
      sound.play(result.stars ? 'star' : 'over');
      buzz(result.stars ? 20 : [30, 40, 30]);
      // A won meadow that ends a chapter reveals what the chapter was teaching.
      const chapter = chapterOf(level);
      const reveals =
        result.stars > 0 && endsChapter(level) && !isRevealed(fields.state, ID, chapter);
      if (reveals) {
        fields.reveal(ID, chapter, valuesOf(g(), result));
        setRevealedNow(true);
      }
      const all =
        FIELD.chapters.filter(
          (c) => isRevealed(fields.state, ID, c.n) || (reveals && c.n === chapter),
        ).length === FIELD.chapters.length;
      setAward(
        finishRun({
          gameId: ID,
          score: result.score,
          galaxy: level,
          stageName: 'Meadows',
          clears: result.stars ? [{ id: `level-${level}`, stars: result.stars }] : [],
          feats: featsOf(result, spec.chapter, all).map((f) => badgeKey(f, ID)),
        }),
      );
      setPhase('result');
    }, total);
  };

  const showing = phase === 'night' || phase === 'result' || phase === 'report';
  const nightTint = showing;
  const truth = useMemo(() => truthPath(spec.truth, 40), [spec]);
  const chapter = FIELD.chapters[spec.chapter - 1]!;
  const dayLabel = maths
    ? `Training accuracy ${Math.round((tally.right / Math.max(1, tally.of)) * 100)}%`
    : `By day: ${tally.right} of ${tally.of} on the right side`;

  return (
    <BoardFrame
      label={`Night Flock, meadow ${level}`}
      background={
        nightTint
          ? `repeating-linear-gradient(180deg, ${LOOK.night} 0 60px, ${LOOK.nightDark} 60px 120px)`
          : `repeating-linear-gradient(180deg, ${LOOK.grass} 0 60px, ${LOOK.grassDark} 60px 120px)`
      }
      tone={nightTint ? 'dark' : 'light'}
      mood="meadow"
      back={{ path: '/flock', label: 'Back to the map' }}
      center={
        <div className="text-center leading-none" style={{ color: nightTint ? '#fff' : LOOK.ink }}>
          <p className="text-sm" style={{ fontFamily: 'Sniglet' }}>
            Meadow {level}
          </p>
          <p className="max-w-[46vw] truncate text-lg" style={FONT}>
            {chapterTitle(spec.chapter)}
          </p>
        </div>
      }
      bottom={
        <p
          className="safe-x mx-auto max-w-md pb-1 text-center text-[15px] leading-snug"
          style={{
            fontFamily: 'Sniglet',
            color: nightTint ? '#fff' : LOOK.ink,
          }}
        >
          {goalOf(spec.level, spec.chapter)}
        </p>
      }
    >
      <div
        className="flex w-full flex-wrap items-center justify-center gap-2"
        style={{ color: LOOK.ink }}
      >
        <span
          className="rounded-full border-2 bg-white/90 px-3 py-1 text-[15px]"
          style={{ ...FONT, borderColor: LOOK.ink }}
          aria-live="polite"
        >
          {phase === 'day'
            ? dayLabel
            : night
              ? maths
                ? `Test accuracy ${Math.round((night.held / night.night.length) * 100)}%`
                : `Tonight: ${night.held} of ${night.night.length} held`
              : dayLabel}
        </span>
        {canShowMaths ? (
          <button
            type="button"
            onClick={() => setMaths((m) => !m)}
            aria-pressed={maths}
            className="rounded-full border-2 px-3 py-1 text-sm"
            style={{
              fontFamily: 'Sniglet',
              borderColor: LOOK.ink,
              background: maths ? LOOK.ink : '#ffffffcc',
              color: maths ? '#fff' : LOOK.ink,
            }}
          >
            Show the maths
          </button>
        ) : null}
      </div>

      <div className="relative mt-3 w-full max-w-[min(32rem,calc(100dvh-21rem))]">
        <div
          className="rounded-2xl border-4 p-1"
          style={{ background: LOOK.wood, borderColor: LOOK.ink }}
        >
          <svg
            ref={svg}
            viewBox="-2 -2 104 104"
            className="block aspect-square w-full touch-none select-none rounded-xl"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            role="img"
            aria-label={`The meadow: ${flock.length} sheep, a fence with ${posts.length} posts`}
          >
            <rect
              x={-2}
              y={-2}
              width={104}
              height={104}
              fill={nightTint ? LOOK.night : LOOK.grass}
              className="transition-[fill] duration-700"
            />
            {maths ? <Axes /> : <Tufts night={nightTint} />}
            <polygon
              points={side.map((p) => `${p.x},${p.y}`).join(' ')}
              fill={dark ? '#2b2530' : '#ffffff'}
              opacity={nightTint ? 0.1 : 0.16}
            />
            {phase !== 'day' && night ? (
              <path
                d={truth.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')}
                fill="none"
                stroke={LOOK.gold}
                strokeWidth={0.8}
                strokeDasharray="2 1.6"
                className="animate-rise"
                style={{
                  animationDelay: `${night.night.length * STAGGER + 200}ms`,
                  animationFillMode: 'both',
                }}
              />
            ) : null}
            <FenceLine line={line} maths={maths} />
            {!showing
              ? flock.map((s) => (
                  <SheepMark
                    key={s.id}
                    at={s}
                    wool={s.wool}
                    maths={maths}
                    wrong={predict(posts, dark, s) !== s.wool}
                  />
                ))
              : null}
            {showing && night
              ? night.night.map((s, i) => (
                  <g
                    key={s.id}
                    className="animate-rise"
                    style={{
                      animationDelay: `${i * STAGGER}ms`,
                      animationFillMode: 'both',
                    }}
                  >
                    <SheepMark
                      at={s}
                      wool={s.wool}
                      maths={maths}
                      night
                      wrong={phase !== 'night' && !night.right[i]}
                    />
                  </g>
                ))
              : null}
            {posts.map((p, i) => (
              <g key={i} transform={`translate(${p.x} ${p.y})`}>
                {phase === 'day' ? <circle r={5} fill="transparent" /> : null}
                <circle
                  r={selected === i ? 2.9 : 2.3}
                  fill={maths ? LOOK.accent : LOOK.wood}
                  stroke={selected === i ? '#fff' : LOOK.ink}
                  strokeWidth={0.8}
                />
              </g>
            ))}
            {maths ? (
              <text
                x={line[line.length - 1]!.x}
                y={line[line.length - 1]!.y}
                dx={line[line.length - 1]!.x > 50 ? -1 : 1}
                dy={line[line.length - 1]!.y > 50 ? -1.5 : 3.5}
                textAnchor={line[line.length - 1]!.x > 50 ? 'end' : 'start'}
                fontSize={3.2}
                fill={LOOK.accent}
                style={{ fontFamily: 'Sniglet' }}
              >
                decision boundary
              </text>
            ) : null}
          </svg>
        </div>
      </div>

      {phase === 'day' ? (
        <div className="mt-3 flex w-full flex-wrap items-center justify-center gap-2">
          <ToolButton onClick={remove} disabled={posts.length <= 2}>
            − Post
          </ToolButton>
          <span
            className="min-w-[5.5rem] text-center text-[15px]"
            style={{ ...FONT, color: LOOK.ink }}
          >
            {posts.length} of {spec.maxPosts} posts
          </span>
          <ToolButton onClick={add} disabled={posts.length >= spec.maxPosts}>
            + Post
          </ToolButton>
          {spec.lanterns > 0 ? (
            <ToolButton
              onClick={lantern}
              disabled={g().lanternsLeft <= 0 || seen >= g().day.length}
            >
              Lantern ({g().lanternsLeft})
            </ToolButton>
          ) : null}
          <button
            type="button"
            onClick={shut}
            className="h-12 w-full max-w-xs rounded-full border-2 text-xl shadow-[0_4px_0_var(--flock-ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--flock-ink)]"
            style={{
              ...FONT,
              borderColor: LOOK.ink,
              background: LOOK.gold,
              color: LOOK.ink,
              ['--flock-ink' as string]: LOOK.ink,
            }}
          >
            Close the gate
          </button>
        </div>
      ) : null}

      {phase === 'recall' && recall ? (
        <Overlay>
          <RecallCard
            question={recallQuestion(
              FIELD.chapters[recall - 1]!,
              fields.state.cards[`${ID}:${recall}`]!,
            )}
            look={REPORT_LOOK}
            onAnswer={(right) => fields.answer(ID, recall, right)}
            onDone={() => setPhase('day')}
            onLater={() => {
              fields.snooze(ID, recall);
              setPhase('day');
            }}
          />
        </Overlay>
      ) : null}

      {phase === 'result' && peek ? (
        <button
          type="button"
          onClick={() => setPeek(false)}
          className="mt-3 h-11 rounded-full border-2 bg-white px-5 text-lg"
          style={{ ...FONT, borderColor: LOOK.ink, color: LOOK.ink }}
        >
          Back to the results
        </button>
      ) : null}

      {phase === 'result' && night && award && !peek ? (
        <Overlay>
          <div
            className="w-[min(22rem,90vw)] rounded-3xl border-[3px] p-6"
            style={{
              background: LOOK.paper,
              borderColor: LOOK.ink,
              color: LOOK.ink,
            }}
          >
            <h2 className="text-3xl leading-tight" style={FONT}>
              {night.stars ? 'The fence held!' : 'The flock got through'}
            </h2>
            <div className="mt-3 flex justify-center">
              <StarRow stars={night.stars} size="size-12" animate />
            </div>
            <ul className="mt-3 grid gap-1 text-[15px]" style={{ fontFamily: 'Sniglet' }}>
              <li>
                Tonight your fence held <b>{night.held}</b> of {night.night.length}.
              </li>
              <li>
                The true edge, the gold line, would have held <b>{night.best}</b>.
              </li>
              <li>
                By day it had {night.dayRight} of {night.dayOf} right.
              </li>
            </ul>
            {night.stars < 3 ? (
              <p className="mt-2 text-sm italic leading-snug" style={{ fontFamily: 'Sniglet' }}>
                {tipOf(night, spec.chapter)}
              </p>
            ) : null}
            <p className="mt-2 text-3xl tabular-nums" style={FONT}>
              {night.score.toLocaleString()}
            </p>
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
              ) : night.stars && level < LEVEL_COUNT ? (
                <SheetButton primary href={href(`/flock/${level + 1}`)}>
                  Next meadow
                </SheetButton>
              ) : null}
              <SheetButton primary={!night.stars} onClick={onAgain}>
                Try again
              </SheetButton>
              <SheetButton onClick={() => setPeek(true)}>Look at the meadow</SheetButton>
              <SheetButton onClick={() => navigate('/flock')}>Map</SheetButton>
            </div>
          </div>
        </Overlay>
      ) : null}

      {phase === 'report' && night ? (
        <Overlay>
          <FieldReport
            field={FIELD}
            chapter={chapter}
            values={valuesOf(g(), night)}
            replay={<Replay night={night} posts={posts} truth={truth} />}
            look={REPORT_LOOK}
            onAnswer={() => {}}
            onDone={() =>
              level < LEVEL_COUNT ? navigate(`/flock/${level + 1}`) : navigate('/flock')
            }
            doneLabel={level < LEVEL_COUNT ? 'Next meadow' : 'Back to the map'}
          />
        </Overlay>
      ) : null}
    </BoardFrame>
  );
}

/** Tonight's meadow redrawn the way a statistician would: points, a boundary and two features. */
function Replay({ night, posts, truth }: { night: NightResult; posts: Pt[]; truth: Pt[] }) {
  const line = fenceLine(posts);
  return (
    <figure>
      <svg
        viewBox="-12 -4 116 118"
        className="w-full rounded-2xl border-2 bg-white"
        style={{ borderColor: LOOK.ink }}
        role="img"
        aria-label="Tonight's flock as data points, with your fence as a decision boundary"
      >
        <rect
          x={0}
          y={0}
          width={100}
          height={100}
          fill="#fbfaf6"
          stroke="#d9d3c4"
          strokeWidth={0.5}
        />
        <Axes />
        <path
          d={truth.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')}
          fill="none"
          stroke={LOOK.gold}
          strokeWidth={0.8}
          strokeDasharray="2 1.6"
        />
        <FenceLine line={line} maths />
        {night.night.map((s, i) => (
          <SheepMark key={s.id} at={s} wool={s.wool} maths wrong={!night.right[i]} />
        ))}
        <text
          x={50}
          y={110}
          textAnchor="middle"
          fontSize={4}
          fill={LOOK.ink}
          style={{ fontFamily: 'Sniglet' }}
        >
          feature 1: across
        </text>
        <text
          x={-6}
          y={50}
          textAnchor="middle"
          fontSize={4}
          fill={LOOK.ink}
          transform="rotate(-90 -6 50)"
          style={{ fontFamily: 'Sniglet' }}
        >
          feature 2: down
        </text>
      </svg>
      <figcaption className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        <span>○ ● test data, by label</span>
        <span style={{ color: LOOK.accent }}>— your decision boundary</span>
        <span style={{ color: '#a77a10' }}>- - the true edge</span>
        <span style={{ color: LOOK.wrong }}>◯ misclassified</span>
      </figcaption>
    </figure>
  );
}

/** Grid lines and ticks, for "Show the maths". */
function Axes() {
  return (
    <g stroke="#00000022" strokeWidth={0.3}>
      {[20, 40, 60, 80].map((v) => (
        <g key={v}>
          <path d={`M${v} 0 V100`} />
          <path d={`M0 ${v} H100`} />
        </g>
      ))}
    </g>
  );
}

/** Tufts of grass, or stars by night. */
function Tufts({ night }: { night: boolean }) {
  const spots = [
    [12, 18],
    [64, 9],
    [88, 36],
    [30, 58],
    [76, 74],
    [18, 88],
    [52, 92],
    [44, 30],
  ];
  return (
    <g>
      {spots.map(([x, y]) =>
        night ? (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={0.5} fill="#fff" opacity={0.6} />
        ) : (
          <path
            key={`${x}-${y}`}
            d={`M${x! - 1.6} ${y} l1 -2.4 l0.6 2.4 l1 -2 l0.6 2`}
            stroke="#6fae48"
            strokeWidth={0.5}
            fill="none"
            strokeLinecap="round"
          />
        ),
      )}
    </g>
  );
}

/** A hint after a night that fell short, in the meadow's own words. */
function tipOf(night: NightResult, chapter: number): string {
  const dayShare = night.dayRight / Math.max(1, night.dayOf);
  const nightShare = night.held / night.night.length;
  const chased = night.posts > 2 && dayShare - nightShare > 0.08;
  if (chapter === 4 && night.lanternsUsed === 0)
    return 'You fenced from only a few sheep. A lantern shows more of the flock.';
  if (chapter === 3 && night.posts <= 2)
    return "This meadow's edge curves, and a straight fence can't follow it.";
  if (chased)
    return 'Your fence fit the day flock far better than the night one. It may be bending round sheep that wandered.';
  if (night.dayRight < night.dayOf && chapter === 1)
    return 'Some sheep were on the wrong side by day too.';
  if (chapter === 1) return 'A fence halfway between the two flocks tends to hold best at night.';
  return 'Some sheep always wander. Aim for the edge most of the flock points to.';
}

function chapterTitle(chapter: number): string {
  return ['Straight fences', 'Wanderers', 'Curved meadows', 'Fog'][chapter - 1]!;
}

/** The line under the meadow: how to play, and what's new as it comes up. */
function goalOf(level: number, chapter: number): string {
  if (level === 1)
    return 'Drag the posts so white sheep are on one side and dark on the other. Then close the gate.';
  if (level === 2)
    return 'At night a new flock comes from the same meadow. Your fence is judged on them.';
  if (level === 6)
    return 'Some sheep wander to the wrong side. Tap the fence or press + Post to bend it, if it helps.';
  if (level === 11) return 'The edge of this meadow curves. More posts can follow it.';
  if (level === 16)
    return `Fog: only a few sheep show. A lantern shows ${FLOCK.LANTERN_SHOWS} more, for ${FLOCK.POINTS_LANTERN} points.`;
  if (chapter === 2) return 'A fence that catches every wanderer by day may not hold at night.';
  if (chapter === 3)
    return "Bend the fence to follow the meadow's edge, but not round every stray.";
  if (chapter === 4) return 'Fence what you can see, or light a lantern first.';
  return 'Split the flock, then close the gate.';
}

function featsOf(night: NightResult, chapter: number, allRevealed: boolean) {
  const out: string[] = [];
  if (chapter === 2 && night.stars === 3 && night.posts <= 3) out.push('simple-wins');
  if (chapter === 4 && night.stars === 3 && night.lanternsUsed === 0) out.push('night-vision');
  if (night.held === night.night.length) out.push('not-one-lost');
  if (allRevealed) out.push('field-notes');
  return out;
}

function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function ToolButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-10 rounded-full border-2 bg-white/90 px-4 text-[15px] disabled:opacity-40"
      style={{ ...FONT, borderColor: LOOK.ink, color: LOOK.ink }}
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
  children: React.ReactNode;
  primary?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const className =
    'inline-flex h-12 items-center justify-center gap-2 rounded-full border-2 text-xl shadow-[0_4px_0_var(--flock-ink)] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_1px_0_var(--flock-ink)]';
  const style = {
    ...FONT,
    borderColor: LOOK.ink,
    background: primary ? LOOK.gold : '#fff',
    ['--flock-ink' as string]: LOOK.ink,
  };
  return to ? (
    <a href={to} className={className} style={style} onClick={() => sound.play('tap')}>
      {children}
    </a>
  ) : (
    <button type="button" className={className} style={style} onClick={onClick}>
      {children}
    </button>
  );
}

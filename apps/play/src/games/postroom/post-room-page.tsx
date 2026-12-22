import { postRoom } from '@skaddosh/brain';
import { useEffect, useRef, useState } from 'react';
import { sound } from '../../lib/sound';
import { Legend } from '../shared/arcade-shell';
import { BrainGame, type LevelProps } from '../shared/brain-shell';
import { Envelope, RULE_WORD } from './envelope';

export const POST_ROOM_ID = 'postroom';
export const KRAFT = '#d8c09a';

export function PostRoomPage() {
  return (
    <BrainGame
      id={POST_ROOM_ID}
      name="Post Room"
      background={KRAFT}
      mood="study"
      levelName="Shift"
      stageName="Shifts"
      Level={Shift}
      legend={
        <>
          <Legend label="Read the sign">
            <span className="rounded border-2 border-[var(--ink)] bg-[var(--paper)] px-1.5 text-[10px] font-bold uppercase">
              stamp
            </span>
          </Legend>
          <Legend label="Tap, swipe or use arrows">
            <span className="flex gap-1">
              <span className="h-5 w-4 rounded-sm border-2 border-[var(--ink)]" />
              <span className="h-5 w-4 rounded-sm border-2 border-[var(--ink)]" />
            </span>
          </Legend>
          <Legend label="The rule keeps changing">
            <span className="font-display text-lg font-bold">↻</span>
          </Legend>
        </>
      }
    />
  );
}

/** One shift: twelve letters, each sorted by whatever rule the sign shows when it arrives. */
function Shift({ level, rnd, right, wrong, done }: LevelProps) {
  const [shift] = useState(() => postRoom.makeShift(level, rnd));
  const [index, setIndex] = useState(0);
  const [flying, setFlying] = useState<postRoom.Side | null>(null);
  const [missed, setMissed] = useState(false);
  const shownAt = useRef(performance.now());
  const letter = shift.letters[index];
  const rule = shift.rules[index] ?? 'stamp';
  const ruleChanged = index > 0 && shift.rules[index - 1] !== rule;

  const next = () => {
    setFlying(null);
    setMissed(false);
    if (index + 1 >= shift.letters.length) done();
    else {
      shownAt.current = performance.now();
      setIndex(index + 1);
    }
  };

  const sort = (side: postRoom.Side) => {
    if (!letter || flying || missed) return;
    if (postRoom.sideFor(letter, rule) === side) {
      const seconds = (performance.now() - shownAt.current) / 1000;
      right(10 + Math.round(10 * Math.max(0, 1 - seconds / shift.seconds)));
      setFlying(side);
      setTimeout(next, 200);
    } else {
      wrong();
      setMissed(true);
      setTimeout(next, 450);
    }
  };
  const sortRef = useRef(sort);
  sortRef.current = sort;

  // A letter left too long counts as a mistake.
  useEffect(() => {
    if (flying || missed) return;
    const timer = setTimeout(() => {
      wrong();
      setMissed(true);
      setTimeout(next, 450);
    }, shift.seconds * 1000);
    return () => clearTimeout(timer);
    // One timer per letter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, flying, missed]);

  useEffect(() => {
    if (ruleChanged) sound.play('tick');
  }, [index, ruleChanged]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') sortRef.current('left');
      if (e.key === 'ArrowRight') sortRef.current('right');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const swipeFrom = useRef<number | null>(null);
  if (!letter) return null;

  return (
    <div className="flex w-full flex-col items-center gap-5 text-[var(--ink)] short:gap-3">
      <p
        key={`${index}-${rule}`}
        className={`${ruleChanged ? 'animate-pop' : ''} rounded-md border-2 border-[var(--ink)] bg-[var(--paper)] px-4 py-1.5 text-sm font-semibold shadow-[0_3px_0_var(--ink)]`}
      >
        Sort by{' '}
        <span className="font-display text-lg font-bold uppercase tracking-wide">
          {RULE_WORD[rule]}
        </span>
      </p>

      <div
        className="w-full max-w-xs touch-none"
        onPointerDown={(e) => (swipeFrom.current = e.clientX)}
        onPointerUp={(e) => {
          const from = swipeFrom.current;
          swipeFrom.current = null;
          if (from === null) return;
          const dx = e.clientX - from;
          if (Math.abs(dx) > 40) sort(dx < 0 ? 'left' : 'right');
        }}
      >
        <div
          key={index}
          className={
            flying
              ? 'transition-transform duration-200 ease-in'
              : missed
                ? 'animate-shake'
                : 'animate-rise'
          }
          style={
            flying
              ? {
                  transform: `translateX(${flying === 'left' ? -130 : 130}%) rotate(${flying === 'left' ? -12 : 12}deg)`,
                }
              : undefined
          }
        >
          <Envelope letter={letter} />
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--ink)]/15">
          {!flying && !missed ? (
            <div
              key={index}
              className="animate-drain h-full bg-[var(--ink)]"
              style={{ ['--drain' as string]: `${shift.seconds}s` }}
            />
          ) : null}
        </div>
      </div>

      <div className="grid w-full max-w-sm grid-cols-2 gap-3">
        {(['left', 'right'] as const).map((side) => (
          <button
            key={side}
            type="button"
            onClick={() => sort(side)}
            className="group flex flex-col items-center gap-2 rounded-lg border-2 border-[var(--ink)] bg-[#b48a58] p-2 pb-3 shadow-[0_4px_0_var(--ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--ink)]"
          >
            <span className="h-10 w-full rounded-sm border-2 border-[var(--ink)] bg-[#5b4128] short:h-6" />
            <span className="rounded-sm bg-[var(--paper)] px-2 py-0.5 text-sm font-bold">
              {postRoom.BINS[rule][side]}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

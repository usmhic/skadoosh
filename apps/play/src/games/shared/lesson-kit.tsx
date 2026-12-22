import { isRevealed, type Field } from '@skaddosh/fields';
import type { RunAward } from '@skaddosh/play-core';
import { BookOpenIcon } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { NewBadges } from '../../components/badges';
import { FieldNotes, type ReportLook } from '../../components/field-report';
import { KudosAmount, StarRow } from '../../components/kudos';
import { useFields } from '../../lib/fields';
import { sound } from '../../lib/sound';
import { Overlay } from './arcade-shell';
import { LevelMap, type MapLook } from './level-map';

/**
 * A lesson game's map: its path of lessons, and a button for the field notes earned so far.
 */
export function LessonMap({
  field,
  title,
  levels,
  map,
  report,
  perChapter,
  unit,
}: {
  field: Field;
  title: string;
  levels: number;
  map: MapLook;
  report: ReportLook;
  /** Lessons in a chapter, to say which one unseals the next report. */
  perChapter: number;
  /** What the game calls a level, like "lesson". */
  unit: string;
}) {
  const { state } = useFields();
  const [open, setOpen] = useState(false);
  const shown = field.chapters.filter((c) => isRevealed(state, field.gameId, c.n)).length;
  return (
    <div className="relative">
      <LevelMap gameId={field.gameId} title={title} levels={levels} look={map} />
      <button
        type="button"
        aria-label={`Field notes, ${shown} of ${field.chapters.length}`}
        onClick={() => {
          sound.play('tap');
          setOpen(true);
        }}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-20 flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white/95 px-3 py-1.5 text-base shadow-[0_3px_0_var(--notes-ink)]"
        style={{
          fontFamily: report.font,
          fontWeight: 800,
          borderColor: report.ink,
          color: report.ink,
          ['--notes-ink' as string]: report.ink,
        }}
      >
        <BookOpenIcon className="size-4" />
        Notes {shown}/{field.chapters.length}
      </button>
      {open ? (
        <div className="fixed inset-0 z-30">
          <Overlay>
            <FieldNotes
              field={field}
              state={state}
              look={report}
              sealed={(n) => `Sealed until ${unit} ${n * perChapter} is done`}
              intro={`Each chapter ends with a report on what you were really doing.`}
              onClose={() => setOpen(false)}
            />
          </Overlay>
        </div>
      ) : null}
    </div>
  );
}

/** A lesson game's colours and type for its result sheet. */
export interface SheetLook {
  ink: string;
  paper: string;
  /** The main button's colour. */
  accent: string;
  heading: CSSProperties;
  body: CSSProperties;
}

/**
 * The card after a lesson: how it went, the stars, the points and anything earned, then what to
 * do next. Used by the learning games that play lesson by lesson (Parrot School, Lost & Found…).
 */
export function ResultSheet({
  look,
  title,
  stars,
  score,
  award,
  children,
  tip,
  actions,
}: {
  look: SheetLook;
  title: string;
  stars: number;
  score: number;
  award: RunAward;
  children?: ReactNode;
  tip?: string;
  actions: ReactNode;
}) {
  return (
    <Overlay>
      <div
        className="w-[min(22rem,90vw)] rounded-3xl border-[3px] p-6"
        style={{ background: look.paper, borderColor: look.ink, color: look.ink }}
      >
        <h2 className="text-3xl leading-tight" style={look.heading}>
          {title}
        </h2>
        <div className="mt-3 flex justify-center">
          <StarRow stars={stars} size="size-12" animate />
        </div>
        {children ? (
          <div className="mt-3 text-[15px]" style={look.body}>
            {children}
          </div>
        ) : null}
        {tip ? (
          <p className="mt-2 text-sm italic leading-snug" style={look.body}>
            {tip}
          </p>
        ) : null}
        {score ? (
          <p className="mt-2 text-3xl tabular-nums" style={look.heading}>
            {score.toLocaleString()}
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
        <div className="mt-5 grid gap-3">{actions}</div>
      </div>
    </Overlay>
  );
}

/** One of the result sheet's buttons, as a link when it goes somewhere. */
export function SheetButton({
  look,
  children,
  primary,
  href,
  onClick,
}: {
  look: SheetLook;
  children: ReactNode;
  primary?: boolean;
  href?: string;
  onClick?: () => void;
}) {
  const style = {
    ...look.heading,
    borderColor: look.ink,
    background: primary ? look.accent : '#fff',
    color: primary ? '#fff' : look.ink,
  };
  const className = 'grid h-12 place-items-center rounded-full border-2 text-lg';
  return href ? (
    <a href={href} className={className} style={style}>
      {children}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={className} style={style}>
      {children}
    </button>
  );
}

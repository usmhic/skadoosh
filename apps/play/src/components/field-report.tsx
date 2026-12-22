import {
  fill,
  revealedValues,
  isRevealed,
  type Chapter,
  type Field,
  type FieldsState,
  type Question,
} from '@skaddosh/fields';
import { CheckIcon, LockIcon, XIcon } from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { sound } from '../lib/sound';

/** A game's colours for its reports. */
export interface ReportLook {
  ink: string;
  paper: string;
  accent: string;
  /** The game's display font. */
  font: string;
}

/**
 * The Field Report at the end of a chapter: the line that names what the game was teaching, a
 * replay in the real notation, what the player did beside what it's called, where it's used, what
 * the game simplified, one question, and the sources behind it.
 */
export function FieldReport({
  field,
  chapter,
  values,
  replay,
  look,
  onAnswer,
  onDone,
  doneLabel,
}: {
  field: Field;
  chapter: Chapter;
  values: Record<string, string | number>;
  replay?: ReactNode;
  look: ReportLook;
  onAnswer: (right: boolean) => void;
  onDone: () => void;
  doneLabel: string;
}) {
  const last = chapter.n === field.chapters.length;
  const heading: CSSProperties = { fontFamily: look.font, fontWeight: 800 };
  return (
    <div
      className="w-[min(27rem,92vw)] rounded-3xl border-[3px] p-5 text-left"
      style={{ background: look.paper, borderColor: look.ink, color: look.ink }}
      role="dialog"
      aria-label={`Field report: ${chapter.title}`}
    >
      <p className="text-xs font-bold uppercase tracking-wider opacity-70">
        Field report · chapter {chapter.n} of {field.chapters.length}
      </p>
      <h2 className="mt-1 text-[28px] leading-tight" style={heading}>
        {chapter.line}
      </h2>
      <p className="mt-1 text-sm opacity-80">The field: {field.name}</p>

      {replay ? <div className="mt-4">{replay}</div> : null}

      <Section title="What you did, and what it's called" font={look.font}>
        <ul className="grid gap-3">
          {chapter.terms.map((t) => (
            <li key={t.called}>
              <p className="text-sm opacity-80">{fill(t.did, values)}</p>
              <p className="text-lg leading-snug" style={heading}>
                {t.called}
              </p>
              <p className="text-sm leading-snug">{t.means}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Where it's used" font={look.font}>
        <ul className="grid list-disc gap-1 pl-5 text-sm">
          {chapter.uses.map((u) => (
            <li key={u}>{u}</li>
          ))}
        </ul>
      </Section>

      <Section title="What the game simplified" font={look.font}>
        <p className="text-sm leading-snug">{chapter.simplified}</p>
      </Section>

      <Section title="One question" font={look.font}>
        <Ask question={chapter.questions[0]!} look={look} onAnswer={onAnswer} />
      </Section>

      {last ? (
        <div
          className="mt-4 rounded-2xl border-2 p-3"
          style={{ borderColor: look.ink, background: '#ffffffaa' }}
        >
          <p className="text-lg" style={heading}>
            Field card: {field.name}
          </p>
          <p className="mt-1 text-sm leading-snug">{field.summary}</p>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => {
          sound.play('tap');
          onDone();
        }}
        className="mt-5 h-12 w-full rounded-full border-2 text-xl shadow-[0_4px_0_var(--report-ink)] transition-transform active:translate-y-1 active:shadow-[0_1px_0_var(--report-ink)]"
        style={{
          ...heading,
          borderColor: look.ink,
          background: look.accent,
          color: '#fff',
          ['--report-ink' as string]: look.ink,
        }}
      >
        {doneLabel}
      </button>

      <details className="mt-4 text-xs opacity-80">
        <summary className="cursor-pointer">Where this comes from</summary>
        <ul className="mt-1 grid gap-1">
          {chapter.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Section({ title, font, children }: { title: string; font: string; children: ReactNode }) {
  return (
    <section className="mt-4">
      <h3
        className="mb-1.5 text-sm uppercase tracking-wide opacity-70"
        style={{ fontFamily: font, fontWeight: 800 }}
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

/** A question answered with one tap, then why. */
export function Ask({
  question,
  look,
  onAnswer,
}: {
  question: Question;
  look: ReportLook;
  onAnswer: (right: boolean) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const right = picked === question.answer;
  return (
    <div>
      <p className="text-[15px] leading-snug">{question.ask}</p>
      <div className="mt-2 grid gap-2">
        {question.choices.map((choice, i) => {
          const isAnswer = i === question.answer;
          const shown = picked !== null && (isAnswer || i === picked);
          return (
            <button
              key={choice}
              type="button"
              disabled={picked !== null}
              onClick={() => {
                setPicked(i);
                const ok = i === question.answer;
                sound.play(ok ? 'right' : 'wrong');
                onAnswer(ok);
              }}
              className={cn(
                'flex min-h-11 items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left text-[15px] leading-snug transition-colors',
                picked === null && 'hover:bg-white',
              )}
              style={{
                borderColor: look.ink,
                background: shown ? (isAnswer ? '#cdeccf' : '#f6d3c5') : '#ffffffcc',
              }}
            >
              <span className="flex-1">{choice}</span>
              {shown ? (
                isAnswer ? (
                  <CheckIcon className="size-5 shrink-0" aria-label="Right" />
                ) : (
                  <XIcon className="size-5 shrink-0" aria-label="Not this one" />
                )
              ) : null}
            </button>
          );
        })}
      </div>
      {picked !== null ? (
        <p className="animate-rise mt-2 text-sm leading-snug">
          <strong>{right ? 'Right. ' : 'Not quite. '}</strong>
          {question.why}
        </p>
      ) : null}
    </div>
  );
}

/** A question from an earlier chapter, before play starts: a few seconds that make it stick. */
export function RecallCard({
  question,
  look,
  onAnswer,
  onDone,
  onLater,
}: {
  question: Question;
  look: ReportLook;
  onAnswer: (right: boolean) => void;
  onDone: () => void;
  onLater: () => void;
}) {
  const [answered, setAnswered] = useState(false);
  const heading: CSSProperties = { fontFamily: look.font, fontWeight: 800 };
  return (
    <div
      className="w-[min(24rem,92vw)] rounded-3xl border-[3px] p-5 text-left"
      style={{ background: look.paper, borderColor: look.ink, color: look.ink }}
      role="dialog"
      aria-label="A quick one from last time"
    >
      <h2 className="text-2xl leading-tight" style={heading}>
        A quick one from last time
      </h2>
      <div className="mt-3">
        <Ask
          question={question}
          look={look}
          onAnswer={(ok) => {
            setAnswered(true);
            onAnswer(ok);
          }}
        />
      </div>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={answered ? onDone : onLater}
          className="h-11 flex-1 rounded-full border-2 text-lg"
          style={{
            ...heading,
            borderColor: look.ink,
            background: answered ? look.accent : '#fff',
            color: answered ? '#fff' : look.ink,
          }}
        >
          {answered ? 'Play' : 'Ask me later'}
        </button>
      </div>
    </div>
  );
}

/**
 * A game's field notes: every chapter, sealed until its report has been earned, and each earned
 * report to read again.
 */
export function FieldNotes({
  field,
  state,
  look,
  sealed,
  intro,
  replay,
  onClose,
}: {
  field: Field;
  state: FieldsState;
  /** The figure a chapter's report showed, drawn again from its saved numbers. */
  replay?: (chapter: number, values: Record<string, string | number>) => ReactNode;
  look: ReportLook;
  /** What unseals a chapter, like "Sealed until meadow 5 is done". */
  sealed: (chapter: number) => string;
  /** Shown before any chapter is revealed. */
  intro: string;
  onClose: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const heading: CSSProperties = { fontFamily: look.font, fontWeight: 800 };
  const shown = field.chapters.filter((c) => isRevealed(state, field.gameId, c.n)).length;
  if (open !== null) {
    const values = revealedValues(state, field.gameId, open);
    return (
      <FieldReport
        field={field}
        chapter={field.chapters[open - 1]!}
        values={values}
        replay={replay?.(open, values)}
        look={look}
        onAnswer={() => {}}
        onDone={() => setOpen(null)}
        doneLabel="Back to the notes"
      />
    );
  }
  return (
    <div
      className="w-[min(24rem,92vw)] rounded-3xl border-[3px] p-5 text-left"
      style={{ background: look.paper, borderColor: look.ink, color: look.ink }}
      role="dialog"
      aria-label="Field notes"
    >
      <h2 className="text-2xl" style={heading}>
        Field notes
      </h2>
      <p className="mt-1 text-sm">{shown ? `The field: ${field.name}.` : intro}</p>
      <ul className="mt-3 grid gap-2">
        {field.chapters.map((c) => {
          const known = isRevealed(state, field.gameId, c.n);
          return (
            <li key={c.n}>
              <button
                type="button"
                disabled={!known}
                onClick={() => {
                  sound.play('tap');
                  setOpen(c.n);
                }}
                className="flex w-full items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left disabled:opacity-60"
                style={{ borderColor: look.ink, background: '#fff' }}
              >
                <span
                  className="grid size-8 shrink-0 place-items-center rounded-full border-2"
                  style={{ ...heading, borderColor: look.ink }}
                >
                  {known ? c.n : <LockIcon className="size-4" />}
                </span>
                <span className="leading-tight">
                  <span className="block" style={heading}>
                    {known ? c.title : `Chapter ${c.n}`}
                  </span>
                  <span className="block text-sm">{known ? c.line : sealed(c.n)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {shown === field.chapters.length ? <p className="mt-3 text-sm">{field.summary}</p> : null}
      <button
        type="button"
        onClick={onClose}
        className="mt-4 h-11 w-full rounded-full border-2 text-lg"
        style={{ ...heading, borderColor: look.ink, background: '#fff' }}
      >
        Close
      </button>
    </div>
  );
}

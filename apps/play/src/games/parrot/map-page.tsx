import { FIELDS, isRevealed } from '@skaddosh/fields';
import { LEVEL_COUNT } from '@skaddosh/parrot';
import { BookOpenIcon } from 'lucide-react';
import { useState } from 'react';
import { FieldNotes } from '../../components/field-report';
import { useFields } from '../../lib/fields';
import { sound } from '../../lib/sound';
import { Overlay } from '../shared/arcade-shell';
import { LevelMap, type MapLook } from '../shared/level-map';
import { decorShapes, FONT, LOOK } from './art';

const MAP: MapLook = {
  ground: LOOK.sky,
  path: LOOK.path,
  pathEdge: LOOK.pathEdge,
  done: LOOK.leafLight,
  next: LOOK.beak,
  locked: '#d9dcd2',
  ink: LOOK.ink,
  font: '"Fraunces Variable", serif',
  decor: decorShapes,
};

const FIELD = FIELDS.parrot!;
export const REPORT_LOOK = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.leaf,
  font: '"Fraunces Variable", serif',
};

/** Parrot School's map: a path of lessons, and the field notes from each chapter. */
export function ParrotMapPage() {
  const { state } = useFields();
  const [open, setOpen] = useState(false);
  const shown = FIELD.chapters.filter((c) => isRevealed(state, 'parrot', c.n)).length;
  return (
    <div className="relative">
      <LevelMap gameId="parrot" title="Parrot School" levels={LEVEL_COUNT} look={MAP} />
      <button
        type="button"
        aria-label={`Field notes, ${shown} of ${FIELD.chapters.length}`}
        onClick={() => {
          sound.play('tap');
          setOpen(true);
        }}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-20 flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white/95 px-3 py-1.5 text-base shadow-[0_3px_0_var(--parrot-ink)]"
        style={{
          ...FONT,
          borderColor: LOOK.ink,
          color: LOOK.ink,
          ['--parrot-ink' as string]: LOOK.ink,
        }}
      >
        <BookOpenIcon className="size-4" />
        Notes {shown}/{FIELD.chapters.length}
      </button>
      {open ? (
        <div className="fixed inset-0 z-30">
          <Overlay>
            <FieldNotes
              field={FIELD}
              state={state}
              look={REPORT_LOOK}
              sealed={(n) => `Sealed until lesson ${n * 5} is done`}
              intro="Each chapter of lessons ends with a report on what you were really doing."
              onClose={() => setOpen(false)}
            />
          </Overlay>
        </div>
      ) : null}
    </div>
  );
}

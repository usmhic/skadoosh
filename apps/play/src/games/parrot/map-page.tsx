import { FIELDS } from '@skaddosh/fields';
import { CHAPTER_LEVELS, LEVEL_COUNT } from '@skaddosh/parrot';
import { LessonMap } from '../shared/lesson-kit';
import type { MapLook } from '../shared/level-map';
import { decorShapes, LOOK } from './art';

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

export const REPORT_LOOK = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.leaf,
  font: '"Fraunces Variable", serif',
};

/** Parrot School's map: a path of lessons, and the field notes from each chapter. */
export function ParrotMapPage() {
  return (
    <LessonMap
      field={FIELDS.parrot!}
      title="Parrot School"
      levels={LEVEL_COUNT}
      map={MAP}
      report={REPORT_LOOK}
      perChapter={CHAPTER_LEVELS}
      unit="lesson"
    />
  );
}

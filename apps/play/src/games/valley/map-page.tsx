import { FIELDS } from '@skaddosh/fields';
import { CHAPTER_LEVELS, LEVEL_COUNT } from '@skaddosh/valley';
import { LessonMap } from '../shared/lesson-kit';
import type { MapLook } from '../shared/level-map';
import { decorShapes, LOOK } from './art';

const MAP: MapLook = {
  ground: LOOK.mist,
  path: LOOK.path,
  pathEdge: LOOK.pathEdge,
  done: LOOK.hill,
  next: LOOK.jacket,
  locked: '#d5dbe1',
  ink: LOOK.ink,
  font: '"Fraunces Variable", serif',
  decor: decorShapes,
};

export const REPORT_LOOK = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.jacket,
  font: '"Fraunces Variable", serif',
};

/** Foggy Valley's map: a path of lessons, and the field notes from each chapter. */
export function ValleyMapPage() {
  return (
    <LessonMap
      field={FIELDS.valley!}
      title="Foggy Valley"
      levels={LEVEL_COUNT}
      map={MAP}
      report={REPORT_LOOK}
      perChapter={CHAPTER_LEVELS}
      unit="lesson"
    />
  );
}

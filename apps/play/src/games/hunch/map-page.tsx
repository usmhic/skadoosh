import { FIELDS } from '@skaddosh/fields';
import { CHAPTER_LEVELS, LEVEL_COUNT } from '@skaddosh/hunch';
import { LessonMap } from '../shared/lesson-kit';
import type { MapLook } from '../shared/level-map';
import { decorShapes, LOOK } from './art';

const MAP: MapLook = {
  ground: LOOK.counter,
  path: LOOK.path,
  pathEdge: LOOK.pathEdge,
  done: LOOK.good,
  next: LOOK.red,
  locked: '#e3d8c8',
  ink: LOOK.ink,
  font: '"Fraunces Variable", serif',
  decor: decorShapes,
};

export const REPORT_LOOK = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.accent,
  font: '"Fraunces Variable", serif',
};

/** Hunch's map: a path of lessons, and the field notes from each chapter. */
export function HunchMapPage() {
  return (
    <LessonMap
      field={FIELDS.hunch!}
      title="Hunch"
      levels={LEVEL_COUNT}
      map={MAP}
      report={REPORT_LOOK}
      perChapter={CHAPTER_LEVELS}
      unit="lesson"
    />
  );
}

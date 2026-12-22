import { FIELDS } from '@skaddosh/fields';
import { CHAPTER_LEVELS, LEVEL_COUNT } from '@skaddosh/lostfound';
import { LessonMap } from '../shared/lesson-kit';
import type { MapLook } from '../shared/level-map';
import { decorShapes, LOOK } from './art';

const MAP: MapLook = {
  ground: LOOK.floor,
  path: LOOK.path,
  pathEdge: LOOK.pathEdge,
  done: LOOK.good,
  next: LOOK.lamp,
  locked: '#ddd5c4',
  ink: LOOK.ink,
  font: '"Fraunces Variable", serif',
  decor: decorShapes,
};

export const REPORT_LOOK = {
  ink: LOOK.ink,
  paper: LOOK.paper,
  accent: LOOK.tagDark,
  font: '"Fraunces Variable", serif',
};

/** Lost & Found's map: a path of lessons, and the field notes from each chapter. */
export function LostFoundMapPage() {
  return (
    <LessonMap
      field={FIELDS.lostfound!}
      title="Lost & Found"
      levels={LEVEL_COUNT}
      map={MAP}
      report={REPORT_LOOK}
      perChapter={CHAPTER_LEVELS}
      unit="lesson"
    />
  );
}

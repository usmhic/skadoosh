export * from './types';
export * from './recall';
export { FLOCK_FIELD } from './flock';
import { FLOCK_FIELD } from './flock';
import type { Field } from './types';

/** Every field, by the id of the game that teaches it. */
export const FIELDS: Record<string, Field> = {
  [FLOCK_FIELD.gameId]: FLOCK_FIELD,
};

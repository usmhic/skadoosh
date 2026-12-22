export * from './types';
export * from './recall';
export { FLOCK_FIELD } from './flock';
export { CONVEYOR_FIELD } from './conveyor';
export { PARROT_FIELD } from './parrot';
export { LOSTFOUND_FIELD } from './lostfound';
import { CONVEYOR_FIELD } from './conveyor';
import { FLOCK_FIELD } from './flock';
import { LOSTFOUND_FIELD } from './lostfound';
import { PARROT_FIELD } from './parrot';
import type { Field } from './types';

/** Every field, by the id of the game that teaches it. */
export const FIELDS: Record<string, Field> = {
  [FLOCK_FIELD.gameId]: FLOCK_FIELD,
  [CONVEYOR_FIELD.gameId]: CONVEYOR_FIELD,
  [PARROT_FIELD.gameId]: PARROT_FIELD,
  [LOSTFOUND_FIELD.gameId]: LOSTFOUND_FIELD,
};

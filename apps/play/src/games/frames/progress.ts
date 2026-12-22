import {
  getRoom,
  roomIdsOf,
  ROOMS_TO_OPEN_NEXT_WING,
  WINGS,
  wingOfRoom,
  type Wing,
} from '@skaddosh/frames';
import { gameOf, type PlayState } from '@skaddosh/play-core';

export const GAME_ID = 'frames';

export const DIFFICULTY_LABEL = {
  1: 'Gentle',
  2: 'Steady',
  3: 'Tricky',
  4: 'Duet',
} as const;

export function solvedIn(state: PlayState, wing: Wing): number {
  const rooms = gameOf(state, GAME_ID).rooms;
  return roomIdsOf(wing).filter((id) => rooms[id]).length;
}

export function starsIn(state: PlayState, wing: Wing): number {
  const rooms = gameOf(state, GAME_ID).rooms;
  return roomIdsOf(wing).reduce((s, id) => s + (rooms[id]?.stars ?? 0), 0);
}

/** The Foyer is always open; each later wing opens once enough rooms of the one before are solved. */
export function isWingOpen(state: PlayState, wing: Wing): boolean {
  const index = WINGS.indexOf(wing);
  if (index <= 0) return true;
  return solvedIn(state, WINGS[index - 1]!) >= ROOMS_TO_OPEN_NEXT_WING;
}

export function nextRoomId(roomId: string): string | null {
  const found = wingOfRoom(roomId);
  if (!found) return null;
  const ids = roomIdsOf(found.wing);
  return ids[found.index + 1] ?? null;
}

export function roomLabel(roomId: string): string {
  const found = wingOfRoom(roomId);
  return found
    ? `${found.wing.name} · Room ${found.index + 1}`
    : (getRoom(roomId)?.title ?? roomId);
}

export function friendlyDate(key: string): string {
  return new Date(`${key}T12:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

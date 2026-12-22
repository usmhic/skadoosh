import type { ComponentType } from 'react';
import { bloom } from './bloom';
import { fizz } from './fizz';
import { stitch } from './stitch';
import { sushi } from './sushi';

/** A game built for phones: its level map, one level, and its card's art. */
export interface NativeGame {
  Map: ComponentType;
  Level: ComponentType<{ level: number }>;
  Cover: ComponentType<{ width: number; height: number }>;
  levels: number;
  plate: string;
  ink: string;
  font: string;
}

/** Every native game, by catalogue id. Their names and badges come from the catalogue. */
export const NATIVE_GAMES: Record<string, NativeGame> = {
  bloom,
  fizz,
  sushi,
  stitch,
};

import { decorShapes, LEVEL_COUNT } from "@skaddosh/fizz";
import Svg from "react-native-svg";
import { LevelMap, type MapLook } from "../../ui/level-map";
import { Shapes } from "../../ui/shapes";
import { FIZZ_LOOK as L, FizzCover } from "./art";
import { FizzLevel } from "./level";

/** Scenery beside the path: cans, bubbles, cups and ice. */
function decor(i: number) {
  return (
    <Svg width={60} height={60} viewBox="0 0 60 60">
      <Shapes shapes={decorShapes(i)} />
    </Svg>
  );
}

const LOOK: MapLook = {
  ground: L.wall,
  path: L.path,
  pathEdge: L.pathEdge,
  done: "#9fd77a",
  next: L.gold,
  locked: "#dcd6c6",
  ink: L.ink,
  font: L.font,
  titleFont: L.fontBody,
  decor,
};

function FizzMap() {
  return (
    <LevelMap gameId="fizz" title="Fizz" count={LEVEL_COUNT} look={LOOK} />
  );
}

export const fizz = {
  Map: FizzMap,
  Level: FizzLevel,
  Cover: FizzCover,
  levels: LEVEL_COUNT,
  /** The card's colours on the home screen. */
  plate: L.wall,
  ink: L.ink,
  font: L.font,
};

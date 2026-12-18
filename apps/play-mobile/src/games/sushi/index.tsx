import { decorShapes, LEVEL_COUNT } from "@skaddosh/sushi";
import Svg from "react-native-svg";
import { LevelMap, type MapLook } from "../../ui/level-map";
import { Shapes } from "../../ui/shapes";
import { SUSHI_LOOK as L, SushiCover } from "./art";
import { SushiLevel } from "./level";

/** Scenery beside the path: teapots, soy dishes, chopsticks and lanterns. */
function decor(i: number) {
  return (
    <Svg width={60} height={60} viewBox="0 0 60 60">
      <Shapes shapes={decorShapes(i)} />
    </Svg>
  );
}

const LOOK: MapLook = {
  ground: L.wood,
  path: L.path,
  pathEdge: L.pathEdge,
  done: "#9fd77a",
  next: L.gold,
  locked: "#dcd2c0",
  ink: L.ink,
  font: L.font,
  titleFont: L.fontBody,
  decor,
};

function SushiMap() {
  return (
    <LevelMap
      gameId="sushi"
      title="Sushi Slide"
      count={LEVEL_COUNT}
      look={LOOK}
    />
  );
}

export const sushi = {
  Map: SushiMap,
  Level: SushiLevel,
  Cover: SushiCover,
  levels: LEVEL_COUNT,
  /** The card's colours on the home screen. */
  plate: L.wood,
  ink: L.ink,
  font: L.font,
};

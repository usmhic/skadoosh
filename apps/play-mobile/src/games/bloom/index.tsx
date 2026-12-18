import { decorShapes, LEVEL_COUNT } from "@skaddosh/bloom";
import Svg from "react-native-svg";
import { LevelMap, type MapLook } from "../../ui/level-map";
import { Shapes } from "../../ui/shapes";
import { BLOOM_LOOK as L, BloomCover } from "./art";
import { BloomLevel } from "./level";

/** Scenery beside the garden path, from the shared art. */
function decor(i: number) {
  return (
    <Svg width={60} height={60} viewBox="0 0 60 60">
      <Shapes shapes={decorShapes(i)} />
    </Svg>
  );
}

const LOOK: MapLook = {
  ground: L.lawn,
  path: "#efdcb4",
  pathEdge: "#c9a66b",
  done: L.green,
  next: "#f3b52c",
  locked: "#d8d2bd",
  ink: L.ink,
  font: L.font,
  titleFont: L.fontBody,
  decor,
};

function BloomMap() {
  return (
    <LevelMap gameId="bloom" title="Bloom" count={LEVEL_COUNT} look={LOOK} />
  );
}

export const bloom = {
  Map: BloomMap,
  Level: BloomLevel,
  Cover: BloomCover,
  levels: LEVEL_COUNT,
  /** The card's colours on the home screen. */
  plate: L.lawn,
  ink: L.ink,
  font: L.font,
};

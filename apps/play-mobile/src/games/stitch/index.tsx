import { decorShapes, LEVEL_COUNT } from "@skaddosh/stitch";
import Svg from "react-native-svg";
import { LevelMap, type MapLook } from "../../ui/level-map";
import { Shapes } from "../../ui/shapes";
import { STITCH_LOOK as L, StitchCover } from "./art";
import { StitchLevel } from "./level";

/** Scenery beside the path: spools, pincushions, scissors and thimbles. */
function decor(i: number) {
  return (
    <Svg width={60} height={60} viewBox="0 0 60 60">
      <Shapes shapes={decorShapes(i)} />
    </Svg>
  );
}

const LOOK: MapLook = {
  ground: L.table,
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

function StitchMap() {
  return (
    <LevelMap gameId="stitch" title="Stitch" count={LEVEL_COUNT} look={LOOK} />
  );
}

export const stitch = {
  Map: StitchMap,
  Level: StitchLevel,
  Cover: StitchCover,
  levels: LEVEL_COUNT,
  /** The card's colours on the home screen. */
  plate: L.table,
  ink: L.ink,
  font: L.font,
};

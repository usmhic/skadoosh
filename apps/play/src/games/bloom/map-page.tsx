import { decorShapes, LEVEL_COUNT, LOOK } from "@skaddosh/bloom";
import { LevelMap, type MapLook } from "../shared/level-map";

const MAP: MapLook = {
  ground: LOOK.lawn,
  path: LOOK.path,
  pathEdge: LOOK.pathEdge,
  done: LOOK.green,
  next: LOOK.gold,
  locked: "#d8d2bd",
  ink: LOOK.ink,
  font: "Sniglet",
  decor: decorShapes,
};

/** Bloom's level map: a garden path, with shrubs, ponds and watering cans beside it. */
export function BloomMapPage() {
  return (
    <LevelMap gameId="bloom" title="Bloom" levels={LEVEL_COUNT} look={MAP} />
  );
}

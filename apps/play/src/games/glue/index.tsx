import { gameInfo } from "@skaddosh/play-core";
import { onePageGame } from "../types";
import { Block, GluePage, NEWSPRINT } from "./glue-page";

export const glueGame = onePageGame(
  gameInfo("glue"),
  { background: NEWSPRINT, Cover: GlueCover },
  GluePage,
);

function GlueCover() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="grid w-3/4 grid-cols-2 gap-2 transition-transform duration-300 group-hover:-rotate-2">
        {["rain", "bow", "tea", "pot"].map((t) => (
          <Block key={t} text={t} />
        ))}
      </div>
    </div>
  );
}

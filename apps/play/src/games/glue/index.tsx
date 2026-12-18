import { onePageGame } from "../types";
import { Block, GluePage, NEWSPRINT } from "./glue-page";

export const glueGame = onePageGame(
  {
    id: "glue",
    name: "Word Glue",
    tagline: "Every block is half a word. Glue them into pairs.",
    description:
      "Sun and flower, rail and way: tap two blocks of wood type to glue them into one word. Every block belongs to exactly one word, so a wrong pair leaves you stuck.",
    status: "live",
    category: "brain",
    minutes: "1–2 min",
  },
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

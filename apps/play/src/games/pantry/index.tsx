import { onePageGame } from "../types";
import { INK } from "../shared/cover-kit";
import { Jar } from "./jar";
import { PantryPage, WALL } from "./pantry-page";

export const pantryGame = onePageGame(
  {
    id: "pantry",
    name: "Pantry",
    tagline: "Look hard at the shelves. When the doors open again, what moved?",
    description:
      "Study the jars, the cupboard shuts, and something has been swapped, taken or added. Tap every spot that changed. More shelves and more changes as you go.",
    status: "live",
    category: "brain",
    minutes: "1–2 min",
  },
  { background: WALL, Cover: PantryCover },
  PantryPage,
);

function PantryCover() {
  const jars = ["jam", "pickles", "honey", "tea", "lemons", "olives"] as const;
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div
        className="grid w-3/4 grid-cols-3 rounded-sm border-2 bg-[#efe3c8] p-1 transition-transform duration-300 group-hover:scale-105"
        style={{ borderColor: INK }}
      >
        {jars.map((jar) => (
          <span
            key={jar}
            className="flex aspect-square items-end justify-center border-b-4 border-[#8a5f37] p-0.5"
          >
            <span className="block size-[88%]">
              <Jar jar={jar} />
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

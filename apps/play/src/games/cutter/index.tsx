import type { cutter } from "@skaddosh/brain";
import { onePageGame } from "../types";
import { INK } from "../shared/cover-kit";
import { COUNTER, CutterPage, DOUGH } from "./cutter-page";
import { ShapeArt } from "./shape";

export const cutterGame = onePageGame(
  {
    id: "cutter",
    name: "Cookie Cutter",
    tagline: "A shape is cut from the dough. Which cutter made it?",
    description:
      "Turn each cutter in your head to find the one that matches the hole. Mirror images are there to fool you, and the shapes grow as the batches go on.",
    status: "live",
    category: "brain",
    minutes: "1–2 min",
  },
  { background: COUNTER, Cover: CutterCover },
  CutterPage,
);

const T: cutter.Shape = [
  [0, 0],
  [1, 0],
  [2, 0],
  [1, 1],
  [1, 2],
];

function CutterCover() {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div
        className="grid aspect-[5/4] w-3/5 place-items-center rounded-[40%_45%_38%_50%/50%_40%_55%_45%] border-2 p-3 transition-transform duration-300 group-hover:rotate-6"
        style={{ background: DOUGH, borderColor: INK }}
      >
        <ShapeArt shape={T} fill={COUNTER} size={3.4} edge={0.14} />
      </div>
    </div>
  );
}

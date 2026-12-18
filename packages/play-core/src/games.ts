/** The shelves of the gallery. */
export type GameCategory = "action" | "puzzle" | "brain";

export const CATEGORIES: Array<{ id: GameCategory; name: string }> = [
  { id: "action", name: "Action" },
  { id: "puzzle", name: "Puzzle" },
  { id: "brain", name: "Brain" },
];

/** What the gallery needs to know to hang a game on its wall. */
export interface GameInfo {
  /** Stable id: used in URLs and saved progress. */
  id: string;
  name: string;
  /** One line under the name. */
  tagline: string;
  /** A sentence on how it plays. */
  description: string;
  status: "live" | "soon";
  category: GameCategory;
  /** Typical length of one round, for the card. */
  minutes: string;
}

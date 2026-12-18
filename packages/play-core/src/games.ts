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
  /** Typical length of one round, for the card. */
  minutes: string;
}

import { shuffle, type Random } from "./random";

/**
 * Word Glue: the tiles are halves of compound words (sun + flower, rail + way). Glue them into
 * pairs until none are left. Each board is built so its tiles pair up only one way.
 */

export const COMPOUNDS: ReadonlyArray<readonly [string, string]> = (
  "sun flower,rain coat,foot ball,butter fly,cup cake,pan cake,tooth brush,hair cut,fire work," +
  "star fish,jelly fish,snow man,door bell,book shelf,tea pot,bed room,bath tub,back pack," +
  "high way,rail way,air port,sea shell,sand castle,light house,water fall,moon light,sun rise," +
  "day dream,eye brow,finger nail,foot print,home work,key board,lady bird,lip stick,mail box," +
  "note book,pea nut,pine apple,play ground,pop corn,rattle snake,sail boat,scare crow," +
  "shoe lace,side walk,sky line,snow flake,spot light,sword fish,table cloth,thunder storm," +
  "tooth paste,wheel chair,wind mill,wood pecker,arm chair,black board,blue berry,butter milk," +
  "camp fire,cat walk,cow boy,dragon fly,drum stick,earth quake,egg shell,fish bowl,flash light," +
  "gold fish,grass hopper,hand bag,honey moon,horse shoe,ice berg,lamp post,life boat," +
  "mouse trap,news paper,paint brush,pass port,pin wheel,post card,quick sand,rain bow,saw dust," +
  "sea weed,ship wreck,snow ball,tea spoon,tug boat,water melon,week end,wild life,bird cage," +
  "candle stick,dish cloth,frost bite,head band,jig saw,kettle drum,match box,oat meal,pillow case," +
  "pony tail,river bank,shop keeper,straw berry,sun burn,tide pool,tree house,word play"
)
  .split(",")
  .map((pair) => pair.split(" ") as [string, string]);

const WORDS = new Set(COMPOUNDS.map(([a, b]) => a + b));

/** True when two tiles glue into a word, in either order. */
export function glues(a: string, b: string): boolean {
  return WORDS.has(a + b) || WORDS.has(b + a);
}

/** The word two tiles make, first half first. */
export function wordOf(a: string, b: string): string | null {
  return WORDS.has(a + b) ? a + b : WORDS.has(b + a) ? b + a : null;
}

export interface GlueBoard {
  tiles: string[];
  pairs: Array<[string, string]>;
}

export function pairsFor(level: number): number {
  return level <= 2 ? 4 : level <= 5 ? 5 : 6;
}

/** Pick pairs whose tiles are all different and can't glue across pairs, then shuffle the tiles. */
export function makeGlue(level: number, rnd: Random): GlueBoard {
  const want = pairsFor(level);
  for (;;) {
    const pairs: Array<[string, string]> = [];
    for (const [a, b] of shuffle(rnd, COMPOUNDS)) {
      const tiles = pairs.flat();
      if (tiles.includes(a) || tiles.includes(b)) continue;
      if (tiles.some((t) => glues(t, a) || glues(t, b))) continue;
      pairs.push([a, b]);
      if (pairs.length === want)
        return { tiles: shuffle(rnd, pairs.flat()), pairs };
    }
  }
}

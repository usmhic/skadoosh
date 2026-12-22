/**
 * A game's art as plain shapes, so the phone app (react-native-svg) and the web (SVG in the DOM)
 * draw the same picture from one source. Each game's package says the grid its shapes sit on.
 */
export type Shape =
  | {
      t: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
    }
  | {
      t: 'ellipse';
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
    }
  | {
      t: 'rect';
      x: number;
      y: number;
      w: number;
      h: number;
      rx?: number;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
    }
  | {
      t: 'path';
      d: string;
      fill?: string;
      stroke?: string;
      sw?: number;
      transform?: string;
      opacity?: number;
      cap?: 'round';
      join?: 'round';
    };

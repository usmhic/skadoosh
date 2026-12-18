import { href } from "../lib/router";

/** The skaddosh mark and wordmark, with "play" set beside it. */
export function Brand() {
  return (
    <a
      href={href("/")}
      className="flex items-center gap-2 rounded-lg"
      aria-label="skaddosh play, home"
    >
      <img
        src="./brand/mark.png"
        alt=""
        width={32}
        height={32}
        className="size-8"
      />
      <span className="font-display text-lg font-bold tracking-tight">
        skaddosh <span className="brand-text">play</span>
      </span>
    </a>
  );
}

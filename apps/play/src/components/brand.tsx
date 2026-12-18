import { href } from "../lib/router";

/** The skadoosh mark and wordmark, with "play" set beside it. */
export function Brand() {
  return (
    <a
      href={href("/")}
      className="flex items-center gap-2 rounded-lg"
      aria-label="skadoosh play, home"
    >
      <img
        src="./brand/mark.png"
        alt=""
        width={32}
        height={32}
        className="size-8"
      />
      <span className="whitespace-nowrap font-display text-lg font-semibold tracking-tight sm:text-xl">
        skadoosh <span className="brand-text italic">play</span>
      </span>
    </a>
  );
}

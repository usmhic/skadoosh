import { href } from "../lib/router";

/** The skadoosh mark and wordmark. */
export function Brand() {
  return (
    <a
      href={href("/")}
      className="flex items-center gap-2 rounded-lg"
      aria-label="skadoosh, home"
    >
      <img
        src="./brand/mark.png"
        alt=""
        width={32}
        height={32}
        className="size-8"
      />
      <span className="hidden whitespace-nowrap font-display text-base min-[350px]:inline font-semibold tracking-tight min-[360px]:text-lg sm:text-xl">
        skadoosh
      </span>
    </a>
  );
}

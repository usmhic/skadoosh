import type { postRoom } from "@skaddosh/brain";

export const RULE_WORD: Record<postRoom.SortRule, string> = {
  stamp: "stamp",
  number: "house number",
  town: "town",
};

const STREETS = [
  "Mill Lane",
  "Church Row",
  "Orchard Way",
  "Quay Street",
  "Fox Hill",
  "Bell Yard",
  "Station Road",
];

export const STAMP = { red: "#d4573f", blue: "#3f6fa8" } as const;

/** A letter: a cream envelope with a stamp, a postmark and a handwritten address. */
export function Envelope({ letter }: { letter: postRoom.Letter }) {
  const street = STREETS[(letter.id * 3 + letter.number) % STREETS.length];
  return (
    <div className="relative aspect-[8/5] w-full rounded-md border-2 border-[var(--ink)] bg-[#f7f0de] shadow-[0_4px_0_var(--ink)]">
      <svg
        viewBox="0 0 160 100"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        <path
          d="M2 2 L80 52 L158 2"
          fill="none"
          stroke="#2b2620"
          strokeOpacity={0.18}
          strokeWidth={1.2}
        />
        <g transform="translate(124 10)">
          <rect
            width={26}
            height={30}
            fill="#fbf6ea"
            stroke="#2b2620"
            strokeWidth={1}
            strokeDasharray="2 1.4"
          />
          <rect x={3} y={3} width={20} height={24} fill={STAMP[letter.stamp]} />
          <path d="M7 21 L13 9 L19 21 Z" fill="#fbf6ea" fillOpacity={0.85} />
        </g>
        <g
          transform="translate(108 30)"
          fill="none"
          stroke="#2b2620"
          strokeOpacity={0.35}
          strokeWidth={0.9}
        >
          <circle r={11} />
          <path d="M14 -4 q6 -3 12 0 t12 0 M14 2 q6 -3 12 0 t12 0" />
        </g>
      </svg>
      <div className="absolute bottom-[14%] left-[12%] text-left text-[var(--ink)]">
        <p className="font-display text-xl italic leading-tight sm:text-2xl">
          {letter.number} {street}
        </p>
        <p className="font-display text-2xl font-bold uppercase tracking-wider sm:text-3xl">
          {letter.town}
        </p>
      </div>
      <span className="sr-only">
        {letter.stamp} stamp, number {letter.number}, {letter.town}
      </span>
    </div>
  );
}

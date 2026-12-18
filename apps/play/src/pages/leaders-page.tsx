import { RANKS } from "@skaddosh/play-core";
import { ChevronLeftIcon, TrophyIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { GAME_MODULES } from "../games/registry";
import { cn } from "../lib/cn";
import { countriesByName, countryName } from "../lib/countries";
import { fetchBoard, useGuest, type Board } from "../lib/guest";
import { href } from "../lib/router";

const RANGES = [
  { id: "day", label: "Today" },
  { id: "week", label: "This week" },
  { id: "all", label: "All time" },
] as const;

const BOARD_GAMES = GAME_MODULES.map((game) => game.info).filter(
  (info) => info.leaderboard !== false,
);

type Load =
  | { state: "loading" }
  | { state: "ready"; board: Board }
  | { state: "error"; message: string };

/** The world leaderboard: everyone's rank points, or one game's best scores, with filters. */
export function LeadersPage() {
  const guest = useGuest();
  const countries = useMemo(countriesByName, []);
  const [game, setGame] = useState("all");
  const [country, setCountry] = useState("all");
  const [range, setRange] = useState<string>("all");
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    let live = true;
    setLoad({ state: "loading" });
    fetchBoard({ game, country, range })
      .then((board) => live && setLoad({ state: "ready", board }))
      .catch(
        (error: unknown) =>
          live &&
          setLoad({
            state: "error",
            message:
              error instanceof Error
                ? error.message
                : "The leaderboard can't be reached right now.",
          }),
      );
    return () => {
      live = false;
    };
  }, [game, country, range, guest?.token]);

  const unit = game === "all" ? "pts" : "best";
  const mine = guest?.country;

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 p-4 pb-10">
      <a
        href={href("/")}
        className="-ml-2 inline-flex w-fit items-center gap-1 rounded-full px-2 py-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeftIcon className="size-4" /> Games
      </a>
      <h1 className="flex items-center gap-2 font-display text-3xl font-extrabold">
        <TrophyIcon className="size-7" aria-hidden /> Leaderboard
      </h1>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
          Game
          <select
            value={game}
            onChange={(e) => setGame(e.target.value)}
            className="rounded-xl border-2 border-foreground/80 bg-card px-2 py-2 text-sm font-semibold text-foreground"
          >
            <option value="all">All games</option>
            {BOARD_GAMES.map((info) => (
              <option key={info.id} value={info.id}>
                {info.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
          Where
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-xl border-2 border-foreground/80 bg-card px-2 py-2 text-sm font-semibold text-foreground"
          >
            <option value="all">The whole world</option>
            {mine ? (
              <option value={mine}>{countryName(mine)} (yours)</option>
            ) : null}
            <optgroup label="Other countries">
              {countries
                .filter((c) => c.code !== mine)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
            </optgroup>
          </select>
        </label>
      </div>

      <div
        className="grid grid-cols-3 rounded-full border-2 border-foreground/80 bg-card p-1"
        role="group"
        aria-label="Time range"
      >
        {RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setRange(r.id)}
            aria-pressed={range === r.id}
            className={cn(
              "rounded-full py-1.5 text-sm font-semibold",
              range === r.id
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      {load.state === "loading" ? (
        <p className="py-10 text-center text-muted-foreground">Loading…</p>
      ) : load.state === "error" ? (
        <p className="rounded-2xl border-2 border-dashed border-foreground/30 p-6 text-center text-muted-foreground">
          {load.message} Your games still count here, and they'll show up once
          it's back.
        </p>
      ) : load.board.rows.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-foreground/30 p-6 text-center text-muted-foreground">
          Nobody here yet. Play a round and the top spot is yours.
        </p>
      ) : (
        <>
          <ol className="divide-y-2 divide-foreground/10 overflow-hidden rounded-2xl border-2 border-foreground/80 bg-card">
            {load.board.rows.map((row) => (
              <Row key={`${row.place}-${row.name}`} row={row} unit={unit} />
            ))}
          </ol>
          <p className="text-center text-xs text-muted-foreground">
            {load.board.total.toLocaleString()}{" "}
            {load.board.total === 1 ? "player" : "players"}
            {load.board.me && !load.board.rows.some((r) => r.me)
              ? ` · you're #${load.board.me.place} with ${load.board.me.value.toLocaleString()}`
              : ""}
          </p>
        </>
      )}
    </div>
  );
}

function Row({ row, unit }: { row: Board["rows"][number]; unit: string }) {
  const rank = RANKS.find((r) => r.id === row.rank);
  return (
    <li
      className={cn(
        "flex items-center gap-3 px-3 py-2.5",
        row.me && "bg-[#f2c14e]/35",
      )}
    >
      <span
        className={cn(
          "w-7 shrink-0 text-right font-display text-lg font-extrabold tabular-nums",
          row.place > 3 && "text-muted-foreground",
        )}
      >
        {row.place}
      </span>
      <span
        className="shrink-0 rounded-md border-[1.5px] border-foreground/70 px-1 text-[0.65rem] font-bold leading-4"
        title={countryName(row.country)}
      >
        {row.country}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {row.name}
          {row.me ? (
            <span className="text-muted-foreground"> (you)</span>
          ) : null}
        </span>
        {rank ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <span
              className="inline-block size-2 rounded-full border border-foreground/60"
              style={{ background: rank.colour }}
            />
            {rank.name}
          </span>
        ) : null}
      </span>
      <span className="text-right tabular-nums">
        <span className="block font-bold">{row.value.toLocaleString()}</span>
        <span className="block text-[0.65rem] text-muted-foreground">
          {unit}
        </span>
      </span>
    </li>
  );
}

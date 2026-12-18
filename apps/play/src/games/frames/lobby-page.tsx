import { dailyRoom, dateKey, getRoom, roomIdsOf, ROOMS_TO_OPEN_NEXT_WING, WINGS } from "@skaddosh/frames";
import { currentStreak, gameOf, PLAY_KUDOS } from "@skaddosh/play-core";
import { ArrowRightIcon, FlameIcon, LockIcon } from "lucide-react";
import { KudosMark, StarRow, SupernovaStar } from "../../components/kudos";
import { cn } from "../../lib/cn";
import { usePlay } from "../../lib/play-store";
import { href } from "../../lib/router";
import { Picture } from "./grid";
import { DIFFICULTY_LABEL, friendlyDate, GAME_ID, isWingOpen, solvedIn, starsIn } from "./progress";

export function LobbyPage() {
  const { state } = usePlay();
  const game = gameOf(state, GAME_ID);
  const today = dateKey();
  const daily = dailyRoom(today);
  const dailyDone = game.daily[today];
  const streak = currentStreak(game, today);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8">
      <a href={href("/")} className="text-sm text-muted-foreground hover:text-foreground">
        ← All games
      </a>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">Frames</h1>
      <p className="mt-2 max-w-2xl text-lg text-muted-foreground">
        Every room hangs three pictures, each shown before and after a secret change. Work out the rule, then paint the fourth
        picture yourself.
      </p>

      <a
        href={href("/frames/daily")}
        className="group mt-8 grid gap-6 overflow-hidden rounded-2xl border bg-card p-6 shadow-soft transition-shadow hover:shadow-lift sm:grid-cols-[1fr_auto]"
      >
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-hot">Today's room · {friendlyDate(today)}</p>
          <h2 className="mt-1 font-display text-2xl font-bold">{dailyDone ? "Solved for today" : "A new room, for everyone, every day"}</h2>
          <p className="mt-2 text-muted-foreground">
            {DIFFICULTY_LABEL[daily.difficulty]} today. Gentle on Mondays, a two-rule duet on Sundays.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            {dailyDone ? <StarRow stars={dailyDone.stars} /> : null}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-hot-soft px-3 py-1 font-medium text-hot">
              <FlameIcon className="size-4" /> {streak} day streak
            </span>
            {!dailyDone ? (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                +{PLAY_KUDOS.DAILY_BONUS} <KudosMark /> plus a streak bonus
              </span>
            ) : null}
          </div>
          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">
            {dailyDone ? "Look again" : "Enter today's room"} <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
        <div className="hidden w-40 rounded-xl bg-wall p-4 sm:block">
          <div className="gallery-frame p-2">
            <Picture grid={daily.exhibits[0]!.before} label="A preview of today's first picture" />
          </div>
        </div>
      </a>

      <h2 className="mt-12 font-display text-2xl font-bold">The wings</h2>
      <p className="mt-1 text-muted-foreground">
        Earn up to three stars in every room. Fill a whole wing with stars and it goes supernova for {PLAY_KUDOS.SUPERNOVA_BONUS} extra Kudos.
      </p>

      <div className="mt-6 space-y-6">
        {WINGS.map((wing, i) => {
          const open = isWingOpen(state, wing);
          const solved = solvedIn(state, wing);
          const stars = starsIn(state, wing);
          const nova = game.supernovas.includes(wing.id);
          const prev = WINGS[i - 1];
          return (
            <section key={wing.id} aria-labelledby={`wing-${wing.id}`} className={cn("rounded-2xl border bg-card p-5 shadow-soft", !open && "opacity-70")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 id={`wing-${wing.id}`} className="flex items-center gap-2 font-display text-xl font-bold">
                    {wing.name}
                    {nova ? (
                      <span className="inline-flex items-center gap-1 rounded-full brand-gradient px-2.5 py-0.5 text-xs font-semibold text-white">
                        <SupernovaStar className="size-3" /> Supernova
                      </span>
                    ) : null}
                  </h3>
                  <p className="text-sm text-muted-foreground">{wing.blurb}</p>
                </div>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider">{DIFFICULTY_LABEL[wing.difficulty]}</span>
                  <span className="tabular-nums">
                    {solved}/{wing.roomCount} solved
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <SupernovaStar className="size-3.5" /> {stars}/{wing.roomCount * 3}
                  </span>
                </div>
              </div>

              {open ? (
                <ol className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                  {roomIdsOf(wing).map((id, n) => {
                    const record = game.rooms[id];
                    return (
                      <li key={id}>
                        <RoomTile id={id} index={n} stars={record?.stars ?? 0} />
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                  <LockIcon className="size-4" /> Solve {ROOMS_TO_OPEN_NEXT_WING} rooms in {prev?.name} to open this wing.
                </p>
              )}
            </section>
          );
        })}
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-3">
        {[
          ["Look", "Each exhibit shows a picture before and after the same hidden change."],
          ["Guess", "Paint falls, turns, fades, spreads or swaps. Find the one rule that explains all three."],
          ["Paint", "Paint the fourth picture's after. Get it on the first check, with no hints, for three stars."],
        ].map(([title, body], i) => (
          <div key={title} className="rounded-2xl bg-wall p-5">
            <p className="font-display text-3xl font-bold brand-text">{i + 1}</p>
            <h3 className="mt-1 font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function RoomTile({ id, index, stars }: { id: string; index: number; stars: number }) {
  const room = getRoom(id);
  if (!room) return null;
  return (
    <a href={href(`/frames/${id}`)} className="group block rounded-xl bg-wall p-2.5 text-center transition-transform hover:-translate-y-0.5">
      <div className="gallery-frame p-1">
        <Picture grid={room.exhibits[0]!.after} label={`Room ${index + 1}, ${room.title}`} />
      </div>
      <p className="mt-2 truncate text-xs font-medium">{room.title}</p>
      <StarRow stars={stars} size="size-3" className="mt-0.5" />
    </a>
  );
}

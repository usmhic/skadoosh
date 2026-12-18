import {
  dailyRoom,
  dateKey,
  getRoom,
  roomIdsOf,
  ROOMS_TO_OPEN_NEXT_WING,
  WINGS,
} from "@skaddosh/frames";
import { gameOf } from "@skaddosh/play-core";
import { ArrowLeftIcon, LockIcon, PlayIcon } from "lucide-react";
import { StarRow, SupernovaStar } from "../../components/kudos";
import { cn } from "../../lib/cn";
import { usePlay } from "../../lib/play-store";
import { href } from "../../lib/router";
import { Picture } from "./grid";
import { GAME_ID, isWingOpen, starsIn } from "./progress";

export function LobbyPage() {
  const { state } = usePlay();
  const game = gameOf(state, GAME_ID);
  const today = dateKey();
  const daily = dailyRoom(today);
  const dailyDone = game.daily[today];

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      <div className="flex items-center gap-3">
        <a
          href={href("/")}
          className="grid size-9 place-items-center rounded-full hover:bg-muted"
          aria-label="All games"
        >
          <ArrowLeftIcon className="size-5" />
        </a>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Frames
        </h1>
      </div>

      <a
        href={href("/frames/daily")}
        className="group mt-6 flex items-center gap-5 rounded-3xl border bg-card p-4 shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift active:scale-[0.99] sm:p-5"
      >
        <div className="w-24 shrink-0 rounded-2xl bg-wall p-3 sm:w-28">
          <div className="gallery-frame p-1.5 transition-transform duration-300 group-hover:-rotate-3">
            <Picture grid={daily.exhibits[0]!.before} label="" />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-bold">Today</h2>
          {dailyDone ? (
            <StarRow stars={dailyDone.stars} className="mt-1" />
          ) : (
            <p className="text-sm text-muted-foreground">
              A new room every day
            </p>
          )}
        </div>
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:scale-110">
          <PlayIcon
            className="size-5 translate-x-px fill-current"
            aria-hidden="true"
          />
          <span className="sr-only">Play today's room</span>
        </span>
      </a>

      <div className="mt-8 space-y-8">
        {WINGS.map((wing, i) => {
          const open = isWingOpen(state, wing);
          const nova = game.supernovas.includes(wing.id);
          const prev = WINGS[i - 1];
          return (
            <section key={wing.id} aria-labelledby={`wing-${wing.id}`}>
              <div className="flex items-center justify-between gap-3 px-1">
                <h2
                  id={`wing-${wing.id}`}
                  className={cn(
                    "flex items-center gap-2 font-display text-lg font-bold",
                    !open && "text-muted-foreground",
                  )}
                >
                  {open ? null : (
                    <LockIcon className="size-4" aria-hidden="true" />
                  )}
                  {wing.name}
                </h2>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm tabular-nums",
                    nova
                      ? "brand-gradient font-semibold text-white"
                      : "text-muted-foreground",
                  )}
                  title={
                    nova
                      ? "Supernova: every room has three stars"
                      : "Stars in this wing"
                  }
                >
                  <SupernovaStar
                    className={cn("size-3.5", nova && "brightness-200")}
                  />{" "}
                  {starsIn(state, wing)}/{wing.roomCount * 3}
                </span>
              </div>

              {open ? (
                <ol className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                  {roomIdsOf(wing).map((id, n) => (
                    <li key={id}>
                      <RoomTile
                        id={id}
                        index={n}
                        stars={game.rooms[id]?.stars ?? 0}
                      />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 px-1 text-sm text-muted-foreground">
                  Solve {ROOMS_TO_OPEN_NEXT_WING} in {prev?.name} to open
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function RoomTile({
  id,
  index,
  stars,
}: {
  id: string;
  index: number;
  stars: number;
}) {
  const room = getRoom(id);
  if (!room) return null;
  return (
    <a
      href={href(`/frames/${id}`)}
      aria-label={`Room ${index + 1}, ${room.title}, ${stars} of 3 stars`}
      className="group block rounded-2xl bg-wall p-2 text-center transition-transform duration-200 hover:-translate-y-1 active:scale-95"
    >
      <div
        className={cn(
          "gallery-frame p-1 transition-transform duration-300 group-hover:rotate-2",
          !stars && "opacity-90",
        )}
      >
        <Picture
          grid={stars ? room.exhibits[0]!.after : room.exhibits[0]!.before}
          label=""
        />
      </div>
      <StarRow stars={stars} size="size-3" className="mt-1.5" />
    </a>
  );
}

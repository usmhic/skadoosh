import type { Sql } from "./db";

/**
 * Folds one player into another: their runs, the higher rank points, and their leaderboard
 * name and country where the account has none yet. Used when a guest signs in. The guest's
 * saved progress moves only if the account has none, since an account's own progress wins.
 */
export async function mergePlayer(
  sql: Sql,
  fromId: string,
  toId: string,
): Promise<void> {
  if (fromId === toId) return;
  await sql.begin(async (tx) => {
    await tx`update run set user_id = ${toId} where user_id = ${fromId}`;
    await tx`
      update "user" as t set
        points    = greatest(t.points, f.points),
        rank      = case when f.points > t.points then f.rank else t.rank end,
        nickname  = coalesce(t.nickname, f.nickname),
        country   = coalesce(t.country, f.country),
        active_at = greatest(t.active_at, f.active_at)
      from "user" as f
      where t.id = ${toId} and f.id = ${fromId}`;
    await tx`
      update progress set user_id = ${toId}
      where user_id = ${fromId}
        and not exists (select 1 from progress where user_id = ${toId})`;
  });
}

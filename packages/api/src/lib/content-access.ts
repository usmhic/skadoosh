import { and, eq } from 'drizzle-orm';
import { db, contentAccess } from '@skaddosh/db';

export type LockableContentType = 'work' | 'project' | 'gallery';

export async function hasContentAccess(
  contentType: LockableContentType,
  contentId: string,
  viewerId: string | null | undefined,
): Promise<boolean> {
  if (!viewerId) return false;
  const [grant] = await db
    .select()
    .from(contentAccess)
    .where(
      and(
        eq(contentAccess.contentType, contentType),
        eq(contentAccess.contentId, contentId),
        eq(contentAccess.userId, viewerId),
      ),
    )
    .limit(1);
  return grant?.status === 'granted' || grant?.status === 'approved';
}

export function canViewFull(
  row: { visibility: string; creatorId: string },
  viewerId: string | null | undefined,
): boolean {
  return row.visibility !== 'confidential' || row.creatorId === viewerId;
}

/** Whether the viewer may read the full content: it isn't confidential, it's theirs, or they were granted access. */
export async function canRead(
  contentType: LockableContentType,
  row: { id: string; visibility: string; creatorId: string },
  viewerId: string | null | undefined,
): Promise<boolean> {
  return canViewFull(row, viewerId) || hasContentAccess(contentType, row.id, viewerId);
}

type WorkBodies = { bodyAr: string; bodyEn: string; bodyFr: string; bodyEs: string };

/**
 * A work without its text. Listings only need card fields, and the full text must stay behind
 * works.byId's access check, so every list endpoint serializes works through this.
 */
export function withoutBodies<T extends WorkBodies>(row: T): Omit<T, keyof WorkBodies> {
  const { bodyAr: _ar, bodyEn: _en, bodyFr: _fr, bodyEs: _es, ...rest } = row;
  return rest;
}

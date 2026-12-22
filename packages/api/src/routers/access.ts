import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { and, eq, inArray, or } from 'drizzle-orm';
import { db, contentAccess, work, project, galleryCollection, user } from '@skaddosh/db';
import { protectedProcedure, router } from '../trpc';
import { notifyOwnerInbox } from './portfolios';
import { creditHot, debitHot, distributeProjectIncome, lockProject } from '../lib/kudos-ledger';

const contentTypeSchema = z.enum(['work', 'project', 'gallery']);
type ContentType = z.infer<typeof contentTypeSchema>;

const TABLES = {
  work,
  project,
  gallery: galleryCollection,
} as const;

function titleOf(
  contentType: ContentType,
  row: { title?: string; name?: string; titleJson?: string },
) {
  if (contentType === 'project') return row.title || 'Untitled project';
  if (contentType === 'gallery') return row.name || 'Untitled collection';
  try {
    const title = JSON.parse(row.titleJson ?? '{}') as Record<string, string>;
    return title.en || title.ar || title.fr || title.es || 'Untitled work';
  } catch {
    return 'Untitled work';
  }
}

async function getContentRow(contentType: ContentType, contentId: string) {
  const table = TABLES[contentType];
  const [row] = await db.select().from(table).where(eq(table.id, contentId)).limit(1);
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Content not found.' });
  return row;
}

async function getExistingGrant(contentType: ContentType, contentId: string, userId: string) {
  const [row] = await db
    .select()
    .from(contentAccess)
    .where(
      and(
        eq(contentAccess.contentType, contentType),
        eq(contentAccess.contentId, contentId),
        eq(contentAccess.userId, userId),
      ),
    )
    .limit(1);
  return row;
}

export const accessRouter = router({
  request: protectedProcedure
    .input(
      z.object({
        contentType: contentTypeSchema,
        contentId: z.string(),
        message: z.string().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const row = await getContentRow(input.contentType, input.contentId);
      if (row.creatorId === ctx.session.user.id) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'You already own this content.' });
      }
      if (row.visibility !== 'confidential') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'This content is not confidential.' });
      }

      const existing = await getExistingGrant(
        input.contentType,
        input.contentId,
        ctx.session.user.id,
      );
      if (existing?.status === 'granted' || existing?.status === 'approved') {
        return { ok: true, status: existing.status };
      }

      const now = new Date();
      if (existing) {
        await db
          .update(contentAccess)
          .set({
            status: 'pending',
            method: 'request',
            message: input.message ?? null,
            createdAt: now,
            decidedAt: null,
          })
          .where(eq(contentAccess.id, existing.id));
      } else {
        await db.insert(contentAccess).values({
          contentType: input.contentType,
          contentId: input.contentId,
          userId: ctx.session.user.id,
          method: 'request',
          status: 'pending',
          message: input.message ?? null,
          createdAt: now,
        });
      }

      const [requester] = await db
        .select()
        .from(user)
        .where(eq(user.id, ctx.session.user.id))
        .limit(1);
      await notifyOwnerInbox(row.creatorId, {
        kind: 'access_request',
        subject: `Access request: ${titleOf(input.contentType, row)}`,
        from: { name: requester?.name ?? 'A reader', email: requester?.email ?? '' },
        body: input.message?.trim() || 'Requested access to your confidential content.',
        meta: { contentType: input.contentType, contentId: input.contentId },
      });

      return { ok: true, status: 'pending' };
    }),

  unlockWithKudos: protectedProcedure
    .input(z.object({ contentType: contentTypeSchema, contentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const row = await getContentRow(input.contentType, input.contentId);
      if (row.creatorId === ctx.session.user.id) return { ok: true };
      if (row.visibility !== 'confidential') {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'This content is not confidential.' });
      }
      if (row.unlockMethod !== 'kudos') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'This content is not unlockable with kudos.',
        });
      }

      const existing = await getExistingGrant(
        input.contentType,
        input.contentId,
        ctx.session.user.id,
      );
      if (existing?.status === 'granted') return { ok: true };

      const buyerId = ctx.session.user.id;
      const price = row.kudosPrice;
      const ref = {
        kind: 'unlock_spend' as const,
        workId: input.contentType === 'work' ? input.contentId : null,
        projectId: input.contentType === 'project' ? input.contentId : null,
        counterpartyId: row.creatorId,
      };

      await db.transaction(async (tx) => {
        await debitHot(tx, buyerId, price, ref);

        // The creator earns the unlock. For projects, backers take their share first.
        if (input.contentType === 'project') {
          const locked = await lockProject(tx, input.contentId);
          await distributeProjectIncome(tx, locked, price, buyerId, 'unlock_earn');
        } else {
          await creditHot(tx, row.creatorId, price, {
            ...ref,
            kind: 'unlock_earn',
            counterpartyId: buyerId,
          });
        }

        const now = new Date();
        if (existing) {
          await tx
            .update(contentAccess)
            .set({ status: 'granted', method: 'kudos', kudosSpent: price, decidedAt: now })
            .where(eq(contentAccess.id, existing.id));
        } else {
          await tx.insert(contentAccess).values({
            contentType: input.contentType,
            contentId: input.contentId,
            userId: buyerId,
            method: 'kudos',
            status: 'granted',
            kudosSpent: price,
            createdAt: now,
            decidedAt: now,
          });
        }
      });

      return { ok: true };
    }),

  decide: protectedProcedure
    .input(z.object({ id: z.string(), status: z.enum(['approved', 'denied']) }))
    .mutation(async ({ ctx, input }) => {
      const [grant] = await db
        .select()
        .from(contentAccess)
        .where(eq(contentAccess.id, input.id))
        .limit(1);
      if (!grant) throw new TRPCError({ code: 'NOT_FOUND' });

      const row = await getContentRow(grant.contentType as ContentType, grant.contentId);
      if (row.creatorId !== ctx.session.user.id) throw new TRPCError({ code: 'FORBIDDEN' });

      await db
        .update(contentAccess)
        .set({ status: input.status, decidedAt: new Date() })
        .where(eq(contentAccess.id, input.id));

      return { ok: true };
    }),

  /** Pending access requests for the viewer's own content. Ownership is filtered in SQL. */
  mine: protectedProcedure.query(async ({ ctx }) => {
    const creatorId = ctx.session.user.id;
    const ownedBy = (contentType: ContentType) => {
      const table = TABLES[contentType];
      return and(
        eq(contentAccess.contentType, contentType),
        inArray(
          contentAccess.contentId,
          db.select({ id: table.id }).from(table).where(eq(table.creatorId, creatorId)),
        ),
      );
    };

    const pending = await db
      .select({
        access: contentAccess,
        requester: { name: user.name, email: user.email, username: user.username },
      })
      .from(contentAccess)
      .innerJoin(user, eq(contentAccess.userId, user.id))
      .where(
        and(
          eq(contentAccess.status, 'pending'),
          or(ownedBy('work'), ownedBy('project'), ownedBy('gallery')),
        ),
      );

    return pending.map((row) => ({ ...row.access, requester: row.requester }));
  }),
});

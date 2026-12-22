import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { creditHot } from '@skaddosh/api';
import { sendKudosPurchaseCompletedEmail } from '@skaddosh/auth/mailer';
import { billingSubscriptions, db, kudosPurchases, user } from '@skaddosh/db';

type PaddleSubscriptionEvent = {
  event_type: string;
  data?: {
    id?: string;
    status?: string;
    customer_id?: string | null;
    custom_data?: {
      kind?: string;
      userId?: string;
      kudosAmount?: number | string;
    } | null;
    items?: Array<{
      quantity?: number | string | null;
      price?: {
        id?: string | null;
      } | null;
    }>;
    scheduled_change?: {
      action?: string | null;
    } | null;
    current_billing_period?: {
      ends_at?: string | null;
    } | null;
  };
};

function parseDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date;
}

function verifyPaddleSignature(rawBody: string, signatureHeader: string | null) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error('PADDLE_WEBHOOK_SECRET is not configured.');
  }

  if (!signatureHeader) return false;

  const parts = Object.fromEntries(
    signatureHeader.split(';').map((entry) => {
      const [key, value] = entry.split('=');
      return [key, value];
    }),
  );
  const timestamp = parts.ts;
  const signatures = (parts.h1 ?? '').split(',').filter(Boolean);

  if (!timestamp || signatures.length === 0) return false;
  const ageMs = Math.abs(Date.now() - Number(timestamp) * 1000);
  if (!Number.isFinite(ageMs) || ageMs > 5 * 60 * 1000) return false;

  const digest = createHmac('sha256', secret).update(`${timestamp}:${rawBody}`).digest('hex');
  const digestBuffer = Uint8Array.from(Buffer.from(digest, 'hex'));

  return signatures.some((signature: string) => {
    const signatureBuffer = Uint8Array.from(Buffer.from(signature, 'hex'));
    return (
      signatureBuffer.length === digestBuffer.length &&
      timingSafeEqual(signatureBuffer, digestBuffer)
    );
  });
}

async function getBillingByPaddleSubscriptionId(subscriptionId: string) {
  const [subscription] = await db
    .select()
    .from(billingSubscriptions)
    .where(eq(billingSubscriptions.paddleSubscriptionId, subscriptionId))
    .limit(1);

  return subscription ?? null;
}

function parsePositiveInteger(value?: number | string | null) {
  const parsed = Number(value);
  if (Number.isInteger(parsed) && parsed > 0) return parsed;
  return null;
}

/**
 * Credit a completed Kudos purchase exactly once. Paddle retries and can deliver the same event
 * concurrently, so the purchase row is locked (or claimed by insert) inside the transaction, and
 * the balance moves through the Kudos ledger. The checkout route records who bought how much; the
 * webhook's custom data is only used if that row is missing.
 */
async function grantKudosForTransaction(data: NonNullable<PaddleSubscriptionEvent['data']>) {
  const transactionId = data.id;
  if (data.custom_data?.kind !== 'kudos' || !transactionId) return;
  const priceId = data.items?.[0]?.price?.id ?? null;

  const granted = await db.transaction(async (tx) => {
    const [purchase] = await tx
      .select()
      .from(kudosPurchases)
      .where(eq(kudosPurchases.paddleTransactionId, transactionId))
      .for('update')
      .limit(1);

    let buyer: { userId: string; amount: number } | null = null;
    if (purchase) {
      if (purchase.status === 'completed') return null;
      await tx
        .update(kudosPurchases)
        .set({
          status: 'completed',
          paddlePriceId: priceId ?? purchase.paddlePriceId,
          updatedAt: new Date(),
        })
        .where(eq(kudosPurchases.id, purchase.id));
      buyer = { userId: purchase.userId, amount: purchase.amount };
    } else {
      const userId = data.custom_data?.userId;
      const amount = parsePositiveInteger(data.custom_data?.kudosAmount);
      if (!userId || !amount) return null;
      const [claimed] = await tx
        .insert(kudosPurchases)
        .values({
          userId,
          paddleTransactionId: transactionId,
          paddlePriceId: priceId,
          amount,
          status: 'completed',
        })
        .onConflictDoNothing({ target: kudosPurchases.paddleTransactionId })
        .returning({ id: kudosPurchases.id });
      if (!claimed) return null; // A concurrent delivery claimed it first.
      buyer = { userId, amount };
    }

    await creditHot(tx, buyer.userId, buyer.amount, { kind: 'purchase' });
    return buyer;
  });
  if (!granted) return;

  const [recipient] = await db
    .select({
      email: user.email,
      name: user.name,
      kudosBalance: user.kudosBalance,
    })
    .from(user)
    .where(eq(user.id, granted.userId))
    .limit(1);

  if (recipient?.email) {
    await sendKudosPurchaseCompletedEmail({
      to: recipient.email,
      name: recipient.name,
      amount: granted.amount,
      balance: recipient.kudosBalance,
    });
  }
}

async function upsertBillingSubscription(input: {
  userId: string;
  status: string;
  paddleCustomerId?: string | null;
  paddleSubscriptionId?: string | null;
  paddlePriceId?: string | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodEndsAt?: Date | null;
}) {
  const [existing] = await db
    .select()
    .from(billingSubscriptions)
    .where(eq(billingSubscriptions.userId, input.userId))
    .limit(1);

  if (existing) {
    await db
      .update(billingSubscriptions)
      .set({
        plan: 'premium',
        status: input.status,
        paddleCustomerId: input.paddleCustomerId ?? existing.paddleCustomerId,
        paddleSubscriptionId: input.paddleSubscriptionId ?? existing.paddleSubscriptionId,
        paddlePriceId: input.paddlePriceId ?? existing.paddlePriceId,
        cancelAtPeriodEnd: input.cancelAtPeriodEnd,
        currentPeriodEndsAt: input.currentPeriodEndsAt ?? null,
        updatedAt: new Date(),
      })
      .where(eq(billingSubscriptions.userId, input.userId));

    return;
  }

  await db.insert(billingSubscriptions).values({
    userId: input.userId,
    plan: 'premium',
    status: input.status,
    paddleCustomerId: input.paddleCustomerId ?? null,
    paddleSubscriptionId: input.paddleSubscriptionId ?? null,
    paddlePriceId: input.paddlePriceId ?? null,
    cancelAtPeriodEnd: input.cancelAtPeriodEnd,
    currentPeriodEndsAt: input.currentPeriodEndsAt ?? null,
  });
}

async function updateKudosPurchaseStatus(transactionId: string, status: string) {
  await db
    .update(kudosPurchases)
    .set({ status, updatedAt: new Date() })
    .where(eq(kudosPurchases.paddleTransactionId, transactionId));
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  try {
    if (!verifyPaddleSignature(rawBody, request.headers.get('paddle-signature'))) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
    }
  } catch (error) {
    console.error('[skaddosh] webhook signature verification failed', error);
    return NextResponse.json({ error: 'Webhook verification failed.' }, { status: 500 });
  }

  let payload: PaddleSubscriptionEvent;
  try {
    payload = JSON.parse(rawBody) as PaddleSubscriptionEvent;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const data = payload.data;
  if (!data?.id) return NextResponse.json({ ok: true });

  if (payload.event_type === 'transaction.completed') {
    await grantKudosForTransaction(data);
    return NextResponse.json({ ok: true });
  }

  if (
    payload.event_type === 'transaction.canceled' ||
    payload.event_type === 'transaction.payment_failed' ||
    payload.event_type === 'transaction.past_due'
  ) {
    await updateKudosPurchaseStatus(
      data.id,
      data.status ?? payload.event_type.replace('transaction.', ''),
    );
    return NextResponse.json({ ok: true });
  }

  const existing = await getBillingByPaddleSubscriptionId(data.id);
  const userId = data.custom_data?.userId ?? existing?.userId;
  if (!userId) return NextResponse.json({ ok: true });

  if (
    payload.event_type === 'subscription.created' ||
    payload.event_type === 'subscription.updated' ||
    payload.event_type === 'subscription.resumed' ||
    payload.event_type === 'subscription.past_due' ||
    payload.event_type === 'subscription.paused'
  ) {
    await upsertBillingSubscription({
      userId,
      status: data.status ?? 'inactive',
      paddleCustomerId: data.customer_id ?? null,
      paddleSubscriptionId: data.id,
      paddlePriceId: data.items?.[0]?.price?.id ?? null,
      cancelAtPeriodEnd: data.scheduled_change?.action === 'cancel',
      currentPeriodEndsAt: parseDate(data.current_billing_period?.ends_at),
    });
  }

  if (payload.event_type === 'subscription.canceled') {
    await upsertBillingSubscription({
      userId,
      status: data.status ?? 'canceled',
      paddleCustomerId: data.customer_id ?? null,
      paddleSubscriptionId: data.id,
      cancelAtPeriodEnd: false,
      currentPeriodEndsAt: null,
    });
  }

  return NextResponse.json({ ok: true });
}

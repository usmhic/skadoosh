import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { db } from '@skaddosh/db';

export const dynamic = 'force-dynamic';

/**
 * Liveness for deploy platforms (Osas Cloud health checks, docs/OSASCLOUD.md): 200 once the server
 * can reach Postgres, 503 otherwise, so a new container never replaces a working one too early.
 */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json(
      { ok: false },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

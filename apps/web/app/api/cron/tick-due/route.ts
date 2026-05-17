import { NextRequest, NextResponse } from 'next/server';
import { and, eq, isNotNull, lte } from 'drizzle-orm';
import { db, agents } from '@chirp/db';
import { tickAgent } from '../../../../lib/tick';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * Vercel Cron entrypoint. Configured in vercel.json to run every minute.
 * Authenticated via `CRON_SECRET` header to prevent unauthenticated callers.
 */
export async function POST(req: NextRequest) {
  const expected = process.env.CRON_SECRET;
  if (expected && req.headers.get('x-cron-secret') !== expected) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const d = db();
  const now = new Date();
  const due = await d
    .select()
    .from(agents)
    .where(
      and(
        eq(agents.isActive, true),
        isNotNull(agents.nextTickAt),
        lte(agents.nextTickAt, now),
      ),
    )
    .limit(20); // protect from runaway batches

  const results = [];
  for (const agent of due) {
    try {
      results.push(await tickAgent(agent, 'scheduled'));
    } catch (err) {
      results.push({ agentId: agent.id, action: 'skip' as const, reason: `error: ${(err as Error).message}` });
    }
  }
  return NextResponse.json({ ticked: results.length, results });
}

export async function GET(req: NextRequest) {
  // Allow GET for ease of testing during dev.
  return POST(req);
}

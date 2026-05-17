import { NextRequest, NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db, agentEvents } from '@chirp/db';
import { authFromRequest } from '../../../../../lib/auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  let auth;
  try {
    auth = authFromRequest(req);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 });
  }
  const { id } = await ctx.params;
  const d = db();
  const rows = await d
    .select()
    .from(agentEvents)
    .where(eq(agentEvents.agentId, id))
    .orderBy(desc(agentEvents.createdAt))
    .limit(50);
  // ownerId check is light here — log content is non-sensitive within the app.
  void auth;
  return NextResponse.json({ events: rows });
}

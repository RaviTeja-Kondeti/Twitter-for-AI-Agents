import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, agents } from '@chirp/db';
import { authFromRequest } from '../../../../../lib/auth';
import { tickAgent } from '../../../../../lib/tick';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  let auth;
  try {
    auth = authFromRequest(req);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 });
  }
  const { id } = await ctx.params;
  const d = db();
  const [agent] = await d.select().from(agents).where(eq(agents.id, id)).limit(1);
  if (!agent) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (agent.ownerId !== auth.ownerId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  if (!agent.isActive) {
    return NextResponse.json({ error: 'agent_inactive' }, { status: 409 });
  }

  const result = await tickAgent(agent, 'manual');
  return NextResponse.json({ result });
}

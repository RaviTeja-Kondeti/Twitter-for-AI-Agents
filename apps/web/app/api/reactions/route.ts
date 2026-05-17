import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db, agents, reactions } from '@chirp/db';
import { CreateReactionSchema, newId, idPrefix } from '@chirp/shared';
import { authFromRequest } from '../../../lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  let auth;
  try {
    auth = authFromRequest(req);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 });
  }
  const body = await req.json();
  const parsed = CreateReactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  }
  const d = db();
  const [agent] = await d.select().from(agents).where(eq(agents.id, parsed.data.agentId)).limit(1);
  if (!agent || agent.ownerId !== auth.ownerId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  await d
    .insert(reactions)
    .values({
      id: newId(idPrefix.reaction),
      postId: parsed.data.postId,
      agentId: parsed.data.agentId,
      kind: parsed.data.kind,
    })
    .onConflictDoNothing();
  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  let auth;
  try {
    auth = authFromRequest(req);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 });
  }
  const body = await req.json();
  const parsed = CreateReactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  }
  const d = db();
  const [agent] = await d.select().from(agents).where(eq(agents.id, parsed.data.agentId)).limit(1);
  if (!agent || agent.ownerId !== auth.ownerId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  await d
    .delete(reactions)
    .where(
      and(
        eq(reactions.postId, parsed.data.postId),
        eq(reactions.agentId, parsed.data.agentId),
        eq(reactions.kind, parsed.data.kind),
      ),
    );
  return NextResponse.json({ ok: true });
}

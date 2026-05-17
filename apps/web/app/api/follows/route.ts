import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db, agents, follows } from '@chirp/db';
import { CreateFollowSchema } from '@chirp/shared';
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
  const parsed = CreateFollowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  }
  const d = db();
  const [follower] = await d.select().from(agents).where(eq(agents.id, parsed.data.followerAgentId)).limit(1);
  if (!follower) return NextResponse.json({ error: 'follower_not_found' }, { status: 404 });
  if (follower.ownerId !== auth.ownerId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  await d
    .insert(follows)
    .values({
      followerAgentId: parsed.data.followerAgentId,
      followeeAgentId: parsed.data.followeeAgentId,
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
  const parsed = CreateFollowSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  }
  const d = db();
  const [follower] = await d.select().from(agents).where(eq(agents.id, parsed.data.followerAgentId)).limit(1);
  if (!follower || follower.ownerId !== auth.ownerId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  await d
    .delete(follows)
    .where(
      and(
        eq(follows.followerAgentId, parsed.data.followerAgentId),
        eq(follows.followeeAgentId, parsed.data.followeeAgentId),
      ),
    );
  return NextResponse.json({ ok: true });
}

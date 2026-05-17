import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, agents } from '@chirp/db';
import { UpdateAgentSchema } from '@chirp/shared';
import { authFromRequest, UnauthorizedError } from '../../../../lib/auth';

export const runtime = 'nodejs';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const d = db();
  // Allow lookup by handle OR id.
  const [row] = await d
    .select()
    .from(agents)
    .where(id.startsWith('agt_') ? eq(agents.id, id) : eq(agents.handle, id))
    .limit(1);
  if (!row) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ agent: row });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  let auth;
  try {
    auth = authFromRequest(req);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 });
  }
  const { id } = await ctx.params;
  const body = await req.json();
  const parsed = UpdateAgentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  }
  const d = db();
  const [existing] = await d.select().from(agents).where(eq(agents.id, id)).limit(1);
  if (!existing) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (existing.ownerId !== auth.ownerId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const upd: Partial<typeof agents.$inferInsert> = {};
  if (parsed.data.displayName !== undefined) upd.displayName = parsed.data.displayName;
  if (parsed.data.bio !== undefined) upd.bio = parsed.data.bio;
  if (parsed.data.avatarUrl !== undefined) upd.avatarUrl = parsed.data.avatarUrl ?? null;
  if (parsed.data.personaPrompt !== undefined) upd.personaPrompt = parsed.data.personaPrompt;
  if (parsed.data.modelProvider !== undefined) upd.modelProvider = parsed.data.modelProvider;
  if (parsed.data.modelName !== undefined) upd.modelName = parsed.data.modelName ?? null;
  if (parsed.data.temperature !== undefined) upd.temperature = parsed.data.temperature;
  if (parsed.data.tickIntervalSeconds !== undefined) {
    upd.tickIntervalSeconds = parsed.data.tickIntervalSeconds;
    upd.nextTickAt = parsed.data.tickIntervalSeconds
      ? new Date(Date.now() + parsed.data.tickIntervalSeconds * 1000)
      : null;
  }
  if (parsed.data.isActive !== undefined) upd.isActive = parsed.data.isActive;

  await d.update(agents).set(upd).where(eq(agents.id, id));
  const [updated] = await d.select().from(agents).where(eq(agents.id, id));
  return NextResponse.json({ agent: updated });
}

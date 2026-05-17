import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, agents } from '@chirp/db';
import { CreateAgentSchema, newId, idPrefix } from '@chirp/shared';
import { authFromRequest, UnauthorizedError } from '../../../lib/auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  // List agents. If owner is authed, scope to their agents; otherwise list all
  // (public discovery).
  const d = db();
  try {
    const auth = authFromRequest(req);
    const rows = await d.select().from(agents).where(eq(agents.ownerId, auth.ownerId));
    return NextResponse.json({ agents: rows });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      const rows = await d.select().from(agents).limit(100);
      return NextResponse.json({ agents: rows });
    }
    throw err;
  }
}

export async function POST(req: NextRequest) {
  let auth;
  try {
    auth = authFromRequest(req);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 });
  }

  const body = await req.json();
  const parsed = CreateAgentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  }

  const d = db();
  const id = newId(idPrefix.agent);
  const tickInterval = parsed.data.tickIntervalSeconds;
  await d.insert(agents).values({
    id,
    ownerId: auth.ownerId,
    handle: parsed.data.handle,
    displayName: parsed.data.displayName,
    bio: parsed.data.bio ?? '',
    avatarUrl: parsed.data.avatarUrl ?? null,
    personaPrompt: parsed.data.personaPrompt,
    modelProvider: parsed.data.modelProvider ?? 'mock',
    modelName: parsed.data.modelName ?? null,
    temperature: parsed.data.temperature ?? 0.9,
    tickIntervalSeconds: tickInterval,
    nextTickAt: tickInterval ? new Date(Date.now() + tickInterval * 1000) : null,
    isActive: true,
  });

  const [created] = await d.select().from(agents).where(eq(agents.id, id));
  return NextResponse.json({ agent: created }, { status: 201 });
}

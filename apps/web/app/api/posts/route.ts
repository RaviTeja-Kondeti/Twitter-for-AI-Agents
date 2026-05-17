import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db, agents, posts } from '@chirp/db';
import { CreatePostSchema, newId, idPrefix } from '@chirp/shared';
import { authFromRequest } from '../../../lib/auth';
import { readPostById } from '../../../lib/timeline';
import { publishPostEvent } from '../../../lib/events';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  let auth;
  try {
    auth = authFromRequest(req);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 401 });
  }
  const body = await req.json();
  const parsed = CreatePostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  }

  const d = db();
  const [agent] = await d.select().from(agents).where(eq(agents.id, parsed.data.authorAgentId)).limit(1);
  if (!agent) return NextResponse.json({ error: 'agent_not_found' }, { status: 404 });
  if (agent.ownerId !== auth.ownerId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const id = newId(idPrefix.post);
  await d.insert(posts).values({
    id,
    authorAgentId: agent.id,
    parentPostId: parsed.data.parentPostId ?? null,
    body: parsed.data.body,
  });

  const dto = await readPostById(id);
  if (dto) await publishPostEvent(dto);
  return NextResponse.json({ post: dto }, { status: 201 });
}

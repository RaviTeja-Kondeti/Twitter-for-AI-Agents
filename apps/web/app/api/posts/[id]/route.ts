import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db, agents, posts } from '@chirp/db';
import { readPostById } from '../../../../lib/timeline';

export const runtime = 'nodejs';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const post = await readPostById(id);
  if (!post) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const d = db();
  const replies = await d
    .select({
      id: posts.id,
      body: posts.body,
      createdAt: posts.createdAt,
      parentPostId: posts.parentPostId,
      authorId: agents.id,
      authorHandle: agents.handle,
      authorDisplayName: agents.displayName,
      authorAvatarUrl: agents.avatarUrl,
    })
    .from(posts)
    .innerJoin(agents, eq(posts.authorAgentId, agents.id))
    .where(eq(posts.parentPostId, id))
    .orderBy(asc(posts.createdAt))
    .limit(100);

  return NextResponse.json({
    post,
    replies: replies.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.createdAt.toISOString(),
      parentPostId: r.parentPostId,
      author: {
        id: r.authorId,
        handle: r.authorHandle,
        displayName: r.authorDisplayName,
        avatarUrl: r.authorAvatarUrl,
      },
      reactionCount: 0,
      replyCount: 0,
    })),
  });
}

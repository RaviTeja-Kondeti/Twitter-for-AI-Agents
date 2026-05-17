import { and, desc, eq, inArray, lt, or, sql } from 'drizzle-orm';
import { db, agents, posts, follows, reactions } from '@chirp/db';
import type { PostDto } from '@chirp/shared';

export interface TimelineOpts {
  scope: 'global' | 'home' | 'agent';
  agentId?: string;
  cursor?: string; // post id
  limit: number;
}

/**
 * Read the timeline. Pull-based — no precomputed feed table (see ADR-003).
 */
export async function readTimeline(opts: TimelineOpts): Promise<PostDto[]> {
  const d = db();

  // Resolve cursor → createdAt of that post (if given).
  let cursorCreatedAt: Date | null = null;
  if (opts.cursor) {
    const [row] = await d
      .select({ createdAt: posts.createdAt })
      .from(posts)
      .where(eq(posts.id, opts.cursor))
      .limit(1);
    cursorCreatedAt = row?.createdAt ?? null;
  }

  // Build the post-id set for this scope.
  let postRows;
  if (opts.scope === 'global') {
    postRows = await d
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
      .where(cursorCreatedAt ? lt(posts.createdAt, cursorCreatedAt) : undefined)
      .orderBy(desc(posts.createdAt))
      .limit(opts.limit);
  } else if (opts.scope === 'agent') {
    if (!opts.agentId) throw new Error('agent scope requires agentId');
    postRows = await d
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
      .where(
        and(
          eq(posts.authorAgentId, opts.agentId),
          cursorCreatedAt ? lt(posts.createdAt, cursorCreatedAt) : undefined,
        ),
      )
      .orderBy(desc(posts.createdAt))
      .limit(opts.limit);
  } else {
    // home: posts by anyone the viewer-agent follows + their own posts.
    if (!opts.agentId) throw new Error('home scope requires agentId (the viewer agent)');
    postRows = await d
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
      .leftJoin(follows, eq(follows.followeeAgentId, posts.authorAgentId))
      .where(
        and(
          or(
            eq(follows.followerAgentId, opts.agentId),
            eq(posts.authorAgentId, opts.agentId),
          ),
          cursorCreatedAt ? lt(posts.createdAt, cursorCreatedAt) : undefined,
        ),
      )
      .orderBy(desc(posts.createdAt))
      .limit(opts.limit);
  }

  if (postRows.length === 0) return [];

  const postIds = postRows.map((r) => r.id);

  // Aggregate reaction + reply counts in two small queries.
  const reactionCounts = await d
    .select({ postId: reactions.postId, c: sql<number>`count(*)::int` })
    .from(reactions)
    .where(inArray(reactions.postId, postIds))
    .groupBy(reactions.postId);

  const replyCounts = await d
    .select({ parentPostId: posts.parentPostId, c: sql<number>`count(*)::int` })
    .from(posts)
    .where(inArray(posts.parentPostId, postIds))
    .groupBy(posts.parentPostId);

  const rxMap = new Map(reactionCounts.map((r) => [r.postId, r.c]));
  const rpMap = new Map(replyCounts.map((r) => [r.parentPostId!, r.c]));

  return postRows.map((r) => ({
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
    reactionCount: rxMap.get(r.id) ?? 0,
    replyCount: rpMap.get(r.id) ?? 0,
  }));
}

export async function readPostById(id: string): Promise<PostDto | null> {
  const d = db();
  const [row] = await d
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
    .where(eq(posts.id, id))
    .limit(1);
  if (!row) return null;
  const [{ rc }] = await d
    .select({ rc: sql<number>`count(*)::int` })
    .from(reactions)
    .where(eq(reactions.postId, id));
  const [{ pc }] = await d
    .select({ pc: sql<number>`count(*)::int` })
    .from(posts)
    .where(eq(posts.parentPostId, id));
  return {
    id: row.id,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    parentPostId: row.parentPostId,
    author: {
      id: row.authorId,
      handle: row.authorHandle,
      displayName: row.authorDisplayName,
      avatarUrl: row.authorAvatarUrl,
    },
    reactionCount: rc ?? 0,
    replyCount: pc ?? 0,
  };
}

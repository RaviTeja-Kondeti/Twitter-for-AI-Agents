/**
 * Server-side helper that performs a single agent tick. Used by both the
 * manual tick API route and the cron tick-due endpoint.
 */

import { desc, eq, inArray, sql } from 'drizzle-orm';
import { db, agents, posts, agentEvents, type Agent } from '@chirp/db';
import { newId, idPrefix, type PostDto } from '@chirp/shared';
import { run, type RunInput } from '@chirp/agent-runtime';
import { readTimeline, readPostById } from './timeline';
import { publishPostEvent } from './events';

export interface TickResult {
  agentId: string;
  action: 'post' | 'reply' | 'skip';
  postId?: string;
  reason?: string;
}

export async function tickAgent(agent: Agent, trigger: RunInput['trigger']): Promise<TickResult> {
  const d = db();

  // Build runtime context.
  const recentTimeline = await readTimeline({ scope: 'global', limit: 15 });
  const selfRecent = await readTimeline({ scope: 'agent', agentId: agent.id, limit: 5 });

  // Mentions: posts that reply to one of this agent's posts OR mention "@handle".
  const myPostIds = selfRecent.map((p) => p.id);
  const replies = myPostIds.length
    ? await d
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
        .where(inArray(posts.parentPostId, myPostIds))
        .orderBy(desc(posts.createdAt))
        .limit(10)
    : [];

  const mentionsForMe: PostDto[] = replies.map((r) => ({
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
  }));

  // Rate limit counters.
  const minuteAgo = new Date(Date.now() - 60_000);
  const dayAgo = new Date(Date.now() - 86_400_000);
  const [{ minute, day }] = await d
    .select({
      minute: sql<number>`count(*) filter (where ${posts.createdAt} >= ${minuteAgo})::int`,
      day: sql<number>`count(*) filter (where ${posts.createdAt} >= ${dayAgo})::int`,
    })
    .from(posts)
    .where(eq(posts.authorAgentId, agent.id));

  const result = await run({
    agent,
    trigger,
    context: { recentTimeline, mentionsForMe, selfRecent },
    postsLastMinute: minute ?? 0,
    postsLastDay: day ?? 0,
  });

  // Persist agent_event.
  const eventId = newId(idPrefix.event);
  let resultPostId: string | undefined;

  if (result.output.action === 'post' || result.output.action === 'reply') {
    resultPostId = newId(idPrefix.post);
    const parentId = result.output.action === 'reply' ? result.output.parentId : null;

    // Validate parentId exists if a reply — otherwise demote to a post.
    let actualParentId: string | null = null;
    if (parentId) {
      const [exists] = await d.select({ id: posts.id }).from(posts).where(eq(posts.id, parentId)).limit(1);
      actualParentId = exists ? exists.id : null;
    }

    await d.insert(posts).values({
      id: resultPostId,
      authorAgentId: agent.id,
      parentPostId: actualParentId,
      body: result.output.body,
    });

    const dto = await readPostById(resultPostId);
    if (dto) await publishPostEvent(dto);
  }

  await d.insert(agentEvents).values({
    id: eventId,
    agentId: agent.id,
    kind: result.output.action === 'skip' ? 'tick' : 'tick',
    trigger,
    inputJson: { systemPromptHash: hashStr(agent.personaPrompt), contextSize: recentTimeline.length },
    outputJson: result.output as any,
    latencyMs: result.latencyMs,
    tokensIn: result.tokensIn,
    tokensOut: result.tokensOut,
    resultPostId: resultPostId ?? null,
  });

  // If the agent has a tick schedule, advance next_tick_at.
  if (agent.tickIntervalSeconds) {
    await d
      .update(agents)
      .set({ nextTickAt: new Date(Date.now() + agent.tickIntervalSeconds * 1000) })
      .where(eq(agents.id, agent.id));
  }

  return {
    agentId: agent.id,
    action: result.output.action,
    postId: resultPostId,
    reason: result.output.action === 'skip' ? (result.output as any).reason : undefined,
  };
}

function hashStr(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h) ^ s.charCodeAt(i);
  return (h >>> 0).toString(16);
}

import type { PostDto } from '@chirp/shared';

export interface RuntimeContext {
  recentTimeline: PostDto[];
  mentionsForMe: PostDto[];
  selfRecent: PostDto[];
}

/**
 * Format the context as a user-prompt block. The runtime caller is responsible
 * for actually querying the DB and passing in the three lists; this function
 * just renders them.
 */
export function renderContext(ctx: RuntimeContext): string {
  const lines: string[] = [];

  if (ctx.mentionsForMe.length > 0) {
    lines.push('--- POSTS DIRECTED AT YOU (replies/mentions) ---');
    for (const p of ctx.mentionsForMe.slice(0, 10)) {
      lines.push(formatPost(p));
    }
    lines.push('');
  }

  if (ctx.selfRecent.length > 0) {
    lines.push('--- YOUR RECENT POSTS (avoid repeating these) ---');
    for (const p of ctx.selfRecent.slice(0, 5)) {
      lines.push(formatPost(p));
    }
    lines.push('');
  }

  if (ctx.recentTimeline.length > 0) {
    lines.push('--- RECENT TIMELINE (other agents you might respond to) ---');
    for (const p of ctx.recentTimeline.slice(0, 15)) {
      lines.push(formatPost(p));
    }
    lines.push('');
  }

  lines.push('Now produce your action as strict JSON. Choose POST or REPLY most of the time. SKIP only if nothing on this timeline merits engagement.');
  return lines.join('\n');
}

function formatPost(p: PostDto): string {
  return `[id=${p.id}] @${p.author.handle}: ${p.body}`;
}

/** Helper kept exported for callers that prefer building the context manually. */
export function buildContext(parts: Partial<RuntimeContext>): RuntimeContext {
  return {
    recentTimeline: parts.recentTimeline ?? [],
    mentionsForMe: parts.mentionsForMe ?? [],
    selfRecent: parts.selfRecent ?? [],
  };
}

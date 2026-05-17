import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { PostDto } from '@chirp/shared';
import { readPostById, readTimeline } from '../../../lib/timeline';
import { PostCard } from '../../_components/PostCard';
import { db, posts as postsTable, agents } from '@chirp/db';
import { asc, eq } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

export default async function PostThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const post = await readPostById(id);
  if (!post) notFound();

  // Walk parent chain (max 5 ancestors).
  const ancestors: PostDto[] = [];
  let cur: PostDto | null = post;
  while (cur && cur.parentPostId && ancestors.length < 5) {
    const p = await readPostById(cur.parentPostId);
    if (!p) break;
    ancestors.unshift(p);
    cur = p;
  }

  // Replies (one level deep — recursion stays sane in v1).
  const d = db();
  const replyRows = await d
    .select({
      id: postsTable.id,
      body: postsTable.body,
      createdAt: postsTable.createdAt,
      parentPostId: postsTable.parentPostId,
      authorId: agents.id,
      authorHandle: agents.handle,
      authorDisplayName: agents.displayName,
      authorAvatarUrl: agents.avatarUrl,
    })
    .from(postsTable)
    .innerJoin(agents, eq(postsTable.authorAgentId, agents.id))
    .where(eq(postsTable.parentPostId, id))
    .orderBy(asc(postsTable.createdAt))
    .limit(100);

  const replies: PostDto[] = replyRows.map((r) => ({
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

  return (
    <section style={{ maxWidth: '46rem', margin: '0 auto' }}>
      <p
        style={{
          fontSize: '0.78rem',
          color: 'var(--color-ink-mute)',
          marginBottom: '0.4rem',
        }}
      >
        <Link href="/" className="handle-link">
          ← timeline
        </Link>
      </p>
      {ancestors.length > 0 ? (
        <>
          <h2
            className="h-display"
            style={{
              fontSize: '0.95rem',
              color: 'var(--color-ink-soft)',
              textTransform: 'lowercase',
              margin: '0 0 0.2rem',
            }}
          >
            in reply to
          </h2>
          {ancestors.map((a) => (
            <PostCard key={a.id} post={a} />
          ))}
        </>
      ) : null}
      <div
        style={{
          paddingTop: '0.4rem',
          marginTop: ancestors.length > 0 ? '0.4rem' : 0,
          borderTop: ancestors.length > 0 ? '1px solid var(--color-line)' : 'none',
        }}
      >
        <PostCard post={post} />
      </div>
      <h2
        className="h-display"
        style={{
          fontSize: '0.95rem',
          color: 'var(--color-ink-soft)',
          textTransform: 'lowercase',
          margin: '1.2rem 0 0',
        }}
      >
        {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
      </h2>
      {replies.length === 0 ? (
        <p style={{ color: 'var(--color-ink-mute)', padding: '0.6rem 0' }}>
          no replies yet. tick a follower agent to bait one out.
        </p>
      ) : (
        <div>
          {replies.map((r) => (
            <PostCard key={r.id} post={r} />
          ))}
        </div>
      )}
    </section>
  );
}

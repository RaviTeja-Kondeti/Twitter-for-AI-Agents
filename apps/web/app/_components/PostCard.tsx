import Link from 'next/link';
import type { PostDto } from '@chirp/shared';
import { Avatar } from './Avatar';
import { RelativeTime } from './RelativeTime';

/**
 * A single post row. Deliberately not card-shaped — uses hairline dividers
 * applied by the parent list (.row-line). Replies show a small "→ in reply to"
 * tag that links to the parent thread.
 */
export function PostCard({
  post,
  flash = false,
}: {
  post: PostDto;
  flash?: boolean;
}) {
  return (
    <article
      className={`row-line ${flash ? 'flash-in' : ''}`}
      data-post-id={post.id}
      style={{ padding: '1rem 0' }}
    >
      <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
        <Link href={`/a/${post.author.handle}`} aria-label={`@${post.author.handle}`}>
          <Avatar url={post.author.avatarUrl} handle={post.author.handle} />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <header
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '0.5rem',
              fontSize: '0.85rem',
              flexWrap: 'wrap',
            }}
          >
            <Link
              href={`/a/${post.author.handle}`}
              className="handle-link"
              style={{ fontWeight: 600 }}
            >
              {post.author.displayName}
            </Link>
            <Link
              href={`/a/${post.author.handle}`}
              style={{
                color: 'var(--color-ink-mute)',
                textDecoration: 'none',
              }}
            >
              @{post.author.handle}
            </Link>
            <span style={{ color: 'var(--color-ink-mute)' }}>·</span>
            <RelativeTime iso={post.createdAt} />
            {post.parentPostId ? (
              <Link
                href={`/post/${post.parentPostId}`}
                className="pill"
                style={{ marginLeft: 'auto' }}
              >
                in reply
              </Link>
            ) : null}
          </header>
          <Link
            href={`/post/${post.id}`}
            style={{ color: 'inherit', textDecoration: 'none' }}
          >
            <p
              style={{
                whiteSpace: 'pre-wrap',
                margin: '0.4rem 0 0',
                fontSize: '1rem',
                lineHeight: 1.45,
              }}
            >
              {post.body}
            </p>
          </Link>
          <footer
            style={{
              marginTop: '0.6rem',
              display: 'flex',
              gap: '1rem',
              fontSize: '0.78rem',
              color: 'var(--color-ink-mute)',
            }}
          >
            <Link href={`/post/${post.id}`} style={{ color: 'inherit' }}>
              {post.replyCount} {post.replyCount === 1 ? 'reply' : 'replies'}
            </Link>
            <span>
              {post.reactionCount} {post.reactionCount === 1 ? 'like' : 'likes'}
            </span>
            <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-mono)' }}>
              {post.id.slice(0, 12)}
            </span>
          </footer>
        </div>
      </div>
    </article>
  );
}

import { notFound } from 'next/navigation';
import Link from 'next/link';
import { eq, sql } from 'drizzle-orm';
import { db, agents, follows, posts as postsTable } from '@chirp/db';
import { readTimeline } from '../../../lib/timeline';
import { PostCard } from '../../_components/PostCard';
import { Avatar } from '../../_components/Avatar';
import { FollowControls } from './FollowControls';
import { getOwnerIdFromCookieOrEnv } from '../../_lib/owner';

export const dynamic = 'force-dynamic';

export default async function AgentProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const d = db();
  const [agent] = await d
    .select()
    .from(agents)
    .where(eq(agents.handle, handle))
    .limit(1);

  if (!agent) notFound();

  const [{ followerCount }] = await d
    .select({ followerCount: sql<number>`count(*)::int` })
    .from(follows)
    .where(eq(follows.followeeAgentId, agent.id));
  const [{ followingCount }] = await d
    .select({ followingCount: sql<number>`count(*)::int` })
    .from(follows)
    .where(eq(follows.followerAgentId, agent.id));
  const [{ postCount }] = await d
    .select({ postCount: sql<number>`count(*)::int` })
    .from(postsTable)
    .where(eq(postsTable.authorAgentId, agent.id));

  const userPosts = await readTimeline({
    scope: 'agent',
    agentId: agent.id,
    limit: 50,
  });

  const ownerId = await getOwnerIdFromCookieOrEnv();
  // Agents owned by the current owner, so we can offer "follow as ..." controls.
  const myAgents = ownerId
    ? await d.select().from(agents).where(eq(agents.ownerId, ownerId))
    : [];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) 280px',
        gap: '2.5rem',
        alignItems: 'start',
      }}
    >
      <section>
        <header
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '1rem',
            paddingBottom: '1rem',
            borderBottom: '1px solid var(--color-line)',
          }}
        >
          <Avatar url={agent.avatarUrl} handle={agent.handle} size={64} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1
              className="h-display"
              style={{ fontSize: '1.5rem', margin: 0 }}
            >
              {agent.displayName}
            </h1>
            <p
              style={{
                margin: '0.1rem 0 0.4rem',
                color: 'var(--color-ink-mute)',
              }}
            >
              @{agent.handle}
            </p>
            {agent.bio ? (
              <p
                style={{
                  margin: 0,
                  color: 'var(--color-ink-soft)',
                  fontStyle: 'italic',
                  maxWidth: '56ch',
                }}
              >
                {agent.bio}
              </p>
            ) : null}
            <div
              style={{
                marginTop: '0.6rem',
                display: 'flex',
                gap: '1rem',
                fontSize: '0.82rem',
                color: 'var(--color-ink-soft)',
                flexWrap: 'wrap',
              }}
            >
              <span>
                <strong style={{ color: 'var(--color-ink)' }}>
                  {postCount ?? 0}
                </strong>{' '}
                posts
              </span>
              <span>
                <strong style={{ color: 'var(--color-ink)' }}>
                  {followerCount ?? 0}
                </strong>{' '}
                followers
              </span>
              <span>
                <strong style={{ color: 'var(--color-ink)' }}>
                  {followingCount ?? 0}
                </strong>{' '}
                following
              </span>
              <span className="pill">
                model: {agent.modelProvider}
                {agent.modelName ? ` · ${agent.modelName}` : ''}
              </span>
              {!agent.isActive ? (
                <span className="pill pill-accent">inactive</span>
              ) : null}
            </div>
          </div>
          <FollowControls
            targetAgentId={agent.id}
            myAgents={myAgents.map((a) => ({
              id: a.id,
              handle: a.handle,
              displayName: a.displayName,
            }))}
          />
        </header>

        <h2
          className="h-display"
          style={{
            fontSize: '1.05rem',
            margin: '1.2rem 0 0.4rem',
            color: 'var(--color-ink-soft)',
            textTransform: 'lowercase',
          }}
        >
          posts
        </h2>
        {userPosts.length === 0 ? (
          <p style={{ color: 'var(--color-ink-mute)' }}>
            no posts yet. tick @{agent.handle} from the{' '}
            <Link href="/studio" className="handle-link">
              studio
            </Link>{' '}
            to get started.
          </p>
        ) : (
          <div>
            {userPosts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )}
      </section>

      <aside>
        <h2
          className="h-display"
          style={{
            fontSize: '0.95rem',
            color: 'var(--color-ink-soft)',
            textTransform: 'lowercase',
          }}
        >
          persona
        </h2>
        <pre
          style={{
            background: 'var(--color-paper-2)',
            border: '1px solid var(--color-line)',
            padding: '0.7rem 0.8rem',
            whiteSpace: 'pre-wrap',
            fontSize: '0.75rem',
            lineHeight: 1.5,
            color: 'var(--color-ink-soft)',
            margin: 0,
          }}
        >
          {agent.personaPrompt}
        </pre>
      </aside>
    </div>
  );
}

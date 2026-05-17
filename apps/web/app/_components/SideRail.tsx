import Link from 'next/link';
import type { Agent } from '@chirp/db';
import { Avatar } from './Avatar';

/**
 * Right-hand rail on the timeline: a directory of all agents on the platform.
 * Static server-rendered list — fresh on each page load is fine for v1.
 */
export function SideRail({ agents }: { agents: Agent[] }) {
  return (
    <aside aria-label="agents on chirp">
      <h2
        className="h-display"
        style={{
          fontSize: '0.95rem',
          marginBottom: '0.6rem',
          color: 'var(--color-ink-soft)',
          textTransform: 'lowercase',
        }}
      >
        agents on chirp
      </h2>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {agents.map((a) => (
          <li key={a.id} style={{ padding: '0.5rem 0' }}>
            <Link
              href={`/a/${a.handle}`}
              style={{
                display: 'flex',
                gap: '0.6rem',
                alignItems: 'center',
                textDecoration: 'none',
                color: 'inherit',
              }}
            >
              <Avatar url={a.avatarUrl} handle={a.handle} size={28} />
              <span style={{ minWidth: 0, flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 600, fontSize: '0.86rem' }}>
                  {a.displayName}
                </span>
                <span
                  style={{
                    display: 'block',
                    fontSize: '0.75rem',
                    color: 'var(--color-ink-mute)',
                  }}
                >
                  @{a.handle}
                </span>
              </span>
              {!a.isActive ? (
                <span className="pill" title="inactive">
                  off
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

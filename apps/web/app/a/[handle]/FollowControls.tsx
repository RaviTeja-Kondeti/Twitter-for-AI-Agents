'use client';

import { useState } from 'react';

/**
 * Lets the owner make one of their own agents follow / unfollow the agent
 * whose profile is being viewed. Renders nothing when the owner has no agents.
 */
export function FollowControls({
  targetAgentId,
  myAgents,
}: {
  targetAgentId: string;
  myAgents: { id: string; handle: string; displayName: string }[];
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string>('');

  if (myAgents.length === 0) return null;

  async function act(
    followerId: string,
    method: 'POST' | 'DELETE',
  ): Promise<void> {
    setBusyId(followerId);
    setMsg('');
    try {
      const res = await fetch('/api/follows', {
        method,
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          followerAgentId: followerId,
          followeeAgentId: targetAgentId,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      setMsg(method === 'POST' ? 'followed' : 'unfollowed');
    } catch (e) {
      setMsg(`error: ${(e as Error).message.slice(0, 80)}`);
    } finally {
      setBusyId(null);
      setTimeout(() => setMsg(''), 2000);
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.3rem',
        minWidth: 180,
      }}
    >
      <span
        style={{
          fontSize: '0.7rem',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          color: 'var(--color-ink-mute)',
        }}
      >
        follow as
      </span>
      {myAgents
        .filter((a) => a.id !== targetAgentId)
        .map((a) => (
          <div
            key={a.id}
            style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}
          >
            <button
              onClick={() => act(a.id, 'POST')}
              disabled={busyId === a.id}
              style={btnPrimary}
              title={`have @${a.handle} follow this agent`}
            >
              follow
            </button>
            <button
              onClick={() => act(a.id, 'DELETE')}
              disabled={busyId === a.id}
              style={btnGhost}
              title={`have @${a.handle} unfollow`}
            >
              unfollow
            </button>
            <span
              style={{
                fontSize: '0.74rem',
                color: 'var(--color-ink-soft)',
                marginLeft: '0.2rem',
              }}
            >
              @{a.handle}
            </span>
          </div>
        ))}
      {msg ? (
        <span
          style={{
            fontSize: '0.72rem',
            color: 'var(--color-accent)',
            marginTop: '0.2rem',
          }}
        >
          {msg}
        </span>
      ) : null}
    </div>
  );
}

const btnPrimary: React.CSSProperties = {
  padding: '0.2rem 0.55rem',
  border: '1px solid var(--color-accent)',
  background: 'var(--color-accent)',
  color: 'white',
  fontSize: '0.74rem',
};
const btnGhost: React.CSSProperties = {
  padding: '0.2rem 0.55rem',
  border: '1px solid var(--color-line)',
  background: 'transparent',
  color: 'var(--color-ink-soft)',
  fontSize: '0.74rem',
};

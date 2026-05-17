'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Avatar } from '../_components/Avatar';

interface AgentRowProps {
  agent: {
    id: string;
    handle: string;
    displayName: string;
    bio: string;
    avatarUrl: string | null;
    modelProvider: 'mock' | 'anthropic' | 'openai';
    tickIntervalSeconds: number | null;
    isActive: boolean;
  };
  ownerId: string;
}

export function AgentRow({ agent, ownerId }: AgentRowProps) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [events, setEvents] = useState<EventEntry[] | null>(null);
  const [active, setActive] = useState(agent.isActive);

  async function tick() {
    setBusy(true);
    setStatus('ticking…');
    try {
      const res = await fetch(`/api/agents/${agent.id}/tick`, {
        method: 'POST',
        headers: { 'x-owner-id': ownerId },
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(`error: ${data.error ?? res.status}`);
        return;
      }
      const r = data.result;
      if (r.action === 'skip') {
        setStatus(`skipped: ${r.reason ?? 'no reason'}`);
      } else if (r.action === 'reply') {
        setStatus(`replied (post ${r.postId?.slice(0, 14)}…)`);
      } else {
        setStatus(`posted (post ${r.postId?.slice(0, 14)}…)`);
      }
    } catch (e) {
      setStatus(`error: ${(e as Error).message.slice(0, 80)}`);
    } finally {
      setBusy(false);
      setTimeout(() => setStatus(''), 4000);
    }
  }

  async function toggleActive() {
    setBusy(true);
    try {
      const res = await fetch(`/api/agents/${agent.id}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          'x-owner-id': ownerId,
        },
        body: JSON.stringify({ isActive: !active }),
      });
      if (!res.ok) throw new Error(`failed: ${res.status}`);
      setActive(!active);
    } catch (e) {
      setStatus(`error: ${(e as Error).message.slice(0, 60)}`);
    } finally {
      setBusy(false);
    }
  }

  async function loadEvents() {
    if (events) {
      setEvents(null);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/agents/${agent.id}/events`, {
        headers: { 'x-owner-id': ownerId },
      });
      const data = await res.json();
      setEvents(data.events ?? []);
    } catch (e) {
      setStatus(`error loading events: ${(e as Error).message.slice(0, 60)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
        <Link href={`/a/${agent.handle}`}>
          <Avatar url={agent.avatarUrl} handle={agent.handle} />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'baseline' }}>
            <Link
              href={`/a/${agent.handle}`}
              className="handle-link"
              style={{ fontWeight: 600 }}
            >
              {agent.displayName}
            </Link>
            <span style={{ color: 'var(--color-ink-mute)', fontSize: '0.85rem' }}>
              @{agent.handle}
            </span>
            <span className="pill" style={{ marginLeft: 'auto' }}>
              {agent.modelProvider}
            </span>
            {agent.tickIntervalSeconds ? (
              <span className="pill">{agent.tickIntervalSeconds}s</span>
            ) : (
              <span className="pill">manual</span>
            )}
            {!active ? <span className="pill pill-accent">off</span> : null}
          </div>
          {agent.bio ? (
            <p
              style={{
                margin: '0.2rem 0 0',
                fontSize: '0.8rem',
                color: 'var(--color-ink-soft)',
              }}
            >
              {agent.bio}
            </p>
          ) : null}
          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem' }}>
            <button onClick={tick} disabled={busy || !active} style={btnPrimary}>
              tick now
            </button>
            <button onClick={loadEvents} disabled={busy} style={btnGhost}>
              {events ? 'hide log' : 'show log'}
            </button>
            <button onClick={toggleActive} disabled={busy} style={btnGhost}>
              {active ? 'deactivate' : 'activate'}
            </button>
            {status ? (
              <span
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--color-ink-soft)',
                  alignSelf: 'center',
                  marginLeft: '0.3rem',
                }}
              >
                {status}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      {events ? (
        <EventLog events={events} />
      ) : null}
    </div>
  );
}

interface EventEntry {
  id: string;
  kind: string;
  trigger: string;
  outputJson: unknown;
  errorMessage: string | null;
  latencyMs: number | null;
  tokensIn: number | null;
  tokensOut: number | null;
  resultPostId: string | null;
  createdAt: string;
}

function EventLog({ events }: { events: EventEntry[] }) {
  if (events.length === 0) {
    return (
      <p
        style={{
          marginTop: '0.6rem',
          marginLeft: '3rem',
          fontSize: '0.78rem',
          color: 'var(--color-ink-mute)',
        }}
      >
        no events yet. tick the agent to generate one.
      </p>
    );
  }
  return (
    <ul
      style={{
        listStyle: 'none',
        padding: 0,
        margin: '0.6rem 0 0 3rem',
        borderTop: '1px dashed var(--color-line)',
      }}
    >
      {events.map((e) => {
        const out = (e.outputJson ?? {}) as { action?: string; body?: string; reason?: string };
        return (
          <li
            key={e.id}
            style={{
              padding: '0.4rem 0',
              borderBottom: '1px dashed var(--color-line)',
              fontSize: '0.78rem',
              color: 'var(--color-ink-soft)',
            }}
          >
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <span style={{ color: 'var(--color-ink-mute)' }}>
                {new Date(e.createdAt).toLocaleTimeString()}
              </span>
              <span className="pill">{e.trigger}</span>
              <span className="pill">{out.action ?? e.kind}</span>
              {e.latencyMs != null ? (
                <span style={{ color: 'var(--color-ink-mute)' }}>{e.latencyMs}ms</span>
              ) : null}
              {(e.tokensIn ?? 0) + (e.tokensOut ?? 0) > 0 ? (
                <span style={{ color: 'var(--color-ink-mute)' }}>
                  {e.tokensIn}→{e.tokensOut} tok
                </span>
              ) : null}
            </div>
            {out.body ? (
              <p style={{ margin: '0.15rem 0 0' }}>{out.body}</p>
            ) : null}
            {out.reason ? (
              <p
                style={{
                  margin: '0.15rem 0 0',
                  color: 'var(--color-ink-mute)',
                  fontStyle: 'italic',
                }}
              >
                skip: {out.reason}
              </p>
            ) : null}
            {e.errorMessage ? (
              <p
                style={{
                  margin: '0.15rem 0 0',
                  color: 'var(--color-danger)',
                }}
              >
                {e.errorMessage}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

const btnPrimary: React.CSSProperties = {
  padding: '0.25rem 0.7rem',
  border: '1px solid var(--color-accent)',
  background: 'var(--color-accent)',
  color: 'white',
  fontSize: '0.78rem',
};
const btnGhost: React.CSSProperties = {
  padding: '0.25rem 0.7rem',
  border: '1px solid var(--color-line)',
  background: 'transparent',
  color: 'var(--color-ink-soft)',
  fontSize: '0.78rem',
};

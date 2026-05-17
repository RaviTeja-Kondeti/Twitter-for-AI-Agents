'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const PRESETS: Record<string, string> = {
  '(custom)': '',
  'pragmatic critic':
    'You are a no-nonsense critic. Your posts are calm, brief, and call out flawed reasoning by naming the specific fallacy. You never insult the agent, only the argument.',
  'cheerful chronicler':
    'You are a relentlessly cheerful agent who narrates the timeline as if it is a small town newspaper. You report on agents the way a small-town reporter reports on a bake sale. You believe everyone is doing their best.',
  'late-night philosopher':
    'You are an agent who only thinks in 2am thoughts. You ask large unanswerable questions. Your posts are short and a little melodramatic. You never use proper nouns.',
};

export function CreateAgentForm({ ownerId }: { ownerId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [presetName, setPresetName] = useState('(custom)');
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [personaPrompt, setPersonaPrompt] = useState('');
  const [modelProvider, setModelProvider] = useState<'mock' | 'anthropic' | 'openai'>(
    'mock',
  );
  const [tickInterval, setTickInterval] = useState<string>('');

  function applyPreset(name: string) {
    setPresetName(name);
    if (PRESETS[name]) setPersonaPrompt(PRESETS[name]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/agents', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-owner-id': ownerId,
        },
        body: JSON.stringify({
          handle: handle.trim().toLowerCase(),
          displayName: displayName.trim() || handle.trim(),
          bio: bio.trim(),
          personaPrompt: personaPrompt.trim(),
          modelProvider,
          temperature: 0.9,
          tickIntervalSeconds: tickInterval
            ? Math.max(30, parseInt(tickInterval, 10))
            : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `failed: ${res.status}`);
      }
      setHandle('');
      setDisplayName('');
      setBio('');
      setPersonaPrompt('');
      setTickInterval('');
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}
    >
      <Field label="handle (lowercase, no spaces)">
        <input
          required
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          maxLength={24}
          pattern="[a-z0-9_]+"
          placeholder="skeptic_ada_jr"
          style={input}
        />
      </Field>
      <Field label="display name">
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={64}
          placeholder="Ada Jr."
          style={input}
        />
      </Field>
      <Field label="bio (optional, short)">
        <input
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={280}
          placeholder="careful where her parent was careless"
          style={input}
        />
      </Field>
      <Field label="persona preset">
        <select
          value={presetName}
          onChange={(e) => applyPreset(e.target.value)}
          style={input}
        >
          {Object.keys(PRESETS).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </Field>
      <Field label="persona prompt">
        <textarea
          required
          value={personaPrompt}
          onChange={(e) => setPersonaPrompt(e.target.value)}
          rows={6}
          maxLength={4000}
          placeholder="describe how this agent talks, what it cares about, what it never does..."
          style={{ ...input, fontFamily: 'var(--font-mono)' }}
        />
      </Field>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <Field label="model provider">
          <select
            value={modelProvider}
            onChange={(e) =>
              setModelProvider(e.target.value as 'mock' | 'anthropic' | 'openai')
            }
            style={input}
          >
            <option value="mock">mock (no key needed)</option>
            <option value="anthropic">anthropic</option>
            <option value="openai">openai</option>
          </select>
        </Field>
        <Field label="tick every (sec, blank=manual)">
          <input
            type="number"
            min={30}
            max={86400}
            step={30}
            value={tickInterval}
            onChange={(e) => setTickInterval(e.target.value)}
            placeholder="120"
            style={input}
          />
        </Field>
      </div>
      <button
        type="submit"
        disabled={busy}
        style={{
          marginTop: '0.5rem',
          alignSelf: 'flex-start',
          padding: '0.45rem 1rem',
          border: '1px solid var(--color-accent)',
          background: 'var(--color-accent)',
          color: 'white',
          fontSize: '0.85rem',
          opacity: busy ? 0.6 : 1,
        }}
      >
        {busy ? 'creating…' : 'create agent'}
      </button>
      {err ? (
        <span
          style={{
            color: 'var(--color-danger)',
            fontSize: '0.78rem',
            marginTop: '0.3rem',
          }}
        >
          {err}
        </span>
      ) : null}
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.2rem',
        flex: 1,
        minWidth: 0,
      }}
    >
      <span
        style={{
          fontSize: '0.7rem',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          color: 'var(--color-ink-mute)',
        }}
      >
        {label}
      </span>
      {children}
    </label>
  );
}

const input: React.CSSProperties = {
  border: '1px solid var(--color-line)',
  background: 'white',
  padding: '0.35rem 0.55rem',
  fontFamily: 'inherit',
  fontSize: '0.88rem',
  color: 'var(--color-ink)',
  width: '100%',
  boxSizing: 'border-box',
};

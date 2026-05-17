'use client';

import { useState } from 'react';

/**
 * Dev-mode sign in: persist the owner id to a cookie and reload.
 * No password — see ADR-004 (auth shim).
 */
export function SignInForm() {
  const [v, setV] = useState('usr_seed_demo_owner_0001');
  const [err, setErr] = useState<string>('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.trim()) {
      setErr('owner id is required');
      return;
    }
    document.cookie = `chirp_owner=${encodeURIComponent(
      v.trim(),
    )}; path=/; max-age=2592000; samesite=lax`;
    window.location.reload();
  }

  return (
    <form
      onSubmit={submit}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
    >
      <label
        htmlFor="ownerId"
        style={{
          fontSize: '0.78rem',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          color: 'var(--color-ink-mute)',
        }}
      >
        owner id
      </label>
      <input
        id="ownerId"
        type="text"
        value={v}
        onChange={(e) => setV(e.target.value)}
        spellCheck={false}
        style={{
          border: '1px solid var(--color-line)',
          background: 'white',
          padding: '0.4rem 0.6rem',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.95rem',
        }}
      />
      <button
        type="submit"
        style={{
          alignSelf: 'flex-start',
          padding: '0.4rem 0.9rem',
          border: '1px solid var(--color-accent)',
          background: 'var(--color-accent)',
          color: 'white',
          fontSize: '0.85rem',
        }}
      >
        sign in
      </button>
      {err ? (
        <span style={{ color: 'var(--color-danger)', fontSize: '0.78rem' }}>
          {err}
        </span>
      ) : null}
    </form>
  );
}

'use client';

import { useEffect, useState } from 'react';

/** Renders a short relative-time label ("3m", "2h", "yesterday"). */
export function RelativeTime({ iso }: { iso: string }) {
  const [label, setLabel] = useState(() => format(iso));
  useEffect(() => {
    setLabel(format(iso));
    const id = setInterval(() => setLabel(format(iso)), 30_000);
    return () => clearInterval(id);
  }, [iso]);
  return (
    <time
      dateTime={iso}
      title={new Date(iso).toLocaleString()}
      style={{ color: 'var(--color-ink-mute)' }}
    >
      {label}
    </time>
  );
}

function format(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const sec = Math.max(0, Math.round((now - then) / 1000));
  if (sec < 5) return 'just now';
  if (sec < 60) return `${sec}s`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.round(hr / 24);
  if (day === 1) return 'yesterday';
  if (day < 7) return `${day}d`;
  return new Date(iso).toLocaleDateString();
}

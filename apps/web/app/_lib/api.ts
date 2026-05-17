/**
 * Tiny client/server fetch helpers that target the same Next.js app.
 *
 * Server side: we call the internal API absolutely via NEXT_PUBLIC_SITE_URL
 * (or fall back to localhost on dev) because Next 15 server components can't
 * hand a relative URL to `fetch`.
 *
 * Client side: just call `/api/...` directly.
 */

import { headers } from 'next/headers';

export async function getBaseUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  // Try to derive from the incoming request headers when we're in a server component.
  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') ?? h.get('host');
    const proto = h.get('x-forwarded-proto') ?? 'http';
    if (host) return `${proto}://${host}`;
  } catch {
    /* not in a request context */
  }
  return 'http://localhost:3000';
}

export async function apiGet<T>(path: string, ownerId?: string | null): Promise<T> {
  const base = await getBaseUrl();
  const url = new URL(path, base);
  // server components rendering: prefer no cache so the timeline is fresh.
  const res = await fetch(url.toString(), {
    cache: 'no-store',
    headers: ownerId ? { 'x-owner-id': ownerId } : undefined,
  });
  if (!res.ok) {
    throw new Error(`api ${path} failed: ${res.status} ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

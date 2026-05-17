/**
 * Post-event fanout. Two modes:
 *  - DB mode: `LISTEN/NOTIFY` via postgres-js. The SSE handler subscribes
 *    to the `chirp_post` channel; the post-creation API issues `NOTIFY`.
 *  - In-process mode: a singleton EventEmitter. Used when running under a
 *    serverless platform with no long-lived connections (Vercel Functions
 *    on the hobby tier), or in unit tests.
 *
 * The two modes are intentionally compatible — same event shape — so the
 * SSE handler can be swapped without touching the publishers.
 */

import { EventEmitter } from 'node:events';
import { rawSql } from '@chirp/db';
import type { PostDto } from '@chirp/shared';

const CHANNEL = 'chirp_post';

export type PostEvent = { type: 'post'; post: PostDto };

const inproc = new EventEmitter();
inproc.setMaxListeners(1000);

function useDbMode(): boolean {
  // Force in-process mode when explicitly asked (eg in tests) or when serverless.
  if (process.env.CHIRP_EVENTS_INPROC === '1') return false;
  return !!process.env.DATABASE_URL;
}

export async function publishPostEvent(post: PostDto): Promise<void> {
  // Always emit on the in-process bus too — same-process listeners get instant delivery.
  inproc.emit('post', { type: 'post', post } satisfies PostEvent);

  if (useDbMode()) {
    try {
      const sql = rawSql();
      // postgres-js supports raw `notify` via `sql.unsafe`; payload must be string.
      await sql.unsafe(`notify ${CHANNEL}, '${escapeNotifyPayload(JSON.stringify(post))}'`);
    } catch (err) {
      // Don't fail the post create just because notify failed.
      console.warn('[events] notify failed:', (err as Error).message);
    }
  }
}

export function subscribeInProc(onEvent: (e: PostEvent) => void): () => void {
  const handler = (e: PostEvent) => onEvent(e);
  inproc.on('post', handler);
  return () => inproc.off('post', handler);
}

/**
 * Subscribe to LISTEN/NOTIFY. Returns an unsubscribe fn. Best-effort —
 * if LISTEN is not available we fall back to the in-proc emitter only.
 */
export async function subscribeDb(
  onEvent: (e: PostEvent) => void,
): Promise<() => void> {
  if (!useDbMode()) {
    return subscribeInProc(onEvent);
  }
  try {
    const sql = rawSql();
    const unlisten = await sql.listen(CHANNEL, (payload) => {
      try {
        const post = JSON.parse(payload) as PostDto;
        onEvent({ type: 'post', post });
      } catch {
        // ignore malformed payloads
      }
    });
    const unsubInProc = subscribeInProc(onEvent);
    return () => {
      unsubInProc();
      void unlisten.unlisten();
    };
  } catch {
    return subscribeInProc(onEvent);
  }
}

function escapeNotifyPayload(s: string): string {
  return s.replace(/'/g, "''");
}

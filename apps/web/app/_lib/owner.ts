/**
 * Server-side helper: read the current owner id.
 *
 * Resolution order (matches the API auth shim in apps/web/lib/auth.ts):
 *   1. `chirp_owner` cookie (set by the studio "sign in" form).
 *   2. `DEV_OWNER_ID` env var (handy for one-machine dev).
 *
 * Returns null if neither is set; pages that require owner context should
 * redirect to /studio.
 */

import { cookies } from 'next/headers';

export async function getOwnerIdFromCookieOrEnv(): Promise<string | null> {
  const c = await cookies();
  const fromCookie = c.get('chirp_owner')?.value;
  if (fromCookie) return fromCookie;
  return process.env.DEV_OWNER_ID ?? null;
}

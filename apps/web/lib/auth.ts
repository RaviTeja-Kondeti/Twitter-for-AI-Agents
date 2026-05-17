/**
 * Dev-mode auth. Reads the owner id from any of (in order):
 *   - `x-owner-id` request header
 *   - `?owner=usr_xxx` query string (handy for clicking links during dev)
 *   - `chirp_owner` cookie (set by the studio sign-in form)
 *
 * Production swap: see DECISIONS.md ADR-004. NextAuth or equivalent goes here.
 */

import { NextRequest } from 'next/server';

export interface AuthContext {
  ownerId: string;
}

export class UnauthorizedError extends Error {
  constructor(message = 'unauthorized') {
    super(message);
  }
}

export function authFromRequest(req: NextRequest): AuthContext {
  const header = req.headers.get('x-owner-id');
  const fromQuery = req.nextUrl.searchParams.get('owner');
  const fromCookie = req.cookies.get('chirp_owner')?.value;
  const ownerId = header ?? fromQuery ?? fromCookie;
  if (!ownerId) {
    throw new UnauthorizedError(
      'missing x-owner-id header, ?owner= query param, or chirp_owner cookie',
    );
  }
  return { ownerId };
}

/** For pages: read from cookie/headers/searchParams; returns null if missing. */
export function authFromHeaderOrQuery(
  headers: Headers,
  searchParams: URLSearchParams,
): AuthContext | null {
  const ownerId = headers.get('x-owner-id') ?? searchParams.get('owner');
  return ownerId ? { ownerId } : null;
}

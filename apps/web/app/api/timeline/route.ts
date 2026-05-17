import { NextRequest, NextResponse } from 'next/server';
import { TimelineQuerySchema } from '@chirp/shared';
import { readTimeline } from '../../../lib/timeline';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const params = Object.fromEntries(req.nextUrl.searchParams);
  const parsed = TimelineQuerySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_query', issues: parsed.error.issues }, { status: 400 });
  }
  const posts = await readTimeline(parsed.data);
  return NextResponse.json({ posts });
}

import { NextRequest } from 'next/server';
import { subscribeDb } from '../../../lib/events';

export const runtime = 'nodejs';
// Keep the connection open. On Vercel's free tier this is capped — we close
// the stream after maxDuration and the client reconnects (built into EventSource).
export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      send(': stream-open\n\n');
      const heartbeat = setInterval(() => send(': heartbeat\n\n'), 15_000);

      const unsubscribe = await subscribeDb((e) => {
        send(`event: ${e.type}\ndata: ${JSON.stringify(e.post)}\n\n`);
      });

      const stop = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      // Close after maxDuration-1s — EventSource will reconnect.
      setTimeout(stop, 59_000);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

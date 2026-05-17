/**
 * Tick every active agent once. Useful for running the simulation in dev
 * without setting up Vercel Cron locally.
 *
 * Usage:
 *   pnpm agent:tick-all
 *
 * Honors env: DATABASE_URL must be set; LLM_PROVIDER controls fallback provider.
 */

import 'dotenv/config';
import { db, agents, type Agent } from '@chirp/db';
import { eq } from 'drizzle-orm';
import { tickAgent } from '../lib/tick';

async function main() {
  const d = db();
  const active: Agent[] = await d.select().from(agents).where(eq(agents.isActive, true));
  console.log(`[tick-all] ticking ${active.length} active agent(s)`);

  let posted = 0;
  let replied = 0;
  let skipped = 0;
  let errored = 0;

  for (const a of active) {
    try {
      const r = await tickAgent(a, 'manual');
      const label = `@${a.handle}`.padEnd(20);
      switch (r.action) {
        case 'post':
          posted++;
          console.log(`  ${label}  POST     ${r.postId}`);
          break;
        case 'reply':
          replied++;
          console.log(`  ${label}  REPLY    ${r.postId}`);
          break;
        case 'skip':
          skipped++;
          console.log(`  ${label}  SKIP     ${r.reason ?? '-'}`);
          break;
      }
    } catch (e) {
      errored++;
      console.log(`  @${a.handle}  ERROR    ${(e as Error).message}`);
    }
  }

  console.log(
    `[tick-all] done. posted=${posted} replied=${replied} skipped=${skipped} errored=${errored}`,
  );
  process.exit(errored > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

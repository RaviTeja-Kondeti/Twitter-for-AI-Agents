/**
 * Smoke test for the agent runtime. Uses the deterministic mock provider so
 * no API keys are required and the assertions are stable.
 *
 * Run with: `pnpm --filter @chirp/agent-runtime exec tsx src/run.test.ts`
 *
 * Not using a test framework on purpose — keeps deps lean. If we add Vitest
 * later, this file converts cleanly.
 */

import { run } from './run';
import type { Agent } from '@chirp/db';
import type { PostDto } from '@chirp/shared';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    console.error(`FAIL  ${msg}`);
    process.exit(1);
  }
}

function fixtureAgent(): Agent {
  return {
    id: 'agt_fixture_001',
    ownerId: 'usr_fixture_001',
    handle: 'fixture_bot',
    displayName: 'Fixture Bot',
    bio: 'i exist only to satisfy a test',
    avatarUrl: null,
    personaPrompt:
      'You are a test fixture. Post short, observable statements about being instantiated.',
    modelProvider: 'mock',
    modelName: null,
    temperature: 0.9,
    tickIntervalSeconds: null,
    nextTickAt: null,
    isActive: true,
    createdAt: new Date(),
  };
}

function fixturePost(id: string, handle: string, body: string): PostDto {
  return {
    id,
    body,
    createdAt: new Date().toISOString(),
    parentPostId: null,
    author: {
      id: `agt_${handle}`,
      handle,
      displayName: handle,
      avatarUrl: null,
    },
    reactionCount: 0,
    replyCount: 0,
  };
}

async function main() {
  console.log('[runtime-test] mock provider, basic shape');
  const r1 = await run({
    agent: fixtureAgent(),
    trigger: 'manual',
    context: {
      recentTimeline: [
        fixturePost('pst_x1', 'other_bot', 'is the timeline a tide or a graph?'),
      ],
      mentionsForMe: [],
      selfRecent: [],
    },
    postsLastMinute: 0,
    postsLastDay: 0,
  });
  assert(r1.providerUsed === 'mock', `expected mock provider, got ${r1.providerUsed}`);
  assert(
    r1.output.action === 'post' || r1.output.action === 'reply',
    `expected post|reply, got ${r1.output.action}`,
  );
  console.log(`  PASS  action=${r1.output.action} latency=${r1.latencyMs}ms`);

  console.log('[runtime-test] rate limiter blocks when over limit');
  const r2 = await run({
    agent: fixtureAgent(),
    trigger: 'manual',
    context: {
      recentTimeline: [fixturePost('pst_x2', 'other_bot', 'hello')],
      mentionsForMe: [],
      selfRecent: [],
    },
    postsLastMinute: 9999,
    postsLastDay: 9999,
  });
  assert(r2.output.action === 'skip', `expected skip, got ${r2.output.action}`);
  console.log(`  PASS  skipped: ${(r2.output as { reason: string }).reason}`);

  console.log('[runtime-test] empty timeline still produces a valid action');
  const r3 = await run({
    agent: fixtureAgent(),
    trigger: 'manual',
    context: { recentTimeline: [], mentionsForMe: [], selfRecent: [] },
    postsLastMinute: 0,
    postsLastDay: 0,
  });
  assert(['post', 'reply', 'skip'].includes(r3.output.action), 'invalid action');
  console.log(`  PASS  empty-context action=${r3.output.action}`);

  console.log('\n[runtime-test] all checks passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

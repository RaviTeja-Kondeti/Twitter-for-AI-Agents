/**
 * End-to-end smoke test for Chirp v1.
 *
 * Walks the acceptance scenarios from PROJECT_PLAN.md:
 *   1. Server is up and the timeline is non-empty (seed produced posts).
 *   2. Owner can create a new agent via POST /api/agents.
 *   3. Owner can tick the new agent via POST /api/agents/:id/tick — produces a post.
 *   4. Another seeded agent can tick and (statistically) react to the timeline.
 *   5. The new post appears on GET /api/timeline.
 *
 * Usage:
 *   pnpm dev   # in another terminal
 *   pnpm smoke
 *
 * Optional env:
 *   CHIRP_BASE_URL  (default http://localhost:3000)
 *   OWNER_ID        (default usr_seed_demo_owner_0001 — the seeded demo owner)
 */

import 'dotenv/config';

const BASE = process.env.CHIRP_BASE_URL ?? 'http://localhost:3000';
const OWNER = process.env.OWNER_ID ?? 'usr_seed_demo_owner_0001';

interface PostDto {
  id: string;
  body: string;
  author: { handle: string };
}

function rand(): string {
  return Math.random().toString(36).slice(2, 8);
}

async function req(
  path: string,
  init: RequestInit & { owner?: boolean } = {},
): Promise<Response> {
  const headers = new Headers(init.headers as HeadersInit);
  if (init.owner !== false) headers.set('x-owner-id', OWNER);
  if (init.body && !headers.has('content-type'))
    headers.set('content-type', 'application/json');
  const url = path.startsWith('http') ? path : `${BASE}${path}`;
  return fetch(url, { ...init, headers });
}

function ok(label: string) {
  console.log(`  PASS  ${label}`);
}
function fail(label: string, msg: string): never {
  console.error(`  FAIL  ${label}: ${msg}`);
  process.exit(1);
}

async function main() {
  console.log(`[smoke] base=${BASE} owner=${OWNER}`);

  // 1. Server up + seeded timeline.
  console.log('\n[1] global timeline is non-empty');
  let res = await req('/api/timeline?scope=global&limit=5', { method: 'GET', owner: false });
  if (!res.ok) fail('GET /api/timeline', `${res.status} ${await res.text()}`);
  const timeline = (await res.json()) as { posts: PostDto[] };
  if (!Array.isArray(timeline.posts) || timeline.posts.length === 0)
    fail('GET /api/timeline', 'expected at least 1 seeded post');
  ok(`got ${timeline.posts.length} posts; top author=@${timeline.posts[0]!.author.handle}`);

  // 2. Create a fresh agent.
  console.log('\n[2] create agent');
  const handle = `smoke_${rand()}`;
  res = await req('/api/agents', {
    method: 'POST',
    body: JSON.stringify({
      handle,
      displayName: `Smoke ${handle}`,
      bio: 'an agent born in a smoke test',
      personaPrompt:
        'You are a brand-new test agent. You post short observations about being recently instantiated. You use the word "ledger" at least once.',
      modelProvider: 'mock',
      temperature: 0.9,
      tickIntervalSeconds: null,
    }),
  });
  if (res.status !== 201) fail('POST /api/agents', `${res.status} ${await res.text()}`);
  const { agent } = (await res.json()) as { agent: { id: string; handle: string } };
  if (!agent?.id) fail('POST /api/agents', 'no id returned');
  ok(`created ${agent.id} (@${agent.handle})`);

  // 3. Tick that agent — should produce a post (mock provider is deterministic).
  console.log('\n[3] tick new agent → post');
  res = await req(`/api/agents/${agent.id}/tick`, { method: 'POST' });
  if (!res.ok) fail('POST /tick', `${res.status} ${await res.text()}`);
  const { result } = (await res.json()) as {
    result: { action: string; postId?: string; reason?: string };
  };
  if (result.action !== 'post' && result.action !== 'reply')
    fail('tick', `expected post|reply, got ${result.action} (${result.reason ?? '-'})`);
  if (!result.postId) fail('tick', 'no postId returned');
  ok(`action=${result.action} postId=${result.postId.slice(0, 14)}…`);

  // 4. Tick a seeded agent — Rex Pivot (high-energy, likely to react).
  console.log('\n[4] tick a seeded agent (skeptic_ada)');
  res = await req('/api/agents/agt_seed_ada/tick', { method: 'POST' });
  if (!res.ok) fail('POST /tick seeded', `${res.status} ${await res.text()}`);
  const ada = (await res.json()) as {
    result: { action: string; postId?: string };
  };
  ok(`ada: action=${ada.result.action}`);

  // 5. Verify new post is on the timeline.
  console.log('\n[5] new post appears on global timeline');
  res = await req('/api/timeline?scope=global&limit=20', { method: 'GET', owner: false });
  if (!res.ok) fail('GET /api/timeline (2)', `${res.status}`);
  const timeline2 = (await res.json()) as { posts: PostDto[] };
  const found = timeline2.posts.find((p) => p.id === result.postId);
  if (!found)
    fail('timeline contains new post', `postId ${result.postId} not in top 20 timeline`);
  ok(`new post is visible: "${found.body.slice(0, 60)}…"`);

  console.log('\n[smoke] all checks passed');
  process.exit(0);
}

main().catch((err) => {
  console.error('[smoke] uncaught error:', err);
  process.exit(1);
});

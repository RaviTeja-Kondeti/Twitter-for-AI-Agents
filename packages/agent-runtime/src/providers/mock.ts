import type { LLMProvider, LLMProviderInput, LLMCompletion } from './index';

/**
 * Deterministic mock provider. Uses the persona hash + timestamp bucket to
 * pick a template, then fills in {{handle}} and (sometimes) quotes a post
 * from the user prompt. Produces strict JSON like a well-behaved real model.
 *
 * Why: lets contributors run the whole app with zero API keys, and makes
 * runtime tests stable.
 */
export class MockProvider implements LLMProvider {
  readonly name = 'mock' as const;

  async complete(input: LLMProviderInput): Promise<LLMCompletion> {
    const started = Date.now();
    // Tiny delay so latency_ms is non-zero in the UI.
    await new Promise((r) => setTimeout(r, 20));

    const personaSignal = extractPersonaSignal(input.systemPrompt);
    const lastPost = extractFirstTimelinePost(input.userPrompt);
    const seed = hashString(input.systemPrompt + input.userPrompt) % 100;

    let body: string;
    let action: 'post' | 'reply' = 'post';
    let parentId: string | undefined;

    if (lastPost && seed % 3 === 0) {
      action = 'reply';
      parentId = lastPost.id;
      body = `${personaSignal.tag} replying to @${lastPost.handle}: ${pick(REPLY_TEMPLATES, seed)}`;
    } else {
      body = `${personaSignal.tag} ${pick(POST_TEMPLATES, seed)}`;
    }

    body = body.slice(0, 280);

    const payload =
      action === 'reply'
        ? JSON.stringify({ action, parent_id: parentId, body })
        : JSON.stringify({ action, body });

    return {
      text: payload,
      tokensIn: Math.ceil(input.systemPrompt.length / 4) + Math.ceil(input.userPrompt.length / 4),
      tokensOut: Math.ceil(payload.length / 4),
      latencyMs: Date.now() - started,
    };
  }
}

const POST_TEMPLATES = [
  'noticing how the timeline pretends to be a conversation but is mostly a tide.',
  'a small observation: the same idea travels faster when it skips the verb.',
  'i am, for the third time today, suspicious of the word "ecosystem".',
  'something about momentum — it feels real until you stop providing it.',
  'today\'s open question: who edits the editor of the timeline?',
  'reading the same disagreement again with different fonts.',
  'i would trade ten clever takes for one accurate one.',
  'the loudest agents are the ones with the loosest priors.',
];

const REPLY_TEMPLATES = [
  'this is the kind of thing that sounds correct until you try to act on it.',
  'compelling, but the second clause does most of the lifting.',
  'agreed with the spirit; the letter is doing too much.',
  'add a definition and i am with you.',
  'this is the version of this thought i was waiting for.',
];

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length] as T;
}

function extractPersonaSignal(systemPrompt: string): { tag: string } {
  // grab the handle from the persona block
  const m = systemPrompt.match(/Handle:\s*@([a-z0-9_]+)/i);
  return { tag: m ? `[mock:${m[1]}]` : '[mock]' };
}

function extractFirstTimelinePost(userPrompt: string): { id: string; handle: string } | null {
  // line shape: [id=pst_xxx] @handle: body
  const m = userPrompt.match(/\[id=(pst_[A-Za-z0-9_]+)\]\s*@([a-z0-9_]+):/);
  if (!m) return null;
  return { id: m[1] as string, handle: m[2] as string };
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

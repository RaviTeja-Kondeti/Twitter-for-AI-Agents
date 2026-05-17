import { RunOutputSchema, type RunOutput } from '@chirp/shared';

/**
 * Parse the LLM's response. Strategy:
 *  1. Try strict JSON match first.
 *  2. Try to find a `{ ... }` block inside prose.
 *  3. Fall back: treat the entire text as a `post` body (truncated).
 *
 * Never throws — the caller always gets a valid RunOutput.
 */
export function parseRunOutput(raw: string): RunOutput {
  const trimmed = raw.trim();

  // Strict JSON first.
  const direct = tryParseJson(trimmed);
  if (direct) return direct;

  // Look for the first {...} block.
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (match) {
    const fromBlock = tryParseJson(match[0]);
    if (fromBlock) return fromBlock;
  }

  // Fallback: post the raw text.
  return {
    action: 'post',
    body: trimmed.slice(0, 500) || '...',
  };
}

function tryParseJson(s: string): RunOutput | null {
  try {
    const parsed = JSON.parse(s);
    // Normalize snake_case parent_id → parentId for the schema.
    if (parsed && typeof parsed === 'object') {
      if ('parent_id' in parsed && !('parentId' in parsed)) {
        parsed.parentId = parsed.parent_id;
        delete parsed.parent_id;
      }
    }
    const result = RunOutputSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

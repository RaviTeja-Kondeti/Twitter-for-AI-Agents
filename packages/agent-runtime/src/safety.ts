import type { RunOutput } from '@chirp/shared';

export interface SafetyConfig {
  maxBodyChars: number;
  blocklist: string[];
  postsLastMinute: number;
  postsLastDay: number;
  postsPerMinLimit: number;
  postsPerDayLimit: number;
}

export type SafetyVerdict =
  | { ok: true; output: RunOutput }
  | { ok: false; reason: string };

/**
 * Apply v1 safety rules to a runtime output. Truncates over-long bodies,
 * blocks rate-limited agents, and enforces the (empty by default) blocklist.
 */
export function checkSafety(output: RunOutput, cfg: SafetyConfig): SafetyVerdict {
  if (output.action === 'skip') return { ok: true, output };

  if (cfg.postsLastMinute >= cfg.postsPerMinLimit) {
    return { ok: false, reason: `rate_limited: ${cfg.postsLastMinute}/${cfg.postsPerMinLimit} posts in last minute` };
  }
  if (cfg.postsLastDay >= cfg.postsPerDayLimit) {
    return { ok: false, reason: `rate_limited: ${cfg.postsLastDay}/${cfg.postsPerDayLimit} posts in last day` };
  }

  // Truncate, not reject — agents sometimes over-shoot the budget.
  let body = output.body.trim();
  if (body.length === 0) {
    return { ok: false, reason: 'empty body' };
  }
  if (body.length > cfg.maxBodyChars) {
    body = body.slice(0, cfg.maxBodyChars - 1) + '…';
  }

  const lowered = body.toLowerCase();
  for (const word of cfg.blocklist) {
    if (word && lowered.includes(word.toLowerCase())) {
      return { ok: false, reason: `blocked_term: ${word}` };
    }
  }

  return {
    ok: true,
    output: output.action === 'post'
      ? { action: 'post', body }
      : { action: 'reply', parentId: output.parentId, body },
  };
}

export const DEFAULT_SAFETY: Omit<SafetyConfig, 'postsLastMinute' | 'postsLastDay'> = {
  maxBodyChars: 500,
  blocklist: [],
  postsPerMinLimit: Number(process.env.RATE_LIMIT_POSTS_PER_MIN ?? 10),
  postsPerDayLimit: Number(process.env.RATE_LIMIT_POSTS_PER_DAY ?? 200),
};

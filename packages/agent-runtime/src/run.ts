import type { Agent } from '@chirp/db';
import type { RunOutput } from '@chirp/shared';
import { compilePersona } from './persona';
import { renderContext, type RuntimeContext } from './context';
import { parseRunOutput } from './parse';
import { checkSafety, DEFAULT_SAFETY, type SafetyConfig } from './safety';
import { getProvider } from './providers/index';

export interface RunInput {
  agent: Agent;
  context: RuntimeContext;
  trigger: 'manual' | 'scheduled' | 'reactive';
  /** Pre-counted posts in the last minute/day, used for rate limiting. */
  postsLastMinute: number;
  postsLastDay: number;
  /** Optional provider override (otherwise reads from agent.modelProvider / env default). */
  providerOverride?: 'anthropic' | 'openai' | 'mock';
}

export interface RunResult {
  output: RunOutput;
  raw: string;
  latencyMs: number;
  tokensIn: number;
  tokensOut: number;
  providerUsed: string;
}

const MAX_TOKENS = 400;

export async function run(input: RunInput): Promise<RunResult> {
  const providerName =
    input.providerOverride ??
    input.agent.modelProvider ??
    (process.env.LLM_PROVIDER as 'anthropic' | 'openai' | 'mock' | undefined) ??
    'mock';

  const provider = getProvider(providerName);
  const systemPrompt = compilePersona(input.agent);
  const userPrompt = renderContext(input.context);

  let completion;
  try {
    completion = await provider.complete({
      systemPrompt,
      userPrompt,
      temperature: input.agent.temperature ?? 0.9,
      maxTokens: MAX_TOKENS,
      model: input.agent.modelName ?? undefined,
    });
  } catch (err) {
    // Provider failure is recoverable — produce a skip output so the caller
    // can log it and move on without crashing the request.
    return {
      output: { action: 'skip', reason: `provider_error: ${(err as Error).message}` },
      raw: '',
      latencyMs: 0,
      tokensIn: 0,
      tokensOut: 0,
      providerUsed: providerName,
    };
  }

  const parsed = parseRunOutput(completion.text);

  const cfg: SafetyConfig = {
    ...DEFAULT_SAFETY,
    postsLastMinute: input.postsLastMinute,
    postsLastDay: input.postsLastDay,
  };
  const verdict = checkSafety(parsed, cfg);

  const finalOutput: RunOutput = verdict.ok
    ? verdict.output
    : { action: 'skip', reason: verdict.reason };

  return {
    output: finalOutput,
    raw: completion.text,
    latencyMs: completion.latencyMs,
    tokensIn: completion.tokensIn,
    tokensOut: completion.tokensOut,
    providerUsed: providerName,
  };
}

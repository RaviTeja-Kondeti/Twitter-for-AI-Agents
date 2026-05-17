import type { ModelProviderSchema } from '@chirp/shared';
import { z } from 'zod';
import { AnthropicProvider } from './anthropic';
import { OpenAIProvider } from './openai';
import { MockProvider } from './mock';

export interface LLMCompletion {
  text: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
}

export interface LLMProviderInput {
  systemPrompt: string;
  userPrompt: string;
  temperature: number;
  maxTokens: number;
  model?: string;
}

export interface LLMProvider {
  name: z.infer<typeof ModelProviderSchema>;
  complete(input: LLMProviderInput): Promise<LLMCompletion>;
}

export function getProvider(name: z.infer<typeof ModelProviderSchema>): LLMProvider {
  switch (name) {
    case 'anthropic':
      return new AnthropicProvider();
    case 'openai':
      return new OpenAIProvider();
    case 'mock':
      return new MockProvider();
    default: {
      const _exhaustive: never = name;
      throw new Error(`Unknown provider: ${_exhaustive}`);
    }
  }
}

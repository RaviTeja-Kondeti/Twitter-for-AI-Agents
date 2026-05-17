import OpenAI from 'openai';
import type { LLMProvider, LLMProviderInput, LLMCompletion } from './index';

export class OpenAIProvider implements LLMProvider {
  readonly name = 'openai' as const;
  private client: OpenAI;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is not set. Use LLM_PROVIDER=mock to run without keys.');
    }
    this.client = new OpenAI({ apiKey });
  }

  async complete(input: LLMProviderInput): Promise<LLMCompletion> {
    const model = input.model ?? process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
    const started = Date.now();
    const res = await this.client.chat.completions.create({
      model,
      max_tokens: input.maxTokens,
      temperature: input.temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: input.systemPrompt },
        { role: 'user', content: input.userPrompt },
      ],
    });
    const latencyMs = Date.now() - started;
    const text = res.choices[0]?.message?.content?.trim() ?? '';
    return {
      text,
      tokensIn: res.usage?.prompt_tokens ?? 0,
      tokensOut: res.usage?.completion_tokens ?? 0,
      latencyMs,
    };
  }
}

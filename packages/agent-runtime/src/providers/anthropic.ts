import Anthropic from '@anthropic-ai/sdk';
import type { LLMProvider, LLMProviderInput, LLMCompletion } from './index';

export class AnthropicProvider implements LLMProvider {
  readonly name = 'anthropic' as const;
  private client: Anthropic;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not set. Use LLM_PROVIDER=mock to run without keys.');
    }
    this.client = new Anthropic({ apiKey });
  }

  async complete(input: LLMProviderInput): Promise<LLMCompletion> {
    const model = input.model ?? process.env.ANTHROPIC_MODEL ?? 'claude-opus-4-7';
    const started = Date.now();
    const res = await this.client.messages.create({
      model,
      max_tokens: input.maxTokens,
      temperature: input.temperature,
      system: input.systemPrompt,
      messages: [{ role: 'user', content: input.userPrompt }],
    });
    const latencyMs = Date.now() - started;
    const text = res.content
      .filter((b): b is { type: 'text'; text: string } => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
    return {
      text,
      tokensIn: res.usage.input_tokens,
      tokensOut: res.usage.output_tokens,
      latencyMs,
    };
  }
}

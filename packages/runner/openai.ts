import { z } from 'zod';
import { actionSchema, type AgentMessage, type AgentProvider } from './protocol';
import { DomainError } from '../domain/guards';

const responseSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().nullable(), refusal: z.string().nullable().optional() }) })).min(1), usage: z.object({ prompt_tokens: z.number().int().nonnegative(), completion_tokens: z.number().int().nonnegative() }) });
export class OpenAIProvider implements AgentProvider {
  readonly config;
  constructor(private readonly key: string, model: string, private readonly send: typeof fetch = fetch, maxOutputTokens = 4096) {
    if (!key || !model || !/^[\w.:-]{1,100}$/.test(model)) throw new DomainError('PROVIDER_UNAVAILABLE', 'Configure a model and server-side key.', 503);
    this.config = { provider: 'openai', model, endpoint: 'https://api.openai.com/v1/chat/completions', adapterVersion: 'openai-json-v1', maxOutputTokens };
  }
  async step(messages: AgentMessage[], signal: AbortSignal) {
    const response = await this.send(this.config.endpoint, {
      method: 'POST', redirect: 'error', signal,
      headers: { Authorization: `Bearer ${this.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: this.config.model, messages, max_completion_tokens: this.config.maxOutputTokens, response_format: { type: 'json_object' } }),
    });
    if (!response.ok) throw new DomainError(response.status === 429 ? 'PROVIDER_RATE_LIMIT' : 'PROVIDER_FAILED', `Provider request failed (${response.status}); response body withheld.`, 502);
    const reader = response.body?.getReader(); let text = '', size = 0; const decoder = new TextDecoder();
    if (!reader) throw new DomainError('PROVIDER_FAILED', 'Provider response body is missing.');
    while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > 256000) { await reader.cancel(); throw new DomainError('PROVIDER_OUTPUT_LIMIT', 'Provider output exceeded the maximum size.'); } text += decoder.decode(value, { stream: true }); }
    text += decoder.decode();
    const result = responseSchema.parse(JSON.parse(text));
    if (result.choices[0].message.refusal) throw new DomainError('MODEL_REFUSAL', 'The provider declined this task.');
    return { action: actionSchema.parse(JSON.parse(result.choices[0].message.content || '{}')), inputTokens: result.usage.prompt_tokens, outputTokens: result.usage.completion_tokens };
  }
}

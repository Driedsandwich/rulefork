import test from 'node:test';
import assert from 'node:assert/strict';
import { ModelContext, DeveloperMessageItem, UserMessageItem, ModelMessageItem } from '@mozaik-ai/core';
import { liveRunner } from '../src/live.js';
import { defaultLimits } from '../src/runner.js';
import { criticSchema } from '../src/prompts.js';

// Transport stubs exercise the real Mozaik mapper + official SDK, offline.
// These are NOT live provider results or evidence of model availability.
for (const [provider, model] of [['gemini', 'gemini-3.5-flash-lite'], ['anthropic', 'claude-haiku-4-5']] as const) {
  test(`${provider}: native mapping, explicit token cap, usage, and SDK retries disabled (stub transport)`, async () => {
    const previousFetch = globalThis.fetch;
    const key = provider === 'gemini' ? 'GEMINI_API_KEY' : 'ANTHROPIC_API_KEY';
    const previousKey = process.env[key];
    process.env[key] = 'offline-test-placeholder';
    let calls = 0, body: Record<string, any> = {};
    let fail = false;
    globalThis.fetch = async (_url, init) => {
      calls++; body = JSON.parse(init?.body as string);
      if (fail) return new Response(JSON.stringify({ error: { message: 'offline simulated overload', type: 'overloaded_error', code: 503 } }), { status: 503, headers: { 'content-type': 'application/json' } });
      const text = JSON.stringify({ supported: true, reasons: [] });
      const data = provider === 'gemini'
        ? { candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 } }
        : { id: 'stub', type: 'message', role: 'assistant', model, content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } };
      return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    try {
      const runner = liveRunner(provider, model, defaultLimits);
      const input = { model, context: ModelContext.create().addContextItems([DeveloperMessageItem.create('Review.'), UserMessageItem.create('Rule data')]), structuredOutput: criticSchema, streaming: false, maxOutputTokens: 256 };
      const output = await runner.run(input);
      assert.equal(calls, 1);
      assert.ok(output.items[0] instanceof ModelMessageItem);
      assert.equal(output.tokenUsage?.inputTokens, 10);
      if (provider === 'gemini') {
        assert.equal(body.generationConfig.maxOutputTokens, 256);
        assert.equal(body.generationConfig.responseMimeType, 'application/json');
      } else {
        assert.equal(body.max_tokens, 256);
        assert.equal(body.output_config.format.type, 'json_schema');
      }
      fail = true;
      await assert.rejects(runner.run(input));
      assert.equal(calls, 2, 'SDK must not silently retry outside our limiter');
    } finally {
      globalThis.fetch = previousFetch;
      if (previousKey === undefined) delete process.env[key]; else process.env[key] = previousKey;
    }
  });
}

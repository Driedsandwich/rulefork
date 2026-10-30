import test from 'node:test';
import assert from 'node:assert/strict';
import { AnthropicMessages, ModelContext, DeveloperMessageItem, UserMessageItem, ModelMessageItem } from '@mozaik-ai/core';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { liveRunner } from '../src/live.js';
import { defaultLimits } from '../src/runner.js';
import { criticSchema, scoutSchema } from '../src/prompts.js';

// Transport stubs exercise the real Mozaik mapper + official SDK, offline.
// These are NOT live provider results or evidence of model availability.
for (const [provider, model] of [['gemini', 'gemini-3.5-flash'], ['anthropic', 'claude-haiku-4-5'], ['anthropic', 'claude-sonnet-5-5']] as const) {
  test(`${provider}: native mapping, explicit token cap, usage, and SDK retries disabled (stub transport)`, async () => {
    const previousFetch = globalThis.fetch;
    const key = provider === 'gemini' ? 'GEMINI_API_KEY' : 'ANTHROPIC_API_KEY';
    const previousKey = process.env[key];
    process.env[key] = 'offline-test-placeholder';
    let calls = 0, body: Record<string, any> = {};
    let fail = false;
    globalThis.fetch = async (_url, init) => {
      calls++; body = JSON.parse(init?.body as string);
      if (fail) return new Response(JSON.stringify({ error: { message: 'offline simulated overload; api_key=do-not-log', type: 'overloaded_error', code: 503 } }), { status: 503, headers: { 'content-type': 'application/json', 'retry-after': '2' } });
      const text = JSON.stringify({ supported: true, reasons: [] });
      const data = provider === 'gemini'
        ? { candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 } }
        : { id: 'stub', type: 'message', role: 'assistant', model, content: [{ type: 'text', text }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } };
      return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    try {
      const runner = liveRunner(provider, provider === 'gemini' ? [model, 'gemini-3.5-flash-lite'] : model, defaultLimits);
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
      await runner.run({ ...input, model: provider === 'gemini' ? 'gemini-3.5-flash-lite' : model, structuredOutput: scoutSchema });
      assert.equal(calls, 2);
      if (provider === 'anthropic') {
        assert.deepEqual(body.output_config.format.schema, scoutSchema.schema);
        assert.equal(body.output_config.format.schema.properties.candidates.maxItems, undefined);
        assert.equal(body.thinking, undefined); assert.equal(body.output_config.effort, undefined);
        assert.equal(body.stream, false); assert.equal(body.max_tokens, 256);
      } else assert.equal(body.model, undefined); // model is in the Google endpoint URL
      fail = true;
      await assert.rejects(runner.run(input), (error: any) => {
        assert.equal(error.status, 503); assert.equal(error.retryAfterMs, 2000);
        assert.match(error.errorBody, /offline simulated overload/);
        assert.ok(!error.errorBody.includes('do-not-log'));
        return true;
      });
      assert.equal(calls, 3, 'SDK must not silently retry outside our limiter');
    } finally {
      globalThis.fetch = previousFetch;
      if (previousKey === undefined) delete process.env[key]; else process.env[key] = previousKey;
    }
  });
}

test('installed Anthropic helper demotes old Scout maxItems; Mozaik forwards it unchanged', () => {
  const oldSchema = structuredClone(scoutSchema.schema);
  oldSchema.properties.candidates.maxItems = 6;
  const mapped = new AnthropicMessages().endpointMapper.toRequest({ model: 'claude-haiku-4-5', context: ModelContext.create(), structuredOutput: { ...scoutSchema, schema: oldSchema }, maxOutputTokens: 256 });
  assert.equal(mapped.output_config.format.schema.properties.candidates.maxItems, 6);
  const adapted = jsonSchemaOutputFormat(oldSchema as { type: 'object' }).schema as any;
  assert.equal(adapted.properties.candidates.maxItems, undefined);
  assert.match(adapted.properties.candidates.description, /maxItems: 6/);
  assert.equal(scoutSchema.schema.properties.candidates.maxItems, undefined);
});

test('all configured role models are validated before a provider client is used', () => {
  assert.throws(() => liveRunner('gemini', ['gemini-3.5-flash', 'claude-haiku-4-5'], defaultLimits), /not registered/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ModelContext, type InferenceRunner, type InferenceInput } from '@mozaik-ai/core';
import { defaultLimits, delay, GuardedRunner, reply } from '../src/runner.js';
import { Trace } from '../src/trace.js';
function setup(overrides = {}, mock = true, inner?: InferenceRunner, window = 60_000) {
  const trace = new Trace('test', join(mkdtempSync(join(tmpdir(), 'rulefork-guard-')), 'trace.jsonl'), mock);
  const runner = new GuardedRunner(inner ?? { async run() { await delay(15); return reply({ ok: true }); }, async *stream() {} }, { ...defaultLimits, ...overrides }, trace, window);
  function request(): InferenceInput {
    const context = ModelContext.create(); trace.start(context.id, context.id, 'test', 'mock');
    return { model: 'mock', context };
  }
  return { runner, trace, request };
}
function failed(output: Awaited<ReturnType<InferenceRunner['run']>>): boolean { return JSON.stringify(output.items).includes('__rulefork_error'); }
test('concurrency and rolling rate windows are shared across requests', async () => {
  const starts: number[] = [];
  const { runner, request } = setup({ concurrent: 2, rpm: 2 }, true, { async run() { starts.push(Date.now()); await delay(15); return reply({ ok: true }); }, async *stream() {} }, 70);
  await Promise.all(Array.from({ length: 5 }, () => runner.run(request())));
  assert.equal(runner.peak, 2);
  for (let i = 2; i < starts.length; i++) assert.ok(starts[i]! - starts[i - 2]! >= 65);
});
test('bounded retry counts every 429/5xx attempt; nonretryable errors stop immediately', async () => {
  for (const status of [429, 503, 400, 401]) {
    let calls = 0;
    const { runner, trace, request } = setup({ retries: 1, retryBaseMs: 10 }, true, { async run() { calls++; throw Object.assign(new Error('Unavailable; api_key=private-value'), { status }); }, async *stream() {} });
    assert.ok(failed(await runner.run(request())));
    assert.equal(calls, status === 400 || status === 401 ? 1 : 2);
    assert.equal(runner.calls, calls);
    assert.ok(!JSON.stringify(trace.events).includes('private-value'));
    assert.equal(trace.failures.length, calls);
    assert.ok(trace.failures.every(f => f.providerStatus === status && f.errorBody.includes('Unavailable')));
  }
});
test('concurrent calls cannot reserve the same last call or USD budget', async () => {
  for (const limits of [{ maxCalls: 1 }, { budgetUsd: 0.05, reserveUsd: 0.05 }]) {
    const { runner, request } = setup(limits, false);
    const outputs = await Promise.all([runner.run(request()), runner.run(request())]);
    assert.equal(outputs.filter(failed).length, 1);
    assert.equal(runner.calls, 1);
    assert.equal(runner.spentEstimate, 0.05); // unknown usage keeps reservation
  }
});
test('stop blocks admissions and unknown usage remains unknown', async () => {
  const { runner, trace, request } = setup({}, false);
  await runner.run(request());
  assert.equal([...trace.tasks.values()][0]!.usage, null);
  assert.equal([...trace.tasks.values()][0]!.estimatedCostUsd, null);
  runner.stop(); assert.ok(failed(await runner.run(request())));
});

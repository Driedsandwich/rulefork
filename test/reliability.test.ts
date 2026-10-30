import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ModelContext, UserMessageItem, type InferenceInput, type InferenceRunner } from '@mozaik-ai/core';
import { analyze } from '../src/app.js';
import { dataset, publicRule } from '../src/domain.js';
import { MockRunner } from '../src/mock.js';
import { resolveModels, roleModelsFromEnv } from '../src/models.js';
import { providerFailure, retryAfter, sanitizeError } from '../src/provider-error.js';
import { defaultLimits, GuardedRunner, reply } from '../src/runner.js';
import { Trace } from '../src/trace.js';

const out = () => mkdtempSync(join(tmpdir(), 'rulefork-reliability-'));
const requestOf = (input: InferenceInput) => JSON.parse((input.context.getItems().filter(x => x instanceof UserMessageItem).at(-1) as UserMessageItem).content.text);

test('diagnostics keep provider messages, remove credentials/headers, and truncate after sanitizing', () => {
  const previous = process.env.TEST_PROVIDER_API_KEY;
  process.env.TEST_PROVIDER_API_KEY = 'short-private-key';
  try {
    const f = providerFailure({ status: 400, error: { error: {
      type: 'invalid_request_error', message: 'schema maxItems invalid; api_key="quoted private value"; token=unquoted-secret; Bearer secret-bearer; short-private-key; https://api.test/?key=url-secret',
      credentials: 'nested-private-value',
    }, request: { authorization: 'request-secret' } }, headers: { 'retry-after': '2', cookie: 'cookie-secret' } });
    assert.equal(f.providerStatus, 400);
    assert.equal(f.retryAfterMs, 2000);
    assert.match(f.errorBody, /maxItems invalid/);
    for (const secret of ['private value', 'unquoted-secret', 'secret-bearer', 'short-private-key', 'url-secret', 'nested-private-value', 'request-secret', 'cookie-secret']) assert.ok(!f.errorBody.includes(secret), secret);
    assert.ok(sanitizeError('x'.repeat(490) + ' short-private-key').length <= 500);
    assert.equal(providerFailure(new Error('local secret')).providerStatus, null);
    assert.equal(providerFailure(new Error('local secret')).errorBody, 'No provider error body available');
  } finally {
    if (previous === undefined) delete process.env.TEST_PROVIDER_API_KEY; else process.env.TEST_PROVIDER_API_KEY = previous;
  }
});

test('Retry-After supports seconds and HTTP dates; invalid values do not schedule waits', () => {
  assert.equal(retryAfter('1.5', 0), 1500);
  assert.equal(retryAfter('Thu, 01 Jan 1970 00:00:03 GMT', 1000), 2000);
  assert.equal(retryAfter('Thu, 01 Jan 1970 00:00:00 GMT', 1000), 0);
  for (const value of ['-2', 'nonsense', '', undefined]) assert.equal(retryAfter(value), null);
});

test('429 then 503 recover, each admission and jittered exponential delay is traced', async () => {
  let calls = 0;
  const trace = new Trace('retry', join(out(), 'trace.jsonl'), true);
  const runner = new GuardedRunner({ async run() {
    if (++calls <= 2) throw { status: calls === 1 ? 429 : 503, error: { message: 'Capacity temporarily unavailable' }, headers: new Headers({ 'retry-after': calls === 1 ? '0.03' : '0' }) };
    return reply({ ok: true });
  }, async *stream() {} }, { ...defaultLimits, retryBaseMs: 40, retryMaxDelayMs: 100, retryMaxWaitMs: 200 }, trace);
  const context = ModelContext.create(); trace.start(context.id, 'task', 'reader', 'test-model');
  const started = Date.now();
  assert.ok(!JSON.stringify((await runner.run({ model: 'test-model', context })).items).includes('__rulefork_error'));
  assert.equal(calls, 3); assert.equal(runner.calls, 3); assert.equal(runner.active, 0);
  assert.equal(trace.failures.length, 2);
  assert.ok(trace.failures[0]!.retryDelayMs! >= 30 && trace.failures[0]!.retryDelayMs! <= 40);
  assert.ok(trace.failures[1]!.retryDelayMs! >= 40 && trace.failures[1]!.retryDelayMs! <= 80);
  assert.ok(Date.now() - started >= trace.failures.reduce((sum, f) => sum + f.retryDelayMs!, 0) - 3);
});

test('Retry-After beyond wait budget/deadline stops without shortening server delay', async () => {
  for (const limits of [{ retryMaxWaitMs: 10 }, { deadlineMs: 100 }]) {
    const trace = new Trace('bounded', join(out(), 'trace.jsonl'), true);
    const runner = new GuardedRunner({ async run() { throw { status: 429, message: 'Rate limited', headers: { 'retry-after': '10' } }; }, async *stream() {} }, { ...defaultLimits, ...limits }, trace);
    const context = ModelContext.create(); trace.start(context.id, 'task', 'reader', 'mock');
    await runner.run({ model: 'mock', context });
    assert.equal(runner.calls, 1);
    assert.equal(trace.failures[0]!.retryDelayMs, undefined);
    assert.match(trace.failures[0]!.retryStoppedReason!, /retry_wait_budget|run_deadline/);
  }
});

test('cumulative retry sleep is bounded and sleeping attempts release the request slot', async () => {
  const trace = new Trace('cumulative', join(out(), 'trace.jsonl'), true);
  let calls = 0;
  const runner = new GuardedRunner({ async run() { calls++; throw { status: 503, message: 'Busy' }; }, async *stream() {} },
    { ...defaultLimits, retryBaseMs: 20, retryMaxWaitMs: 25 }, trace);
  const context = ModelContext.create(); trace.start(context.id, 'task', 'reader', 'mock');
  await runner.run({ model: 'mock', context });
  assert.equal(calls, 2); assert.equal(trace.failures.at(-1)!.retryStoppedReason, 'retry_wait_budget');
  assert.ok(trace.failures.reduce((sum, f) => sum + (f.retryDelayMs ?? 0), 0) <= 25);
  const order: string[] = [], attempts = new Map<string, number>();
  const shared = new GuardedRunner({ async run(input) {
    const attempt = (attempts.get(input.context.id) ?? 0) + 1; attempts.set(input.context.id, attempt);
    order.push(`${input.model}/${attempt}`);
    if (input.model === 'slow' && attempt === 1) throw { status: 429, headers: { 'retry-after': '0.06' } };
    return reply({ ok: true });
  }, async *stream() {} }, { ...defaultLimits, concurrent: 1, retryBaseMs: 1 }, trace);
  await Promise.all(['slow', 'peer'].map(model => shared.run({ model, context: ModelContext.create() })));
  assert.deepEqual(order, ['slow/1', 'peer/1', 'slow/2']);
});

test('one reviewed reading is retained without claiming agreement; failed critics cannot accept drafts', async () => {
  for (const criticFails of [false, true]) {
    const mock = new MockRunner(false);
    const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), limits: { retries: 0 }, runner: {
      async run(input) {
        const request = requestOf(input);
        if (request.kind === 'interpret' && request.reader !== 0 || criticFails && request.kind === 'critic') throw { status: 503, message: 'Busy' };
        return mock.run(input);
      }, async *stream() {},
    } });
    assert.equal(report.status, 'incomplete');
    assert.equal(report.readings.length, criticFails ? 0 : 1);
    assert.equal(report.completeness, criticFails ? 'none' : 'partial');
    assert.equal(report.comparison, 'insufficient_readings');
    assert.equal(report.witnesses.length, 0);
  }
});

test('one failed interpreter plus failed scout/hunter preserve reviewed readings and witnesses', async () => {
  const mock = new MockRunner(false);
  const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), limits: { retries: 1, retryBaseMs: 1 }, runner: {
    async run(input) {
      const request = requestOf(input);
      if (request.kind === 'scout' || request.kind === 'hunt' || request.kind === 'interpret' && request.reader === 2) {
        throw { status: 503, error: { message: 'Capacity unavailable; api_key=never-record-this' } };
      }
      return mock.run(input);
    }, async *stream() {},
  } });
  assert.equal(report.status, 'incomplete');
  assert.equal(report.completeness, 'partial');
  assert.equal(report.comparison, 'disagreement');
  assert.equal(report.readings.length, 2);
  assert.ok(report.witnesses.length > 0);
  assert.ok(report.coordination.readers[2]!.reason.includes('503'));
  assert.ok(report.missingWork.some(s => s.includes('Scout')));
  assert.ok(report.tasks.every(t => t.endedAt));
  const text = readFileSync(join(report.tracePath, '../report.md'), 'utf8');
  assert.match(text, /PARTIAL RESULTS/); assert.match(text, /503/); assert.match(text, /Capacity unavailable/);
  const attempts = readFileSync(report.tracePath, 'utf8').trim().split('\n').map(line => JSON.parse(line)).filter(e => e.kind === 'attempt' && e.error);
  assert.equal(report.providerFailures.length, attempts.length);
  for (const serialized of [JSON.stringify(report), text, JSON.stringify(attempts)]) assert.ok(!serialized.includes('never-record-this'));
});

test('transient failures recover through the full workflow and remain in the report', async () => {
  const mock = new MockRunner(false), failed = new Set<string>();
  const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), limits: { retryBaseMs: 1 }, runner: {
    async run(input) {
      if (!failed.has(input.context.id)) { failed.add(input.context.id); throw { status: 429, error: { message: 'Quota temporarily busy' } }; }
      return mock.run(input);
    }, async *stream() {},
  } });
  assert.equal(report.status, 'disagreement'); assert.equal(report.completeness, 'complete');
  assert.ok(report.readings.length >= 2); assert.deepEqual(report.errors, []);
  assert.ok(report.providerFailures.length > 0);
  assert.match(readFileSync(join(report.tracePath, '../report.md'), 'utf8'), /Quota temporarily busy/);
});

test('all failed calls produce no fabricated readings or agreement', async () => {
  const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), limits: { retries: 0 }, runner: {
    async run() { throw { status: 503, message: 'Unavailable' }; }, async *stream() {},
  } });
  assert.equal(report.completeness, 'none'); assert.equal(report.status, 'incomplete');
  assert.equal(report.comparison, 'insufficient_readings'); assert.equal(report.readings.length, 0);
});

test('role configuration has Sonnet/Flash defaults, independent overrides, and mock isolation', async () => {
  const overrides = roleModelsFromEnv({ RULEFORK_MODEL_SCOUT: 'scout-model', RULEFORK_MODEL_CRITIC: 'critic-model' });
  assert.equal(resolveModels('live', 'gemini').interpreter, 'gemini-3.5-flash');
  assert.equal(resolveModels('live', 'anthropic').interpreter, 'claude-sonnet-5-5');
  assert.equal(resolveModels('live', 'anthropic').scout, 'claude-sonnet-5-5');
  const cheaper = resolveModels('live', 'anthropic', undefined, { critic: 'claude-haiku-4-5', hunter: 'claude-haiku-4-5' });
  assert.equal(cheaper.interpreter, 'claude-sonnet-5-5');
  assert.equal(cheaper.scout, 'claude-sonnet-5-5');
  assert.equal(cheaper.critic, 'claude-haiku-4-5');
  assert.equal(cheaper.hunter, 'claude-haiku-4-5');
  const models = resolveModels('live', 'gemini', 'shared-model', overrides);
  assert.equal(models.scout, 'scout-model'); assert.equal(models.hunter, 'shared-model');
  assert.ok(Object.values(resolveModels('mock', 'gemini', 'ignored', overrides)).every(m => m === 'rulefork-fixture-mock'));
  const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'live', out: out(), model: 'shared-model', models: overrides, runner: new MockRunner(false), limits: { budgetUsd: 10 } });
  assert.equal(report.status, 'disagreement');
  assert.equal(report.tasks.find(t => t.agent === 'Ambiguity-scout')!.model, 'scout-model');
  assert.ok(report.tasks.filter(t => t.agent === 'Evidence-critic').every(t => t.model === 'critic-model'));
  assert.ok(report.tasks.filter(t => t.agent.startsWith('Interpreter-')).every(t => t.model === 'shared-model'));
});

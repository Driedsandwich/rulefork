import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UserMessageItem, type InferenceRunner } from '@mozaik-ai/core';
import { analyze } from '../src/app.js';
import { canonical, dataset, publicRule } from '../src/domain.js';
import { overlaps } from '../src/trace.js';
import { MockRunner } from '../src/mock.js';
import { reply } from '../src/runner.js';
import { summarize } from '../src/trace-cli.js';
const out = () => mkdtempSync(join(tmpdir(), 'rulefork-test-'));

for (const f of dataset().fixtures) {
  test(`${f.id}: concurrent mock workflow ${f.classification}, with real execution`, async () => {
    const report = await analyze({ rule: publicRule(f), mode: 'mock', out: out() });
    assert.deepEqual(report.errors, []);
    assert.equal(report.status, f.disagreement_cases.length ? 'disagreement' : 'agreement_on_tested_inputs');
    assert.equal(report.readings.length, f.readings.length, 'retain every distinct curated reading, without counting duplicates');
    assert.equal(report.coordination.readers.length, 3);
    assert.ok(report.coordination.readers.every(r => r.status === 'accepted' || r.status === 'no_alternative'));
    assert.ok(report.peakConcurrentRequests >= 2);
    assert.ok(overlaps(report.tasks).some(pair => pair.a.startsWith('Interpreter-') && pair.b.startsWith('Interpreter-')));
    assert.ok(report.critiques.some(c => !c.supported));
    assert.ok(report.critiques.some(c => c.reader === 0 && c.revision === 1 && c.supported));
    for (const c of f.disagreement_cases) {
      const witness = report.witnesses.find(w => canonical(w.input) === canonical(c.inputs));
      assert.ok(witness, `${f.id}: missing expected witness ${c.id}`);
      for (const r of witness.results) {
        const original = f.readings.find(x => x.name === r.name)!;
        assert.deepEqual(r.output, c.expected_by_reading[original.id]);
      }
    }
    for (const c of f.agreement_cases) assert.ok(!report.witnesses.some(w => canonical(w.input) === canonical(c.inputs)));
    for (const t of report.tasks) {
      assert.ok(t.loopId); assert.ok(t.endedAt); assert.equal(t.status, 'completed');
      assert.equal(t.estimatedCostUsd, 0); assert.equal(t.usage, null);
    }
    const records = readFileSync(report.tracePath, 'utf8').trim().split('\n').map(JSON.parse as (line: string) => Record<string, unknown>);
    assert.ok(records.every(r => r.runId === report.runId));
    assert.ok(summarize(report.tracePath).includes('Overlapping loop pairs:'));
    assert.match(readFileSync(join(report.tracePath, '../report.md'), 'utf8'), /MOCK/);
  });
}
test('live-facing prompts hide fixture answers; only alternative requests share generated readings', async () => {
  const mock = new MockRunner(false), requests: Record<string, unknown>[] = [];
  const runner: InferenceRunner = {
    async run(input) {
      const item = [...input.context.getItems()].reverse().find(x => x instanceof UserMessageItem) as UserMessageItem;
      requests.push(JSON.parse(item.content.text)); return mock.run(input);
    }, async *stream() { throw new Error('Unexpected streaming'); },
  };
  await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), runner });
  const interpretations = requests.filter(r => r.kind === 'interpret');
  assert.equal(interpretations.filter(r => r.phase === 'initial').length, 3);
  assert.ok(interpretations.some(r => r.phase === 'alternative' && Array.isArray(r.existingReadings)));
  assert.ok(interpretations.filter(r => r.phase === 'initial').every(r => !Object.hasOwn(r, 'existingReadings')));
  for (const request of interpretations) {
    for (const hidden of ['classification','title','ambiguity','readings','disagreement_cases','agreement_cases','resolution_question','counts']) {
      assert.ok(!Object.hasOwn(request, hidden)); assert.ok(!Object.hasOwn(request.rule as object, hidden));
    }
  }
});
test('budget exhaustion is incomplete, never false agreement', async () => {
  const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), limits: { maxCalls: 1 } });
  assert.equal(report.status, 'incomplete');
  assert.ok(report.errors.some(e => /budget/.test(e)));
  assert.ok(report.tasks.some(t => t.status === 'failed'));
});
test('fabricated evidence rejected even if a faulty critic says supported', async () => {
  const mock = new MockRunner(true);
  const runner: InferenceRunner = {
    async run(input) {
      const item = [...input.context.getItems()].reverse().find(x => x instanceof UserMessageItem) as UserMessageItem;
      const request = JSON.parse(item.content.text);
      if (request.kind === 'critic') return reply({ supported: true, reasons: [] });
      return mock.run(input);
    }, async *stream() { throw new Error('Unexpected streaming'); },
  };
  const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), runner });
  assert.equal(report.status, 'disagreement');
  assert.ok(report.critiques.some(c => !c.supported && c.reasons.some(e => e.includes('not an exact substring'))));
});
test('malformed output, persistent rejection, and timeout terminate without an unhandled rejection', async () => {
  const malformed: InferenceRunner = { async run() { return reply({ wrong: true }); }, async *stream() {} };
  const report = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), runner: malformed });
  assert.equal(report.status, 'incomplete');
  assert.ok(report.tasks.length < 20);
  const stalled: InferenceRunner = { async run() { return new Promise(() => {}); }, async *stream() {} };
  const timeout = await analyze({ rule: publicRule(dataset().fixtures[0]!), mode: 'mock', out: out(), runner: stalled, limits: { deadlineMs: 30 } });
  assert.equal(timeout.status, 'incomplete');
  assert.ok(timeout.tasks.some(t => t.status === 'timeout'));
  assert.ok(timeout.tasks.every(t => t.status === 'timeout' || t.status === 'failed'));
});
test('new-rule contract discovery feeds the same schema to concurrent readers (scripted runner)', async () => {
  const fixture = dataset().fixtures[0]!, requests: Record<string, any>[] = [];
  const mock = new MockRunner(false);
  const runner: InferenceRunner = {
    async run(input) {
      const item = [...input.context.getItems()].reverse().find(x => x instanceof UserMessageItem) as UserMessageItem;
      const request = JSON.parse(item.content.text); requests.push(request);
      if (request.kind === 'discover') return reply({ input_schema_json: JSON.stringify(fixture.input_schema), output_schema_json: JSON.stringify(fixture.output_schema), assumptions: ['Scripted contract for offline coverage.'] });
      return mock.run(input);
    }, async *stream() {},
  };
  const report = await analyze({ rule: { id: fixture.id, domain: 'User supplied', policy_text: fixture.policy_text }, mode: 'mock', out: out(), runner });
  assert.equal(report.status, 'disagreement');
  assert.deepEqual(report.schemaAssumptions, ['Scripted contract for offline coverage.']);
  assert.equal(requests[0]!.kind, 'discover');
  const inputs = requests.filter(r => r.kind === 'interpret').map(r => r.rule.input_schema);
  assert.ok(inputs.length >= 3);
  inputs.forEach(s => assert.deepEqual(s, fixture.input_schema));
});

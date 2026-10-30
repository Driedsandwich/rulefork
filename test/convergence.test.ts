import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UserMessageItem, type InferenceInput, type InferenceRunner } from '@mozaik-ai/core';
import { analyze } from '../src/app.js';
import { canonical, dataset, publicRule, type Reading } from '../src/domain.js';
import { matchingReading, parseCandidates } from '../src/coordination.js';
import { MockRunner } from '../src/mock.js';
import { delay, reply } from '../src/runner.js';
import { compare } from '../src/search.js';
import { overlaps } from '../src/trace.js';

const recorded = JSON.parse(readFileSync(join(__dirname, '../../runs/live-1/report.json'), 'utf8')) as {
  mode: string; readings: Reading[]; checkedInputs: number; witnesses: unknown[];
};
const a01 = dataset().fixtures.find(f => f.id === 'A01')!;
const out = () => mkdtempSync(join(tmpdir(), 'rulefork-convergence-'));
const requestOf = (input: InferenceInput) => JSON.parse((input.context.getItems().filter(x => x instanceof UserMessageItem).at(-1) as UserMessageItem).content.text);
const encode = (reading: Reading) => ({ outcome: 'reading', reason: '', distinguishing_input_json: 'null', ...reading, table_json: JSON.stringify(reading.decision_table) });

test('live-1 is a real failed ambiguity detection: three identical tables, zero of 159', () => {
  assert.equal(recorded.mode, 'live');
  assert.equal(recorded.readings.length, 3);
  assert.equal(new Set(recorded.readings.map(r => canonical(r.decision_table))).size, 1);
  assert.equal(recorded.checkedInputs, 159);
  assert.equal(recorded.witnesses.length, 0);
  assert.equal(compare(publicRule(a01), recorded.readings, a01.disagreement_cases.map(c => c.inputs)).witnesses.length, 0);
});

test('replay live convergence, wait for slow scout, claim distinct candidates, request alternatives and find voucher witness', async () => {
  const requests: Record<string, any>[] = [], mock = new MockRunner(false);
  const runner: InferenceRunner = {
    async run(input) {
      const request = requestOf(input); requests.push(request);
      if (request.kind === 'scout') await delay(120); // initial critics can finish before scouting
      if (request.kind === 'interpret' && request.phase === 'initial') {
        await delay(10);
        return reply(encode(recorded.readings[request.reader]!));
      }
      return mock.run(input);
    }, async *stream() {},
  };
  const report = await analyze({ rule: publicRule(a01), mode: 'mock', out: out(), runner });
  assert.deepEqual(report.errors, []);
  assert.equal(report.status, 'disagreement');
  assert.equal(report.readings.length, 2);
  assert.equal(requests.filter(r => r.kind === 'interpret' && r.phase === 'initial').length, 3);
  const alternatives = requests.filter(r => r.kind === 'interpret' && r.phase === 'alternative');
  assert.ok(alternatives.length >= 2);
  assert.ok(alternatives.every(r => r.existingReadings.length >= 1 && r.feedback.some((s: string) => /Matches/.test(s))));
  const claimed = alternatives.filter(r => r.claimedCandidate).map(r => r.claimedCandidate.id);
  assert.equal(new Set(claimed).size, 2, 'peers must claim different scout candidates');
  assert.ok(report.coordination.duplicates.filter(d => d.revision === 0).length === 2);
  assert.ok(report.coordination.readers.some(r => r.status === 'no_alternative'));
  assert.ok(report.witnesses.some(w => canonical(w.input) === canonical({ merchandise_total: 5000, voucher: 600 })));
  assert.ok(overlaps(report.tasks).some(p => p.a.startsWith('Ambiguity-scout/') && p.b.startsWith('Interpreter-')));
  const events = readFileSync(report.tracePath, 'utf8').trim().split('\n').map(line => JSON.parse(line));
  for (const event of ['ambiguities.published', 'candidate.claimed', 'reading.duplicate', 'reading.alternative_requested', 'reading.no_alternative']) {
    assert.ok(events.some(e => e.event === event), `missing coordination event: ${event}`);
  }
});

test('a model that keeps repeating live-1 cannot silently finish with agreement', async () => {
  const mock = new MockRunner(false);
  const runner: InferenceRunner = {
    async run(input) {
      const request = requestOf(input);
      if (request.kind === 'interpret') return reply(encode(recorded.readings[request.reader]!));
      return mock.run(input);
    }, async *stream() {},
  };
  const report = await analyze({ rule: publicRule(a01), mode: 'mock', out: out(), runner });
  assert.equal(report.status, 'incomplete');
  assert.equal(report.readings.length, 1);
  assert.ok(report.errors.some(e => e.includes('Alternative search exhausted')));
  assert.ok(report.coordination.readers.every(r => r.alternativeAttempts <= 2));
  assert.ok(report.tasks.length < 30);
});

test('premature no-alternative claims are critiqued and cannot silently hide an uncovered reading', async () => {
  const mock = new MockRunner(false);
  const runner: InferenceRunner = {
    async run(input) {
      const request = requestOf(input);
      if (request.kind === 'interpret') {
        if (request.phase === 'initial') return reply(encode(recorded.readings[request.reader]!));
        return reply({ outcome: 'no_alternative', reason: 'There is no other possible reading.', name: '', interpretation: '', table_json: '', evidence: [], distinguishing_input_json: 'null' });
      }
      return mock.run(input);
    }, async *stream() {},
  };
  const report = await analyze({ rule: publicRule(a01), mode: 'mock', out: out(), runner });
  assert.equal(report.status, 'incomplete');
  assert.ok(report.critiques.some(c => !c.supported && c.reasons.includes('MOCK: an uncovered curated reading remains')));
  assert.equal(report.coordination.readers.filter(r => r.status === 'no_alternative').length, 0);
  assert.ok(report.tasks.length < 30);
});

test('missing scout evidence fails closed without hanging duplicate readers', async () => {
  const mock = new MockRunner(false);
  const runner: InferenceRunner = {
    async run(input) {
      const request = requestOf(input);
      if (request.kind === 'scout') return reply({ candidates: [{ quote: 'fabricated', reading: 'a new reading', rationale: 'invented' }] });
      return mock.run(input);
    }, async *stream() {},
  };
  const report = await analyze({ rule: publicRule(a01), mode: 'mock', out: out(), runner });
  assert.equal(report.status, 'incomplete');
  assert.ok(report.errors.some(e => e.includes('Scout quote')));
  assert.ok(report.tasks.every(t => t.endedAt));
});

test('same behavior under renamed/restructured tables triggers exploration; a distinguishing input prevents false deduplication', () => {
  const first = recorded.readings[0]!;
  const equivalent: Reading = { ...first, id: 'renamed', decision_table: structuredClone(first.decision_table) };
  equivalent.decision_table.rows[0]!.when = { op: 'ge', args: [{ op: 'add', args: [{ field: 'merchandise_total' }, 0] }, 5000] };
  assert.match(matchingReading(publicRule(a01), equivalent, [first], [])!.basis, /not proof/);
  const rare: Reading = { ...first, decision_table: structuredClone(first.decision_table) };
  rare.decision_table.rows.unshift({ when: { op: 'eq', args: [{ field: 'voucher' }, { op: 'add', args: [123, 321] }] }, result: { shipping: 1 } });
  assert.equal(matchingReading(publicRule(a01), rare, [first], [{ merchandise_total: 5000, voucher: 444 }]), undefined);
});

for (const control of dataset().fixtures.filter(f => f.classification === 'unambiguous_control')) {
  test(`${control.id}: reject invented alternatives even with real quotes; review no-alternative outcomes`, async () => {
    const mock = new MockRunner(false);
    let injected = false;
    const runner: InferenceRunner = {
      async run(input) {
        const request = requestOf(input);
        if (request.kind === 'interpret' && request.phase === 'alternative' && !injected) {
          injected = true;
          const base = control.readings[0]!;
          const table = structuredClone(base.decision_table);
          // Invert an explicit result without altering its authentic evidence quote.
          const row = table.rows[0]!, key = Object.keys(row.result)[0]!;
          row.result[key] = { op: 'add', args: [100, 1] };
          return reply({ outcome: 'reading', reason: '', distinguishing_input_json: 'null', name: 'Invented exception', interpretation: 'Unsupported change', table_json: JSON.stringify(table), evidence: table.rows.map((_, row) => ({ row, quote: control.policy_text, explanation: 'Invented exception using authentic text' })) });
        }
        return mock.run(input);
      }, async *stream() {},
    };
    const report = await analyze({ rule: publicRule(control), mode: 'mock', out: out(), runner });
    assert.ok(injected);
    assert.deepEqual(report.errors, []);
    assert.equal(report.status, 'agreement_on_tested_inputs');
    assert.equal(report.readings.length, 1);
    assert.equal(report.witnesses.length, 0);
    assert.ok(report.critiques.some(c => !c.supported && c.reasons.some(r => r.includes('contradicts'))));
    assert.equal(report.coordination.readers.filter(r => r.status === 'no_alternative').length, 2);
  });
}

test('scout hypotheses need real quotes and a bounded list', () => {
  assert.throws(() => parseCandidates({ candidates: [{ quote: 'not in policy', reading: 'different', rationale: 'invented' }] }, a01.policy_text), /exact substring/);
  assert.throws(() => parseCandidates({ candidates: Array(7).fill({}) }, a01.policy_text), /at most 6/);
  assert.deepEqual(parseCandidates({ candidates: [] }, a01.policy_text), []);
});

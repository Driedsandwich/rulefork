import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Report } from '../src/app.js';
import type { Rule } from '../src/domain.js';
import { compare } from '../src/search.js';
import { markdown } from '../src/report.js';
import { clarification, groupWitnesses, witnessKey } from '../src/report-summary.js';

const saved = (name: string): Report => JSON.parse(readFileSync(`runs/${name}/report.json`, 'utf8'));

test('saved live witnesses collapse into one small actionable group without changing evidence', () => {
  const report = saved('live-5-A01-sonnet'), before = JSON.stringify(report);
  const groups = groupWitnesses(report.rule, report.readings, report.witnesses);
  assert.equal(groups.length, 1);
  assert.equal(groups[0]!.count, 35);
  assert.deepEqual(groups[0]!.representative.input, { merchandise_total: 5000, voucher: 1 });
  const checked = compare(report.rule as Rule, report.readings, [groups[0]!.representative.input]);
  assert.equal(checked.witnesses.length, 1);
  assert.equal(witnessKey(checked.witnesses[0]!), witnessKey(groups[0]!.representative));
  const md = markdown(report);
  assert.match(md, /Group 1 — 35 observed witness/);
  assert.match(md, /All 35 original witnesses remain in report.json/);
  assert.match(md, /Shipping is free on orders of 5,000 credits or more\./);
  assert.match(md.split('## Counterexamples')[0]!, /Vouchers reduce the amount payable for merchandise\./);
  assert.match(md, /merchandise total minus voucher/);
  assert.match(md, /If \(merchandise total is at least 5000\), set shipping to 0/);
  assert.equal(JSON.stringify(report), before, 'presentation must not mutate raw results');
});

test('local reduction re-executes tables and preserves the same disagreement', () => {
  const report = saved('live-5-A01-sonnet');
  const witness = report.witnesses.find(w => w.input.merchandise_total === 5000 && w.input.voucher === 600)!;
  const [group] = groupWitnesses(report.rule, report.readings, [witness]);
  assert.ok(group!.reduced);
  assert.deepEqual(group!.representative.input, { merchandise_total: 5000, voucher: 1 });
  assert.equal(group!.count, 1);
  assert.equal(witness.input.voucher, 600);
});

test('grouping keeps different outputs, rows and quote evidence separate', () => {
  const report = saved('live-5-A01-sonnet'), w = report.witnesses[0]!;
  const output = structuredClone(w), row = structuredClone(w), quote = structuredClone(w);
  output.results[0]!.output.shipping = 601;
  row.results[0]!.row = 99;
  quote.results[0]!.evidence[0]!.quote = 'Different evidence';
  assert.equal(groupWitnesses({ policy_text: report.rule.policy_text }, report.readings, [w, output, row, quote]).length, 4);
});

test('controls suggest no artificial split; partial evidence stays qualified', () => {
  const control = markdown(saved('live-4-C01-haiku'));
  assert.match(control, /No confirmed split to clarify/);
  assert.ok(!control.includes('Suggested clarified wording'));
  const partial = saved('live-5-A01-sonnet');
  partial.completeness = 'partial'; partial.status = 'incomplete';
  assert.match(markdown(partial), /Exploration is incomplete; these options cover accepted readings only/);
});

test('wording keeps FIRST-match order and an unconditional first row unconditional', () => {
  const reading = saved('live-5-A01-sonnet').readings[0]!;
  reading.decision_table.rows = [{ when: true, result: { shipping: 600 } }];
  assert.match(clarification(reading), /For every input, set shipping to 600/);
});

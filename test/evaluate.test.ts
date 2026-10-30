import test from 'node:test';
import assert from 'node:assert/strict';
import { dataset } from '../src/domain.js';
import { evalExpr, execute, validateExpr, validInput, validateSchemas } from '../src/evaluate.js';

for (const fixture of dataset().fixtures) {
  test(`${fixture.id}: every curated table matches every expected disagreement and agreement case`, () => {
    validateSchemas(fixture.input_schema, fixture.output_schema);
    for (const c of [...fixture.disagreement_cases, ...fixture.agreement_cases]) {
      assert.ok(validInput(c.inputs, fixture.input_schema), `${c.id}: invalid reference input`);
      for (const reading of fixture.readings) {
        assert.deepEqual(execute(reading.decision_table, c.inputs, fixture.output_schema).output, c.expected_by_reading[reading.id], `${reading.id} / ${c.id}`);
      }
    }
  });
}
test('decimal boundaries, short-circuit, strict types, and safe DSL', () => {
  assert.equal(evalExpr({ op: 'round_half_up', args: [1.005, 2] }, {}), 1.01);
  assert.equal(evalExpr({ op: 'add', args: [0.1, 0.2] }, {}), 0.3);
  assert.equal(evalExpr({ op: 'and', args: [false, { op: 'div', args: [1, 0] }] }, {}), false);
  assert.throws(() => evalExpr({ op: 'add', args: [true, 1] }, {}));
  assert.throws(() => validateExpr({ op: 'eval', args: ['process.exit()'] }, {}));
  assert.throws(() => validateExpr({ field: '__proto__' }, {}));
  assert.throws(() => evalExpr({ op: 'elapsed_hours', args: ['2026-02-30T00:00:00Z', '2026-02-01T00:00:00Z'] }, {}));
  const fixture = dataset().fixtures[0]!;
  assert.equal(validInput({ merchandise_total: 10, voucher: 20 }, fixture.input_schema), false);
  assert.equal(validInput({ merchandise_total: 10, voucher: 0, extra: true }, fixture.input_schema), false);
});

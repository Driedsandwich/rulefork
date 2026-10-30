import Decimal from 'decimal.js';
import { type Expr, type Field, type Input, type InputSchema, type OutputSchema, type Reading, type Table, type Value, object } from './domain.js';

// Decimal arithmetic avoids binary float errors at monetary boundaries.
Decimal.set({ precision: 50, rounding: Decimal.ROUND_HALF_UP });
type Eval = Decimal | boolean | string | Eval[];
const arities: Record<string, [number, number]> = {
  and: [2, 20], or: [2, 20], not: [1, 1], eq: [2, 2], gt: [2, 2], lt: [2, 2],
  ge: [2, 2], le: [2, 2], add: [2, 20], sub: [2, 2], mul: [2, 20], div: [2, 2],
  min: [2, 20], max: [2, 20], floor: [1, 1], round_half_up: [2, 2], sum: [1, 1],
  sum_floor_div: [2, 2], elapsed_hours: [2, 2], calendar_days: [2, 2],
};
const num = (x: Eval | undefined): Decimal => {
  if (!(x instanceof Decimal) || !x.isFinite()) throw new Error('Expected finite number');
  return x;
};
const bool = (x: Eval | undefined): boolean => {
  if (typeof x !== 'boolean') throw new Error('Expected Boolean');
  return x;
};
function timestamp(x: Eval | undefined): number {
  if (typeof x !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x)) throw new Error('Expected UTC timestamp');
  const n = Date.parse(x);
  if (!Number.isFinite(n) || new Date(n).toISOString() !== x.replace('Z', '.000Z')) throw new Error('Invalid UTC date');
  return n;
}
export function validateExpr(expr: unknown, fields: Record<string, Field>, depth = 0): asserts expr is Expr {
  if (depth > 24) throw new Error('Expression too deep');
  if (typeof expr === 'number' && Number.isFinite(expr) || typeof expr === 'boolean' || typeof expr === 'string') return;
  if (Array.isArray(expr) && expr.length <= 100) {
    expr.forEach(x => validateExpr(x, fields, depth + 1)); return;
  }
  if (!object(expr)) throw new Error('Invalid expression');
  if (typeof expr.field === 'string' && Object.keys(expr).length === 1 && Object.hasOwn(fields, expr.field)) return;
  const a = typeof expr.op === 'string' && Object.hasOwn(arities, expr.op) ? arities[expr.op] : undefined;
  if (!a || !Array.isArray(expr.args) || Object.keys(expr).length !== 2 || expr.args.length < a[0] || expr.args.length > a[1]) throw new Error('Unknown operator, field, or wrong arity');
  expr.args.forEach(x => validateExpr(x, fields, depth + 1));
}
function evaluate(expr: Expr, input: Input): Eval {
  if (typeof expr === 'number') return new Decimal(expr);
  if (typeof expr === 'boolean' || typeof expr === 'string') return expr;
  if (Array.isArray(expr)) return expr.map(x => evaluate(x, input));
  if ('field' in expr) {
    if (!Object.hasOwn(input, expr.field)) throw new Error(`Missing field ${expr.field}`);
    return evaluate(input[expr.field]!, input);
  }
  // Boolean operators short-circuit; guarded division stays safe.
  if (expr.op === 'and') return expr.args.every(x => bool(evaluate(x, input)));
  if (expr.op === 'or') return expr.args.some(x => bool(evaluate(x, input)));
  const args = expr.args.map(x => evaluate(x, input));
  const [a, b] = args;
  const numbers = () => args.map(num);
  const array = () => {
    if (!Array.isArray(a)) throw new Error('Expected numeric array');
    return a.map(num);
  };
  switch (expr.op) {
    case 'not': return !bool(a);
    case 'eq': return a instanceof Decimal && b instanceof Decimal ? a.eq(b) : a === b;
    case 'gt': return num(a).gt(num(b));
    case 'lt': return num(a).lt(num(b));
    case 'ge': return num(a).gte(num(b));
    case 'le': return num(a).lte(num(b));
    case 'add': return numbers().reduce((s, x) => s.plus(x), new Decimal(0));
    case 'sub': return num(a).minus(num(b));
    case 'mul': return numbers().reduce((s, x) => s.times(x), new Decimal(1));
    case 'div': if (num(b).isZero()) throw new Error('Division by zero'); return num(a).div(num(b));
    case 'min': return Decimal.min(...numbers());
    case 'max': return Decimal.max(...numbers());
    case 'floor': return num(a).floor();
    case 'round_half_up': {
      const places = num(b).toNumber();
      if (!Number.isInteger(places) || places < 0 || places > 6 || num(a).isNegative()) throw new Error('Invalid rounding');
      return num(a).toDecimalPlaces(places, Decimal.ROUND_HALF_UP);
    }
    case 'sum': return array().reduce((s, x) => s.plus(x), new Decimal(0));
    case 'sum_floor_div':
      if (num(b).lte(0)) throw new Error('Divisor must be positive');
      return array().reduce((s, x) => s.plus(x.div(num(b)).floor()), new Decimal(0));
    case 'elapsed_hours': return new Decimal(timestamp(a) - timestamp(b)).div(3_600_000);
    case 'calendar_days': return new Decimal(Math.floor(timestamp(a) / 86_400_000) - Math.floor(timestamp(b) / 86_400_000));
    default: throw new Error(`Unsupported operation ${expr.op}`);
  }
}
function plain(x: Eval): Value {
  if (x instanceof Decimal) {
    const n = x.toNumber();
    if (!Number.isFinite(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER) throw new Error('Numeric result outside safe JSON range');
    return n;
  }
  return Array.isArray(x) ? x.map(plain) : x;
}
export function evalExpr(expr: Expr, input: Input): Value { return plain(evaluate(expr, input)); }
function validValue(value: unknown, field: Field): boolean {
  if (field.enum && !field.enum.some(x => JSON.stringify(x) === JSON.stringify(value))) return false;
  switch (field.type) {
    case 'integer': case 'number': return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER && (field.type !== 'integer' || Number.isInteger(value)) && (field.minimum === undefined || value >= field.minimum) && (field.maximum === undefined || value <= field.maximum);
    case 'boolean': return typeof value === 'boolean';
    case 'string': return typeof value === 'string' && value.length <= 1000;
    case 'utc_datetime': try { timestamp(value as Eval); return true; } catch { return false; }
    case 'array': return Array.isArray(value) && value.length >= (field.min_items ?? 0) && value.length <= Math.min(field.max_items ?? 100, 100) && !!field.items && value.every(x => validValue(x, field.items!));
    default: return false;
  }
}
export function validInput(input: unknown, schema: InputSchema): input is Input {
  if (!object(input) || Object.keys(input).length !== Object.keys(schema.fields).length) return false;
  if (!Object.entries(schema.fields).every(([k, f]) => Object.hasOwn(input, k) && validValue(input[k], f))) return false;
  try { return schema.constraints.every(x => evalExpr(x, input as Input) === true); } catch { return false; }
}
export function execute(table: Table, input: Input, outputSchema?: OutputSchema): { row: number; output: Input } {
  for (const [row, entry] of table.rows.entries()) {
    if (!bool(evaluate(entry.when, input))) continue;
    const output = Object.fromEntries(Object.entries(entry.result).map(([k, x]) => [k, evalExpr(x, input)]));
    if (outputSchema && !Object.entries(outputSchema.fields).every(([k, f]) => validValue(output[k], f))) throw new Error('Output type or bounds mismatch');
    return { row, output };
  }
  throw new Error('Table has no matching row');
}
export function parseReading(raw: unknown, id: string, schema: InputSchema, output: OutputSchema): Reading {
  if (!object(raw) || typeof raw.name !== 'string' || typeof raw.interpretation !== 'string' || typeof raw.table_json !== 'string' || !Array.isArray(raw.evidence)) throw new Error('Malformed reading');
  if (raw.table_json.length > 30_000) throw new Error('Table too large');
  const table: unknown = JSON.parse(raw.table_json);
  if (!object(table) || table.hit_policy !== 'FIRST' || !Array.isArray(table.rows) || table.rows.length < 1 || table.rows.length > 40) throw new Error('Expected bounded FIRST table');
  for (const entry of table.rows) {
    if (!object(entry) || !object(entry.result)) throw new Error('Invalid row');
    validateExpr(entry.when, schema.fields);
    if (Object.keys(entry.result).sort().join('|') !== Object.keys(output.fields).sort().join('|')) throw new Error('Output fields differ');
    Object.values(entry.result).forEach(x => validateExpr(x, schema.fields));
  }
  if ((table.rows.at(-1) as { when: unknown }).when !== true) throw new Error('Final row must be unconditional');
  for (const e of raw.evidence) {
    if (!object(e) || !Number.isInteger(e.row) || (e.row as number) < 0 || (e.row as number) >= table.rows.length || typeof e.quote !== 'string' || !e.quote.trim() || typeof e.explanation !== 'string' || !e.explanation.trim()) throw new Error('Invalid evidence');
  }
  const evidence = raw.evidence as Reading['evidence'];
  if (!table.rows.every((_, i) => evidence.some(e => e.row === i))) throw new Error('Every row needs evidence');
  return { id, name: raw.name, interpretation: raw.interpretation, decision_table: table as Table, evidence: raw.evidence as Reading['evidence'] };
}
export function evidenceErrors(reading: Reading, rule: string): string[] {
  return reading.evidence.filter(e => !rule.includes(e.quote)).map(e => `Row ${e.row}: quote is not an exact substring: ${JSON.stringify(e.quote)}`);
}
export function validateSchemas(input: unknown, output: unknown): { input: InputSchema; output: OutputSchema } {
  function fields(value: unknown): asserts value is Record<string, Field> {
    if (!object(value) || Object.keys(value).length < 1 || Object.keys(value).length > 12) throw new Error('Expected 1–12 fields');
    function check(f: unknown, depth = 0): void {
      if (!object(f) || !['integer','number','boolean','string','utc_datetime','array'].includes(String(f.type)) || depth > 2) throw new Error('Invalid field schema');
      for (const k of ['minimum','maximum','min_items','max_items']) if (f[k] !== undefined && (typeof f[k] !== 'number' || !Number.isFinite(f[k]))) throw new Error('Invalid bound');
      if (f.enum !== undefined && (!Array.isArray(f.enum) || f.enum.length < 1 || f.enum.length > 30)) throw new Error('Invalid enum');
      if (f.type === 'array') check(f.items, depth + 1);
    }
    for (const [key, f] of Object.entries(value)) {
      if (!/^[a-z][a-z0-9_]{0,63}$/.test(key) || ['constructor','prototype','__proto__'].includes(key)) throw new Error('Invalid field name');
      check(f);
    }
  }
  if (!object(input) || input.additional_fields !== false || !Array.isArray(input.constraints) || input.constraints.length > 20 || !object(output) || output.type !== 'object') throw new Error('Invalid schemas');
  fields(input.fields); fields(output.fields);
  const inputFields = input.fields;
  input.constraints.forEach(x => validateExpr(x, inputFields));
  return { input: input as InputSchema, output: output as OutputSchema };
}

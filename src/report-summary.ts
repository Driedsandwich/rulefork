import { canonical, type Expr, type Input, type Reading, type Rule, type Value } from './domain.js';
import { compare, type Witness } from './search.js';

// Same executed outputs, matched rows and source quotes. This is a presentation
// grouping of observed cases, not a claim that entire input regions are equal.
export function witnessKey(w: Witness): string {
  return canonical(w.results.map(r => ({ id: r.readingId, row: r.row, output: r.output,
    quotes: r.evidence.map(e => e.quote).sort() })).sort((a, b) => a.id.localeCompare(b.id)));
}
function complexity(value: Value | Input): number {
  if (typeof value === 'number') return Math.abs(value);
  if (typeof value === 'boolean') return Number(value);
  if (typeof value === 'string') return value.length;
  return Object.values(value).reduce<number>((sum, v) => sum + complexity(v), 0);
}
function order(a: Witness, b: Witness): number {
  return complexity(a.input) - complexity(b.input) || canonical(a.input).localeCompare(canonical(b.input));
}
export function groupWitnesses(rule: Rule | { policy_text: string }, readings: Reading[], witnesses: Witness[]) {
  const groups = new Map<string, { count: number; representative: Witness; reduced: boolean }>();
  for (const w of witnesses) {
    const key = witnessKey(w), group = groups.get(key);
    if (!group) groups.set(key, { count: 1, representative: w, reduced: false });
    else { group.count++; if (order(w, group.representative) < 0) group.representative = w; }
  }
  const result = [...groups.values()].sort((a, b) => order(a.representative, b.representative));
  // Local bounded shrinking. Keep every required field; validate constraints and
  // re-execute all tables before replacing a representative. Never alter raw JSON.
  let budget = 200;
  if ('input_schema' in rule) for (const group of result.slice(0, 10)) {
    const key = witnessKey(group.representative);
    for (const [field, schema] of Object.entries(rule.input_schema.fields)) {
      const value = group.representative.input[field]!;
      const candidates: Value[] = [...(schema.enum ?? [])];
      if (typeof value === 'number') {
        candidates.push(0, 1, schema.minimum ?? 0);
        for (let n = value / 2, i = 0; i < 16; n /= 2, i++) candidates.push(schema.type === 'integer' ? Math.trunc(n) : n);
      } else if (typeof value === 'boolean') candidates.push(false);
      else if (typeof value === 'string') candidates.push('');
      else candidates.push([], value.slice(0, schema.min_items ?? 1));
      for (const candidate of candidates) {
        if (budget <= 0) break;
        const input = { ...group.representative.input, [field]: candidate };
        if (complexity(input) >= complexity(group.representative.input)) continue;
        budget--;
        const w = compare(rule, readings, [input]).witnesses[0];
        if (w && witnessKey(w) === key) { group.representative = w; group.reduced = true; }
      }
    }
  }
  return result;
}

// Deterministic wording from the accepted table, not another model assertion.
// Parentheses retain expression grouping; unfamiliar operators stay explicit.
export function expressionWords(expr: Expr): string {
  if (typeof expr === 'string') return JSON.stringify(expr);
  if (typeof expr !== 'object') return String(expr);
  if (Array.isArray(expr)) return JSON.stringify(expr);
  if ('field' in expr) return expr.field.replaceAll('_', ' ');
  const args = expr.args.map(expressionWords);
  const infix: Record<string, string> = { ge: 'is at least', gt: 'is greater than', le: 'is at most', lt: 'is less than',
    eq: 'equals', add: 'plus', sub: 'minus', mul: 'times', div: 'divided by', and: 'and', or: 'or' };
  if (infix[expr.op]) return `(${args.join(` ${infix[expr.op]} `)})`;
  switch (expr.op) {
    case 'not': return `not (${args[0]})`;
    case 'min': case 'max': return `${expr.op === 'min' ? 'minimum' : 'maximum'} of (${args.join(', ')})`;
    case 'floor': return `floor of (${args[0]})`;
    case 'round_half_up': return `(${args[0]}) rounded half up to ${args[1]} decimal places`;
    case 'sum': return `sum of (${args[0]})`;
    case 'sum_floor_div': return `sum of each item in (${args[0]}) divided by (${args[1]}) and individually rounded down`;
    case 'elapsed_hours': return `elapsed hours from (${args[1]}) to (${args[0]})`;
    case 'calendar_days': return `UTC calendar-day difference from (${args[1]}) to (${args[0]})`;
    default: return `${expr.op}(${args.join(', ')})`;
  }
}
export function clarification(reading: Reading): string {
  return 'Apply the following conditions in order; stop at the first match. ' + reading.decision_table.rows.map((r, i) => {
    const result = Object.entries(r.result).map(([field, value]) => `set ${field.replaceAll('_', ' ')} to ${expressionWords(value)}`).join(' and ');
    return r.when === true ? `${i ? 'Otherwise' : 'For every input'}, ${result}.` : `If ${expressionWords(r.when)}, ${result}.`;
  }).join(' ');
}

import { canonical, type Field, type Input, type Reading, type Rule, type Value } from './domain.js';
import { execute, validInput } from './evaluate.js';

export type Witness = {
  input: Input;
  results: { readingId: string; name: string; row: number; output: Input; evidence: Reading['evidence'] }[];
  wording: string[];
};
export function compare(rule: Rule, readings: Reading[], candidates: Input[]): { checked: number; witnesses: Witness[]; errors: string[] } {
  const witnesses: Witness[] = [], errors: string[] = [];
  let checked = 0;
  for (const input of candidates) {
    if (!validInput(input, rule.input_schema)) continue;
    try {
      const results = readings.map(r => {
        const { row, output } = execute(r.decision_table, input, rule.output_schema);
        return { readingId: r.id, name: r.name, row, output, evidence: r.evidence.filter(e => e.row === row) };
      });
      checked++;
      if (new Set(results.map(r => canonical(r.output))).size > 1) {
        witnesses.push({ input, results, wording: [...new Set(results.flatMap(r => {
          const focused = r.evidence.filter(e => e.quote !== rule.policy_text);
          return (focused.length ? focused : r.evidence).map(e => e.quote);
        }))] });
      }
    } catch (error) { if (errors.length < 10) errors.push(`${canonical(input)}: ${String(error)}`); }
  }
  return { checked, witnesses, errors };
}
// Bounded reproducible boundary search, independent of fixture expected answers.
export function generateCandidates(rule: Rule, readings: Reading[] = [], limit = 800): Input[] {
  const constants = new Set<number>([0, 1, 2, 10, 100]);
  for (const match of rule.policy_text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) constants.add(Number(match[0].replaceAll(',', '')));
  function walk(x: unknown): void {
    if (typeof x === 'number') constants.add(x);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === 'object') Object.values(x).forEach(walk);
  }
  readings.forEach(r => walk(r.decision_table));
  const nearby = [...constants].filter(Number.isFinite).flatMap(n => [n, n - 1, n + 1, n - 0.5, n - 0.01]);
  function values(f: Field): Value[] {
    if (f.enum) return f.enum;
    if (f.type === 'boolean') return [false, true];
    if (f.type === 'utc_datetime') return ['2026-10-30T00:00:00Z','2026-10-30T23:00:00Z','2026-11-01T00:00:00Z','2026-11-01T22:59:59Z','2026-11-01T23:00:00Z'];
    if (f.type === 'string') return ['', 'standard'];
    if (f.type === 'array') {
      const items = values(f.items!).slice(0, 15);
      return items.flatMap(x => [[x], [x, x], [x, items.at(-1)!]]).filter(x => x.length >= (f.min_items ?? 0) && x.length <= (f.max_items ?? 100));
    }
    return [...new Set([f.minimum ?? 0, f.maximum ?? 10000, ...nearby])].filter(n => (f.type !== 'integer' || Number.isInteger(n)) && n >= (f.minimum ?? -Infinity) && n <= (f.maximum ?? Infinity)).slice(0, 80);
  }
  const fields = Object.entries(rule.input_schema.fields).map(([k, f]) => [k, values(f)] as const);
  const candidates = new Map<string, Input>();
  function add(input: Input): void { if (validInput(input, rule.input_schema)) candidates.set(canonical(input), input); }
  const product = fields.reduce((n, [, v]) => n * v.length, 1);
  if (product <= limit * 3) {
    function cart(i: number, input: Input): void {
      if (i === fields.length) { add({ ...input }); return; }
      const [key, v] = fields[i]!;
      for (const value of v) cart(i + 1, { ...input, [key]: value });
    }
    cart(0, {});
  } else {
    let seed = 42;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
    for (let i = 0; i < limit * 5 && candidates.size < limit; i++) {
      add(Object.fromEntries(fields.map(([key, v]) => [key, v[Math.floor(random() * v.length)]!])));
    }
  }
  return [...candidates.values()].slice(0, limit);
}

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export type Value = number | boolean | string | Value[];
export type Input = Record<string, Value>;
export type Expr = Value | { field: string } | { op: string; args: Expr[] };
export type Table = { hit_policy: 'FIRST'; rows: { when: Expr; result: Record<string, Expr> }[] };
export type Field = {
  type: 'integer' | 'number' | 'boolean' | 'string' | 'utc_datetime' | 'array';
  description?: string; minimum?: number; maximum?: number; enum?: Value[];
  min_items?: number; max_items?: number; items?: Field;
};
export type InputSchema = { additional_fields: false; fields: Record<string, Field>; constraints: Expr[] };
export type OutputSchema = { type: 'object'; fields: Record<string, Field> };
export type Rule = {
  id: string; domain: string; policy_text: string;
  input_schema: InputSchema; output_schema: OutputSchema;
};
export type Evidence = { row: number; quote: string; explanation: string };
export type Reading = {
  id: string; name: string; interpretation: string; decision_table: Table; evidence: Evidence[];
};
export type Fixture = Rule & {
  title: string; classification: string; ambiguity: { span: string; summary: string } | null;
  readings: Omit<Reading, 'evidence'>[];
  disagreement_cases: Case[]; agreement_cases: Case[]; resolution_question: string | null;
};
export type Case = { id: string; inputs: Input; expected_by_reading: Record<string, Input>; why: string };
export type Dataset = {
  fixtures: Fixture[]; shared_conventions: string[]; expression_language: unknown;
};
export function dataset(): Dataset {
  // Works from the built CLI regardless of the caller's working directory.
  return JSON.parse(readFileSync(resolve(__dirname, '../../docs/prep/rulefork_fixtures.json'), 'utf8'));
}
export function publicRule(f: Rule): Rule {
  const { id, domain, policy_text, input_schema, output_schema } = f;
  return { id, domain, policy_text, input_schema, output_schema };
}
export function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (object(value)) return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
}

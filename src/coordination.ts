import { canonical, object, type Input, type Reading, type Rule } from './domain.js';
import { compare, generateCandidates } from './search.js';

export type Candidate = {
  id: string; quote: string; reading: string; rationale: string; claimedBy?: number;
};
export type Duplicate = { reader: number; revision: number; matches: string; basis: string };
export type ReaderOutcome = { reader: number; status: string; reason: string; alternativeAttempts: number };

// Scout proposals are hypotheses, never evidence of ambiguity by themselves.
export function parseCandidates(raw: unknown, policy: string): Candidate[] {
  if (!object(raw) || !Array.isArray(raw.candidates) || raw.candidates.length > 6) throw new Error('Scout must return at most 6 candidates');
  const result: Candidate[] = [];
  for (const c of raw.candidates) {
    if (!object(c) || !['quote', 'reading', 'rationale'].every(k => typeof c[k] === 'string' && (c[k] as string).trim().length > 0)) throw new Error('Malformed scout candidate');
    if (!policy.includes(c.quote as string)) throw new Error('Scout quote is not an exact substring');
    if (!result.some(r => r.quote === c.quote && r.reading === c.reading)) {
      result.push({ id: `S${result.length + 1}`, quote: c.quote as string, reading: c.reading as string, rationale: c.rationale as string });
    }
  }
  return result;
}

export function matchingReading(rule: Rule, draft: Reading, accepted: Reading[], inputs: Input[]): { reading: Reading; basis: string } | undefined {
  for (const reading of accepted) {
    if (canonical(reading.decision_table) === canonical(draft.decision_table)) return { reading, basis: 'identical decision table' };
    const result = compare(rule, [reading, draft], [...inputs, ...generateCandidates(rule, [reading, draft])]);
    if (result.checked > 0 && result.errors.length === 0 && result.witnesses.length === 0) {
      return { reading, basis: `same outputs on ${result.checked} probes (not proof of equivalence)` };
    }
  }
  return undefined;
}

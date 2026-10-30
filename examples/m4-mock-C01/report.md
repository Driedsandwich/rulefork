# RuleFork Evidence

**MOCK — scripted fixture replay; no provider calls or live interpretation claims.**

Run: `f055de7b-9386-4d2e-ae30-8a5a41d50891` · Rule: C01

> Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold.

**No disagreement found on 155 tested inputs; 1 distinct reading(s) retained.** 2 reader(s) reported no additional supported reading after review. This is not a proof of unambiguity or equivalence.

Distinct accepted readings: 1 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.000000

## Decision for the rule author

No confirmed split to clarify. Do not invent a competing wording; review any missing work and the limits of the search below.

## Counterexamples

No disagreement found among the accepted readings on the tested inputs.

## Shared exploration

0 scout hypotheses; 2 matching drafts triggered alternative search. Hypotheses are not accepted interpretations.

- I1: no_alternative; 1 alternative request(s). MOCK: all curated fixture readings are represented; the fixture supplies no additional supported choice.
- I2: accepted; 0 alternative request(s). Supported reading with a distinct table/output on current probes
- I3: no_alternative; 1 alternative request(s). MOCK: all curated fixture readings are represented; the fixture supplies no additional supported choice.

## Readings and evidence

### I2: Explicit post-voucher rule

Apply the stated inclusive threshold after vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |
| 1 | true | {"shipping":600} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |

## Critic and execution

The critic reviewed 6 drafts; 1 were sent back. 0 proposed inputs were invalid and excluded.

- I1, revision 0: Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"

## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

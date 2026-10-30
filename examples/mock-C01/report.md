# RuleFork Evidence

**MOCK — scripted fixture replay; no provider calls or live interpretation claims.**

Run: `e2bc597e-8407-4fff-a459-eb507c34be6f` · Rule: C01

> Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold.

**All 3 accepted readings agree on 155 tested inputs.** No ambiguity found in this search. This is not a proof of equivalence.

Accepted readings: 3/3 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.000000

## Readings and evidence

### I1: Explicit post-voucher rule

Apply the stated inclusive threshold after vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |
| 1 | true | {"shipping":600} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |

### I2: Explicit post-voucher rule

Apply the stated inclusive threshold after vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |
| 1 | true | {"shipping":600} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |

### I3: Explicit post-voucher rule

Apply the stated inclusive threshold after vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |
| 1 | true | {"shipping":600} | Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold. | Apply the stated inclusive threshold after vouchers. |

## Counterexamples

No disagreement found among the accepted readings on the tested inputs.

## Critic and execution

The critic reviewed 4 drafts; 1 were sent back. 0 proposed inputs were invalid and excluded.

- I1, revision 0: Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"

## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

# RuleFork Evidence

**MOCK — scripted fixture replay; no provider calls or live interpretation claims.**

Run: `4efa6f1f-4767-4397-90c7-c34d08b51354` · Rule: A01

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**Disagreement found** on 31 of 155 tested inputs.

Distinct accepted readings: 2 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.000000

## Decision for the rule author

Review 1 group(s) of disagreements, representing 31 observed witnesses. Choose the intended reading, replace the ambiguous wording, and rerun these inputs against the clarified rule.

**Exact source wording implicated by the accepted readings:**

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

> orders of 5,000 credits or more

These are exact evidence spans, not a proven minimal ambiguous substring. The interpretations below explain which meaning changes.

**Suggested clarified wording — choose one option:**

Drafts are generated from the accepted tables, using the shared contract field names with spaces. They are proposals for author review, not newly validated policies. Preserve the contract definitions and units when adopting one.

Input terms in these drafts:

- **merchandise total** (`merchandise_total`): Merchandise value before vouchers, in credits.
- **voucher** (`voucher`): Voucher reduction, in credits.

- **I2: Before vouchers** — Apply the following conditions in order; stop at the first match. If (merchandise total is at least 5000), set shipping to 0. Otherwise, set shipping to 600.
- **I3: After vouchers** — Apply the following conditions in order; stop at the first match. If ((merchandise total minus voucher) is at least 5000), set shipping to 0. Otherwise, set shipping to 600.

## Counterexamples

Cases are grouped only when every reading has the same output, matched row and evidence quotes. Each group starts with its smallest observed input by total numeric magnitude/string or array content, then tries bounded reductions while preserving the group. All required fields remain. This is local simplification, not a globally minimal witness or proof of equivalence.

### Group 1 — 31 observed witness(es)

Representative (smallest observed): {"merchandise_total":5000,"voucher":1}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Why the readings split here:**

- **I2**: Use the merchandise value before vouchers. Exact wording: “Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.” — Use the merchandise value before vouchers. Exact wording: “orders of 5,000 credits or more” — Interpretive choice: The threshold does not say whether an order is valued before or after vouchers.
- **I3**: Use the merchandise value after vouchers. Exact wording: “Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.” — Use the merchandise value after vouchers. Exact wording: “orders of 5,000 credits or more” — Interpretive choice: The threshold does not say whether an order is valued before or after vouchers.

Showing 1 of 1 groups. All 31 original witnesses remain in report.json; reduced representatives do not change the run's counts.

## Shared exploration

2 scout hypotheses; 3 matching drafts triggered alternative search. Hypotheses are not accepted interpretations.

- S1 (claimed by I3): Use the merchandise value before vouchers. — quote: orders of 5,000 credits or more
- S2 (claimed by I1): Use the merchandise value after vouchers. — quote: orders of 5,000 credits or more
- I1: no_alternative; 2 alternative request(s). MOCK: all curated fixture readings are represented; the fixture supplies no additional supported choice.
- I2: accepted; 0 alternative request(s). Supported reading with a distinct table/output on current probes
- I3: accepted; 1 alternative request(s). Supported reading with a distinct table/output on current probes

## Readings and evidence

### I2: Before vouchers

Use the merchandise value before vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value before vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |
| 1 | true | {"shipping":600} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value before vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |

### I3: After vouchers

Use the merchandise value after vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value after vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |
| 1 | true | {"shipping":600} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value after vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |

## Critic and execution

The critic reviewed 7 drafts; 1 were sent back. 0 proposed inputs were invalid and excluded.

- I1, revision 0: Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"

## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

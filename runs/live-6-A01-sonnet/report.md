# RuleFork Evidence

**LIVE — provider-generated interpretations; human review required.**

Run: `448a399f-d471-4528-ab5e-a89e54cc35b8` · Rule: A01

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**Disagreement found** on 35 of 165 tested inputs.

Distinct accepted readings: 2 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.092160

## Decision for the rule author

Review 1 group(s) of disagreements, representing 35 observed witnesses. Choose the intended reading, replace the ambiguous wording, and rerun these inputs against the clarified rule.

**Exact source wording implicated by the accepted readings:**

> Shipping is free on orders of 5,000 credits or more.

> Otherwise, shipping costs 600 credits.

> Vouchers reduce the amount payable for merchandise.

These are exact evidence spans, not a proven minimal ambiguous substring. The interpretations below explain which meaning changes.

**Suggested clarified wording — choose one option:**

Drafts are generated from the accepted tables, using the shared contract field names with spaces. They are proposals for author review, not newly validated policies. Preserve the contract definitions and units when adopting one.

Input terms in these drafts:

- **merchandise total** (`merchandise_total`): Merchandise value before vouchers, in credits.
- **voucher** (`voucher`): Voucher reduction, in credits.

- **I1: Threshold on merchandise total before vouchers** — Apply the following conditions in order; stop at the first match. If (merchandise total is at least 5000), set shipping to 0. Otherwise, set shipping to 600.
- **I3: Threshold on post-voucher merchandise amount** — Apply the following conditions in order; stop at the first match. If ((merchandise total minus voucher) is at least 5000), set shipping to 0. Otherwise, set shipping to 600.

## Counterexamples

Cases are grouped only when every reading has the same output, matched row and evidence quotes. Each group starts with its smallest observed input by total numeric magnitude/string or array content, then tries bounded reductions while preserving the group. All required fields remain. This is local simplification, not a globally minimal witness or proof of equivalence.

### Group 1 — 35 observed witness(es)

Representative (smallest observed): {"merchandise_total":5000,"voucher":1}

| Reading | Result | Matched row |
| --- | --- | --- |
| I1: Threshold on merchandise total before vouchers | {"shipping":0} | 0 |
| I3: Threshold on post-voucher merchandise amount | {"shipping":600} | 1 |

**Why the readings split here:**

- **I1**: The free-shipping threshold is tested against merchandise_total (the order value before vouchers). Vouchers only reduce the amount payable for merchandise and do not affect the shipping charge. This is an assumption: the text says 'orders of 5,000 credits or more' without saying whether the post-voucher amount is used. Exact wording: “Shipping is free on orders of 5,000 credits or more.” — Merchandise total of at least 5,000 gives free shipping. Assumption: order size is measured by merchandise_total before vouchers.
- **I3**: The free-shipping threshold is tested against the merchandise amount payable after vouchers (merchandise_total minus voucher). Assumption: 'orders of 5,000 credits or more' refers to the amount payable for merchandise, which the policy does not explicitly state. Shipping is 0 if that net amount is at least 5,000, else 600. The voucher does not otherwise change the shipping charge. Exact wording: “Otherwise, shipping costs 600 credits.” — Fallback: any order not meeting the free-shipping threshold pays 600 credits.

Showing 1 of 1 groups. All 35 original witnesses remain in report.json; reduced representatives do not change the run's counts.

## Shared exploration

3 scout hypotheses; 3 matching drafts triggered alternative search. Hypotheses are not accepted interpretations.

- S1 (claimed by I2): The 5,000-credit threshold is tested against merchandise_total before vouchers are applied (the order's gross value). — quote: Shipping is free on orders of 5,000 credits or more.
- S2 (claimed by I3): The threshold is tested against the post-voucher merchandise amount (merchandise_total minus voucher), so a voucher can push an order below 5,000 and cause the 600 charge. — quote: Shipping is free on orders of 5,000 credits or more.
- S3 (claimed by I2): Vouchers apply only to merchandise and not to the shipping charge, so shipping is a flat 0 or 600 regardless of voucher. — quote: Vouchers reduce the amount payable for merchandise.
- I1: accepted; 0 alternative request(s). Supported reading with a distinct table/output on current probes
- I2: no_alternative; 2 alternative request(s). The claimed candidate S3 says vouchers apply only to merchandise and leave the shipping charge unchanged, so shipping is a flat 0 or 600. Shipping then depends only on the threshold test. If the test uses merchandise_total, the table is identical to I1. If it uses merchandise_total minus voucher, the table is identical to I3. S1 is the same as I1, and S2 is the same as I3. S3 adds no new table, because the text only says vouchers reduce the amount payable for merchandise. It never says vouchers reduce the 600 charge, so a voucher-adjusted shipping fee would be an invented rule. Combining the bases does not help either. Because the schema requires voucher &lt;= merchandise_total, 'either gross or net at least 5,000' collapses to the gross test (I1). 'Both at least 5,000' collapses to the net test (I3). The text gives no other threshold, tier, or partial-discount rule. So no text-supported reading beyond I1 and I3 exists.
- I3: accepted; 1 alternative request(s). Supported reading with a distinct table/output on current probes

## Readings and evidence

### I1: Threshold on merchandise total before vouchers

The free-shipping threshold is tested against merchandise_total (the order value before vouchers). Vouchers only reduce the amount payable for merchandise and do not affect the shipping charge. This is an assumption: the text says 'orders of 5,000 credits or more' without saying whether the post-voucher amount is used.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. | Merchandise total of at least 5,000 gives free shipping. Assumption: order size is measured by merchandise_total before vouchers. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | Fallback for all other orders is 600 credits. |

### I3: Threshold on post-voucher merchandise amount

The free-shipping threshold is tested against the merchandise amount payable after vouchers (merchandise_total minus voucher). Assumption: 'orders of 5,000 credits or more' refers to the amount payable for merchandise, which the policy does not explicitly state. Shipping is 0 if that net amount is at least 5,000, else 600. The voucher does not otherwise change the shipping charge.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more.<br>Vouchers reduce the amount payable for merchandise. | Free shipping when order size is at least 5,000. Assumption (unresolved in the text): order size is measured net of vouchers, i.e. merchandise_total minus voucher.<br>Supports measuring the merchandise amount after the voucher reduction; the text does not confirm this is the eligibility base. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | Fallback: any order not meeting the free-shipping threshold pays 600 credits. |

## Critic and execution

The critic reviewed 6 drafts; 0 were sent back. 0 proposed inputs were invalid and excluded.


## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

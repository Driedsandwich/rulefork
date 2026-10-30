# RuleFork Evidence

**MOCK — scripted fixture replay; no provider calls or live interpretation claims.**

Run: `a6929cc9-e36f-4707-874b-0c77f91edd01` · Rule: A01

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**Disagreement found** on 31 of 155 tested inputs.

Distinct accepted readings: 2 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.000000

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

## Counterexamples

### Witness 1

Input: {"merchandise_total":10000,"voucher":10000}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 2

Input: {"merchandise_total":10000,"voucher":5001}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 3

Input: {"merchandise_total":5000,"voucher":1}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 4

Input: {"merchandise_total":5000,"voucher":2}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 5

Input: {"merchandise_total":5000,"voucher":3}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 6

Input: {"merchandise_total":5000,"voucher":10}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 7

Input: {"merchandise_total":5000,"voucher":9}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 8

Input: {"merchandise_total":5000,"voucher":11}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 9

Input: {"merchandise_total":5000,"voucher":100}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 10

Input: {"merchandise_total":5000,"voucher":99}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Before vouchers | {"shipping":0} | 0 |
| I3: After vouchers | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

Showing 10 of 31 witnesses; all are in report.json.

## Critic and execution

The critic reviewed 7 drafts; 1 were sent back. 0 proposed inputs were invalid and excluded.

- I1, revision 0: Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"

## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

# RuleFork Evidence

**MOCK — scripted fixture replay; no provider calls or live interpretation claims.**

Run: `50bbc765-26ed-4887-93e2-7797907cc1c9` · Rule: A01

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**Disagreement found** on 31 of 155 tested inputs.

Accepted readings: 3/3 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.000000

## Readings and evidence

### I1: Before vouchers

Use the merchandise value before vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value before vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |
| 1 | true | {"shipping":600} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value before vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |

### I2: After vouchers

Use the merchandise value after vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value after vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |
| 1 | true | {"shipping":600} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value after vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |

### I3: Before vouchers

Use the merchandise value before vouchers.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value before vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |
| 1 | true | {"shipping":600} | Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.<br>orders of 5,000 credits or more | Use the merchandise value before vouchers.<br>Interpretive choice: The threshold does not say whether an order is valued before or after vouchers. |

## Counterexamples

### Witness 1

Input: {"merchandise_total":10000,"voucher":10000}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 2

Input: {"merchandise_total":10000,"voucher":5001}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 3

Input: {"merchandise_total":5000,"voucher":1}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 4

Input: {"merchandise_total":5000,"voucher":2}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 5

Input: {"merchandise_total":5000,"voucher":3}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 6

Input: {"merchandise_total":5000,"voucher":10}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 7

Input: {"merchandise_total":5000,"voucher":9}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 8

Input: {"merchandise_total":5000,"voucher":11}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 9

Input: {"merchandise_total":5000,"voucher":100}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

### Witness 10

Input: {"merchandise_total":5000,"voucher":99}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: After vouchers | {"shipping":600} | 1 |
| I3: Before vouchers | {"shipping":0} | 0 |
| I1: Before vouchers | {"shipping":0} | 0 |

**Wording implicated by these readings:**

> orders of 5,000 credits or more

Showing 10 of 31 witnesses; all are in report.json.

## Critic and execution

The critic reviewed 4 drafts; 1 were sent back. 0 proposed inputs were invalid and excluded.

- I1, revision 0: Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 0: quote is not an exact substring: "[deliberately unsupported mock quote]"; Row 1: quote is not an exact substring: "[deliberately unsupported mock quote]"

## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

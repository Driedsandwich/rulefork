# RuleFork Evidence

**LIVE — provider-generated interpretations; human review required.**

Run: `ab320f14-5bb8-45dc-96f6-00449fc02e79` · Rule: A01

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**Disagreement found** on 35 of 164 tested inputs.

Distinct accepted readings: 2 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.090971

## Shared exploration

4 scout hypotheses; 3 matching drafts triggered alternative search. Hypotheses are not accepted interpretations.

- S1 (claimed by I1): The 5,000-credit threshold is tested against merchandise_total before vouchers are applied. — quote: Shipping is free on orders of 5,000 credits or more.
- S2 (claimed by I3): The threshold is tested against the amount payable after vouchers (merchandise_total minus voucher). — quote: Shipping is free on orders of 5,000 credits or more.
- S3 (claimed by I3): Vouchers lower only the merchandise amount payable. They do not change the order size used for the free-shipping test, and shipping is unaffected. — quote: Vouchers reduce the amount payable for merchandise.
- S4 (unclaimed): The voucher reduction counts toward the order amount for the threshold, so the qualifying amount is merchandise_total minus voucher. — quote: Vouchers reduce the amount payable for merchandise.
- I1: accepted; 1 alternative request(s). Supported reading with a distinct table/output on current probes
- I2: accepted; 0 alternative request(s). Supported reading with a distinct table/output on current probes
- I3: no_alternative; 2 alternative request(s). The claimed candidate S3 says vouchers do not change the order size used for the free-shipping test and do not affect shipping. That produces the same table as existing reading I2: shipping is 0 if merchandise_total &gt;= 5000, otherwise 600. No input separates them, so S3 adds nothing new. The other candidates also duplicate existing readings. S1 is the same as I2. S2 and S4 both test merchandise_total minus voucher against 5000, which is the same as I1. The text offers only two bases for the threshold, pre-voucher and post-voucher. Both are already covered. The output is only the shipping charge, and the policy gives no voucher-dependent shipping amount or other threshold. A further reading, such as a mixed rule or a different fee, would need policy text that is not there.

## Readings and evidence

### I1: Threshold on post-voucher amount payable

Shipping is 0 when merchandise_total minus voucher (the amount payable for merchandise after vouchers) is at least 5000. Otherwise shipping is 600. Unresolved assumption: the text does not say that the threshold uses the post-voucher amount. This reading treats the order amount as the amount payable after the voucher, because the last sentence says vouchers reduce that amount. For merchandise_total 5000 and voucher 1000, this reading gives 600 while the pre-voucher reading gives 0.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more.<br>Vouchers reduce the amount payable for merchandise. | Free shipping when the order amount is at least 5000. Assumption, not stated in the text: the order amount is the post-voucher amount payable, merchandise_total minus voucher.<br>This sentence supports measuring the order by the reduced amount payable. The text leaves open whether the threshold uses that amount. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | The fallback row charges 600 credits when the threshold is not met. |

### I2: Threshold on pre-voucher merchandise total

Shipping is 0 when merchandise_total (the order value before vouchers) is at least 5000. Otherwise shipping is 600. Unresolved assumption: the text does not say whether the threshold uses the pre-voucher or post-voucher amount. This reading treats the order size as the pre-voucher merchandise total, so vouchers do not affect shipping.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. | Free shipping when the order value, taken here as merchandise_total before vouchers, is at least 5000. This is an assumption, because the text does not say which basis the threshold uses. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | The fallback row charges 600 credits for every order below the threshold. |

## Counterexamples

### Witness 1

Input: {"merchandise_total":10000,"voucher":10000}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 2

Input: {"merchandise_total":10000,"voucher":5001}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 3

Input: {"merchandise_total":5000,"voucher":1}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 4

Input: {"merchandise_total":5000,"voucher":2}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 5

Input: {"merchandise_total":5000,"voucher":3}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 6

Input: {"merchandise_total":5000,"voucher":10}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 7

Input: {"merchandise_total":5000,"voucher":9}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 8

Input: {"merchandise_total":5000,"voucher":11}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 9

Input: {"merchandise_total":5000,"voucher":100}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

### Witness 10

Input: {"merchandise_total":5000,"voucher":99}

| Reading | Result | Matched row |
| --- | --- | --- |
| I2: Threshold on pre-voucher merchandise total | {"shipping":0} | 0 |
| I1: Threshold on post-voucher amount payable | {"shipping":600} | 1 |

**Wording implicated by these readings:**

> Shipping is free on orders of 5,000 credits or more.
> Otherwise, shipping costs 600 credits.

Showing 10 of 35 witnesses; all are in report.json.

## Critic and execution

The critic reviewed 6 drafts; 0 were sent back. 0 proposed inputs were invalid and excluded.


## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

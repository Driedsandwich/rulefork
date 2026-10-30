# RuleFork Evidence

**LIVE — provider-generated interpretations; human review required.**

Run: `519194d6-8c5a-4df2-99ae-d8f232b3dd47` · Rule: A01

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**All 3 accepted readings agree on 159 tested inputs.** No ambiguity found in this search. This is not a proof of equivalence.

Accepted readings: 3/3 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.017767

## Readings and evidence

### I1: Shipping Policy Evaluation

Shipping is determined by whether the merchandise total is 5,000 credits or more. Vouchers reduce the amount payable for merchandise, but the policy specifies that the shipping threshold depends directly on the merchandise total before vouchers (merchandise_total), as the text states 'Shipping is free on orders of 5,000 credits or more' and separately notes that 'Vouchers reduce the amount payable for merchandise' without altering the threshold definition.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. | Establishes that if the merchandise total is greater than or equal to 5,000 credits, the shipping charge is 0. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | Serves as the fallback rule when the merchandise total is less than 5,000 credits. |

### I2: Shipping Policy Evaluation

Shipping is free if the merchandise total before vouchers is 5,000 credits or more. Otherwise, shipping costs 600 credits. The mention of vouchers reducing the amount payable for merchandise clarifies that the merchandise total refers to the base merchandise value rather than the post-voucher total.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. | Establishes the condition where shipping is 0 credits when merchandise_total is greater than or equal to 5000. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | Provides the fallback shipping charge of 600 credits when the order total is below 5000 credits. |

### I3: A01_Shipping

Shipping is determined by evaluating the merchandise total before vouchers against the 5,000 credit threshold. Vouchers reduce merchandise value for payment but do not change the shipping threshold determination.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. | Defines the condition where merchandise total is greater than or equal to 5,000 credits, resulting in zero shipping charges. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | Fallback condition for orders below 5,000 credits, setting shipping to 600 credits. |

## Counterexamples

No disagreement found among the accepted readings on the tested inputs.

## Critic and execution

The critic reviewed 3 drafts; 0 were sent back. 0 proposed inputs were invalid and excluded.


## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

# RuleFork Evidence

**LIVE — provider-generated interpretations; human review required.**

Run: `7450541f-059d-47ee-93ea-ca4d8dede4ec` · Rule: A01

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

**INCOMPLETE — do not conclude agreement or treat any witnesses as fully reviewed.**

Distinct accepted readings: 1 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.097511

## Shared exploration

0 scout hypotheses; 2 matching drafts triggered alternative search. Hypotheses are not accepted interpretations.

- I1: no_alternative; 1 alternative request(s). The existing reading I3 captures the only text-supported interpretation of this policy. The policy text explicitly states: 'Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.' The first two sentences establish a binary shipping rule based solely on merchandise_total. The third sentence explicitly clarifies that vouchers apply to merchandise, not to shipping. The phrase 'amount payable for merchandise' directly excludes shipping from voucher application. No plausible alternative reading emerges: (1) vouchers could not reduce the shipping threshold because the policy fixes the threshold at 5,000 credits before any voucher language appears; (2) vouchers could not reduce the final shipping charge because the policy explicitly separates their scope to merchandise; (3) the free-shipping condition cannot hinge on post-voucher totals because the policy refers to 'orders of 5,000 credits or more' without conditioning on voucher reductions. The text's sequencing and explicit scope limitation ('reduce the amount payable for merchandise') foreclose alternative constructions. I3's decision table correctly implements this single reading.
- I2: no_alternative; 1 alternative request(s). The existing reading I3 correctly interprets the policy text with full fidelity. The policy contains two mutually exhaustive conditions: (1) 'Shipping is free on orders of 5,000 credits or more' establishes a threshold based on merchandise_total, and (2) 'Otherwise, shipping costs 600 credits' provides the fallback. The third sentence, 'Vouchers reduce the amount payable for merchandise,' explicitly scopes voucher application to merchandise only, not to shipping charges. No plausible alternative reading exists that is supported by the text. The voucher field is present in the input schema but the policy unambiguously excludes it from the shipping calculation. Any reading that incorporated voucher into the shipping threshold (e.g., 'shipping is free if merchandise_total - voucher &gt;= 5000') would contradict the explicit statement that vouchers affect merchandise payability, not shipping. The policy is complete and unambiguous on this decision.
- I3: accepted; 0 alternative request(s). Supported reading with a distinct table/output on current probes

## Readings and evidence

### I3: Shipping charge based on merchandise total before vouchers

Shipping is free when merchandise_total &gt;= 5000 credits, regardless of vouchers. Otherwise, shipping costs exactly 600 credits. The voucher parameter is provided in the input schema but the policy text does not indicate it modifies the shipping charge; vouchers reduce what is payable for merchandise, not for shipping.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"field":"merchandise_total"},5000]} | {"shipping":0} | Shipping is free on orders of 5,000 credits or more. | This row matches when merchandise_total &gt;= 5000, returning 0 shipping charge. |
| 1 | true | {"shipping":600} | Otherwise, shipping costs 600 credits. | This fallback row applies when merchandise_total &lt; 5000, returning 600 credits as the shipping charge. |

## Counterexamples

No confirmed disagreement; analysis incomplete.

## Critic and execution

The critic reviewed 6 drafts; 1 were sent back. 0 proposed inputs were invalid and excluded.

- I1, revision 0: The draft interpretation claims that vouchers do not affect the shipping eligibility threshold, but the policy text does not explicitly specify which value determines the 5,000 credit threshold. The policy states 'Shipping is free on orders of 5,000 credits or more' without defining whether 'orders' is measured before or after voucher reduction.; The draft's evidence quote 'Vouchers reduce the amount payable for merchandise' establishes that vouchers affect the order value, but the draft then asserts without textual support that this reduction does not apply to the shipping threshold. The policy does not state that the shipping decision is 'keyed to the original order value' or that it excludes voucher effects.; The input schema defines merchandise_total as 'Merchandise value before vouchers' and includes voucher as a separate required field, but the policy text itself does not reference these schema field names or explicitly state that the 5,000 threshold applies to the pre-voucher amount rather than the payable amount.; A plausible alternative reading exists: the 5,000 credit threshold could apply to the net amount after vouchers (merchandise_total minus voucher), since vouchers 'reduce the amount payable' and the policy conditions the shipping decision on 'orders.' The draft rejects this without showing the policy text explicitly resolves it in favor of the pre-voucher interpretation.

**Errors:**

- Scout: Error: Provider request failed (status 400)

## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

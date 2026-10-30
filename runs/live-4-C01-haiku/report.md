# RuleFork Evidence

**LIVE — provider-generated interpretations; human review required.**

Run: `d139cce7-a969-4a30-b707-88acd6347757` · Rule: C01

> Use the merchandise total after subtracting vouchers to decide shipping. If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits. Ignore shipping itself when testing the threshold.

**No disagreement found on 158 tested inputs; 1 distinct reading(s) retained.** 2 reader(s) reported no additional supported reading after review. This is not a proof of unambiguity or equivalence.

Distinct accepted readings: 1 · Peak concurrent requests: 4 · Estimated spent/reserved: $0.049266

## Shared exploration

6 scout hypotheses; 2 matching drafts triggered alternative search. Hypotheses are not accepted interpretations.

- S1 (claimed by I3): The comparison threshold (5,000 credits) applies to the net amount: merchandise_total minus voucher. — quote: Use the merchandise total after subtracting vouchers to decide shipping.
- S2 (claimed by I2): The threshold (5,000 credits) applies to merchandise_total alone; vouchers are subtracted only from the final shipping charge calculation, not from the threshold comparison. — quote: Use the merchandise total after subtracting vouchers to decide shipping.
- S3 (unclaimed): 'That amount' refers to the net amount (merchandise_total minus voucher) established in the prior sentence. — quote: If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits.
- S4 (unclaimed): 'That amount' refers to merchandise_total before any voucher subtraction, and the phrase 'after subtracting vouchers' was merely a description of a preparatory step, not a redefinition of what is compared. — quote: If that amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits.
- S5 (unclaimed): Do not include the 600-credit shipping fee in the threshold comparison; only use merchandise_total minus voucher. — quote: Ignore shipping itself when testing the threshold.
- S6 (unclaimed): If a shipping charge has already been applied or estimated elsewhere, exclude it from consideration; this is a clarification that shipping is not part of the input calculation rather than an instruction to subtract it from the threshold. — quote: Ignore shipping itself when testing the threshold.
- I1: accepted; 0 alternative request(s). Supported reading with a distinct table/output on current probes
- I2: no_alternative; 1 alternative request(s). The claimed candidate S2 proposes that vouchers are subtracted only from the shipping charge, not from the threshold comparison. This reading is explicitly contradicted by the text. The opening sentence 'Use the merchandise total after subtracting vouchers to decide shipping' unambiguously states that the amount *after subtracting vouchers* is the basis for the decision. The phrase 'to decide shipping' clarifies that this net amount determines whether shipping is 0 or 600 credits. The subsequent pronouns and clauses ('that amount', 'If that amount is at least 5,000 credits') refer back to this established net amount. S2 would require reinterpreting 'after subtracting vouchers' as a mere temporal note about order of operations while the decision rule reverts to using merchandise_total alone—but the text explicitly directs that the voucher-adjusted amount is what is used 'to decide shipping.' There is no textual support for subtracting vouchers only from the output shipping charge (which would be nonsensical: shipping is already a fixed 0 or 600 credits). Candidates S3, S4, S5, and S6 represent variations on pronoun reference or emphasis, but all resolve to the same decision logic as I1 (threshold comparison on net amount, shipping is 0 or 600). S4's claim that 'that amount' reverts to merchandise_total alone contradicts the proximate referent and the opening directive. S6's reading of 'ignore shipping itself' is grammatically permissible but produces identical output to S5 and I1. No candidate reading yields a materially different decision table that is also supported by the explicit text.
- I3: no_alternative; 1 alternative request(s). The claimed candidate S1 and the existing reading I1 are textually identical. S1 states: 'The comparison threshold (5,000 credits) applies to the net amount: merchandise_total minus voucher.' The existing reading I1 implements exactly this logic: it calculates net = merchandise_total - voucher and compares net &gt;= 5000. The opening sentence 'Use the merchandise total after subtracting vouchers to decide shipping' unambiguously establishes that the operative comparison amount is the post-voucher net. The pronoun 'that amount' in the second sentence refers directly to this defined net amount. S2, S4, and S6 propose readings that contradict explicit wording: S2 claims the threshold applies to merchandise_total alone, which directly conflicts with 'after subtracting vouchers'; S4 claims 'that amount' reverts to merchandise_total despite the immediately preceding definition; S6 merely reframes the same input constraint without changing the calculation. S3 and S5 reinforce the existing reading rather than offer an alternative. The instruction 'Ignore shipping itself when testing the threshold' clarifies that the 600-credit shipping fee is not part of the threshold comparison—only the net merchandise amount is tested. No plausible text-supported reading exists that differs materially from I1 without contradicting explicit policy language.

## Readings and evidence

### I1: Threshold-based shipping decision

Calculate the net merchandise amount by subtracting the voucher from the merchandise total. If this net amount is at least 5,000 credits, shipping is 0 credits; otherwise shipping is 600 credits.

| Row | When (FIRST match) | Result | Exact evidence | Explanation |
| --- | --- | --- | --- | --- |
| 0 | {"op":"ge","args":[{"op":"sub","args":[{"field":"merchandise_total"},{"field":"voucher"}]},5000]} | {"shipping":0} | If that amount is at least 5,000 credits, shipping is 0 credits<br>Use the merchandise total after subtracting vouchers to decide shipping | This clause establishes the first condition: when the net merchandise total (after vouchers) meets or exceeds 5,000 credits, the output is 0 shipping.<br>This opening instruction defines the operative amount to be tested: merchandise_total minus voucher, not the raw merchandise_total. |
| 1 | true | {"shipping":600} | otherwise shipping is 600 credits | The 'otherwise' clause provides the fallback result when the net amount is below 5,000 credits, yielding 600 shipping. |

## Counterexamples

No disagreement found among the accepted readings on the tested inputs.

## Critic and execution

The critic reviewed 5 drafts; 0 were sent back. 0 proposed inputs were invalid and excluded.


## Limits

Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.

See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.

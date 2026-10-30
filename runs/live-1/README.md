# Live run 1 — real live run, failed ambiguity detection

This is the original **real Gemini live run**, not mock output. Its artifacts are preserved unchanged.

- Run ID: `519194d6-8c5a-4df2-99ae-d8f232b3dd47`.
- Provider/model: Gemini / `gemini-3.5-flash-lite`.
- Input: fixture A01, with unresolved wording about whether the 5,000-credit shipping threshold uses merchandise value before or after vouchers.
- Observed result: three identical executable before-voucher tables, all accepted by the critic; **0 disagreements over 159 tested inputs**.
- Failure: the system missed the fixture's known ambiguity. Execution completed, but the product's ambiguity-detection objective failed. The original report's `agreement_on_tested_inputs` status is a recorded result, not evidence that A01 is unambiguous.

Evidence: [report](report.md), [structured report](report.json), [task/attempt trace](trace.jsonl).

The revised implementation adds concurrent scouting, shared candidate claims, duplicate detection and bounded alternative requests. `test/convergence.test.ts` replays these recorded initial tables offline, then scripts responses to the alternative requests. A successful offline repair is **not** a new successful live result. The owner must rerun live mode to measure the change.

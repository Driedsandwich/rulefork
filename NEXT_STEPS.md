# RuleFork Evidence handoff

## Current result

**M3 reliability changes pass offline verification. Live recovery and successful ambiguity detection remain unverified.** No provider calls were made during M3.

Historical evidence is preserved in `runs/`: [live-1](runs/live-1/README.md) has three identical A01 readings and no disagreements; [Gemini A01](runs/live-2-A01/summary.json) and [Gemini C01](runs/live-2-C01/summary.json) have zero accepted readings after 429/503 failures; [Haiku A01](runs/live-3-A01-haiku/summary.json) has one before-voucher reading and a Scout HTTP 400. The summaries were extracted from supplied `out/` artifacts, not newly produced provider runs. Old error bodies are unavailable.

The likely Scout cause is its former `maxItems: 6` constraint: Mozaik forwards it unchanged, while the installed Anthropic helper demotes it from the strict schema to descriptive text. M3 removes that wire constraint and retains host enforcement. An offline test proves the request path and SDK behavior; it cannot prove the historical server's reason. [Source evidence](docs/API_NOTES.md#m3-scout-http-400-diagnosis-offline).

Changes remain in the working tree. No commit, dependency change, or reinstall was performed.

## What works

- TypeScript CLI with Mozaik 4.1.0 pinned exactly; existing tracked lockfile retained. Node 22.12+ is required by the installed dependency/runtime combination.
- Scout, three initial interpreters and hunter start overlapping Mozaik loops. A shared request guard admits up to four concurrent calls by default.
- Scout hypotheses include exact quotes. Readers whose tables match an accepted reading claim different candidates synchronously in shared state, see existing readings, and receive alternative requests.
- The critic checks support and can reject invented ambiguity even when quotes are real. Exact quote existence is checked independently by the host. No-alternative explanations are also reviewed.
- At most two repairs and two alternative requests per reader. Persistent duplicate output yields **INCOMPLETE**, not agreement. Equivalent names/tables are not counted as extra readings; finite behavioral probes and reader-supplied distinguishing inputs support comparison.
- All supplied **12 ambiguous fixtures and 3 controls** run offline. The prep file contains 15 total fixtures, not 15 ambiguous plus 3 controls; it remains unchanged.
- Executable FIRST decision tables, decimal arithmetic, candidate-input validation, Markdown/JSON reports, task/attempt JSONL traces and per-task overlap summary.
- Shared concurrency/RPM limiter and budget admission remain in place. Retries now use exponential backoff with jitter, honor Retry-After, and stop at retry-count, cumulative-wait, or run-deadline bounds.
- Failed attempts expose HTTP status and short sanitized diagnostics in trace and both reports, even if a later retry succeeds. Credentials, request objects, and raw headers are excluded.
- Partial output retains reviewed readings and executed witnesses, lists missing work, and never claims agreement from an incomplete exploration. An unavailable critic cannot accept a draft.
- Per-role model overrides use the selected provider; Gemini defaults to `gemini-3.5-flash`. Every configured model is registered and validated before calls.
- Gemini and Anthropic transport mapping, token caps, usage and disabled SDK retries are tested with offline HTTP stubs.

## What is mocked or unverified

Mock scouting, interpretations and hunter seeds use curated fixtures. Initial mock readers deliberately converge on one table, so the demo exercises shared alternative search. The mock critic compares with curated tables; its semantic rejections do not demonstrate a live critic's quality. One fabricated mock quote exercises repair. Mock latency is simulated, usage is unknown, and cost is zero. Execution, coordination, validation and trace collection are real.

The regression starts with the three **recorded live-1 tables**, then scripts supported alternatives and no-alternative responses. It proves that the host detects convergence and requests alternatives. It does not prove Gemini will supply those alternatives. The scout and critic may still share model blind spots or accept premature agreement. New-rule contract assumptions and account-specific costs also need live review. Planning rates are not verified prices.

## Run offline

With dependencies already installed, these commands work without network access:

```sh
npm run build
npm test
npm run demo
npm run trace -- examples/coordinated-mock-A01/trace.jsonl
```

Current examples: [A01 mock report](examples/coordinated-mock-A01/report.md) and [C01 mock report](examples/coordinated-mock-C01/report.md). [Verification](docs/VERIFICATION.md) records commands/results. Older examples preserve the first workflow.

## Next live validation

Set `GEMINI_API_KEY` in a local `.env` based on `.env.example`. Keep credentials out of git. Review planning rates, the USD admission budget, request limits and deadline. Use fresh output directories:

```sh
npm run build
npm run rulefork -- A01 --live --out out/m3-live-A01
npm run trace -- out/m3-live-A01/trace.jsonl
npm run rulefork -- C01 --live --out out/m3-live-C01
```

Default: `RULEFORK_PROVIDER=gemini`, model `gemini-3.5-flash`. Alternative: set `ANTHROPIC_API_KEY` and `RULEFORK_PROVIDER=anthropic`; leave `RULEFORK_MODEL` empty for `claude-haiku-4-5`. Use `my-rule.txt` instead of A01 for a new policy. Role overrides: `RULEFORK_MODEL_INTERPRETER`, `_SCOUT`, `_CRITIC`, `_HUNTER`, `_DISCOVERY` (each uses the full `RULEFORK_MODEL_` prefix). Empty overrides inherit `RULEFORK_MODEL`, then the provider default. All roles must use models registered for that provider. No additional model/account availability is claimed.

For A01, inspect whether the report contains grounded before/after-voucher readings and a real executed difference at `{merchandise_total:5000,voucher:600}`. In the trace, check `ambiguities.published`, `candidate.claimed`, `reading.duplicate` and `reading.alternative_requested`. For C01, require no fabricated competing reading. A reviewed `no_alternative` outcome is legitimate; budget or retry exhaustion must remain incomplete. Inspect `completeness`, `missingWork`, and `providerFailures`; partial witnesses apply only to accepted readings. Retry-After beyond the wait budget stops the task instead of retrying early. Do not increase costs blindly when quota is persistently exhausted. Preserve failed results as well as successes.

## Next three improvements, by scoring impact

1. **Validate M3 recovery and coordination live on A01 and C01 first.** Highest impact on usefulness (30), Mozaik use (30), and working behavior (25). Measure grounded witness recall, false positives, alternative requests, latency and actual usage. First confirm that a model follows shared claims and that the critic catches unsupported assumptions. Use the role-model configuration to compare model diversity only after a small run succeeds. Expand fixture coverage later within an explicit call/cost budget. Keep failed runs as evidence.
2. **Make counterexamples actionable for a rule owner.** Usefulness (30) and README clarity (15). Group equivalent witnesses, minimize their inputs, show precise conflicting spans, and accept a clarified rule to rerun the same witnesses. Keep the result grounded in executable before/after behavior.
3. **Use hunter feedback for targeted exploration beyond the current three-reader cap.** Mozaik coordination (30) and working behavior (25). Let execution errors or unexplored candidate spans trigger bounded, specific follow-up tasks. Record coverage and termination reasons; retain the current budget and anti-invention rules. Do not add an unbounded multi-agent loop.

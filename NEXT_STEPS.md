# RuleFork Evidence handoff

## Current result

**Live run 1 was real and failed ambiguity detection.** Gemini `gemini-3.5-flash-lite` produced three identical before-voucher tables for A01 and 0 disagreements over 159 inputs. [The recorded run](runs/live-1/README.md) is preserved, including the original report and trace. Its completed execution must not be described as successful ambiguity detection.

The revised coordination is implemented and tested offline. **No provider calls were made during this revision; the revised live behavior remains unverified.** All changes are left in the working tree for review; no commit or dependency reinstall was performed.

## What works

- TypeScript CLI with Mozaik 4.1.0 pinned exactly; existing tracked lockfile retained. Node 22.12+ is required by the installed dependency/runtime combination.
- Scout, three initial interpreters and hunter start overlapping Mozaik loops. A shared request guard admits up to four concurrent calls by default.
- Scout hypotheses include exact quotes. Readers whose tables match an accepted reading claim different candidates synchronously in shared state, see existing readings, and receive alternative requests.
- The critic checks support and can reject invented ambiguity even when quotes are real. Exact quote existence is checked independently by the host. No-alternative explanations are also reviewed.
- At most two repairs and two alternative requests per reader. Persistent duplicate output yields **INCOMPLETE**, not agreement. Equivalent names/tables are not counted as extra readings; finite behavioral probes and reader-supplied distinguishing inputs support comparison.
- All supplied **12 ambiguous fixtures and 3 controls** run offline. The prep file contains 15 total fixtures, not 15 ambiguous plus 3 controls; it remains unchanged.
- Executable FIRST decision tables, decimal arithmetic, candidate-input validation, Markdown/JSON reports, task/attempt JSONL traces and per-task overlap summary.
- Concurrency/RPM limiter, bounded provider retries, call budget, estimated-dollar admission stop, deadline and explicit incomplete-run reporting remain covered by tests.
- Gemini and Anthropic transport mapping, token caps, usage and disabled SDK retries are tested with offline HTTP stubs.

## What is mocked or unverified

Mock scouting, interpretations and hunter seeds use curated fixtures. Initial mock readers deliberately converge on one table, so the demo exercises shared alternative search. The mock critic compares with curated tables; its semantic rejections do not demonstrate a live critic's quality. One fabricated mock quote exercises repair. Mock latency is simulated, usage is unknown, and cost is zero. Execution, coordination, validation and trace collection are real.

The regression starts with the three **recorded live-1 tables**, then scripts supported alternatives and no-alternative responses. It proves that the host detects convergence and requests alternatives. It does not prove Gemini will supply those alternatives. The scout and critic may still share model blind spots or accept premature agreement. New-rule contract assumptions and account-specific costs also need live review. Planning rates are not verified prices.

## Run offline

`node_modules` is already installed in this checkout. Do not reinstall for this rerun.

```sh
npm run build
npm test
npm run demo
npm run trace -- examples/coordinated-mock-A01/trace.jsonl
```

Current examples: [A01 mock report](examples/coordinated-mock-A01/report.md) and [C01 mock report](examples/coordinated-mock-C01/report.md). [Verification](docs/VERIFICATION.md) records commands/results. Older examples preserve the first workflow.

## Owner: rerun live mode

Set `GEMINI_API_KEY` in a local `.env` based on `.env.example`. Keep credentials out of git. Review planning rates, the USD admission budget, request limits and deadline. Use fresh output directories:

```sh
npm run build
npm run rulefork -- A01 --live --out out/live-2-A01
npm run trace -- out/live-2-A01/trace.jsonl
npm run rulefork -- C01 --live --out out/live-2-C01
```

Default: `RULEFORK_PROVIDER=gemini`, model `gemini-3.5-flash-lite`. Alternative: set `ANTHROPIC_API_KEY` and `RULEFORK_PROVIDER=anthropic`; leave `RULEFORK_MODEL` empty for `claude-haiku-4-5`. Use `my-rule.txt` instead of A01 for a new policy. No account/model availability beyond the recorded Gemini run is claimed.

For A01, inspect whether the report contains grounded before/after-voucher readings and a real executed difference at `{merchandise_total:5000,voucher:600}`. In the trace, check `ambiguities.published`, `candidate.claimed`, `reading.duplicate` and `reading.alternative_requested`. For C01, require no fabricated competing reading. A reviewed `no_alternative` outcome is legitimate; budget or retry exhaustion must remain incomplete. Preserve failed results as well as successes.

## Next three improvements, by scoring impact

1. **Validate the redesigned coordination live against A01 and the controls, then the remaining fixtures.** Highest impact on usefulness (30), Mozaik use (30), and working behavior (25). Measure grounded witness recall, false positives, alternative requests, latency and actual usage. First confirm that a model follows shared claims and that the critic catches unsupported assumptions. Add model diversity only if these results justify it.
2. **Make counterexamples actionable for a rule owner.** Usefulness (30) and README clarity (15). Group equivalent witnesses, minimize their inputs, show precise conflicting spans, and accept a clarified rule to rerun the same witnesses. Keep the result grounded in executable before/after behavior.
3. **Use hunter feedback for targeted exploration beyond the current three-reader cap.** Mozaik coordination (30) and working behavior (25). Let execution errors or unexplored candidate spans trigger bounded, specific follow-up tasks. Record coverage and termination reasons; retain the current budget and anti-invention rules. Do not add an unbounded multi-agent loop.

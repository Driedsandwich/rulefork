# RuleFork Evidence handoff

## What works

- TypeScript CLI with Mozaik 4.1.0 pinned exactly and a committed lockfile.
- Three independent interpreter loops start alongside a hunter; evidence critique and bounded revision react to shared-state events.
- Validated FIRST decision tables, exact-substring evidence checks, decimal arithmetic, valid-input filtering, and executed counterexamples.
- All 12 ambiguous fixtures and 3 controls run offline. The provided file has 15 total fixtures, not 18.
- Markdown/JSON reports, JSONL task/attempt traces, and a trace overlap summary.
- Shared concurrency/RPM limiter, bounded retries, call budget, estimated-dollar admission stop, and explicit incomplete-run handling.
- Live transport wiring for Gemini and Anthropic has been tested with stub HTTP responses. SDK automatic retries are disabled and output caps are forwarded.

## What is mocked or unverified

Mock interpreters replay curated fixture readings; the mock hunter seeds supplied fixture inputs. Expected outputs are used only in tests, never to compute a witness. One deliberately fabricated mock quote exercises rejection and repair. Mock latency is simulated, token usage is unknown, and provider cost is zero. This does not establish live model quality.

No real provider calls have been made. Model availability, live output-schema compliance, semantic grounding, ambiguity recall, real latency, and billing remain unverified. Price defaults are configurable planning estimates. New-rule contract assumptions are model-generated and must be reviewed.

## Run it

```sh
npm ci
npm run build
npm test
npm run demo
npm run trace -- examples/mock-A01/trace.jsonl
```

For live mode, copy `.env.example` to `.env`, set `GEMINI_API_KEY`, and run:

```sh
npm run rulefork -- A01 --live --out out/live-first
```

Default: `RULEFORK_PROVIDER=gemini`, model `gemini-3.5-flash-lite`. Alternative: set `ANTHROPIC_API_KEY` and `RULEFORK_PROVIDER=anthropic`; leave `RULEFORK_MODEL` empty for `claude-haiku-4-5`. Use `my-rule.txt` instead of A01 for a new policy. Review planning rates and budget before calling a provider. Keep credentials out of git and use a fresh output directory.

## Next three improvements, by scoring impact

1. **Run a blinded live evaluation and improve grounding** — highest impact on usefulness/originality (30) and working behavior (25). Run all fixtures with only the allowed prompt fields, measure grounded witness recall and control false positives, archive actual traces with account-specific costs, and fix the observed failure modes. Add independent critic/provider diversity only if evidence shows it helps. Do not overwrite mock labels with unverified claims.
2. **Make the ambiguity review easier to act on** — usefulness/originality (30) and README clarity (15). Minimize witnesses, group equivalent disagreements, highlight exact character spans, and let a decision owner supply a clarified policy. Re-run the same witnesses to demonstrate which ambiguity disappeared. A small local HTML report can communicate this without adding a service.
3. **Make the concurrent search more adaptive and visible** — Mozaik coordination (30) and runnable behavior (25). Let the hunter request targeted interpreter revisions when a table fails on a valid input, add a live trace timeline, and support interruptible provider workers. Keep independent initial interpretations and retain bounded budgets. Extend coverage only after the current small workflow is reliable live.

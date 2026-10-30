# RuleFork Evidence — M4 handoff

## What works

The saved [Sonnet A01 run](runs/live-5-A01-sonnet/report.json) demonstrates two supported interpretations, 35 disagreements over 164 inputs, zero errors and about 44 seconds elapsed. Its $0.090971 cost is a planning estimate, not an invoice. The [Haiku C01 control](runs/live-4-C01-haiku/report.json) retained one reading with no disagreement over 158 inputs. The [Haiku A01 attempt](runs/live-4-A01-haiku/report.json) remained partial after failing to supply the second reading. All original live artifacts are preserved.

M4 makes Anthropic `claude-sonnet-5-5` the live default for every role. Each role can be overridden independently; Haiku is available for cheaper roles, and Gemini `gemini-3.5-flash` remains the provider alternative. Mixed-role quality is not yet demonstrated live.

The Markdown report now puts the author's decision first: exact evidence wording, alternative draft clarifications, and grouped witnesses with small representative inputs. Groups preserve each reading's exact output, matched row and quote evidence. Bounded reductions validate the input and re-execute every accepted table before adoption. This is local simplification, not global minimization. Raw JSON retains all original witnesses. Draft wording is generated deterministically from the accepted tables; it does not choose the intended policy or verify a rewrite.

Mozaik's scout, three interpreters and hunter start concurrently. They coordinate candidate claims, accepted tables, critic feedback and witness inputs through shared state. The Sonnet trace has 15 completed loops, 23 overlapping pairs and a peak of four admitted requests. Limits, bounded retries, budget admission, partial-results handling and trace collection remain in place.

## What is mocked or still unverified

Mock scouting, interpretation, critic judgments and seed inputs are scripted from the supplied fixtures. Model latency is simulated; usage is unknown and cost is zero. Coordination, table execution, input validation, quote checks and traces are real. All 12 ambiguous fixtures and three controls are covered offline; the prep dataset is unchanged.

M4 made no provider calls. The supplied live runs are evidence of earlier execution, not live validation of this revision. Recall across other rules, mixed Sonnet/Haiku quality, rewrite quality and account-specific pricing remain unmeasured. Exact quote presence does not prove semantic support. Finite search and correlated agents can miss ambiguity.

## Run

Use Node 22.12+ and npm. From a fresh clone:

```sh
npm ci
npm run demo
```

With dependencies already installed, skip installation. The demo builds and creates a timestamped report directory without credentials. Run `npm test` for the offline suite. New [A01](examples/m4-mock-A01/report.md) and [C01](examples/m4-mock-C01/report.md) examples use the M4 report layout. The [judge-facing live report](examples/judge-live-A01.md) is an offline rendering of the unchanged Sonnet JSON.

For live mode, copy `.env.example` to `.env`, set `ANTHROPIC_API_KEY`, and review the estimated budget and planning rates. Keep the default all-Sonnet configuration to match the saved success:

```sh
npm run build
npm run rulefork -- A01 --live --out out/live-A01
npm run rulefork -- C01 --live --out out/live-C01
npm run trace -- out/live-A01/trace.jsonl
```

Use fresh output directories. For a new rule, replace A01 with `my-rule.txt`. Role overrides are `RULEFORK_MODEL_INTERPRETER`, `_SCOUT`, `_CRITIC`, `_HUNTER`, `_DISCOVERY` (all use the full `RULEFORK_MODEL_` prefix). Empty overrides inherit `RULEFORK_MODEL`, then the provider default. For Gemini, set `RULEFORK_PROVIDER=gemini` and `GEMINI_API_KEY`, and clear Anthropic model overrides. See [README](README.md#live-model-configuration) for exact examples and [verification](docs/VERIFICATION.md) for commands and limitations.

## Next three improvements by scoring impact

1. **Measure live recall and control behavior on a small, diverse set of rules.** Supports usefulness (30) and working behavior (25). Use a predefined call/cost budget, compare all-Sonnet with cheaper-role overrides, retain failures, and report false positives as well as found ambiguities. The current A01 success is not a general benchmark.
2. **Close the clarification loop.** Supports usefulness (30) and README clarity (15). Let the author choose a draft, supply the clarified rule, and rerun the original witnesses against it. Confirm that the intended decision survives and the unwanted split disappears; do not accept a rewrite merely because it reads well.
3. **Feed uncovered cases back to agents within existing limits.** Supports Mozaik coordination (30). Let hunter failures or unexplored candidate spans trigger specific bounded follow-up work. Preserve the critic, no-invention control and budget stops; avoid an unbounded agent loop.

Changes are left uncommitted for review. No dependency reinstall, heavy computation or external action was performed during M4.

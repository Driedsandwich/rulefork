# RuleFork Evidence

**Turn a business-rule disagreement into a reproducible test case.** RuleFork asks three independent interpreters to formalize the same plain-language rule, checks their quoted evidence, and executes their decision tables on common inputs. It shows the inputs where their answers differ and the wording behind each interpretation. When the readings agree on the tested inputs, it says so.

For product owners, business analysts, QA engineers, and developers translating shipping, discounts, eligibility, refund, or billing policies into code. Use the counterexamples in a requirements review before choosing an implementation.

Entry for JigJoy's [Freestyle track](https://jigjoy.ai/tracks/freestyle). Built in TypeScript on **Mozaik 4.1.0**, pinned exactly with a committed npm lockfile. No live provider results are claimed: the checked-in examples and evaluation results are **mock**.

## Run in two minutes — no credentials

Requires **Node.js 22.12 or later** and npm (tested on 22.23.4). This meets the Node 18-or-later platform requirement; the higher minimum accommodates Mozaik's CommonJS-to-ESM Cloud SDK loading and the pinned Google SDK. Installation needs network access; the mock demo and tests do not.

```sh
npm ci
npm run build
npm test
npm run demo
```

The demo prints the paths to `report.md`, `report.json`, and `trace.jsonl` in a new timestamped `out/` directory. It makes **no provider calls**. Mozaik's “no API key — telemetry disabled” messages are expected; RuleFork deliberately disables Cloud telemetry.

To choose a rule and output directory:

```sh
npm run rulefork -- A01 --mock --out out/shipping
npm run trace -- out/shipping/trace.jsonl
npm run rulefork -- C01 --mock --out out/control
npm run rulefork -- --list
```

For the requested bare CLI command, install the local executable once:

```sh
npm link
rulefork A02 --mock
rulefork examples/shipping.txt --mock
```

`npm run rulefork -- ...` is the equivalent without a global link. Use a new `--out` directory each time; the CLI refuses to overwrite existing reports. Without `--out`, each run gets a timestamped directory.

Mock accepts fixture IDs or a text file whose content exactly matches a supplied fixture policy. An arbitrary new policy needs live mode. The actual supplied dataset has **12 ambiguous fixtures (A01–A12) and 3 unambiguous controls (C01–C03), 15 total**; it was not expanded or relabelled.

## Sample output — MOCK

Input, fixture A01:

> Shipping is free on orders of 5,000 credits or more. Otherwise, shipping costs 600 credits. Vouchers reduce the amount payable for merchandise.

One executed counterexample:

```json
{"merchandise_total":5000,"voucher":600}
```

| Reading | Threshold basis | Executed result |
| --- | --- | --- |
| I1 | Before vouchers | `{"shipping":0}` |
| I2 | After vouchers | `{"shipping":600}` |
| I3 | Before vouchers | `{"shipping":0}` |

Implicated wording: **“orders of 5,000 credits or more”**. The decision owner needs to specify whether the threshold uses the merchandise total before or after vouchers.

The mock deliberately gives I1 one fabricated quote on its first draft. The critic rejects it, sends feedback through shared state, and I1 repairs it. This is a scripted fault demonstration, not evidence of model self-correction.

For C01, which explicitly says to test the amount **after subtracting vouchers**, all three mock readings agree. The report says **“No ambiguity found in this search”**, not that the rule is mathematically proven unambiguous.

See the generated [shipping report](examples/mock-A01/report.md), [JSON](examples/mock-A01/report.json), [trace](examples/mock-A01/trace.jsonl), and [control report](examples/mock-C01/report.md). The reports include executable tables, row-level quotes and explanations, inputs/results for each witness, critic feedback, and search limitations.

## Architecture

```mermaid
flowchart TD
    Input[Rule text or fixture ID] --> Contract[Shared input/output contract]
    Contract --> Ready[rule.ready event]
    Ready --> I1[Interpreter 1]
    Ready --> I2[Interpreter 2]
    Ready --> I3[Interpreter 3]
    Ready --> Hunter[Counterexample hunter]
    I1 -->|reading.draft| State[(Mozaik RuntimeState)]
    I2 -->|reading.draft| State
    I3 -->|reading.draft| State
    State --> Critic[Evidence critic]
    Critic -->|reading.rejected + feedback| State
    State -->|targeted revision| I1
    State -->|targeted revision| I2
    State -->|targeted revision| I3
    Critic -->|reading.accepted| Hunter
    Hunter <-->|candidates + accepted tables + witnesses| State
    Hunter --> Execute[Validate inputs and execute FIRST tables]
    Execute --> Output[Markdown + JSON]
    I1 -. loop events .-> Trace[JSONL observer]
    I2 -. loop events .-> Trace
    I3 -. loop events .-> Trace
    Critic -. loop events .-> Trace
    Hunter -. loop events .-> Trace
```

**Exactly what runs concurrently.** One `defineRuntime<SharedState>()` holds all participants. A `rule.ready` semantic event triggers three interpreter `runLoop` calls and the hunter's initial loop without awaiting any of them. Each loop has a fresh `ModelContext`. Interpreters receive the same rule and factual input schema, different review lenses, and none of the other interpretations. They are never instructed to manufacture disagreement.

Each interpreter publishes its draft as soon as it finishes. The critic reacts immediately, so critique can overlap the remaining interpreters and hunter. Several critic loops can also overlap; their contexts are isolated. Rejection updates that interpreter's feedback in shared state and triggers only its revision, up to two revisions. Acceptance updates the shared accepted-table map and wakes the hunter to re-execute available candidates. When readers settle, the hunter runs one targeted search using the accepted tables. There is no fixed sequential chain waiting for all interpreters before critique/search begins.

**What they share.** `SharedState extends RuntimeState` contains the rule/contract, per-reader drafts, revisions and feedback, accepted tables, candidate inputs, critic decisions, and executed counterexamples. State writes are synchronous in Node's event loop; explicit `SemanticEvent`s notify peers. Model inference happens asynchronously. `runLoop` returns `void`; a Mozaik human observer collects `model.answer` events by the real `loopId` to resolve tasks. The shared request guard reserves concurrency and budget slots before yielding.

For a new text file, a contract-reader loop first proposes the common input/output schemas. Its assumptions are shown in the report. Fixture runs use the supplied schemas directly. Fixture classification, curated readings, expected inputs/outputs, and resolution questions are excluded from live prompts.

The hunter combines model-proposed inputs with deterministic boundary generation from schema bounds, policy numbers, and table constants. It admits only inputs satisfying the shared schema and constraints, deduplicates them, and executes **every accepted table on each common input**. Tables use a bounded JSON expression DSL with FIRST-match semantics; model-generated code is never evaluated. Decimal calculations use 50 digits of precision. Markdown shows up to ten witnesses; JSON retains all found witnesses (search capped at 3,000 candidates).

## Live mode — not yet validated against a real provider

Copy `.env.example` to `.env` locally and set **one** provider's real key. `.env` is ignored by git. The CLI loads it with dotenv.

```sh
cp .env.example .env
# Edit .env: set GEMINI_API_KEY to your own key.
npm run rulefork -- A01 --live --out out/live-gemini
# A new rule can be any UTF-8 text file, up to 12,000 characters:
npm run rulefork -- my-rule.txt --live --out out/live-custom
```

Provider/model selection:

| Environment setting | Gemini (default) | Anthropic alternative |
| --- | --- | --- |
| `RULEFORK_PROVIDER` | `gemini` | `anthropic` |
| `RULEFORK_MODEL` when unset/empty | `gemini-3.5-flash-lite` | `claude-haiku-4-5` |
| Provider credential | `GEMINI_API_KEY` | `ANTHROPIC_API_KEY` |

```sh
# After setting ANTHROPIC_API_KEY in .env:
RULEFORK_PROVIDER=anthropic RULEFORK_MODEL=claude-haiku-4-5 \
  npm run rulefork -- A01 --live --out out/live-anthropic
```

These are registered model names in the installed Mozaik 4.1.0 package, not claims about your provider account's availability. The provider environment names follow the [Mozaik reference](docs/prep/mozaik_reference.md) and native adapters. Unknown model/provider combinations fail before any request. `--mock` / `--live` override `RULEFORK_MODE`; mock is the default.

The live path uses Mozaik's model registry, default inference validation, structured output, and public native endpoint mappers. A small transport adapter uses the official provider SDKs with their automatic retries **disabled**. This makes the shared limiter count every attempt. It also forwards the Gemini output-token cap omitted by Mozaik 4.1.0's mapper. Offline transport tests verify both adapters; **no paid/live inference has been performed**.

## Limits, budget, and trace

All settings are in `.env.example`:

| Setting | Default | Meaning |
| --- | --- | --- |
| `RULEFORK_MAX_CONCURRENT` | 4 | Shared maximum simultaneous provider requests |
| `RULEFORK_RPM` | 60 | Rolling 60-second request-attempt limit |
| `RULEFORK_MAX_CALLS` | 30 | Hard admission limit, including retries |
| `RULEFORK_RETRIES` | 1 | Extra attempts on 429 or 5xx; configurable 0–3 |
| `RULEFORK_BUDGET_USD` | 1 | Stop new admissions when estimated budget cannot cover reservation |
| `RULEFORK_RESERVE_USD` | 0.05 | Minimum reservation per admitted request |
| `RULEFORK_INPUT_USD_PER_MTOK` | 1 | Configurable input-token **planning rate** |
| `RULEFORK_OUTPUT_USD_PER_MTOK` | 5 | Configurable output-token **planning rate** |
| `RULEFORK_MAX_OUTPUT_TOKENS` | 4096 | Explicit output cap forwarded to both SDKs |
| `RULEFORK_REQUEST_TIMEOUT_MS` | 30000 | Provider SDK request timeout |
| `RULEFORK_DEADLINE_MS` | 180000 | Whole-run wait/admission deadline |

The two default dollar rates are illustrative planning estimates, **not verified provider prices**. Set your account's rates before a live run. Each request reserves the greater of the minimum reservation and a prompt-length/output-cap estimate. Returned usage settles that reservation. Failed requests or missing usage retain the reservation; their measured cost stays `null`. Reasoning tokens are covered conservatively by using the greater of output tokens and total minus input tokens. Cache discounts are not applied.

The hard call limit is exact at the SDK-call boundary. The dollar stop is an **estimate-based admission stop**, not a guaranteed invoice cap. Already admitted calls can finish after a stop; the public Mozaik interface has no cancellation signal. SDK timeouts bound normal network waits. Exhausted budgets, failed critics, invalid outputs, execution errors, or timeouts yield **INCOMPLETE**, never a false claim of agreement. Exit codes: 0 completed analysis, 2 incomplete run, 1 invalid CLI/input.

Every started analysis writes `trace.jsonl`, including failed initialization. `loop.started` / `loop.finished` records contain run ID, task ID, agent, real Mozaik loop ID, model, start/end timestamps, status, usage, and estimated USD cost. `attempt` records expose retry timing, reservations, and unknown usage; `state` records explain draft/review/revision/search events. `usageComplete=false` marks totals with unknown attempts. Mock cost is zero and token usage is `null`; no synthetic token counts are presented as measurements.

```sh
npm run trace -- examples/mock-A01/trace.jsonl
```

The script prints a per-task Markdown table and pairwise loop overlaps. Loop overlap includes queue waits; `attempt` timestamps and the peak request count distinguish admitted concurrent requests. Mock timing includes deliberate simulated inference delays.

## Tests and honest limitations

`npm test` runs with both TCP connections and real `fetch` disabled. It covers all supplied expected outputs, every fixture through the concurrent workflow, all three controls, quote rejection/repair (even with a faulty critic), prompt isolation, concurrency/RPM limits, atomic budget reservations, bounded retries, malformed results, timeouts, contract discovery, CLI files/artifacts, and both provider wire formats with stub responses. `npm run build` performs strict TypeScript checking, including library types.

The mock inference runner follows the official [custom-inference-runner example](https://github.com/jigjoy-ai/mozaik-examples/blob/8e063bdf198de830567721a12bb1581c95a5ae78/custom-inference-runner/src/runner.ts): it returns `ModelMessageItem` answers and terminal `inference.output` stream events. It replays **curated fixture tables and seed inputs**. The Mozaik loops, shared-state coordination, quote validation, input generation/validation, table execution, limiter, reports, and trace are real. Mock fixture success does not measure independent interpretation quality or live ambiguity recall.

Exact quotes prove that text exists, not that it entails an interpretation. A live model critic can miss a semantic error. Three readers using one model can share the same mistake, and finite input search can miss differences. New-rule schema discovery can itself make consequential assumptions. Arbitrary programs, external lookups, local time zones, full legal interpretation, and unlimited numeric precision are outside this MVP. Rules and evidence remain in local artifacts and are sent to the chosen provider only in live mode; Mozaik Cloud telemetry is explicitly disabled.

## Scope of work

The application code, tests, CLI, and reports were written during the NTP Novi Sad AI Hackathon, starting on 30 October 2026 after the 10:00 CET kickoff. **`docs/prep/` was prepared before the event** and contains research notes and synthetic test material; it remains unchanged. Mozaik, provider SDKs, TypeScript, dotenv, and decimal.js are existing libraries. See [NEXT_STEPS.md](NEXT_STEPS.md) for the handoff and three highest-impact improvements, [verification](docs/VERIFICATION.md) for commands/results, and [API checks](docs/API_NOTES.md) for implementation references.

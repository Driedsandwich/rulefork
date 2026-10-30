# RuleFork Evidence

**Turn a business-rule disagreement into a reproducible test case.** RuleFork starts three interpreters and an ambiguity scout concurrently. They share candidate readings, claim different candidates when their tables converge, and submit evidence to a critic. A counterexample hunter executes accepted decision tables on common inputs. The reports show inputs where the answers differ and the wording behind each interpretation. If no additional supported reading is found, they say so without manufacturing disagreement.

For product owners, business analysts, QA engineers, and developers translating shipping, discounts, eligibility, refund, or billing policies into code. Use the counterexamples in a requirements review before choosing an implementation.

Entry for JigJoy's [Freestyle track](https://jigjoy.ai/tracks/freestyle). Built in TypeScript on **Mozaik 4.1.0**, pinned exactly in `package.json` and the tracked npm lockfile.

**Live ambiguity detection is not yet demonstrated.** [Live run 1](runs/live-1/README.md) returned three identical before-voucher tables and **0 disagreements over 159 inputs**. The M2 coordination change detects duplicate readings and requests alternatives through shared state. Subsequent live runs encountered these failures:

| Supplied historical run | Result | Recorded failed calls |
| --- | --- | --- |
| [Gemini A01](runs/live-2-A01/summary.json), `gemini-3.5-flash` | Incomplete; 0 accepted readings | Six HTTP 429, four HTTP 503 |
| [Gemini C01](runs/live-2-C01/summary.json), `gemini-3.5-flash` | Incomplete; 0 accepted readings | Eight HTTP 429 |
| [Anthropic A01](runs/live-3-A01-haiku/summary.json), `claude-haiku-4-5` | Incomplete; one before-voucher reading; 0 disagreements | Scout HTTP 400 |

M3 adds bounded exponential retries, sanitized failure diagnostics, explicit partial results, role models, and a Scout schema compatibility fix supported by installed-source inspection. **M3 has only been tested offline; no successful live rerun is claimed.** The old traces discarded error bodies, so the historical 400 cause remains inferred. Examples under `examples/` are explicitly **mock**.

## Run in two minutes — no credentials

Requires **Node.js 22.12 or later** and npm (this revision tested on 22.22.3). This meets the Node 18-or-later platform requirement; the higher minimum accommodates Mozaik's CommonJS-to-ESM Cloud SDK loading and the pinned Google SDK. Installation needs network access; the mock demo and tests do not.

```sh
npm ci
npm run build
npm test
npm run demo
```

If `node_modules` is already installed, skip `npm ci`; build, tests, and mock runs need no network access.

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
| Before vouchers | Merchandise total | `{"shipping":0}` |
| After vouchers | Merchandise total minus voucher | `{"shipping":600}` |

Implicated wording: **“orders of 5,000 credits or more”**. The decision owner needs to specify whether the threshold uses the merchandise total before or after vouchers.

The mock deliberately starts all readers with the same curated table and gives I1 one fabricated quote on its first draft. The critic rejects it and I1 repairs it. Duplicate tables are not counted as extra readings: their authors receive shared candidate suggestions and existing tables, then either supply a different supported table or a reviewed `no_alternative` explanation. Reader IDs depend on completion order. This is a scripted demonstration, not evidence of live model self-correction.

For C01, which explicitly says to test the amount **after subtracting vouchers**, the flow retains one distinct table and two reviewed explanations that no additional supported reading exists. The report says no disagreement was found, not that the rule is mathematically proven unambiguous.

See the current generated [shipping report](examples/coordinated-mock-A01/report.md), [JSON](examples/coordinated-mock-A01/report.json), [trace](examples/coordinated-mock-A01/trace.jsonl), and [control report](examples/coordinated-mock-C01/report.md). Reports include executable tables, row-level quotes, witnesses, candidate claims, duplicate detections, critic feedback, and each reader's outcome. Older `examples/mock-*` artifacts retain the original workflow for comparison.

## Architecture

```mermaid
flowchart TD
    Input[Rule text or fixture ID] --> Contract[Shared input/output contract]
    Contract --> Ready[rule.ready event]
    Ready --> I1[Interpreter 1]
    Ready --> I2[Interpreter 2]
    Ready --> I3[Interpreter 3]
    Ready --> Scout[Ambiguity scout]
    Ready --> Hunter[Counterexample hunter]
    Scout -->|quoted hypotheses| State
    I1 -->|reading.draft| State[(Mozaik RuntimeState)]
    I2 -->|reading.draft| State
    I3 -->|reading.draft| State
    State --> Critic[Evidence critic]
    Critic -->|reading.rejected + feedback| State
    State -->|targeted revision| I1
    State -->|targeted revision| I2
    State -->|targeted revision| I3
    Critic --> Novelty[Compare with accepted tables]
    Novelty -->|duplicate: claim candidate and retry| State
    Novelty -->|distinct: accept| Hunter
    Critic -->|reviewed no-alternative conclusion| State
    Hunter <-->|candidates + accepted tables + witnesses| State
    Hunter --> Execute[Validate inputs and execute FIRST tables]
    Execute --> Output[Markdown + JSON]
    I1 -. loop events .-> Trace[JSONL observer]
    I2 -. loop events .-> Trace
    I3 -. loop events .-> Trace
    Critic -. loop events .-> Trace
    Hunter -. loop events .-> Trace
```

**Exactly what runs concurrently.** One `defineRuntime<SharedState>()` holds all participants. A `rule.ready` semantic event starts the scout, three interpreter `runLoop` calls, and the hunter's initial loop without awaiting any result. The request guard admits at most four calls concurrently by default; other loops wait for a slot. Each loop has a fresh `ModelContext`. Initial interpreters receive the same rule and factual input schema, different review lenses, and no peer drafts. Scouting does not delay their start.

Each draft immediately starts a critic loop, overlapping other readers, scouting, or hunting. The critic checks semantic support; the host independently checks exact quote substrings. Unsupported output gets at most two repair requests per reader. Critic-approved tables are compared with the **current** accepted map at completion, so simultaneous identical drafts cannot both be accepted.

Matching tables trigger `reading.duplicate` and an alternative request. The reader synchronously claims an unclaimed scout candidate in shared state before its next inference, so peers cannot claim the same candidate. If scouting is still running, only duplicate readers wait. The alternative prompt includes the claim, all scout suggestions, existing accepted tables and concrete duplicate feedback. A candidate is a hypothesis, never a requirement to contradict explicit wording. After at most two alternative requests, a reader must contribute a distinct supported reading or give a substantive `no_alternative` reason that the critic reviews; repetition without either outcome is **INCOMPLETE**. With no candidates, the reader still examines the existing readings and can explain legitimate agreement. Up to three distinct readings are retained.

Duplicate detection checks canonical table equality and then output agreement on bounded generated/common inputs. Agreement on probes is not a proof of equivalence: a reader can supply a valid distinguishing input, which is executed before comparison. Acceptance wakes the hunter to re-execute candidates. When readers settle, the hunter performs a targeted search if at least two distinct readings remain. There is no fixed sequential chain waiting for all readers before critique/search begins.

**What they share.** `SharedState extends RuntimeState` contains the rule/contract, quoted scout hypotheses and claim owners, per-reader drafts and feedback, duplicate matches, accepted tables, reviewed no-alternative conclusions, candidate inputs, critic decisions, and executed counterexamples. State writes and candidate claims are synchronous in Node's event loop; explicit `SemanticEvent`s notify peers. Model inference is asynchronous. `runLoop` returns `void`; a Mozaik human observer collects `model.answer` events by the real `loopId` to resolve tasks. The shared request guard reserves concurrency and budget slots before yielding.

For a new text file, a contract-reader loop first proposes the common input/output schemas. Its assumptions are shown in the report. Fixture runs use the supplied schemas directly. Fixture classification, curated readings, expected inputs/outputs, and resolution questions are excluded from live prompts.

The hunter combines model-proposed inputs with deterministic boundary generation from schema bounds, policy numbers, and table constants. It admits only inputs satisfying the shared schema and constraints, deduplicates them, and executes **every accepted table on each common input**. Tables use a bounded JSON expression DSL with FIRST-match semantics; model-generated code is never evaluated. Decimal calculations use 50 digits of precision. Markdown shows up to ten witnesses; JSON retains all found witnesses (search capped at 3,000 candidates).

## Live mode — M3 ready for validation

Copy `.env.example` to `.env` locally and set **one** provider's real key. `.env` is ignored by git. The CLI loads it with dotenv.

```sh
cp .env.example .env
# Edit .env: set GEMINI_API_KEY to your own key.
npm run build
npm run rulefork -- A01 --live --out out/m3-live-A01
npm run trace -- out/m3-live-A01/trace.jsonl
# Explicit after-voucher control: should not invent a competing reading.
npm run rulefork -- C01 --live --out out/m3-live-C01
# A new rule can be any UTF-8 text file, up to 12,000 characters:
npm run rulefork -- my-rule.txt --live --out out/live-custom
```

Provider/model selection:

| Environment setting | Gemini (default) | Anthropic alternative |
| --- | --- | --- |
| `RULEFORK_PROVIDER` | `gemini` | `anthropic` |
| `RULEFORK_MODEL` when unset/empty | `gemini-3.5-flash` | `claude-haiku-4-5` |
| Provider credential | `GEMINI_API_KEY` | `ANTHROPIC_API_KEY` |

```sh
# After setting ANTHROPIC_API_KEY in .env:
RULEFORK_PROVIDER=anthropic RULEFORK_MODEL=claude-haiku-4-5 \
  npm run rulefork -- A01 --live --out out/live-anthropic
```

These are registered model names in the installed Mozaik 4.1.0 package, not claims about your provider account's availability. The provider environment names follow the [Mozaik reference](docs/prep/mozaik_reference.md) and native adapters. Unknown model/provider combinations fail before any request. `--mock` / `--live` override `RULEFORK_MODE`; mock is the default.

Optional overrides are `RULEFORK_MODEL_INTERPRETER` (all three readers), `RULEFORK_MODEL_SCOUT`, `RULEFORK_MODEL_CRITIC`, `RULEFORK_MODEL_HUNTER`, and `RULEFORK_MODEL_DISCOVERY`. Each inherits `RULEFORK_MODEL`, then the provider default, when empty. All roles use the selected provider; cross-provider routing is not implemented. Mock mode ignores model overrides. For example, after configuring Gemini credentials:

```sh
RULEFORK_MODEL=gemini-3.5-flash RULEFORK_MODEL_HUNTER=gemini-3.5-flash-lite \
  npm run rulefork -- A01 --live --out out/m3-role-models
```

The live path uses Mozaik's model registry, default inference validation, structured output, and public native endpoint mappers. A small transport adapter uses the official provider SDKs with automatic retries **disabled** so the shared limiter counts every attempt. It forwards the Gemini output-token cap omitted by Mozaik 4.1.0's mapper and preserves `Retry-After` before Google's SDK drops response headers. Offline transport tests verify both adapters and the Scout's actual request. The Scout schema no longer sends `maxItems`, which the installed Anthropic schema helper demotes to description text; the host still enforces at most six hypotheses. See [code evidence and limits of the diagnosis](docs/API_NOTES.md#m3-scout-http-400-diagnosis-offline).

For the rerun, inspect whether A01 produces grounded before/after-voucher tables and a witness such as `{merchandise_total:5000,voucher:600}`. Check that C01 has no invented alternative and that candidate claims/retries appear in the trace. Do not treat a clean exit or a mock replay as evidence of live recall. Preserve `runs/live-1` as the failed baseline.

## Limits, budget, and trace

All settings are in `.env.example`:

| Setting | Default | Meaning |
| --- | --- | --- |
| `RULEFORK_MAX_CONCURRENT` | 4 | Shared maximum simultaneous provider requests |
| `RULEFORK_RPM` | 60 | Rolling 60-second request-attempt limit |
| `RULEFORK_MAX_CALLS` | 30 | Hard admission limit, including retries |
| `RULEFORK_RETRIES` | 3 | Extra attempts on 429 or 5xx (including 503); configurable 0–3 |
| `RULEFORK_RETRY_BASE_MS` | 1000 | Initial exponential backoff, with 50–100% jitter |
| `RULEFORK_RETRY_MAX_DELAY_MS` | 15000 | Cap on exponential delay; a longer Retry-After takes precedence |
| `RULEFORK_RETRY_MAX_WAIT_MS` | 60000 | Maximum cumulative retry sleep per task |
| `RULEFORK_BUDGET_USD` | 1 | Stop new admissions when estimated budget cannot cover reservation |
| `RULEFORK_RESERVE_USD` | 0.05 | Minimum reservation per admitted request |
| `RULEFORK_INPUT_USD_PER_MTOK` | 1 | Configurable input-token **planning rate** |
| `RULEFORK_OUTPUT_USD_PER_MTOK` | 5 | Configurable output-token **planning rate** |
| `RULEFORK_MAX_OUTPUT_TOKENS` | 4096 | Explicit output cap forwarded to both SDKs |
| `RULEFORK_REQUEST_TIMEOUT_MS` | 30000 | Provider SDK per-attempt timeout |
| `RULEFORK_DEADLINE_MS` | 180000 | Whole-run wait/admission deadline |

The two default dollar rates are illustrative planning estimates, **not verified provider prices**. Set your account's rates before a live run. Each request reserves the greater of the minimum reservation and a prompt-length/output-cap estimate. Returned usage settles that reservation. Failed requests or missing usage retain the reservation; their measured cost stays `null`. Reasoning tokens are covered conservatively by using the greater of output tokens and total minus input tokens. Cache discounts are not applied.

Retries wait for the greater of the jittered exponential delay and `Retry-After` (seconds or HTTP date). If that delay exceeds the remaining retry-wait allowance or run deadline, the task stops without retrying early. Backoff releases its concurrency slot; retries pass through the same RPM, call-count, and dollar admission checks. Rate-limit queue time is bounded by the whole-run deadline. Persistent quota exhaustion cannot be repaired by retries, and no readings are fabricated when every request fails.

The call limit counts admitted inference attempts, including retries. The dollar stop is an **estimate-based admission stop**, not a guaranteed invoice cap. Already admitted calls can finish after a stop; the public Mozaik interface has no cancellation signal. SDK timeouts bound normal network waits; local timeout records mark the provider outcome unknown. Exhausted budgets, failed critics, invalid outputs, execution errors, or timeouts leave the run **INCOMPLETE**, never a false claim of agreement. Exit codes: 0 completed analysis, 2 incomplete run (including useful partial results), 1 invalid CLI/input.

Partial runs preserve every accepted, evidence-reviewed reading and continue host execution and alternative search with available results, even when the Scout or hunter fails. `completeness` is `complete`, `partial` (at least one accepted reading), or `none`; `missingWork` lists unfinished work. `comparison` records a witnessed `disagreement`, a complete run's `no_disagreement_found`, or `not_concluded`/`insufficient_readings`. One surviving reading is useful output but cannot establish agreement. A draft whose critic fails remains unaccepted.

Every started analysis writes `trace.jsonl`, including failed initialization. `loop.started` / `loop.finished` records contain run ID, task ID, agent, real Mozaik loop ID, model, start/end timestamps, status, usage, and estimated USD cost. `attempt` records expose retry timing, reservations, and unknown usage; `state` records explain draft/review/revision/search events. `usageComplete=false` marks totals with unknown attempts. Mock cost is zero and token usage is `null`; no synthetic token counts are presented as measurements.

Every failed attempt also records `providerStatus` (null when unavailable), a sanitized `errorBody` excerpt of at most 500 characters, `retryAfterMs`, and either `retryDelayMs` or `retryStoppedReason`. These appear in JSON `providerFailures` and the Markdown failed-call table, including attempts that later recovered. Only diagnostic message/type/code/status fields are retained from structured bodies; request objects and headers are excluded. Credential values, credential assignments, authorization strings, URLs, and opaque key-like values are redacted before truncation. An unavailable body is stated explicitly.

```sh
npm run trace -- examples/coordinated-mock-A01/trace.jsonl
```

The script prints a per-task Markdown table and pairwise loop overlaps. Loop overlap includes queue waits; `attempt` timestamps and the peak request count distinguish admitted concurrent requests. Mock timing includes deliberate simulated inference delays.

## Tests and honest limitations

`npm test` runs with both TCP connections and real `fetch` disabled. It covers all supplied expected outputs, every fixture through the concurrent workflow, all three controls, quote rejection/repair (even with a faulty critic), initial prompt isolation, shared alternatives, slow-scout coordination, unique claims, replay of live-1's identical tables, bounded persistent convergence, invented control readings with authentic quotes, concurrency/RPM limits, budget reservations, retries, malformed results, timeouts, discovery, CLI artifacts, and both provider wire formats with stub responses. M3 tests additionally check 429/503 recovery, Retry-After and cumulative wait bounds, released slots during backoff, sanitized diagnostics, partial/zero-reading results, role models, and the Scout schema compatibility diagnosis. `npm run build` performs strict TypeScript checking, including library types.

The mock inference runner follows the official [custom-inference-runner example](https://github.com/jigjoy-ai/mozaik-examples/blob/8e063bdf198de830567721a12bb1581c95a5ae78/custom-inference-runner/src/runner.ts): it returns `ModelMessageItem` answers and terminal `inference.output` stream events. It replays **curated fixture tables, scout suggestions and seed inputs**. Its critic uses fixture tables as an oracle for semantic rejection and no-alternative checks; that is not a language model quality test. The live-convergence test reuses the three real recorded tables as initial answers, then scripts the alternatives; it does not replay an observed successful live repair. Mozaik loops, shared-state coordination, quote checks, input generation/validation, execution, limiter, reports, and tracing are real.

Exact quotes prove that text exists, not that it entails an interpretation. A live model critic can miss a semantic error or prematurely accept a no-alternative explanation. Scout suggestions may anchor readers, and a single model may still miss all alternatives. Finite probes can miss differences; deduplication and bounded retries do not prove semantic equivalence or exhaustive exploration. New-rule schema discovery can itself make consequential assumptions. Arbitrary programs, external lookups, local time zones, full legal interpretation, and unlimited numeric precision are outside this MVP. Rules and evidence remain in local artifacts and are sent to the chosen provider only in live mode; Mozaik Cloud telemetry is explicitly disabled.

## Scope of work

The application code, tests, CLI, and reports were written during the NTP Novi Sad AI Hackathon, starting on 30 October 2026 after the 10:00 CET kickoff. **`docs/prep/` was prepared before the event** and contains research notes and synthetic test material; it remains unchanged. Mozaik, provider SDKs, TypeScript, dotenv, and decimal.js are existing libraries. See [NEXT_STEPS.md](NEXT_STEPS.md) for the handoff and three highest-impact improvements, [verification](docs/VERIFICATION.md) for commands/results, and [API checks](docs/API_NOTES.md) for implementation references.

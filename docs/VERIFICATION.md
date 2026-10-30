# Verification — 30 October 2026

## Submission preparation

`SUBMISSION.md` supplies the four requested form fields plus track and command reference text. All 14 short/full blocks were counted including spaces and internal line breaks: the longest short block is 260 characters; the longest full block is 1,454. Run-folder citations resolve to tracked artifacts. Description counts were checked against saved JSON, and both Sonnet traces were checked with the repository's overlap implementation: each has 15 completed loops and 23 overlapping pairs. Both reports record a peak of four admitted requests. Loop overlap includes queueing.

| Command/check | Result |
| --- | --- |
| `npm test` | Exit 0; 72 tests passed, zero failures; includes the TypeScript build and offline network blocker |
| Fresh local clone of `52c76f4`, then `npm ci` followed by `npm run demo` | Both exited 0. The clone began without `node_modules`, `dist` or `.env`. Installation used the npm cache with offline mode, audit and funding requests disabled; Node network calls were blocked by `scripts/offline.cjs`. Normal dependency install scripts remained enabled. The demo built automatically and produced two mock readings, 31 disagreements across 155 inputs and peak concurrency 4, without credentials. |
| Independent tracked-source copy, then the same install/demo sequence | Also passed with the same mock counts; dependencies were installed into the copy, not linked from the working tree |
| README / package / lockfile / `.nvmrc` | README's `npm run demo` matches the self-building A01 mock script. README and both package manifests specify Node.js 22.12+; `.nvmrc` pins 22.23.4, within that range. The exact minimum Node release was not separately tested. |
| Source, dependencies and recorded live runs | Unchanged; README's saved-run inventory now includes all eight folders, including `runs/live-6-A01-sonnet` |
| `git diff --check` | Passed |

This verifies a fresh **local** clone and cached dependency installation, not a GitHub download or installation with an empty cache. The repository URL matches `origin`; remote visibility and judge access could not be checked offline and must be confirmed before submission. No new live provider calls were made. An independent reviewer failed to start because of a tool error; source/artifact self-review was completed instead. No commit was made.

## M4 judge-facing polish

No provider calls, network requests, installs, heavy computation or commits were performed. Original `runs/` artifacts and `docs/prep/` are unchanged. The Mozaik 4.1.0 pin and tracked lockfile are unchanged; package and lockfile dependency declarations were compared and match.

| Command/check | Result |
| --- | --- |
| `npm test` | Exit 0; **72 tests passed**, 0 failed, including all supplied fixtures and three controls; TCP and real fetch blocked |
| `npm run build` | Exit 0; strict TypeScript build |
| `NODE_OPTIONS='--require ./scripts/offline.cjs' npm run demo -- --out examples/m4-mock-A01` | Exit 0; 2 readings, 31 disagreements / 155 inputs, peak 4 mock requests |
| `NODE_OPTIONS='--require ./scripts/offline.cjs' npm run rulefork -- C01 --mock --out examples/m4-mock-C01` | Exit 0; 1 reading, 0 disagreements / 155 inputs |
| `npm run demo` in a temporary clean source copy, with the offline network blocker | Exit 0 from no `dist/` or `.env`; built automatically and produced 31 / 155 disagreements. Existing dependencies were linked into the copy; this checks the one-command build/demo path, not a new installation. |
| `npm run trace -- runs/live-5-A01-sonnet/trace.jsonl` | Exit 0; 15 completed loops, 23 overlapping pairs; initial Interpreter 1/2 overlap 7,557 ms, Scout/interpreter overlap 7,011 ms |
| `node --require ./scripts/offline.cjs --test dist/test/report.test.js` | Exit 0; five report regressions pass after final wording changes |
| `git diff --check` | Exit 0; no whitespace errors |
| `git diff --exit-code -- docs/prep package.json package-lock.json runs` | Exit 0; preparation, dependency files and original live artifacts unchanged |

The first suite run found one stale CLI test expecting Gemini's credential after the default switched to Anthropic. The test now checks Anthropic's key and the default Sonnet role models; the subsequent full suite passed. New checks cover Sonnet's real mapper with stub transport, mixed-role resolution, grouping the 35 saved live witnesses into one group, a valid one-credit representative, bounded reduction, non-mutation of raw results, distinct output/row/evidence groups, and no invented clarification for the control.

The new mock examples were generated offline. Their JSON `tracePath` values were made repository-relative for portability; other data remains as generated. Markdown was rerendered from their JSON after the final report wording change. `examples/judge-live-A01.md` was rendered offline from `runs/live-5-A01-sonnet/report.json`; it is not a new live run. The original trace spans 43.374 seconds, consistent with the README's approximate 44 seconds. Its $0.090971 is a recorded planning estimate.

`npm ci` was intentionally not rerun: dependencies were already installed and no dependency change required a reinstall. The historical clean-install result below and the unchanged lockfile support the documented installation path, but a fresh network installation was not revalidated in M4. A subagent could not start due to a tool error; source/diff self-review and executable checks were used, without an independent-review claim.

## M3 reliability revision

No live calls, network requests, dependency reinstalls, heavy computation, or commits were made. The existing Mozaik 4.1.0 pin and lockfile are unchanged. The three new `runs/*/summary.json` files summarize supplied historical live artifacts; they are not M3 reruns.

| Command/check | Result |
| --- | --- |
| `npm run build` | Exit 0; strict TypeScript build |
| `npm test` | Exit 0; **66 tests passed**, 0 failed, TCP and real fetch blocked |
| `NODE_OPTIONS='--require ./scripts/offline.cjs' npm run demo -- --out out/m3-mock-A01` | Exit 0; 2 distinct readings, 31 disagreements / 155 inputs, peak 4 mock calls |
| `NODE_OPTIONS='--require ./scripts/offline.cjs' npm run rulefork -- C01 --mock --out out/m3-mock-C01` | Exit 0; 1 distinct reading, 0 disagreements / 155 inputs, peak 4 mock calls |
| `npm run trace -- out/m3-mock-A01/trace.jsonl` | Exit 0; 17 completed loops, 24 overlapping pairs, including concurrent interpreters and Scout |
| `git diff --check` | Exit 0; no whitespace errors |
| `git diff --exit-code -- docs/prep package.json package-lock.json runs/live-1` | Exit 0; prep, dependency files and original live evidence unchanged |

New tests exercise sanitized error details in trace/JSON/Markdown; recovered failures retained in reports; seconds/date Retry-After; exponential jitter and cumulative wait bounds; freed concurrency slots during retry sleep; full-workflow recovery from transient throttling; retained partial witnesses; a single reviewed reading without false agreement; rejection of unreviewed drafts when the critic fails; all-provider-failure termination; role-model routing and registry validation; and the installed Anthropic Scout schema path. Existing mock fixture, convergence, control, budget and limiter tests remain intact. A timeout classification regression found during development was corrected before the successful final run.

Source inspection plus an offline SDK helper/transport regression supports `maxItems` as the likely historical Scout 400 cause. The original response body is missing, so historical causation and live success remain unverified. [API diagnosis](API_NOTES.md#m3-scout-http-400-diagnosis-offline). Self-review checked the final source and diff; no independent-review claim is made.

## Convergence revision after live run 1

Environment for this revision: **Node 22.22.3**, TypeScript 5.9.3, Mozaik core 4.1.0. No network/provider calls, installs, heavy computation or commits were performed. The existing lockfile is unchanged. [Live run 1](../runs/live-1/README.md) was a real Gemini run performed before this revision and failed to detect A01's ambiguity; its raw artifacts are unchanged.

| Command/check | Result |
| --- | --- |
| `npm test` before changes | Exit 0; original 44 tests passed |
| `npm run build` | Exit 0; strict TypeScript build |
| `npm test` after changes | Exit 0; **54 tests passed**, 0 failed, TCP and real fetch blocked |
| `NODE_OPTIONS='--require ./scripts/offline.cjs' npm run demo -- --out examples/coordinated-mock-A01` | Exit 0; A01 produced 31 disagreements / 155 inputs, 2 distinct readings, peak 4 mock calls |
| `NODE_OPTIONS='--require ./scripts/offline.cjs' npm run rulefork -- C01 --mock --out examples/coordinated-mock-C01` | Exit 0; C01 produced 0 disagreements / 155 inputs, 1 distinct reading, peak 4 mock calls |
| `node --require ./scripts/offline.cjs` with the artifact-refresh script below | Exit 0; refreshed both examples after making initial mock readers deliberately converge; A01: 17 loops, 3 duplicate detections, 2 distinct claims, 31 / 155 disagreements; C01: 14 loops, 2 reviewed no-alternative outcomes, 0 / 155 disagreements |
| `npm run trace -- examples/coordinated-mock-A01/trace.jsonl` | Exit 0; per-task table, 17 completed loops and **23 overlapping pairs**, including scout/interpreter overlap |
| `git diff --check` | Exit 0; no whitespace errors |
| `git diff --exit-code -- docs/prep package.json package-lock.json runs/live-1/report.json runs/live-1/report.md runs/live-1/trace.jsonl` | Exit 0; prep, dependency pins/lockfile and original live artifacts unchanged |

Final artifact refresh used the already-built application, only on the two new mock directories created during this revision:

```js
const { analyze } = require('./dist/src/app.js');
const { dataset, publicRule } = require('./dist/src/domain.js');
(async () => {
  for (const id of ['A01', 'C01']) {
    await analyze({
      rule: publicRule(dataset().fixtures.find(f => f.id === id)),
      mode: 'mock', out: `examples/coordinated-mock-${id}`,
    });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
```

`test/convergence.test.ts` checks the original live result (3 identical tables; 0 / 159), then replays those initial tables with scripted follow-up responses. It checks slow-scout overlap, shared claims, alternative requests, an executed voucher witness, bounded repeated convergence, rejection of premature no-alternative claims, behavioral matching, distinguishing inputs, malformed scout evidence, and invented control readings with authentic quotes. All three controls still pass. Mock semantic judgments are fixture-oracle judgments, not live-model evidence.

Existing workflow assertions now count distinct fixture readings rather than requiring three duplicate-inclusive outputs; initial prompt isolation remains tested, while follow-up sharing is explicitly tested. With five initial loops and four admission slots, a deadline can leave admitted calls timed out and a queued call failed before admission; the timeout test verifies both terminal states. No original expected business-rule outcomes were changed.

Final review used source/diff inspection and these offline tests. An independent subagent could not start because of an environment error, so no independent-review claim is made. Revised provider behavior and semantic quality remain unverified until the owner reruns live mode.

## Original implementation verification (historical)

Environment then: Node 22.23.4, TypeScript 5.9.3, Mozaik core 4.1.0. The checks in this historical section preceded live run 1; they made no live provider calls.

| Command | Result |
| --- | --- |
| `npm ci` | Exit 0; clean installation from lockfile; npm audit reported 0 vulnerabilities at this run |
| `npm run build` | Exit 0; strict TypeScript build |
| `npm test` | Exit 0; 44 tests passed, 0 failed, with TCP and real fetch blocked |
| `npm run demo -- --out <delivery>/demo-A01` | Exit 0; 31 disagreements across 155 tested inputs, 3 accepted readings, peak 4 concurrent mock requests |
| `npm link` | Exit 0; bare `rulefork` command installed locally |
| `rulefork A02 --mock --out <delivery>/demo-A02` | Exit 0; 13 disagreements across 56 tested inputs, peak 4 concurrent mock requests |
| `npm run rulefork -- C01 --mock --out <delivery>/demo-C01` | Exit 0; all 3 readings agree across 155 tested inputs, 0 disagreements |
| `npm run trace -- <delivery>/demo-A01/trace.jsonl` | Exit 0; 10 completed loops, 14 overlapping pairs, including interpreter/interpreter and interpreter/critic overlap |
| `git diff --check` | Exit 0; no whitespace errors |
| `git diff -- docs/prep` | Empty; all pre-event preparation files unchanged |

The 44 tests include all 15 supplied fixtures, all curated expected outputs, all expected disagreeing inputs, three unambiguous controls, the repair feedback path, independent prompt contracts, request limits/budgets/retries, malformed output and timeout handling, file-based CLI use, schema discovery, and Gemini/Anthropic transport wiring with stub responses. Stub transport verifies that SDK retries do not bypass the guard; it does not establish live model availability or quality.

Example traces and reports are under `examples/`. The delivery folder also contains full command logs and `commands.json` with the exact commands and exit codes. The `.env.example` file contains no credentials. Dollar-rate defaults are planning estimates only.

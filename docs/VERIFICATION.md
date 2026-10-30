# Verification — 30 October 2026

Environment: Node 22.23.4, TypeScript 5.9.3, Mozaik core 4.1.0. All verification below occurred during the event. No live provider calls were made.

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

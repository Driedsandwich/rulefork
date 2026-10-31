# NTP Novi Sad AI Hackathon submission

> **Not submitted.** Draft form text prepared during the event. The team submitted Evidence to Pilot (EINSTEIN track) instead; this file is kept as a record.

Paste the text inside the blocks, without the fences or headings. Each short version is at most 300 characters; each full version is at most 1,500 characters, including spaces and line breaks. Select the track at submission. Command sections provide reference text; the full description already includes both commands.

## Project name

### Short

```text
RuleFork Evidence
```

### Full

```text
RuleFork Evidence
```

## Repository

### Short

```text
https://github.com/Driedsandwich/rulefork
```

### Full

```text
https://github.com/Driedsandwich/rulefork
```

## Track

### Short

```text
Freestyle
```

### Full

```text
Freestyle
```

## Description

### Short

```text
RuleFork Evidence turns ambiguous policies into executable readings and concrete disagreements. In runs/live-6-A01-sonnet, two shipping-rule readings disagreed on 35 of 165 inputs. Start: npm run demo (mock, no credentials). Track: Freestyle.
```

### Full

```text
RuleFork Evidence exposes decisions hidden in ambiguous business rules. Built in TypeScript with Mozaik 4.1.0, it uses three interpreters, an ambiguity scout, an evidence critic and a counterexample hunter to produce executable decision tables, quoted evidence and inputs where readings disagree. Markdown reports propose clarifications for human review; JSON and traces preserve the evidence.

The shipping rule leaves open whether a 5,000-credit free-shipping threshold applies before or after vouchers. With merchandise of 5,000 and a voucher of 1, the saved readings return shipping charges of 0 and 600. runs/live-5-A01-sonnet recorded two readings and 35 disagreements across 164 inputs; runs/live-6-A01-sonnet recorded two and 35 across 165. Both completed with zero recorded errors. The explicit-wording control, runs/live-4-C01-haiku, retained one reading with no disagreements across 158 inputs and zero errors. runs/live-4-A01-haiku remained incomplete after missing the second reading.

These are small recorded examples, not an accuracy benchmark. Mock model responses are scripted; finite search can miss ambiguity, and proposed rewrites are not validated policies.

Track: Freestyle. Requires Node.js 22.12+. Install: npm ci. First demo: npm run demo (mock, no credentials). After building and configuring ANTHROPIC_API_KEY, live: npm run rulefork -- A01 --live --out out/live-A01. Use a fresh output directory and review the budget first.
```

## How the agents run concurrently

### Short

```text
Mozaik starts three interpreters, a scout and a hunter from one rule.ready event. They share candidates, critic feedback and accepted tables. runs/live-6-A01-sonnet records 23 overlapping loop pairs and peak 4 admitted requests; loop overlap includes queueing.
```

### Full

```text
One Mozaik runtime dispatches rule.ready to three interpreter agents, the ambiguity scout and the counterexample hunter without awaiting their results. Each loop has a fresh model context. Initial interpreters receive the same rule and input contract, different review lenses and no peer drafts. A shared request guard admits at most four provider calls at once by default; other loops wait.

Each draft starts an evidence-critic loop while other work can continue. Shared RuntimeState holds scout hypotheses, exclusive candidate claims, critic feedback, accepted tables and test inputs. Duplicate readings trigger bounded alternative searches; readers claim candidates before requesting another inference. Accepted tables trigger execution on common inputs. Once the readers settle, the hunter requests targeted inputs if at least two distinct readings remain. The host validates inputs and executes the tables; model-generated code is not evaluated.

The traces in runs/live-5-A01-sonnet and runs/live-6-A01-sonnet each record 15 completed loops and 23 overlapping loop pairs; their reports record a peak of four admitted requests. Overlap measures loop lifetimes, including queue waits, and does not establish simultaneous provider computation. Inspect either trace with npm run trace -- runs/live-6-A01-sonnet/trace.jsonl (replace the folder for the earlier run). Source: src/app.ts, src/coordination.ts and src/runner.ts.
```

## First judge command: mock, no credentials

### Short

```text
npm run demo
```

### Full

```text
Use Node.js 22.12 or later. From the repository root, install dependencies once with npm ci, then run:
npm run demo
This builds the CLI and runs the scripted A01 mock without credentials or provider calls. It creates report.md, report.json and trace.jsonl in a new timestamped out/ directory.
```

## Live command

### Short

```text
npm run rulefork -- A01 --live --out out/live-A01
Requires the build, ANTHROPIC_API_KEY and provider access. Review the budget and use a fresh output directory.
```

### Full

```text
After npm ci and npm run demo (or npm run build), copy .env.example to .env, set ANTHROPIC_API_KEY and review the budget and planning rates. The defaults use Anthropic claude-sonnet-5-5 for all roles, matching runs/live-5-A01-sonnet and runs/live-6-A01-sonnet.
npm run rulefork -- A01 --live --out out/live-A01
Use an output directory with no existing reports. This makes paid provider calls; results can vary. The saved runs are evidence of past execution, not a promise of identical output.
```

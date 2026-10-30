#!/usr/bin/env node
import 'dotenv/config';
import { readFileSync, existsSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { analyze } from './app.js';
import { dataset, publicRule } from './domain.js';
import { defaultLimits, type Limits } from './runner.js';
import { roleModelsFromEnv } from './models.js';

export async function main(args = process.argv.slice(2)): Promise<number> {
  if (args.includes('--help') || args.length === 0) {
    console.log(`RuleFork Evidence — coordinated interpretations, executable counterexamples.
Usage: rulefork <rule.txt or fixture id> [--mock | --live] [--out directory]
       rulefork --list
Default mode: mock (fixtures only). Live mode requires provider credentials.
Outputs: report.md, report.json, trace.jsonl. Use a new output directory per run.
Environment: RULEFORK_PROVIDER=gemini|anthropic, RULEFORK_MODEL, RULEFORK_MODE.
Role overrides: RULEFORK_MODEL_INTERPRETER, _SCOUT, _CRITIC, _HUNTER, _DISCOVERY.
See .env.example for concurrency, RPM, retry, timeout, and budget settings.`);
    return 0;
  }
  if (args.includes('--list')) {
    for (const f of dataset().fixtures) console.log(`${f.id}\t${f.title}`);
    return 0;
  }
  const source = args[0]!;
  let mode = process.env.RULEFORK_MODE ?? 'mock';
  let out: string | undefined;
  if (args.includes('--mock') && args.includes('--live')) throw new Error('Choose either --mock or --live');
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--mock') mode = 'mock';
    else if (args[i] === '--live') mode = 'live';
    else if (args[i] === '--out' && args[i + 1] && !args[i + 1]!.startsWith('--')) out = args[++i];
    else throw new Error(`Unknown option or missing value: ${args[i]}`);
  }
  if (mode !== 'mock' && mode !== 'live') throw new Error('RULEFORK_MODE must be mock or live');
  const provider = process.env.RULEFORK_PROVIDER ?? 'anthropic';
  if (provider !== 'gemini' && provider !== 'anthropic') throw new Error('RULEFORK_PROVIDER must be gemini or anthropic');
  const fixtures = dataset().fixtures;
  let fixture = fixtures.find(f => f.id.toLowerCase() === source.toLowerCase());
  let policy = fixture?.policy_text;
  if (!fixture) {
    policy = readFileSync(source, 'utf8').trim();
    fixture = fixtures.find(f => f.policy_text === policy);
  }
  if (!policy || policy.length > 12_000) throw new Error('Rule must contain 1–12000 characters');
  if (mode === 'mock' && !fixture) throw new Error('Mock supports supplied fixture IDs or files containing an exact fixture policy. Use --live for a new rule.');
  out = resolve(out ?? `out/${new Date().toISOString().replaceAll(':', '-')}`);
  if (['report.md','report.json','trace.jsonl'].some(file => existsSync(resolve(out!, file)))) throw new Error(`Output already exists: ${out}. Choose a new --out directory.`);
  const envKeys: Record<keyof Limits, string> = {
    concurrent: 'MAX_CONCURRENT', rpm: 'RPM', maxCalls: 'MAX_CALLS', retries: 'RETRIES', budgetUsd: 'BUDGET_USD',
    inputUsdPerMillion: 'INPUT_USD_PER_MTOK', outputUsdPerMillion: 'OUTPUT_USD_PER_MTOK', reserveUsd: 'RESERVE_USD',
    deadlineMs: 'DEADLINE_MS', requestTimeoutMs: 'REQUEST_TIMEOUT_MS', maxOutputTokens: 'MAX_OUTPUT_TOKENS',
    retryBaseMs: 'RETRY_BASE_MS', retryMaxDelayMs: 'RETRY_MAX_DELAY_MS', retryMaxWaitMs: 'RETRY_MAX_WAIT_MS',
  };
  const limits = { ...defaultLimits };
  for (const [key, suffix] of Object.entries(envKeys)) {
    const raw = process.env[`RULEFORK_${suffix}`];
    if (raw !== undefined) limits[key as keyof Limits] = raw.trim() ? Number(raw) : NaN;
  }
  const report = await analyze({
    rule: fixture ? publicRule(fixture) : { id: basename(source), domain: 'User supplied', policy_text: policy },
    mode, out, provider, model: process.env.RULEFORK_MODEL || undefined, models: roleModelsFromEnv(process.env), limits,
  });
  console.log(`${mode.toUpperCase()} — ${report.status}: ${report.witnesses.length} disagreements / ${report.checkedInputs} tested inputs`);
  console.log(`Distinct readings: ${report.readings.length}; peak concurrent requests: ${report.peakConcurrentRequests}`);
  if (report.completeness !== 'complete') console.log(`Coverage: ${report.completeness}; ${report.missingWork.length} missing-work notice(s). Accepted readings and executed witnesses are retained.`);
  console.log(`Report: ${resolve(out, 'report.md')}\nJSON: ${resolve(out, 'report.json')}\nTrace: ${report.tracePath}`);
  if (report.errors.length) console.error(report.errors.join('\n'));
  return report.status === 'incomplete' ? 2 : 0;
}
if (require.main === module) main().then(code => { process.exitCode = code; }).catch(error => { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; });

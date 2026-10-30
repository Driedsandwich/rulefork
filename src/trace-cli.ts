#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { overlaps, type Task } from './trace.js';

export function summarize(path: string): string {
  const records = readFileSync(path, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const tasks = records.filter(r => r.kind === 'loop.finished') as Task[];
  const runIds = [...new Set(records.map(r => r.runId))];
  if (runIds.length !== 1) throw new Error('Expected a trace from exactly one run');
  const lines = [`Run: ${runIds[0]}`, '', '| Task | Agent | Loop ID | Status | Start | End | Model | Tokens in/out | Est. USD |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  for (const t of tasks) lines.push(`| ${t.taskId} | ${t.agent} | ${t.loopId ?? '?'} | ${t.status} | ${t.startedAt} | ${t.endedAt ?? '?'} | ${t.model} | ${t.usage ? `${t.usage.inputTokens}/${t.usage.outputTokens}${t.usageComplete ? '' : ' (partial)'}` : 'unknown'} | ${t.estimatedCostUsd === null ? 'unknown' : t.estimatedCostUsd.toFixed(6)} |`);
  const pairs = overlaps(tasks);
  lines.push('', `Overlapping loop pairs: ${pairs.length}`, '');
  for (const p of pairs) lines.push(`- ${p.a} ↔ ${p.b}: ${p.ms} ms`);
  const completedIds = new Set(tasks.map(t => t.taskId));
  const unfinished = records.filter(r => r.kind === 'loop.started' && !completedIds.has(r.taskId));
  if (unfinished.length) lines.push('', `WARNING: ${unfinished.length} started loops have no terminal record.`);
  lines.push('', 'Overlap measures wall-clock loop lifetimes (including queueing), not simultaneous CPU execution. Attempt records show admitted request timing. Mock overlap is simulated inference latency.');
  return lines.join('\n') + '\n';
}
if (require.main === module) {
  try {
    if (!process.argv[2]) throw new Error('Usage: npm run trace -- <trace.jsonl>');
    console.log(summarize(process.argv[2]));
  } catch (error) { console.error(String(error)); process.exitCode = 1; }
}

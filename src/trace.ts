import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { InferenceOutput } from '@mozaik-ai/core';

export type Usage = { inputTokens: number; outputTokens: number; totalTokens: number };
export type Task = {
  taskId: string; agent: string; contextId: string; loopId: string | null;
  model: string; startedAt: string; endedAt: string | null;
  status: 'running' | 'completed' | 'failed' | 'timeout';
  usage: Usage | null; usageComplete: boolean; estimatedCostUsd: number | null; attempts: number;
};
export class Trace {
  readonly tasks = new Map<string, Task>();
  readonly events: Record<string, unknown>[] = [];
  constructor(readonly runId: string, readonly path: string, readonly mock: boolean) {
    mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, '');
  }
  write(record: Record<string, unknown>): void {
    const event = { runId: this.runId, at: new Date().toISOString(), mode: this.mock ? 'mock' : 'live', ...record };
    this.events.push(event); appendFileSync(this.path, `${JSON.stringify(event)}\n`);
  }
  start(contextId: string, taskId: string, agent: string, model: string): Task {
    const task: Task = { taskId, agent, contextId, loopId: null, model, startedAt: new Date().toISOString(), endedAt: null, status: 'running', usage: null, usageComplete: true, estimatedCostUsd: this.mock ? 0 : null, attempts: 0 };
    this.tasks.set(contextId, task); return task;
  }
  loop(contextId: string, loopId: string): void {
    const task = this.tasks.get(contextId);
    if (task) { task.loopId = loopId; this.write({ kind: 'loop.started', ...task }); }
  }
  attempt(contextId: string, data: {
    startedAt: string; endedAt: string; attempt: number; usage?: InferenceOutput['tokenUsage'];
    estimatedCostUsd: number | null; error?: string; reservedUsd: number;
  }): void {
    const task = this.tasks.get(contextId);
    if (!task) return;
    task.attempts++;
    if (!data.usage) task.usageComplete = false;
    if (data.usage) {
      task.usage ??= { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
      for (const key of ['inputTokens','outputTokens','totalTokens'] as const) task.usage[key] += data.usage[key];
    }
    if (task.attempts === 1) task.estimatedCostUsd = data.estimatedCostUsd;
    else if (task.estimatedCostUsd !== null && data.estimatedCostUsd !== null) task.estimatedCostUsd += data.estimatedCostUsd;
    else task.estimatedCostUsd = null;
    this.write({ kind: 'attempt', taskId: task.taskId, agent: task.agent, loopId: task.loopId, contextId, model: task.model, ...data, usage: data.usage ?? null });
  }
  finish(contextId: string, status: Task['status'], error?: string): void {
    const task = this.tasks.get(contextId);
    if (!task || task.status !== 'running') return;
    task.status = status; task.endedAt = new Date().toISOString();
    this.write({ kind: 'loop.finished', ...task, error });
  }
}
export function overlaps(tasks: Task[]): { a: string; b: string; ms: number }[] {
  const result = [];
  for (let i = 0; i < tasks.length; i++) for (let j = i + 1; j < tasks.length; j++) {
    const a = tasks[i]!, b = tasks[j]!;
    if (!a.endedAt || !b.endedAt) continue;
    const ms = Math.min(Date.parse(a.endedAt), Date.parse(b.endedAt)) - Math.max(Date.parse(a.startedAt), Date.parse(b.startedAt));
    if (ms > 0) result.push({ a: a.taskId, b: b.taskId, ms });
  }
  return result;
}

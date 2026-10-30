import {
  ModelMessageItem, SemanticEvent, type InferenceInput, type InferenceOutput, type InferenceRunner,
} from '@mozaik-ai/core';
import type { Trace } from './trace.js';

export const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
export function reply(value: unknown): InferenceOutput {
  return { items: [ModelMessageItem.rehydrate({ text: JSON.stringify(value) })], tokenUsage: undefined, rowResponse: { local: true } };
}
export type Limits = {
  concurrent: number; rpm: number; maxCalls: number; retries: number; budgetUsd: number;
  inputUsdPerMillion: number; outputUsdPerMillion: number; reserveUsd: number;
  deadlineMs: number; requestTimeoutMs: number; maxOutputTokens: number;
};
export const defaultLimits: Limits = {
  concurrent: 4, rpm: 60, maxCalls: 30, retries: 1, budgetUsd: 1,
  // Planning rates, deliberately configurable; NOT claims about provider prices.
  inputUsdPerMillion: 1, outputUsdPerMillion: 5, reserveUsd: 0.05,
  deadlineMs: 180_000, requestTimeoutMs: 30_000, maxOutputTokens: 4096,
};
export class GuardedRunner implements InferenceRunner {
  active = 0; peak = 0; calls = 0; spentEstimate = 0; reserved = 0;
  private starts: number[] = [];
  private stopped = false;
  private readonly deadline: number;
  constructor(private readonly inner: InferenceRunner, readonly limits: Limits, private readonly trace: Trace, private readonly windowMs = 60_000) {
    for (const [k, n] of Object.entries(limits)) if (!Number.isFinite(n) || n < 0) throw new Error(`Invalid limit ${k}`);
    for (const k of ['concurrent','rpm','maxCalls','deadlineMs','requestTimeoutMs','maxOutputTokens'] as const) if (!Number.isInteger(limits[k]) || limits[k] < 1) throw new Error(`Invalid positive integer ${k}`);
    if (!Number.isInteger(limits.retries) || limits.retries > 3) throw new Error('Retries must be 0–3');
    this.deadline = Date.now() + limits.deadlineMs;
  }
  stop(): void { this.stopped = true; }
  private async acquire(reserve: number): Promise<void> {
    for (;;) {
      const now = Date.now();
      if (this.stopped || now >= this.deadline) throw new Error('Run stopped or admission deadline reached');
      if (this.calls >= this.limits.maxCalls) throw new Error('Provider-call budget exhausted');
      if (this.spentEstimate + this.reserved + reserve > this.limits.budgetUsd + 1e-12) throw new Error('Estimated USD budget exhausted');
      this.starts = this.starts.filter(t => t > now - this.windowMs);
      if (this.active < this.limits.concurrent && this.starts.length < this.limits.rpm) {
        // Reserve synchronously before yielding; concurrent loops cannot overspend the same slot.
        this.active++; this.peak = Math.max(this.peak, this.active); this.calls++;
        this.starts.push(now); this.reserved += reserve; return;
      }
      await delay(Math.min(20, this.deadline - now));
    }
  }
  async run(input: InferenceInput): Promise<InferenceOutput> {
    try {
      for (let attempt = 1; ; attempt++) {
        const reserve = this.trace.mock ? 0 : Math.max(this.limits.reserveUsd,
          (JSON.stringify(input.context.getItems()).length * this.limits.inputUsdPerMillion + (input.maxOutputTokens ?? this.limits.maxOutputTokens) * this.limits.outputUsdPerMillion) / 1_000_000);
        await this.acquire(reserve);
        const startedAt = new Date().toISOString();
        let usage: InferenceOutput['tokenUsage'];
        let cost: number | null = this.trace.mock ? 0 : null;
        let errorText: string | undefined;
        try {
          const output = await this.inner.run(input);
          usage = output.tokenUsage;
          if (!this.trace.mock && usage) cost = (usage.inputTokens * this.limits.inputUsdPerMillion + Math.max(usage.outputTokens, usage.totalTokens - usage.inputTokens) * this.limits.outputUsdPerMillion) / 1_000_000;
          // No tool execution or unbounded continuation is allowed at this boundary.
          if (output.items.length !== 1 || !(output.items[0] instanceof ModelMessageItem)) {
            const answer = output.items.find(x => x instanceof ModelMessageItem);
            if (!answer || output.items.some(x => x.type === 'function_call')) throw new Error('Expected a structured answer, received tool call or no answer');
            return { ...output, items: [answer] };
          }
          return output;
        } catch (error) {
          // Avoid serializing provider error bodies, headers, or secrets into trace files.
          const status = (error as { status?: number; code?: number })?.status ?? (error as { code?: number })?.code;
          errorText = typeof status === 'number' ? `Provider request failed (status ${status})` : 'Inference failed (no response or invalid output)';
          if (attempt > this.limits.retries || !(status === 429 || typeof status === 'number' && status >= 500 && status < 600)) throw new Error(errorText);
        } finally {
          this.active--; this.reserved -= reserve; this.spentEstimate += cost ?? reserve;
          this.trace.attempt(input.context.id, { startedAt, endedAt: new Date().toISOString(), attempt, usage, estimatedCostUsd: cost, reservedUsd: reserve, error: errorText });
        }
        await delay(100 * 2 ** (attempt - 1));
      }
    } catch (error) {
      // Mozaik 4.1.0 runLoop is fire-and-forget and does not catch runner rejections.
      // An explicit failure envelope terminates the loop; the app marks it FAILED.
      return reply({ __rulefork_error: error instanceof Error ? error.message : 'Inference failed' });
    }
  }
  async *stream(input: InferenceInput): AsyncGenerator<SemanticEvent> {
    yield SemanticEvent.create('inference.output', input.model, await this.run(input));
  }
}

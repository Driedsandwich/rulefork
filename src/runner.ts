import {
  ModelMessageItem, SemanticEvent, type InferenceInput, type InferenceOutput, type InferenceRunner,
} from '@mozaik-ai/core';
import type { Trace } from './trace.js';
import { providerFailure, type ProviderFailure } from './provider-error.js';

export const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
export function reply(value: unknown): InferenceOutput {
  return { items: [ModelMessageItem.rehydrate({ text: JSON.stringify(value) })], tokenUsage: undefined, rowResponse: { local: true } };
}
export type Limits = {
  concurrent: number; rpm: number; maxCalls: number; retries: number; budgetUsd: number;
  inputUsdPerMillion: number; outputUsdPerMillion: number; reserveUsd: number;
  deadlineMs: number; requestTimeoutMs: number; maxOutputTokens: number;
  retryBaseMs: number; retryMaxDelayMs: number; retryMaxWaitMs: number;
};
export const defaultLimits: Limits = {
  concurrent: 4, rpm: 60, maxCalls: 30, retries: 3, budgetUsd: 1,
  // Planning rates, deliberately configurable; NOT claims about provider prices.
  inputUsdPerMillion: 1, outputUsdPerMillion: 5, reserveUsd: 0.05,
  deadlineMs: 180_000, requestTimeoutMs: 30_000, maxOutputTokens: 4096,
  retryBaseMs: 1000, retryMaxDelayMs: 15_000, retryMaxWaitMs: 60_000,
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
  async drain(): Promise<void> {
    // The deadline settles active attempts even if a custom runner never returns.
    while (this.active > 0) await delay(1);
  }
  private async infer(input: InferenceInput): Promise<InferenceOutput> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        this.inner.run(input),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Object.assign(new Error('Inference timeout'), {
            name: 'TimeoutError',
            errorBody: 'Run deadline reached; provider outcome unknown',
          })), Math.max(1, this.deadline - Date.now()));
        }),
      ]);
    } finally { if (timer) clearTimeout(timer); }
  }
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
    let waitedMs = 0;
    let timedOut = false;
    try {
      for (let attempt = 1; ; attempt++) {
        const reserve = this.trace.mock ? 0 : Math.max(this.limits.reserveUsd,
          (JSON.stringify(input.context.getItems()).length * this.limits.inputUsdPerMillion + (input.maxOutputTokens ?? this.limits.maxOutputTokens) * this.limits.outputUsdPerMillion) / 1_000_000);
        await this.acquire(reserve);
        const startedAt = new Date().toISOString();
        let usage: InferenceOutput['tokenUsage'];
        let cost: number | null = this.trace.mock ? 0 : null;
        let errorText: string | undefined;
        let failure: ProviderFailure | undefined;
        let retryDelayMs: number | undefined;
        let retryStoppedReason: string | undefined;
        try {
          const output = await this.infer(input);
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
          timedOut = error instanceof Error && error.name === 'TimeoutError';
          failure = providerFailure(error);
          const status = failure.providerStatus;
          errorText = status !== null ? `Provider request failed (status ${status}): ${failure.errorBody}` : `Inference failed: ${failure.errorBody}`;
          const retryable = status === 429 || status !== null && status >= 500 && status < 600;
          const backoff = Math.min(this.limits.retryMaxDelayMs, this.limits.retryBaseMs * 2 ** (attempt - 1));
          const proposedDelay = Math.max(failure.retryAfterMs ?? 0, Math.ceil(backoff * (0.5 + Math.random() * 0.5)));
          retryStoppedReason = !retryable ? 'nonretryable' : attempt > this.limits.retries ? 'retry_limit'
            : proposedDelay > this.limits.retryMaxWaitMs - waitedMs ? 'retry_wait_budget'
            : this.stopped || Date.now() + proposedDelay >= this.deadline ? 'run_deadline' : undefined;
          if (retryStoppedReason) throw new Error(`${errorText} [${retryStoppedReason}]`);
          retryDelayMs = proposedDelay;
        } finally {
          this.active--; this.reserved -= reserve; this.spentEstimate += cost ?? reserve;
          this.trace.attempt(input.context.id, { startedAt, endedAt: new Date().toISOString(), attempt, usage, estimatedCostUsd: cost, reservedUsd: reserve, error: errorText, ...failure, retryDelayMs, retryStoppedReason });
        }
        // Release the concurrency slot during backoff. Every retry is re-admitted.
        waitedMs += retryDelayMs!;
        await delay(retryDelayMs!);
      }
    } catch (error) {
      // Mozaik 4.1.0 runLoop is fire-and-forget and does not catch runner rejections.
      // An explicit failure envelope terminates the loop; the app marks it FAILED.
      return reply({ __rulefork_error: error instanceof Error ? error.message : 'Inference failed', __rulefork_timeout: timedOut });
    }
  }
  async *stream(input: InferenceInput): AsyncGenerator<SemanticEvent> {
    yield SemanticEvent.create('inference.output', input.model, await this.run(input));
  }
}

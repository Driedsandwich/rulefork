import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  createAgent, createHuman, defineRuntime, DeveloperMessageItem, ModelContext, RuntimeState,
  SemanticEvent, SituationSpecification, type Agent, type InferenceInput, type InferenceRunner,
  type ModelMessageItem, type SituationContext, type SituationHandler, type StructuredOutputFormat,
} from '@mozaik-ai/core';
import { canonical, object, publicRule, type Input, type Reading, type Rule } from './domain.js';
import { evidenceErrors, parseReading, validInput, validateSchemas } from './evaluate.js';
import { liveRunner } from './live.js';
import { MockRunner } from './mock.js';
import * as prompts from './prompts.js';
import { defaultLimits, GuardedRunner, type Limits } from './runner.js';
import { compare, generateCandidates, type Witness } from './search.js';
import { Trace, type Task, type FailedCall } from './trace.js';
import { resolveModels, type RoleModels, type Role } from './models.js';
import { markdown } from './report.js';
import { matchingReading, parseCandidates, type Candidate, type Duplicate, type ReaderOutcome } from './coordination.js';

export type RunOptions = {
  rule: Rule | { id: string; domain: string; policy_text: string };
  mode: 'mock' | 'live'; out: string; provider?: 'gemini' | 'anthropic'; model?: string;
  limits?: Partial<Limits>; mockRepair?: boolean; runner?: InferenceRunner;
  models?: RoleModels;
};
export type Report = {
  runId: string; mode: 'mock' | 'live'; status: 'disagreement' | 'agreement_on_tested_inputs' | 'incomplete';
  rule: RunOptions['rule']; schemaAssumptions: string[]; readings: Reading[];
  checkedInputs: number; candidateInputs: number; rejectedInputs: number; witnesses: Witness[];
  critiques: { reader: number; revision: number; supported: boolean; reasons: string[] }[];
  errors: string[]; tasks: Task[]; peakConcurrentRequests: number; estimatedSpentOrReservedUsd: number;
  limits: Limits; tracePath: string;
  coordination: { candidates: Candidate[]; duplicates: Duplicate[]; readers: ReaderOutcome[] };
  completeness: 'complete' | 'partial' | 'none';
  comparison: 'disagreement' | 'no_disagreement_found' | 'not_concluded' | 'insufficient_readings';
  missingWork: string[]; providerFailures: FailedCall[]; models: Record<Role, string>;
};
type Slot = {
  revision: number; repairs: number; alternatives: number;
  status: 'working' | 'accepted' | 'no_alternative' | 'failed';
  draft?: Reading; noAlternative?: string; feedback: string[];
  waitingAlternative?: boolean; candidate?: Candidate; reason: string;
};
class SharedState extends RuntimeState {
  rule?: Rule;
  slots: Slot[] = Array.from({ length: 3 }, () => ({ revision: 0, repairs: 0, alternatives: 0, status: 'working', feedback: [], reason: '' }));
  proposals: Candidate[] = [];
  duplicates: Duplicate[] = [];
  scoutDone = false;
  accepted = new Map<number, Reading>();
  candidates = new Map<string, Input>();
  critiques: Report['critiques'] = [];
  schemaAssumptions: string[] = [];
  errors: string[] = [];
  search = { checked: 0, witnesses: [] as Witness[], errors: [] as string[] };
  rejectedInputs = 0;
  seedsDone = false; refinementDone = false; settled = false;
}
class On extends SituationSpecification {
  constructor(private readonly types: string[]) { super(); }
  isSatisfiedBy({ event }: SituationContext): boolean { return this.types.includes(event.type); }
}
export async function analyze(options: RunOptions): Promise<Report> {
  // Core's loop visitor creates a Cloud client automatically. Empty is an
  // explicit disable in cloud-sdk 0.1.3 (nullish lookup); never upload rule text.
  process.env.MOZAIK_API_KEY = '';
  const runId = randomUUID();
  const trace = new Trace(runId, join(options.out, 'trace.jsonl'), options.mode === 'mock');
  const limits = { ...defaultLimits, ...options.limits };
  const state = new SharedState();
  const rt = defineRuntime<SharedState>();
  const provider = options.provider ?? 'anthropic';
  const models = resolveModels(options.mode, provider, options.model, options.models);
  let guarded: GuardedRunner | undefined;
  let finished = false;
  type Job = { contextId: string; complete: (answer: unknown, error?: string) => void };
  const jobs = new Map<string, Job>();
  const loops = new Map<string, string>();
  let done!: () => void;
  const completion = new Promise<void>(resolve => { done = resolve; });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const common = prompts.conventions();
  const human = createHuman({ name: 'Rule owner', capabilities: [], handlers: [] });
  function emit(type: string, payload: Record<string, unknown> = {}, sender = human.getId()): void {
    trace.write({ kind: 'state', event: type, ...payload });
    rt.sendEvent(SemanticEvent.create(type, sender, payload), sender);
  }
  function recompute(): void {
    if (state.rule) state.search = compare(state.rule, [...state.accepted.values()], [...state.candidates.values()]);
  }
  function addCandidates(inputs: unknown[]): void {
    if (!state.rule) return;
    for (const input of inputs) {
      if (!validInput(input, state.rule.input_schema)) { state.rejectedInputs++; continue; }
      if (state.candidates.size < 3000) state.candidates.set(canonical(input), input);
    }
    recompute();
  }
  function checkDone(): void {
    if (finished) return;
    // A duplicate can finish before the scout. Hold only that reader, not peers.
    if (state.scoutDone) state.slots.forEach((slot, reader) => {
      if (slot.status === 'working' && slot.waitingAlternative) {
        slot.waitingAlternative = false;
        emit('reading.alternative_requested', { reader });
      }
    });
    if (state.scoutDone && state.slots.every(s => s.status !== 'working') && !state.settled) {
      state.settled = true; emit('readings.settled', { accepted: state.accepted.size });
    }
    if (state.settled && state.seedsDone && state.refinementDone && jobs.size === 0) {
      finished = true; done();
    }
  }
  function failAll(message: string): void {
    state.errors.push(message);
    state.slots.forEach(s => { if (s.status === 'working') s.status = 'failed'; });
    state.seedsDone = true; state.refinementDone = true; state.scoutDone = true;
  }
  function task(agent: Agent, kind: 'interpret' | 'scout' | 'critic' | 'hunt' | 'discover', request: Record<string, unknown>, format: StructuredOutputFormat, complete: Job['complete']): void {
    if (finished) return;
    const context = ModelContext.create().addContextItem(DeveloperMessageItem.create(agent.getDeveloperMessage()));
    const taskId = `${agent.getManifest().name}/${kind}/${trace.tasks.size + 1}`;
    const role = ({ interpret: 'interpreter', scout: 'scout', critic: 'critic', hunt: 'hunter', discover: 'discovery' } as const)[kind];
    const model = models[role];
    trace.start(context.id, taskId, agent.getManifest().name, model);
    jobs.set(context.id, { contextId: context.id, complete });
    try {
      rt.runLoop(agent.getId(), JSON.stringify({ kind, rule: state.rule ?? options.rule, ...common, ...request }), {
        model, context, streaming: false, structuredOutput: format, maxOutputTokens: limits.maxOutputTokens,
      });
    } catch (error) {
      jobs.delete(context.id); trace.finish(context.id, 'failed', String(error));
      complete(undefined, String(error)); queueMicrotask(checkDone);
    }
  }
  function handler(types: string[], apply: (context: SituationContext) => void): SituationHandler {
    return { specification: new On(types), processor: { apply(context) {
      if (finished) return;
      try { apply(context); } catch (error) { failAll(String(error)); queueMicrotask(checkDone); }
    } } };
  }
  function reject(reader: number, reasons: string[]): void {
    const slot = state.slots[reader]!;
    slot.feedback = reasons;
    emit('reading.rejected', { reader, revision: slot.revision, reasons });
  }
  const lenses = [
    'Read literal sentence scope and ordering carefully.',
    'Check accounting bases, time boundaries, and exception scope carefully.',
    'Check how overlapping conditions and rounding interact. Prefer explicit wording.',
  ];
  const interpreters = lenses.map((lens, reader) => {
    const agent = createAgent({ name: `Interpreter-${reader + 1}`, capabilities: ['interpret'], instruction: prompts.interpreterInstructions, tools: [], handlers: [] });
    const interpret = () => {
      const slot = state.slots[reader]!;
      task(agent, 'interpret', {
        reader, revision: slot.revision, lens, feedback: slot.feedback,
        phase: slot.alternatives ? 'alternative' : 'initial',
        ...(slot.alternatives ? { claimedCandidate: slot.candidate ?? null, candidates: state.proposals, existingReadings: [...state.accepted.values()] } : {}),
      }, prompts.readingSchema, (answer, error) => {
        if (error) { slot.status = 'failed'; slot.reason = error; state.errors.push(`${agent.getManifest().name}: ${error}`); return; }
        try {
          slot.draft = undefined; slot.noAlternative = undefined;
          if (object(answer) && answer.outcome === 'no_alternative') {
            if (!slot.alternatives || typeof answer.reason !== 'string' || !answer.reason.trim()) throw new Error('No-alternative outcome requires an alternative request and a reason');
            slot.noAlternative = answer.reason;
          } else {
            slot.draft = parseReading(answer, `I${reader + 1}`, state.rule!.input_schema, state.rule!.output_schema);
            if (object(answer) && typeof answer.distinguishing_input_json === 'string' && answer.distinguishing_input_json !== 'null') {
              const input: unknown = JSON.parse(answer.distinguishing_input_json);
              if (!validInput(input, state.rule!.input_schema)) throw new Error('Invalid distinguishing input');
              addCandidates([input]);
            }
          }
          emit('reading.draft', { reader, revision: slot.revision }, agent.getId());
        } catch (e) { reject(reader, [String(e)]); }
      });
    };
    agent.setHandlers([handler(['rule.ready','reading.rejected','reading.alternative_requested'], ({ event }) => {
      if (event.type === 'rule.ready') { interpret(); return; }
      const payload = event.payload as { reader: number };
      if (payload.reader !== reader) return;
      const slot = state.slots[reader]!;
      if (event.type === 'reading.alternative_requested') {
        if (slot.alternatives >= 2) {
          slot.status = 'failed'; slot.reason = 'Alternative search exhausted without a supported new reading or reviewed no-alternative conclusion';
          state.errors.push(`Interpreter-${reader + 1}: ${slot.reason}`); return;
        }
        // Claim before dispatch/yield: two peers cannot receive the same candidate.
        slot.candidate = state.proposals.find(c => c.claimedBy === undefined);
        if (slot.candidate) {
          slot.candidate.claimedBy = reader;
          emit('candidate.claimed', { reader, candidateId: slot.candidate.id }, agent.getId());
        }
        slot.alternatives++;
      } else {
        if (slot.repairs >= 2) {
          slot.status = 'failed'; slot.reason = slot.feedback.join('; ');
          state.errors.push(`Interpreter-${reader + 1} exhausted 2 repairs: ${slot.reason}`); return;
        }
        slot.repairs++;
      }
      slot.revision++; interpret();
    })]);
    return agent;
  });
  const critic = createAgent({ name: 'Evidence-critic', capabilities: ['critique'], instruction: prompts.criticInstructions, tools: [], handlers: [] });
  critic.setHandlers([handler(['reading.draft'], ({ event }) => {
    const { reader } = event.payload as { reader: number };
    const slot = state.slots[reader]!, draft = slot.draft;
    task(critic, 'critic', { reader, draft, noAlternative: slot.noAlternative, candidates: state.proposals, existingReadings: [...state.accepted.values()] }, prompts.criticSchema, (answer, error) => {
      if (error) { slot.status = 'failed'; slot.reason = `Evidence review unavailable: ${error}`; state.errors.push(`Critic for I${reader + 1}: ${error}`); return; }
      const deterministic = draft ? evidenceErrors(draft, state.rule!.policy_text) : [];
      const valid = object(answer) && typeof answer.supported === 'boolean' && Array.isArray(answer.reasons) && answer.reasons.every(x => typeof x === 'string');
      const reasons = [...deterministic, ...(valid ? answer.reasons as string[] : ['Malformed critic verdict'])];
      const supported = valid && answer.supported === true && deterministic.length === 0;
      if (!supported && reasons.length === 0) reasons.push('Critic rejected without an explanation');
      state.critiques.push({ reader, revision: slot.revision, supported, reasons });
      emit('reading.reviewed', { reader, revision: slot.revision, supported, reasons }, critic.getId());
      if (supported) {
        if (!draft) {
          slot.status = 'no_alternative'; slot.reason = slot.noAlternative!;
          emit('reading.no_alternative', { reader, reason: slot.reason }, critic.getId());
          return;
        }
        // Re-read shared accepted state at completion, not the critic's earlier snapshot.
        const match = matchingReading(state.rule!, draft, [...state.accepted.values()], [...state.candidates.values()]);
        if (match) {
          const duplicate = { reader, revision: slot.revision, matches: match.reading.id, basis: match.basis };
          state.duplicates.push(duplicate); emit('reading.duplicate', duplicate, critic.getId());
          slot.feedback = [`Matches ${match.reading.id}: ${match.basis}. Explore a different text-supported reading, supply a distinguishing input if probes missed the difference, or explain why no additional plausible reading exists.`];
          slot.waitingAlternative = true;
        } else {
          state.accepted.set(reader, draft); slot.status = 'accepted'; slot.reason = 'Supported reading with a distinct table/output on current probes';
          emit('reading.accepted', { reader, revision: slot.revision, accepted: state.accepted.size }, critic.getId());
        }
      } else reject(reader, reasons);
    });
  })]);
  const scout = createAgent({ name: 'Ambiguity-scout', capabilities: ['scout'], instruction: prompts.scoutInstructions, tools: [], handlers: [] });
  scout.setHandlers([handler(['rule.ready'], () => {
    task(scout, 'scout', {}, prompts.scoutSchema, (answer, error) => {
      try {
        if (error) throw new Error(error);
        state.proposals = parseCandidates(answer, state.rule!.policy_text);
        emit('ambiguities.published', { candidates: state.proposals }, scout.getId());
      } catch (e) { state.errors.push(`Scout: ${String(e)}`); }
      state.scoutDone = true;
    });
  })]);
  const hunter = createAgent({ name: 'Counterexample-hunter', capabilities: ['hunt','execute'], instruction: prompts.hunterInstructions, tools: [], handlers: [] });
  function hunt(refine: boolean): void {
    task(hunter, 'hunt', { phase: refine ? 'targeted' : 'initial', readings: refine ? [...state.accepted.values()] : [] }, prompts.huntSchema, (answer, error) => {
      if (error) state.errors.push(`Hunter: ${error}`);
      else {
        try {
          if (!object(answer) || typeof answer.inputs_json !== 'string' || answer.inputs_json.length > 100_000) throw new Error('Malformed hunter output');
          const inputs: unknown = JSON.parse(answer.inputs_json);
          if (!Array.isArray(inputs) || inputs.length > 100) throw new Error('Expected at most 100 candidate inputs');
          addCandidates(inputs);
          emit('candidates.published', { phase: refine ? 'targeted' : 'initial', candidates: state.candidates.size, witnesses: state.search.witnesses.length }, hunter.getId());
        } catch (e) { state.errors.push(`Hunter: ${String(e)}`); }
      }
      if (refine) state.refinementDone = true; else state.seedsDone = true;
    });
  }
  hunter.setHandlers([handler(['rule.ready','reading.accepted','readings.settled'], ({ event }) => {
    if (event.type === 'rule.ready') { addCandidates(generateCandidates(state.rule!)); hunt(false); }
    if (event.type === 'reading.accepted') {
      addCandidates(generateCandidates(state.rule!, [...state.accepted.values()]));
      emit('search.updated', { accepted: state.accepted.size, checked: state.search.checked, witnesses: state.search.witnesses.length }, hunter.getId());
    }
    if (event.type === 'readings.settled') {
      if (state.accepted.size >= 2) hunt(true); else state.refinementDone = true;
    }
  })]);
  const discoverer = createAgent({ name: 'Contract-reader', capabilities: ['schema'], instruction: prompts.discoveryInstructions, tools: [], handlers: [] });
  const observer = createHuman({ name: 'Trace-and-results', capabilities: [], handlers: [handler(['message_received.started','model.answer'], ({ event }) => {
    const p = event.payload as { loopId: string; input?: InferenceInput; answer?: ModelMessageItem };
    if (event.type === 'message_received.started' && p.input) {
      loops.set(p.loopId, p.input.context.id); trace.loop(p.input.context.id, p.loopId); return;
    }
    const contextId = loops.get(p.loopId), job = contextId ? jobs.get(contextId) : undefined;
    if (!job || !p.answer) return;
    jobs.delete(job.contextId);
    let answer: unknown, error: string | undefined;
    try {
      answer = JSON.parse(p.answer.content.text);
      if (object(answer) && typeof answer.__rulefork_error === 'string') error = answer.__rulefork_error;
    } catch { error = 'Model did not return valid JSON'; }
    trace.finish(job.contextId, error ? object(answer) && answer.__rulefork_timeout === true ? 'timeout' : 'failed' : 'completed', error);
    // Complete outside the synchronous event broadcast to avoid reentrant task dispatch.
    queueMicrotask(() => {
      if (finished) return;
      try { job.complete(answer, error); } catch (e) { failAll(String(e)); }
      checkDone();
    });
  })] });
  try {
    const inner = options.runner ?? (options.mode === 'mock' ? new MockRunner(options.mockRepair ?? true) : liveRunner(provider, Object.values(models), limits));
    guarded = new GuardedRunner(inner, limits, trace);
    rt.initializeRuntime({ state, inferenceRunnerConfig: { runner: guarded } });
    [observer, human, scout, ...interpreters, critic, hunter, discoverer].forEach(rt.join);
    trace.write({ kind: 'run.started', model: models.interpreter, models, provider: options.mode === 'mock' ? 'none' : provider, limits });
    timer = setTimeout(() => {
      guarded!.stop(); failAll('Run deadline reached; in-flight tasks are incomplete');
      for (const job of jobs.values()) trace.finish(job.contextId, 'timeout', 'Run deadline');
      finished = true; done();
    }, limits.deadlineMs);
    if ('input_schema' in options.rule) {
      validateSchemas(options.rule.input_schema, options.rule.output_schema);
      state.rule = publicRule(options.rule); emit('rule.ready');
    } else {
      task(discoverer, 'discover', {}, prompts.discoverySchema, (answer, error) => {
        if (error) { failAll(error); return; }
        try {
          if (!object(answer) || typeof answer.input_schema_json !== 'string' || typeof answer.output_schema_json !== 'string' || !Array.isArray(answer.assumptions) || !answer.assumptions.every(x => typeof x === 'string')) throw new Error('Malformed shared contract');
          const schemas = validateSchemas(JSON.parse(answer.input_schema_json), JSON.parse(answer.output_schema_json));
          state.rule = { ...options.rule, input_schema: schemas.input, output_schema: schemas.output };
          state.schemaAssumptions = answer.assumptions as string[];
          emit('rule.ready', { schemaSource: 'model', assumptions: state.schemaAssumptions });
        } catch (e) { failAll(String(e)); }
      });
    }
    await completion;
  } catch (e) { failAll(String(e)); finished = true; }
  finally { if (timer) clearTimeout(timer); guarded?.stop(); await guarded?.drain(); }
  recompute();
  const errors = [...state.errors, ...state.search.errors];
  const complete = state.slots.every(s => s.status === 'accepted' || s.status === 'no_alternative') && state.accepted.size > 0 && state.scoutDone && state.search.checked > 0 && errors.length === 0;
  const report: Report = {
    runId, mode: options.mode, status: complete ? state.search.witnesses.length ? 'disagreement' : 'agreement_on_tested_inputs' : 'incomplete',
    rule: state.rule ?? options.rule, schemaAssumptions: state.schemaAssumptions,
    readings: [...state.accepted.values()].sort((a, b) => a.id.localeCompare(b.id)),
    checkedInputs: state.search.checked, candidateInputs: state.candidates.size, rejectedInputs: state.rejectedInputs,
    witnesses: state.search.witnesses, critiques: state.critiques, errors, tasks: [...trace.tasks.values()],
    peakConcurrentRequests: guarded?.peak ?? 0, estimatedSpentOrReservedUsd: guarded ? guarded.spentEstimate + guarded.reserved : 0, limits, tracePath: trace.path,
    coordination: { candidates: state.proposals, duplicates: state.duplicates, readers: state.slots.map((s, reader) => ({ reader, status: s.status, reason: s.reason, alternativeAttempts: s.alternatives })) },
    completeness: complete ? 'complete' : state.accepted.size ? 'partial' : 'none',
    comparison: state.search.witnesses.length ? 'disagreement' : complete && state.search.checked > 0 ? 'no_disagreement_found' : state.accepted.size >= 2 ? 'not_concluded' : 'insufficient_readings',
    missingWork: complete ? [] : [...new Set([
      ...state.slots.flatMap((s, i) => s.status === 'failed' || s.status === 'working' ? [`I${i + 1}: ${s.reason || 'No accepted reading or reviewed no-alternative conclusion'}`] : []),
      ...errors,
    ])], providerFailures: trace.failures, models,
  };
  trace.write({ kind: 'run.finished', status: report.status, completeness: report.completeness, comparison: report.comparison, checkedInputs: report.checkedInputs, witnesses: report.witnesses.length, errors });
  writeFileSync(join(options.out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  writeFileSync(join(options.out, 'report.md'), markdown(report));
  return report;
}

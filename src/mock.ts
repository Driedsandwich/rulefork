import { SemanticEvent, UserMessageItem, type InferenceInput, type InferenceRunner } from '@mozaik-ai/core';
import { dataset, type Reading } from './domain.js';
import { evidenceErrors } from './evaluate.js';
import { delay, reply } from './runner.js';

// Follows the official custom-inference-runner example: ModelMessageItem output,
// with inference.output as the terminal stream event. No provider is constructed.
// This is a scripted replay of curated readings, NOT a language-understanding demo.
export class MockRunner implements InferenceRunner {
  active = 0; peak = 0;
  constructor(private readonly injectBadQuote = true) {}
  async run(input: InferenceInput) {
    this.peak = Math.max(this.peak, ++this.active);
    try {
      const message = [...input.context.getItems()].reverse().find(x => x instanceof UserMessageItem);
      if (!(message instanceof UserMessageItem)) throw new Error('Mock request missing');
      const request = JSON.parse(message.content.text);
      const fixture = dataset().fixtures.find(f => f.id === request.rule.id);
      if (!fixture) throw new Error('Mock mode supports supplied fixtures only');
      await delay(request.kind === 'interpret' ? 25 + request.reader * 10 : 15);
      if (request.kind === 'interpret') {
        const r = fixture.readings[request.reader % fixture.readings.length]!;
        const quote = this.injectBadQuote && request.reader === 0 && request.revision === 0 ? '[deliberately unsupported mock quote]' : fixture.policy_text;
        return reply({ name: r.name, interpretation: r.interpretation, table_json: JSON.stringify(r.decision_table),
          evidence: r.decision_table.rows.flatMap((_, row) => [
            { row, quote, explanation: r.interpretation },
            ...(fixture.ambiguity ? [{ row, quote: fixture.ambiguity.span, explanation: `Interpretive choice: ${fixture.ambiguity.summary}` }] : []),
          ]),
        });
      }
      if (request.kind === 'critic') {
        const errors = evidenceErrors(request.draft as Reading, fixture.policy_text);
        return reply({ supported: errors.length === 0, reasons: errors });
      }
      if (request.kind === 'hunt') {
        return reply({ inputs_json: JSON.stringify([...fixture.disagreement_cases, ...fixture.agreement_cases].map(c => c.inputs)), focus: 'MOCK: supplied fixture inputs, plus independent host boundary generation. Expected results are never used by the executor.' });
      }
      throw new Error('Unknown mock task');
    } finally { this.active--; }
  }
  async *stream(input: InferenceInput): AsyncGenerator<SemanticEvent> {
    yield SemanticEvent.create('inference.output', input.model, await this.run(input));
  }
}

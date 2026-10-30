import type { Report } from './app.js';
const cell = (x: string) => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('|', '&#124;').replaceAll('\n', ' ');
export function markdown(report: Report): string {
  const lines = [
    '# RuleFork Evidence', '',
    `**${report.mode === 'mock' ? 'MOCK — scripted fixture replay; no provider calls or live interpretation claims.' : 'LIVE — provider-generated interpretations; human review required.'}**`, '',
    `Run: \`${report.runId}\` · Rule: ${cell(report.rule.id)}`, '',
    `> ${cell(report.rule.policy_text)}`, '',
    report.status === 'disagreement' ? `**Disagreement found** on ${report.witnesses.length} of ${report.checkedInputs} tested inputs.` :
      report.status === 'agreement_on_tested_inputs' ? `**All ${report.readings.length} accepted readings agree on ${report.checkedInputs} tested inputs.** No ambiguity found in this search. This is not a proof of equivalence.` :
      '**INCOMPLETE — do not conclude agreement or treat any witnesses as fully reviewed.**', '',
    `Accepted readings: ${report.readings.length}/3 · Peak concurrent requests: ${report.peakConcurrentRequests} · Estimated spent/reserved: $${report.estimatedSpentOrReservedUsd.toFixed(6)}`, '',
  ];
  if (report.schemaAssumptions.length) lines.push('## Shared contract assumptions', '', ...report.schemaAssumptions.map(s => `- ${cell(s)}`), '');
  lines.push('## Readings and evidence', '');
  for (const r of report.readings) {
    lines.push(`### ${r.id}: ${cell(r.name)}`, '', cell(r.interpretation), '', '| Row | When (FIRST match) | Result | Exact evidence | Explanation |', '| --- | --- | --- | --- | --- |');
    r.decision_table.rows.forEach((row, i) => {
      const evidence = r.evidence.filter(e => e.row === i);
      lines.push(`| ${i} | ${cell(JSON.stringify(row.when))} | ${cell(JSON.stringify(row.result))} | ${evidence.map(e => cell(e.quote)).join('<br>')} | ${evidence.map(e => cell(e.explanation)).join('<br>')} |`);
    });
    lines.push('');
  }
  lines.push('## Counterexamples', '');
  if (!report.witnesses.length) lines.push(report.status === 'incomplete' ? 'No confirmed disagreement; analysis incomplete.' : 'No disagreement found among the accepted readings on the tested inputs.', '');
  for (const [i, w] of report.witnesses.slice(0, 10).entries()) {
    lines.push(`### Witness ${i + 1}`, '', `Input: ${cell(JSON.stringify(w.input))}`, '', '| Reading | Result | Matched row |', '| --- | --- | --- |');
    w.results.forEach(r => lines.push(`| ${r.readingId}: ${cell(r.name)} | ${cell(JSON.stringify(r.output))} | ${r.row} |`));
    lines.push('', '**Wording implicated by these readings:**', '', ...w.wording.map(q => `> ${cell(q)}`), '');
  }
  if (report.witnesses.length > 10) lines.push(`Showing 10 of ${report.witnesses.length} witnesses; all are in report.json.`, '');
  lines.push('## Critic and execution', '', `The critic reviewed ${report.critiques.length} drafts; ${report.critiques.filter(c => !c.supported).length} were sent back. ${report.rejectedInputs} proposed inputs were invalid and excluded.`, '');
  report.critiques.filter(c => !c.supported).forEach(c => lines.push(`- I${c.reader + 1}, revision ${c.revision}: ${c.reasons.map(cell).join('; ')}`));
  if (report.errors.length) lines.push('', '**Errors:**', '', ...report.errors.map(e => `- ${cell(e)}`));
  lines.push('', '## Limits', '', 'Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.', '', 'See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.', '');
  return lines.join('\n');
}

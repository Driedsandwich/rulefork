import type { Report } from './app.js';
import { clarification, groupWitnesses } from './report-summary.js';
const cell = (x: string) => x.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('|', '&#124;').replaceAll('\n', ' ');
export function markdown(report: Report): string {
  const lines = [
    '# RuleFork Evidence', '',
    `**${report.mode === 'mock' ? 'MOCK — scripted fixture replay; no provider calls or live interpretation claims.' : 'LIVE — provider-generated interpretations; human review required.'}**`, '',
    `Run: \`${report.runId}\` · Rule: ${cell(report.rule.id)}`, '',
    `> ${cell(report.rule.policy_text)}`, '',
    report.status === 'disagreement' ? `**Disagreement found** on ${report.witnesses.length} of ${report.checkedInputs} tested inputs.` :
      report.status === 'agreement_on_tested_inputs' ? `**No disagreement found on ${report.checkedInputs} tested inputs; ${report.readings.length} distinct reading(s) retained.** ${report.coordination.readers.filter(r => r.status === 'no_alternative').length} reader(s) reported no additional supported reading after review. This is not a proof of unambiguity or equivalence.` :
      report.completeness === 'partial' ? '**PARTIAL RESULTS — exploration is incomplete. Accepted readings passed evidence review; any witnesses compare those readings only. Missing work prevents an agreement conclusion.**' :
      '**INCOMPLETE — no accepted readings available. Do not conclude agreement.**', '',
    `Distinct accepted readings: ${report.readings.length} · Peak concurrent requests: ${report.peakConcurrentRequests} · Estimated spent/reserved: $${report.estimatedSpentOrReservedUsd.toFixed(6)}`, '',
  ];
  const groups = groupWitnesses(report.rule, report.readings, report.witnesses);
  lines.push('## Decision for the rule author', '');
  if (groups.length) {
    lines.push(`Review ${groups.length} group(s) of disagreements, representing ${report.witnesses.length} observed witnesses. Choose the intended reading, replace the ambiguous wording, and rerun these inputs against the clarified rule.`, '',
      '**Exact source wording implicated by the accepted readings:**', '');
    const quotes = [...new Set(report.readings.flatMap(r => r.evidence.map(e => e.quote)))];
    quotes.forEach(q => lines.push(`> ${cell(q)}`, ''));
    lines.push('These are exact evidence spans, not a proven minimal ambiguous substring. The interpretations below explain which meaning changes.', '',
      '**Suggested clarified wording — choose one option:**', '',
      'Drafts are generated from the accepted tables, using the shared contract field names with spaces. They are proposals for author review, not newly validated policies. Preserve the contract definitions and units when adopting one.', '');
    if ('input_schema' in report.rule) {
      lines.push('Input terms in these drafts:', '', ...Object.entries(report.rule.input_schema.fields).map(([name, field]) =>
        `- **${cell(name.replaceAll('_', ' '))}** (\`${cell(name)}\`): ${cell(field.description ?? field.type)}`), '');
    }
    for (const r of report.readings) lines.push(`- **${r.id}: ${cell(r.name)}** — ${cell(clarification(r))}`);
    if (report.completeness !== 'complete') lines.push('', '**Exploration is incomplete; these options cover accepted readings only.**');
    lines.push('');
  } else lines.push('No confirmed split to clarify. Do not invent a competing wording; review any missing work and the limits of the search below.', '');
  lines.push('## Counterexamples', '');
  if (!groups.length) lines.push(report.status === 'incomplete' ? 'No confirmed disagreement; analysis incomplete.' : 'No disagreement found among the accepted readings on the tested inputs.', '');
  else lines.push('Cases are grouped only when every reading has the same output, matched row and evidence quotes. Each group starts with its smallest observed input by total numeric magnitude/string or array content, then tries bounded reductions while preserving the group. All required fields remain. This is local simplification, not a globally minimal witness or proof of equivalence.', '');
  for (const [i, group] of groups.slice(0, 10).entries()) {
    const w = group.representative;
    lines.push(`### Group ${i + 1} — ${group.count} observed witness(es)`, '',
      `Representative${group.reduced ? ' (locally reduced and re-executed)' : ' (smallest observed)'}: ${cell(JSON.stringify(w.input))}`, '',
      '| Reading | Result | Matched row |', '| --- | --- | --- |');
    w.results.forEach(r => lines.push(`| ${r.readingId}: ${cell(r.name)} | ${cell(JSON.stringify(r.output))} | ${r.row} |`));
    lines.push('', '**Why the readings split here:**', '');
    w.results.forEach(r => lines.push(`- **${r.readingId}**: ${cell(report.readings.find(reading => reading.id === r.readingId)?.interpretation ?? r.name)} ${r.evidence.map(e => `Exact wording: “${cell(e.quote)}” — ${cell(e.explanation)}`).join(' ')}`));
    lines.push('');
  }
  if (groups.length) lines.push(`Showing ${Math.min(10, groups.length)} of ${groups.length} groups. All ${report.witnesses.length} original witnesses remain in report.json; reduced representatives do not change the run's counts.`, '');
  lines.push('## Shared exploration', '', `${report.coordination.candidates.length} scout hypotheses; ${report.coordination.duplicates.length} matching drafts triggered alternative search. Hypotheses are not accepted interpretations.`, '');
  for (const c of report.coordination.candidates) lines.push(`- ${c.id} (${c.claimedBy === undefined ? 'unclaimed' : `claimed by I${c.claimedBy + 1}`}): ${cell(c.reading)} — quote: ${cell(c.quote)}`);
  for (const r of report.coordination.readers) lines.push(`- I${r.reader + 1}: ${r.status}; ${r.alternativeAttempts} alternative request(s). ${cell(r.reason)}`);
  lines.push('');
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
  lines.push('## Critic and execution', '', `The critic reviewed ${report.critiques.length} drafts; ${report.critiques.filter(c => !c.supported).length} were sent back. ${report.rejectedInputs} proposed inputs were invalid and excluded.`, '');
  report.critiques.filter(c => !c.supported).forEach(c => lines.push(`- I${c.reader + 1}, revision ${c.revision}: ${c.reasons.map(cell).join('; ')}`));
  if (report.errors.length) lines.push('', '**Errors:**', '', ...report.errors.map(e => `- ${cell(e)}`));
  if (report.missingWork.length) lines.push('', '## Missing work', '', ...report.missingWork.map(e => `- ${cell(e)}`));
  if (report.providerFailures.length) {
    lines.push('', '## Failed provider calls (including recovered attempts)', '',
      'Only sanitized diagnostic excerpts are retained. Unknown HTTP status or body is stated explicitly.', '',
      '| Task / model | Attempt | HTTP status | Sanitized error body | Retry |', '| --- | --- | --- | --- | --- |');
    for (const f of report.providerFailures) lines.push(`| ${cell(f.taskId)} / ${cell(f.model)} | ${f.attempt} | ${f.providerStatus ?? 'unknown'} | ${cell(f.errorBody)} | ${f.retryDelayMs === undefined ? cell(f.retryStoppedReason ?? 'stopped') : `${f.retryDelayMs} ms; Retry-After: ${f.retryAfterMs ?? 'absent'} ms`} |`);
  }
  lines.push('', '## Limits', '', 'Quotes are checked as exact substrings. Quote presence does not prove semantic entailment. Search is finite, interpretations may be correlated, and the shared input contract bounds what can be found. Decimal arithmetic uses 50 digits of precision. Cost estimates use configured planning rates, not a provider invoice. Mock readings and seed cases are curated fixtures; execution, validation, concurrency, and tracing are real.', '', 'See trace.jsonl for loop IDs, timing, attempts, usage (null when unknown), and estimated costs.', '');
  return lines.join('\n');
}

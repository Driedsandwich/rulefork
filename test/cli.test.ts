import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { dataset } from '../src/domain.js';
const root = join(__dirname, '../..');
function cli(args: string[], env: Record<string, string> = {}) {
  return spawnSync(process.execPath, ['--require', join(root, 'scripts/offline.cjs'), join(root, 'dist/src/cli.js'), ...args], {
    encoding: 'utf8', env: { ...process.env, RULEFORK_MODE: 'mock', GEMINI_API_KEY: '', ANTHROPIC_API_KEY: '', ...env },
  });
}
test('CLI accepts fixture-text files, writes all artifacts, and refuses overwrites', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rulefork-cli-')), input = join(dir, 'rule.txt'), out = join(dir, 'result');
  writeFileSync(input, dataset().fixtures[0]!.policy_text);
  const result = cli([input, '--mock', '--out', out]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /MOCK — disagreement/);
  for (const file of ['report.json','report.md','trace.jsonl']) assert.ok(readFileSync(join(out, file), 'utf8').length);
  assert.equal(cli([input, '--mock', '--out', out]).status, 1);
});
test('live credentials are required and failed live initialization still writes a trace', () => {
  const out = mkdtempSync(join(tmpdir(), 'rulefork-live-missing-'));
  const result = cli(['A01', '--live', '--out', out]);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /ANTHROPIC_API_KEY/);
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
  assert.equal(report.status, 'incomplete');
  assert.equal(report.models.interpreter, 'claude-sonnet-5-5');
  assert.equal(report.models.scout, 'claude-sonnet-5-5');
  assert.ok(readFileSync(join(out, 'trace.jsonl'), 'utf8').includes('run.finished'));
});

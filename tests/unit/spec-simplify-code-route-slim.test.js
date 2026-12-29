'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const reviewDir = path.join(repoRoot, 'skills/spec-code-review');
const reviewSkill = fs.readFileSync(path.join(reviewDir, 'SKILL.md'), 'utf8');
const simplifyMode = fs.readFileSync(path.join(reviewDir, 'references/simplify-mode.md'), 'utf8');

describe('spec-code-review mode:simplify consolidation', () => {
  test('SKILL.md stays compact and routes mode:simplify to references/simplify-mode.md', () => {
    expect(Buffer.byteLength(reviewSkill, 'utf8')).toBeLessThanOrEqual(5350);
    expect(reviewSkill).toContain('mode:simplify');
    expect(reviewSkill).toContain('references/simplify-mode.md');
    expect(Buffer.byteLength(simplifyMode, 'utf8')).toBeLessThanOrEqual(5533);
  });

  test('dispatch live-fact and fallback obligations survive consolidation', () => {
    for (const token of [
      'worker_dispatch_authorization: authorized | missing',
      'dispatch_authorization_missing',
      'inherit the model when unknown, and run serially when parallelism is unknown',
      'keep a dependent gate closed when required isolation is unmet',
      'worker_mutation_unproven',
      'Never silently skip the question',
    ]) {
      expect(simplifyMode).toContain(token);
    }
  });

  test('behavior preservation and report-only boundaries stay intact', () => {
    for (const token of ['Protect the proof', 'Never simplify away a safety check', 'report-only', 'nothing to simplify', 'spec-debug']) {
      expect(simplifyMode).toContain(token);
    }
  });
});

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skill = fs.readFileSync(path.join(repoRoot, 'skills/spec-simplify-code/SKILL.md'), 'utf8');

describe('spec-simplify-code entry slimming', () => {
  test('SKILL.md stays within the tightened 14,223-byte ceiling', () => {
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(14223);
  });

  test('dispatch live-fact and fallback obligations survive the dedupe', () => {
    for (const token of [
      'worker_dispatch_authorization: authorized | missing',
      'dispatch_authorization_missing',
      'inherit the model when unknown, and run serially when parallelism is unknown',
      'keep a dependent gate closed when required isolation is unmet',
      'worker_mutation_unproven',
      'Never silently skip the question',
    ]) {
      expect(skill).toContain(token);
    }
  });

  test('behavior preservation and report-only boundaries stay intact', () => {
    for (const token of ['Protect the proof', 'Never simplify away a safety check', 'report-only', 'nothing to simplify', 'spec-debug']) {
      expect(skill).toContain(token);
    }
  });
});

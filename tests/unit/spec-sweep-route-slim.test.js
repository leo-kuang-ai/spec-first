'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skill = fs.readFileSync(path.join(repoRoot, 'skills/spec-sweep/SKILL.md'), 'utf8');
const route = require(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'))
  .routes['spec-sweep']['default-entry'];

describe('spec-sweep entry slimming', () => {
  test('SKILL.md stays within the tightened 14,247-byte ceiling', () => {
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(14247);
    expect(route.max_bytes).toBe(14247);
  });

  test('authorization and untrusted-input boundaries survive dedupe', () => {
    for (const token of [
      'Untrusted input, whole run',
      'transcription_egress_authorization: authorized | missing',
      'sensitive_transcription_unsupported',
      'Never degrade a push-gated lease into an unpushed local lease',
      'dispatch_authorization_missing',
      'worker_dispatch_outcome',
    ]) {
      expect(skill).toContain(token);
    }
  });

  test('state, fix-verification, and wrap-up obligations stay intact', () => {
    for (const token of [
      'lease-release --state <state> --writer <writer>',
      'A valid form alone is not evidence of inclusion',
      'A failed commit never skips run recording',
      'first run requires interactive setup',
      'spec-lfg docs/plans/feedback-sweep-plan.md',
    ]) {
      expect(skill).toContain(token);
    }
  });
});

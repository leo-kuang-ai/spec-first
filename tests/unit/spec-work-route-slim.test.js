'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-work');

const mustReadFiles = [
  'SKILL.md',
  'references/input-triage.md',
  'references/workspace-setup.md',
  'references/work-intake.md',
  'references/execution-strategy.md',
  'references/implementation-loop.md',
  'references/feedback-and-tests.md',
  'references/shipping-workflow.md',
  'references/return-to-caller.md',
];

describe('spec-work default-implement route slimming and on-demand reference split', () => {
  test('default-implement must_read route stays within the tightened 130,000-byte ceiling', () => {
    const totalBytes = mustReadFiles.reduce((sum, rel) => (
      sum + Buffer.byteLength(fs.readFileSync(path.join(skillDir, rel), 'utf8'), 'utf8')
    ), 0);
    expect(totalBytes).toBeLessThanOrEqual(130000);
  });

  test('must_read files route conditional details to one-hop on_demand references', () => {
    const strategy = fs.readFileSync(path.join(skillDir, 'references/execution-strategy.md'), 'utf8');
    const feedback = fs.readFileSync(path.join(skillDir, 'references/feedback-and-tests.md'), 'utf8');
    const shipping = fs.readFileSync(path.join(skillDir, 'references/shipping-workflow.md'), 'utf8');

    expect(strategy).toContain('references/parallel-and-recovery-details.md');
    expect(feedback).toContain('references/test-design-and-proof-catalog.md');
    expect(shipping).toContain('references/pr-checklist-and-ops-validation.md');
  });

  test('on-demand reference files exist', () => {
    for (const ref of [
      'references/parallel-and-recovery-details.md',
      'references/test-design-and-proof-catalog.md',
      'references/pr-checklist-and-ops-validation.md',
    ]) {
      expect(fs.statSync(path.join(skillDir, ref)).isFile()).toBe(true);
    }
  });
});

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

  test('extracted on_demand references exist and retain their contracts', () => {
    const parallel = fs.readFileSync(path.join(skillDir, 'references/parallel-and-recovery-details.md'), 'utf8');
    const proof = fs.readFileSync(path.join(skillDir, 'references/test-design-and-proof-catalog.md'), 'utf8');
    const prChecklist = fs.readFileSync(path.join(skillDir, 'references/pr-checklist-and-ops-validation.md'), 'utf8');

    expect(parallel).toContain('### Shared-Workspace Wave Contract');
    expect(parallel).toContain('## Append-Only Recovery State');
    expect(proof).toContain('## Proof / Characterization Strategy');
    expect(proof).toContain('## Preserve Proof Through Cleanup');
    expect(prChecklist).toContain('## Operational Validation Plan');
    expect(prChecklist).toContain('## Pre-PR Quality Checklist');
  });
});

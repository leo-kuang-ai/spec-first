'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-work');
const workflowEntryBudget = require('../../src/cli/contracts/workflow-entry-budget.json');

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
  test('default-implement must_read route stays within its registered byte ceiling', () => {
    const totalBytes = mustReadFiles.reduce((sum, rel) => (
      sum + Buffer.byteLength(fs.readFileSync(path.join(skillDir, rel), 'utf8'), 'utf8')
    ), 0);
    expect(totalBytes).toBeLessThanOrEqual(
      workflowEntryBudget.routes['spec-work']['default-implement'].max_bytes,
    );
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

  test('locks supported-host exclusions, Cursor argument mirror, and headless/cross-ref guards', () => {
    const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
    const body = skill.replace(/^---[\s\S]*?---/, '');
    const descMatch = skill.match(/^description:\s*"([^"]+)"/m);
    const strategy = fs.readFileSync(path.join(skillDir, 'references/execution-strategy.md'), 'utf8');
    const loop = fs.readFileSync(path.join(skillDir, 'references/implementation-loop.md'), 'utf8');
    const shipping = fs.readFileSync(path.join(skillDir, 'references/shipping-workflow.md'), 'utf8');
    const returnToCaller = fs.readFileSync(path.join(skillDir, 'references/return-to-caller.md'), 'utf8');
    const testCatalog = fs.readFileSync(path.join(skillDir, 'references/test-design-and-proof-catalog.md'), 'utf8');

    expect(descMatch).not.toBeNull();
    expect(descMatch[1].length).toBeLessThanOrEqual(280);
    expect(body).toContain('[mode:return-to-caller]');
    expect(body).toMatch(/blank auto-selects/i);
    expect(skill).not.toContain('** spec-work');

    for (const mirror of ['.claude/', '.codex/', '.agents/skills/', '.agents/spec-first/agy/', '.cursor/', '.kiro/', '.qoder/', '.opencode/', '.zcode/', '.pi/', '.dsh/']) {
      expect(strategy).toContain(mirror);
    }
    expect(shipping).not.toMatch(/five-host/i);
    expect(shipping).toContain('all supported host');
    expect(shipping).toContain('never label as independent review');
    expect(shipping).toContain('default to headless whenever an interactive input channel is unconfirmed or uncertain');
    expect(loop).toContain('references/execution-strategy.md` § 4');
    expect(testCatalog).toContain('### Preserve Proof Through Cleanup');
    expect(returnToCaller).not.toContain('check-return-to-caller.sh');
  });
});

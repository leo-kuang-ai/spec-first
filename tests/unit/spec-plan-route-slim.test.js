'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-plan');

const mustReadFiles = [
  'SKILL.md',
  'references/planning-evidence-boundaries.md',
  'references/settled-decisions.md',
  'references/output-mode.md',
  'references/intake.md',
  'references/research.md',
  'references/structure.md',
  'references/plan-sections.md',
  'references/final-review.md',
  'references/plan-handoff.md',
  'references/markdown-rendering.md',
];

describe('spec-plan default-plan route slimming and on-demand reference split', () => {
  test('default-plan must_read route stays within the tightened 190,000-byte ceiling', () => {
    const totalBytes = mustReadFiles.reduce((sum, rel) => (
      sum + Buffer.byteLength(fs.readFileSync(path.join(skillDir, rel), 'utf8'), 'utf8')
    ), 0);
    expect(totalBytes).toBeLessThanOrEqual(190000);
  });

  test('must_read files route conditional branches to one-hop on_demand references', () => {
    const handoff = fs.readFileSync(path.join(skillDir, 'references/plan-handoff.md'), 'utf8');
    const sections = fs.readFileSync(path.join(skillDir, 'references/plan-sections.md'), 'utf8');
    const research = fs.readFileSync(path.join(skillDir, 'references/research.md'), 'utf8');

    expect(handoff).toContain('references/issue-creation.md');
    expect(sections).toContain('references/plan-sections-optional.md');
    expect(research).toContain('references/external-research.md');
  });

  test('extracted on_demand references exist and retain their contracts', () => {
    const issueCreation = fs.readFileSync(path.join(skillDir, 'references/issue-creation.md'), 'utf8');
    const optionalSections = fs.readFileSync(path.join(skillDir, 'references/plan-sections-optional.md'), 'utf8');
    const externalResearch = fs.readFileSync(path.join(skillDir, 'references/external-research.md'), 'utf8');

    expect(issueCreation).toContain('## Issue Creation');
    expect(optionalSections).toContain('## Decide whether a plan doc is warranted at all');
    expect(optionalSections).toContain('## Prose economy');
    expect(externalResearch).toContain('## Phase 1.3 External Research Execution (Conditional)');
  });
});

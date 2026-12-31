'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-plan');
const routeContract = JSON.parse(fs.readFileSync(
  path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'),
  'utf8',
));
const defaultPlanRoute = routeContract.routes['spec-plan']['default-plan'];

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
  'references/markdown-rendering.md',
];

describe('spec-plan default-plan route slimming and on-demand reference split', () => {
  test('default-plan must_read route stays within its registered byte and line ceiling', () => {
    const totals = mustReadFiles.reduce((result, rel) => {
      const content = fs.readFileSync(path.join(skillDir, rel), 'utf8');
      result.bytes += Buffer.byteLength(content, 'utf8');
      result.lines += content.split(/\r?\n/).length - 1;
      return result;
    }, { bytes: 0, lines: 0 });
    expect(totals.bytes).toBeLessThanOrEqual(defaultPlanRoute.max_bytes);
    expect(totals.lines).toBeLessThanOrEqual(defaultPlanRoute.max_lines);
  });

  test('registered route files match the protected default-plan read set', () => {
    expect(defaultPlanRoute.must_read).toEqual(mustReadFiles);
  });

  test('must_read files route conditional branches to one-hop on_demand references', () => {
    const handoff = fs.readFileSync(path.join(skillDir, 'references/plan-handoff.md'), 'utf8');
    const sections = fs.readFileSync(path.join(skillDir, 'references/plan-sections.md'), 'utf8');
    const research = fs.readFileSync(path.join(skillDir, 'references/research.md'), 'utf8');

    expect(handoff).toContain('references/issue-creation.md');
    expect(handoff).toContain('references/goal-handoff.md');
    expect(sections).toContain('references/plan-sections-optional.md');
    expect(research).toContain('references/external-research.md');
  });

  test('on-demand reference files exist', () => {
    for (const ref of [
      'references/issue-creation.md',
      'references/goal-handoff.md',
      'references/plan-sections-optional.md',
      'references/external-research.md',
    ]) {
      expect(fs.statSync(path.join(skillDir, ref)).isFile()).toBe(true);
    }
  });

  test('entrypoint owns the compressed global contract', () => {
    const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
    expect(skill).toContain('## Operating contract');
    expect(skill).toContain('## Workflow contract and safety');
    expect(skill).not.toContain('## Project Intelligence Evidence Boundary');
    expect(skill).not.toContain('## Workflow Contract Summary');
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(routeContract.skills['spec-plan'].skill_md_max_bytes);
  });

  test('defers the post-write handoff owner until the plan exists', () => {
    expect(defaultPlanRoute.must_read).not.toContain('references/plan-handoff.md');
    expect(defaultPlanRoute.on_demand).toContain('references/plan-handoff.md');
    expect(fs.readFileSync(path.join(skillDir, 'references/final-review.md'), 'utf8'))
      .toContain('Do not preload ' + String.fromCharCode(96) + 'references/deepening-workflow.md' + String.fromCharCode(96) + ' or ' + String.fromCharCode(96) + 'references/plan-handoff.md' + String.fromCharCode(96) + ' before the initial plan write.');
  });

  test('Wave 2a regressions: supported-host exclusions, Cursor arg mirror, Phase 0.3 conflict guard, and direct plan-handoff routing', () => {
    const skill = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
    const skillBody = skill.replace(/^---[\s\S]*?---/, '');
    const evidence = fs.readFileSync(path.join(skillDir, 'references/planning-evidence-boundaries.md'), 'utf8');
    const intake = fs.readFileSync(path.join(skillDir, 'references/intake.md'), 'utf8');
    const finalReview = fs.readFileSync(path.join(skillDir, 'references/final-review.md'), 'utf8');
    const deepening = fs.readFileSync(path.join(skillDir, 'references/deepening-workflow.md'), 'utf8');

    expect(skillBody).toContain('[output:html]');
    for (const mirror of [
      '.claude/**',
      '.codex/**',
      '.agents/skills/**',
      '.agents/spec-first/agy/**',
      '.cursor/**',
      '.kiro/**',
      '.qoder/**',
      '.opencode/**',
      '.zcode/**',
      '.pi/**',
      '.dsh/**',
    ]) {
      expect(evidence).toContain(mirror);
    }
    expect(intake).toContain('never transfer Product Contract ownership to `spec-plan`');
    expect(finalReview).not.toContain('return to SKILL.md for 5.3.8');
    expect(deepening).not.toContain('returns to `SKILL.md` for 5.3.8');
    expect(deepening).toContain('load `references/plan-handoff.md`');
  });
});

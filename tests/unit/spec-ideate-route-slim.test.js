'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '../..');
const SKILL_ROOT = path.join(REPO_ROOT, 'skills/spec-ideate');
const ROUTE = require(path.join(REPO_ROOT, 'src/cli/contracts/workflow-entry-budget.json'))
  .routes['spec-ideate']['default-ideate'];

function read(relPath) {
  return fs.readFileSync(path.join(SKILL_ROOT, relPath), 'utf8');
}

describe('spec-ideate default-ideate route slimming', () => {
  test('SKILL.md stays within the 9,671-byte entry ceiling', () => {
    expect(Buffer.byteLength(read('SKILL.md'), 'utf8')).toBeLessThanOrEqual(9671);
  });

  test('loads document section and format contracts only when writing the deliverable', () => {
    expect(ROUTE.must_read).not.toContain('references/ideation-sections.md');
    expect(ROUTE.must_read).not.toContain('references/html-rendering.md');
    expect(ROUTE.must_read).not.toContain('references/markdown-rendering.md');
    expect(ROUTE.on_demand).toContain('references/ideation-sections.md');
    expect(ROUTE.on_demand).toContain('references/html-rendering.md');
    expect(ROUTE.on_demand).toContain('references/markdown-rendering.md');
    expect(read('references/post-ideation-workflow.md'))
      .toContain('read `references/ideation-sections.md` and the format-rendering reference matching `OUTPUT_FORMAT`');
    expect(read('references/post-ideation-workflow.md'))
      .toContain('`references/markdown-rendering.md` for `md`, `references/html-rendering.md` for `html`');
    for (const ref of ['references/ideation-sections.md', 'references/markdown-rendering.md', 'references/html-rendering.md']) {
      expect(fs.statSync(path.join(SKILL_ROOT, ref)).isFile()).toBe(true);
    }
  });

  test('one-hop on-demand references exist and are pointed to from must-read files', () => {
    expect(read('references/ideation-sections.md')).toContain('references/ideation-visual-guidance.md');
    expect(read('references/scope-gates.md')).toContain('references/elsewhere-and-optional-grounding.md');
    expect(read('references/grounding.md')).toContain('references/elsewhere-and-optional-grounding.md');
    expect(read('references/post-ideation-workflow.md')).toContain('references/post-ideation-refine-and-finish.md');

    for (const ref of [
      'references/ideation-visual-guidance.md',
      'references/elsewhere-and-optional-grounding.md',
      'references/post-ideation-refine-and-finish.md',
    ]) {
      expect(fs.statSync(path.join(SKILL_ROOT, ref)).isFile()).toBe(true);
    }
  });

  test('generational slimming defect pins: Cursor arg mirror, host-neutral tools, and no upstream leaks', () => {
    const skillMd = read('SKILL.md');
    const body = skillMd.replace(/^---[\s\S]*?---/, '');
    expect(body).toContain('[output:md]');
    expect(Buffer.byteLength(skillMd, 'utf8')).toBeLessThanOrEqual(4587);

    for (const rel of [
      'references/grounding.md',
      'references/agents/issue-intelligence-analyst.md',
      'references/agents/learnings-researcher.md',
      'references/agents/slack-researcher.md',
    ]) {
      expect(read(rel)).not.toMatch(/in Claude Code/i);
    }
    expect(read('references/agents/learnings-researcher.md')).not.toMatch(/BriefSystem|EmailProcessing/);
  });
});

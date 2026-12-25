'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '../..');
const SKILL_ROOT = path.join(REPO_ROOT, 'skills/spec-brainstorm');

function read(relPath) {
  return fs.readFileSync(path.join(SKILL_ROOT, relPath), 'utf8');
}

describe('spec-brainstorm default-brainstorm route slimming', () => {
  test('SKILL.md stays within the 8,398-byte entry ceiling', () => {
    expect(Buffer.byteLength(read('SKILL.md'), 'utf8')).toBeLessThanOrEqual(8398);
  });

  test('loads plan sections and format rules only when writing a durable plan', () => {
    const routes = require('../../src/cli/contracts/workflow-entry-budget.json');
    const route = routes.routes['spec-brainstorm']['default-brainstorm'];
    expect(route.must_read).not.toContain('references/plan-write.md');
    expect(route.must_read).not.toContain('references/brainstorm-sections.md');
    expect(route.must_read).not.toContain('references/markdown-rendering.md');
    expect(route.must_read).not.toContain('references/html-rendering.md');
    expect(route.on_demand).toContain('references/brainstorm-sections.md');
    expect(route.on_demand).toContain('references/plan-write.md');
    expect(route.on_demand).toContain('references/markdown-rendering.md');
    expect(route.on_demand).toContain('references/html-rendering.md');
    expect(read('references/plan-write.md'))
      .toContain('`references/brainstorm-sections.md` — section contract');
    expect(read('references/plan-write.md'))
      .toContain('read `references/markdown-rendering.md` (md) or `references/html-rendering.md` (html) **now**');
  });

  test('one-hop on-demand references exist and are pointed to from must-read files', () => {
    expect(read('references/brainstorm-sections.md')).toContain('references/brainstorm-authoring-craft.md');
    expect(read('references/handoff.md')).toContain('references/handoff-closing-summary.md');

    for (const ref of [
      'references/brainstorm-authoring-craft.md',
      'references/handoff-closing-summary.md',
    ]) {
      expect(fs.statSync(path.join(SKILL_ROOT, ref)).isFile()).toBe(true);
    }
  });

  test('generational slimming defect pins: Cursor arg mirror, description <= 280c, host-neutral tools', () => {
    const skillMd = read('SKILL.md');
    const body = skillMd.replace(/^---[\s\S]*?---/, '');
    const descMatch = skillMd.match(/^description:\s*"([^"]+)"/m);
    expect(descMatch).not.toBeNull();
    expect(descMatch[1].length).toBeLessThanOrEqual(280);
    expect(body).toContain('[output:html]');
    expect(Buffer.byteLength(skillMd, 'utf8')).toBeLessThanOrEqual(4665);
    expect(read('references/synthesis-summary.md')).not.toMatch(/AskUserQuestion/);
    expect(read('references/agents/slack-researcher.md')).not.toMatch(/in Claude Code/i);
  });
});

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '../..');
const SKILL_ROOT = path.join(REPO_ROOT, 'skills/spec-brainstorm');

function read(relPath) {
  return fs.readFileSync(path.join(SKILL_ROOT, relPath), 'utf8');
}

describe('spec-brainstorm default-brainstorm route slimming', () => {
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
});

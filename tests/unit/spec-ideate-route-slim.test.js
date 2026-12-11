'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '../..');
const SKILL_ROOT = path.join(REPO_ROOT, 'skills/spec-ideate');

function read(relPath) {
  return fs.readFileSync(path.join(SKILL_ROOT, relPath), 'utf8');
}

describe('spec-ideate default-ideate route slimming', () => {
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
});

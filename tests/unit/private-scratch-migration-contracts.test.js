'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const deletedOwners = [
  'spec-brainstorm', 'spec-code-review', 'spec-compound', 'spec-debug', 'spec-explain',
  'spec-ideate', 'spec-optimize', 'spec-plan', 'spec-pov',
];
const durable = [
  'skills/spec-ideate/references/grounding.md',
  'skills/spec-ideate/references/post-ideation-workflow.md',
  'skills/spec-ideate/references/universal-ideation.md',
  'skills/spec-ideate/references/web-research-cache.md',
  'skills/spec-sweep/references/interview.md',
];
const ephemeral = [
  'skills/spec-brainstorm/references/dialogue.md',
  'skills/spec-brainstorm/references/handoff.md',
  'skills/spec-brainstorm/references/universal-brainstorming.md',
  'skills/spec-compound/references/research.md',
  'skills/spec-compound/references/session-history.md',
  'skills/spec-compound/references/agents/session-historian.md',
  'skills/spec-explain/SKILL.md',
  'skills/spec-plan/references/universal-planning.md',
  'skills/spec-pov/SKILL.md',
  'skills/spec-sweep/SKILL.md',
];

describe('private scratch migration', () => {
  test('all 32 baseline source files have exactly one migration class', () => {
    const baselineEphemeral = new Set(ephemeral.map(file =>
      /skills\/spec-compound\/references\/(research|session-history)\.md$/.test(file)
        ? 'skills/spec-compound/SKILL.md' : file));
    expect(deletedOwners.length * 2 + durable.length + baselineEphemeral.size).toBe(32);
    expect(new Set([...durable, ...ephemeral]).size).toBe(durable.length + ephemeral.length);
  });

  test('retired cache files are absent', () => {
    for (const owner of deletedOwners) {
      expect(exists(`skills/${owner}/references/repo-profile-cache.md`)).toBe(false);
      expect(exists(`skills/${owner}/scripts/repo-profile-cache.py`)).toBe(false);
    }
  });
});

function exists(relativePath) {
  return fs.existsSync(path.join(repoRoot, relativePath));
}

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const governancePath = path.join(
  repoRoot,
  'src/cli/contracts/dual-host-governance/skills-governance.json',
);
const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

const governance = JSON.parse(fs.readFileSync(governancePath, 'utf8'));
const roster = (Array.isArray(governance) ? governance : governance.skills)
  .map((record) => record.skill_name)
  .sort();

const CLASSIFICATION = {
  H: [
    'autoresearch',
    'spec-code-review',
    'spec-compound',
    'spec-compound-refresh',
    'spec-debug',
    'spec-plan',
    'spec-prd',
    'spec-work',
  ],
  I: [
    'spec-brainstorm',
    'spec-dogfood',
    'spec-explain',
    'spec-ideate',
    'spec-optimize',
    'spec-pov',
    'spec-resolve-pr-feedback',
    'spec-simplify-code',
    'spec-sweep',
    'spec-write-skill',
  ],
  O: [
    'spec-handoff',
    'spec-lfg',
    'spec-runtime-setup',
    'spec-worktree',
    'using-spec-first',
  ],
  N: [
    'spec-commit',
    'spec-commit-push-pr',
    'spec-doc-review',
    'spec-harden',
    'spec-polish',
    'spec-product-pulse',
    'spec-promote',
    'spec-prototype',
    'spec-riffrec-feedback-analysis',
    'spec-strategy',
    'spec-test-browser',
    'spec-test-xcode',
    'spec-write-tasks',
  ],
};

describe('project intelligence consumption contract', () => {
  test('classifies the current governance roster exactly once', () => {
    const classified = Object.values(CLASSIFICATION).flat();
    expect(new Set(classified).size).toBe(classified.length);
    expect(classified.slice().sort()).toEqual(roster);
    expect(classified).toHaveLength(36);
    expect(CLASSIFICATION.H).toHaveLength(8);
    expect(CLASSIFICATION.I).toHaveLength(10);
    expect(CLASSIFICATION.O).toHaveLength(5);
    expect(CLASSIFICATION.N).toHaveLength(13);
  });

  test('keeps classification as a test-only map', () => {
    expect(typeof CLASSIFICATION).toBe('object');
    expect(Object.keys(CLASSIFICATION)).toEqual(['H', 'I', 'O', 'N']);
  });

  test('projects every H skill through the current adapter registry', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-project-graph-projection-'));
    try {
      for (const platform of getSupportedPlatforms()) {
        const { plan } = plugin.planBundledAssetSync(projectRoot, getAdapter(platform));
        for (const skillName of CLASSIFICATION.H) {
          const operation = plan.operations.find((candidate) =>
            candidate.path.endsWith(`/${skillName}/SKILL.md`)
          );
          expect(operation).toBeDefined();
        }
      }
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });
});

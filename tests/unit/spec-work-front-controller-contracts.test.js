'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillPath = path.join(repoRoot, 'skills/spec-work/SKILL.md');

const runtimeReferences = [
  'work-intake.md',
  'implementation-loop.md',
  'work-intake-and-task-pack.md',
  'non-code-execution.md',
  'execution-strategy.md',
  'execution-engines.md',
  'feedback-and-tests.md',
  'implementation-quality.md',
  'shipping-workflow.md',
  'review-findings-followup.md',
  'tracker-defer.md',
];

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

describe('spec-work front controller and reference reachability', () => {
  const skill = read(skillPath);

  test('reference map uses real one-level markdown links for every runtime owner', () => {
    for (const fileName of runtimeReferences) {
      const target = `references/${fileName}`;
      expect(skill).toContain(`](${target})`);
      expect(fs.existsSync(path.join(repoRoot, 'skills/spec-work', target))).toBe(true);
      expect(fileName.split('/')).toHaveLength(1);
    }
  });
});

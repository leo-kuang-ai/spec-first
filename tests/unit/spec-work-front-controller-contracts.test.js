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

  test('source-only evals carry trigger and non-trigger routing cases', () => {
    const examples = JSON.parse(read(path.join(repoRoot, 'skills/spec-work/evals/examples.json')));
    const ids = new Set(examples.cases.map((entry) => entry.id));
    for (const id of [
      'valid-task-pack-intake',
      'direct-plan-does-not-trigger-task-pack-intake',
      'trivial-non-trigger',
      'knowledge-work-code-references-not-triggered',
      'shipping-not-triggered-mid-execution',
      'tracker-defer-not-triggered-without-choice',
      'non-default-engine-not-triggered-without-capability',
    ]) expect(ids).toContain(id);
  });
});

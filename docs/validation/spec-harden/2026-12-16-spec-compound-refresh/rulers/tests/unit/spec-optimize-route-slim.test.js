'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skill = fs.readFileSync(path.join(repoRoot, 'skills/spec-optimize/SKILL.md'), 'utf8');
const route = require(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'))
  .routes['spec-optimize']['default-entry'];

describe('spec-optimize entry slimming', () => {
  test('SKILL.md stays within the tightened 15,972-byte ceiling', () => {
    expect(Buffer.byteLength(skill, 'utf8')).toBeLessThanOrEqual(15972);
    expect(route.max_bytes).toBe(15972);
  });

  test('phase references stay reachable from the merged workflow sequence', () => {
    for (const ref of ['spec.md', 'measurement.md', 'persistence.md', 'loop.md', 'wrap-up.md']) {
      expect(skill).toContain(`references/${ref}`);
    }
    expect(skill).toContain('## Phase References And Workflow Sequence');
    expect(skill).not.toContain('## Required-read phase references');
  });

  test('default settings and approval thresholds survive the dedupe', () => {
    expect(skill).toContain('Apply the Quick Start defaults plus `stopping.plateau_iterations: 3` and `max_runner_up_merges_per_batch: 0`');
    for (const token of ['execution.max_concurrent > 4', 'stopping.max_iterations > 30', 'stopping.max_hours > 4', 'uncapped judge spend', 'Mechanical-apply bar', 'dispatch_authorization_missing']) {
      expect(skill).toContain(token);
    }
  });
});

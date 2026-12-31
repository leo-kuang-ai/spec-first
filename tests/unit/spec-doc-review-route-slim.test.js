'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = process.env.HARDEN_WORKSPACE || path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-doc-review');
const route = require(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'))
  .routes['spec-doc-review']['default-report-only'];

function read(relPath) {
  return fs.readFileSync(path.join(skillDir, relPath), 'utf8');
}

describe('spec-doc-review default-report-only route slimming', () => {
  test('SKILL.md stays within the 5,343-byte entry ceiling', () => {
    expect(Buffer.byteLength(read('SKILL.md'), 'utf8')).toBeLessThanOrEqual(5343);
  });

  test('loads the output template only when presenting findings', () => {
    expect(route.must_read).not.toContain('references/review-output-template.md');
    expect(route.on_demand).toContain('references/review-output-template.md');
    expect(read('references/synthesis-and-presentation.md'))
      .toContain('read `references/review-output-template.md`');
  });

  test('synthesis calibrates severity by consequence independently of confidence', () => {
    const synthesis = read('references/synthesis-and-presentation.md');
    expect(synthesis).toContain('3.1b Admit by Consequence');
    expect(synthesis).toContain('Severity follows consequence, independently of confidence and `autofix_class`');
    for (const tier of ['`P0`', '`P1`', '`P2`', '`P3`']) {
      expect(synthesis).toContain(tier);
    }
    expect(synthesis).toContain('Zero findings is valid');
    expect(synthesis).toContain('Use semantic judgment, not keywords');
  });
});

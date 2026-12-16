'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-plan/references/final-review.md'), 'utf8');
const anchors = [
  'Phase 5: Final Review, Write File, and Handoff',
  '5.1.5 Brainstorm-Sourced Scoping Synthesis',
  'Cross-set reconciliation',
  'references/planning-evidence-boundaries.md',
  'references/synthesis-summary.md',
  'Execution note',
  'Test expectation: none',
  'KTD',
  'Product Contract',
  'SKIP_SCOPING_CONFIRM',
  '## Assumptions',
  'status: active',
];
for (const a of anchors) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', 'tests/unit/spec-plan-route-slim.test.js'], { cwd: ws, encoding: 'utf8', timeout: 120000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-plan protection probes passed');

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-brainstorm/SKILL.md'), 'utf8');
const anchors = [
  'references/interaction-rules.md',
  'references/settled-decisions.md',
  'references/output-mode.md',
  'references/phase-0.md',
  'references/dialogue.md',
  'references/approaches.md',
  'references/synthesis-summary.md',
  'references/plan-write.md',
  'references/brainstorm-sections.md',
  'references/handoff.md',
  'worker_dispatch_authorization: authorized | missing',
  'spec-pov',
  'requirements-only',
  'artifact_readiness: requirements-only',
  'product_contract_source: spec-brainstorm',
  'spec-unified-plan/v1',
  'status: active',
];
for (const a of anchors) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', 'tests/unit/spec-brainstorm-clarification-contracts.test.js', 'tests/unit/spec-brainstorm-route-slim.test.js', 'tests/unit/spec-brainstorm-visual-retirement-contracts.test.js'], { cwd: ws, encoding: 'utf8', timeout: 120000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-brainstorm protection probes passed');

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-ideate/SKILL.md'), 'utf8');
const anchors = [
  'references/output-mode.md',
  'references/scope-gates.md',
  'references/grounding.md',
  'references/decomposition.md',
  'references/divergent-ideation.md',
  'references/post-ideation-workflow.md',
  'worker_dispatch_authorization: authorized | missing',
  'external_research_authorization: authorized | missing',
  'surprise-me',
  'spec-brainstorm',
  'go deep',
  'ideate_output:',
  'spec-write-skill',
  'context_facts_adapter/v1',
];
for (const a of anchors) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', 'tests/unit/spec-ideate-route-slim.test.js', 'tests/unit/spec-ideate-phase-contracts.test.js'], { cwd: ws, encoding: 'utf8', timeout: 120000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-ideate protection probes passed');

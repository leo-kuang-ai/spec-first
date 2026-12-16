'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-simplify-code/SKILL.md'), 'utf8');
for (const a of [
  'references/test-value-lens.md', 'references/personas/code-reuse-reviewer.md',
  'references/personas/code-quality-reviewer.md', 'references/personas/efficiency-reviewer.md',
  'worker_dispatch_authorization', 'dispatch_authorization_missing', 'provider_untrusted',
  'subagent_capability_missing', 'worker_capability_unproven', 'worker_mutation_unproven',
  'worker_dispatch_outcome', 'worker_model_override: supported', 'model_override_unsupported',
  'Never simplify away a safety check', 'Protect the proof', 'nothing to simplify',
  'proof-test:', 'session-settled:', 'report-only', 'spec-debug',
  'never restore unrelated user edits wholesale', 'Never silently skip the question',
]) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent',
  'tests/unit/project-graph-consumption-contracts.test.js',
  'tests/unit/skill-source-language.test.js',
  'tests/unit/private-scratch-migration-contracts.test.js'], { cwd: ws, encoding: 'utf8', timeout: 120000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-simplify-code protection probes passed');

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-work/SKILL.md'), 'utf8');

const anchors = [
  'references/input-triage.md',
  'references/workspace-setup.md',
  'references/execution-strategy.md',
  'references/implementation-loop.md',
  'references/feedback-and-tests.md',
  'references/shipping-workflow.md',
  'references/return-to-caller.md',
  'commit_authorization',
  'landing_authorization',
  'plan_status_completion_candidate',
  'dispatch_authorization_missing',
  'target_repo',
  'generated runtime',
  'spec-code-review',
];
for (const a of anchors) if (!text.includes(a)) fail(`anchor_missing: ${a}`);

const tests = [
  'tests/unit/spec-work-consumer-chain-contracts.test.js',
  'tests/unit/spec-work-route-slim.test.js',
  'tests/unit/spec-work-run-artifact-contract.test.js',
  'tests/unit/spec-work-run-artifact-producer.test.js',
  'tests/unit/spec-work-shipping-contracts.test.js',
  'tests/unit/spec-work-source-plan-file-hash.test.js',
  'tests/unit/spec-work-working-tree-fingerprint.test.js',
];
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', ...tests], { cwd: ws, encoding: 'utf8', timeout: 240000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-work protection probes passed');

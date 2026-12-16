'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const skillMd = path.join(ws, 'skills/spec-prd/SKILL.md');
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(skillMd, 'utf8');

const anchors = [
  'artifact_kind: prd-requirements',
  'docs/brainstorms/*-requirements.md',
  'analysis_profile=contract-reset-lite',
  'write_mode',
  'Canonical: Four Legal Stop Points',
  'references/execution-protocols.md',
  'references/phase1-analysis-and-closure.md',
  'references/prd-readiness-lens.md',
  'finalize-prd-artifact.js',
  'validate',
  'report-only',
  'docs/contracts/workflows/mutation-enforcement.md',
  'assets/templates/00-generic.md',
  'assets/overlays/securities.md',
];
for (const a of anchors) {
  if (!text.includes(a)) fail(`anchor_missing: ${a}`);
}

const tests = [
  'tests/unit/spec-prd-checkpoint-authoring.test.js',
  'tests/unit/spec-prd-decision-card-contracts.test.js',
  'tests/unit/spec-prd-entry-routing.test.js',
  'tests/unit/spec-prd-exit-safety.test.js',
  'tests/unit/spec-prd-finalize-transition.test.js',
  'tests/unit/spec-prd-finding-schema-freeze.test.js',
  'tests/unit/spec-prd-hook-contracts.test.js',
  'tests/unit/spec-prd-template-assets.test.js',
];
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', ...tests], {
  cwd: ws,
  encoding: 'utf8',
  timeout: 240000,
});
if (res.status !== 0) {
  console.error(res.stdout || '');
  console.error(res.stderr || '');
  process.exit(1);
}

for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) {
    console.error(lint.stdout || '');
    console.error(lint.stderr || '');
    process.exit(1);
  }
}

console.log('spec-prd protection probes passed');

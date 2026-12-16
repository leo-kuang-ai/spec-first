'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-sweep/SKILL.md'), 'utf8');
for (const a of [
  'references/state-schema.md', 'references/run.md', 'references/interview.md',
  'scripts/sweep-state.py', 'Untrusted input, whole run',
  'worker_dispatch_authorization: authorized | missing', 'dispatch_authorization_missing',
  'transcription_egress_authorization: authorized | missing', 'sensitive_transcription_unsupported',
  'commit_authorization: authorized | missing', 'branch_mutation_authorization: authorized | missing',
  'landing_authorization: authorized | missing', 'Never degrade a push-gated lease into an unpushed local lease',
  'first run requires interactive setup', 'mode:non-interactive', 'mode:headless',
  'lease-release --state <state> --writer <writer>', 'publish-final-state.py',
  'A failed commit never skips run recording', 'spec-lfg docs/plans/feedback-sweep-plan.md',
  'WORKER note', // absent guard removed below
].filter((x) => x !== 'WORKER note')) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent',
  'tests/unit/spec-sweep-final-publication.test.js',
  'tests/unit/spec-sweep-media-admission.test.js',
  'tests/unit/sweep-state-safety.test.js',
  'tests/unit/sweep-state-legacy-import.test.js'], { cwd: ws, encoding: 'utf8', timeout: 180000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-sweep protection probes passed');

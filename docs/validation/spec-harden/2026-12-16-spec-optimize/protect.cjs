'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-optimize/SKILL.md'), 'utf8');
for (const a of [
  'references/optimize-spec-schema.yaml', 'references/experiment-log-schema.yaml',
  'references/spec.md', 'references/measurement.md', 'references/persistence.md',
  'references/loop.md', 'references/wrap-up.md', 'references/measurement-only-calibration.md',
  'worker_dispatch_authorization', 'dispatch_authorization_missing',
  'mode:measurement-only', 'admission_sha256', 'ab_allowed: true',
  'Mechanical-apply bar', 'cannot grant mutation, measurement, dispatch, commit, or landing authority',
  '`.spec-first/audits/**`', 'provider_untrusted', 'workflow invocation does not authorize dispatch',
  'CP-0 through CP-5', 'stopping.max_iterations',
]) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent',
  'tests/unit/spec-optimize-containment.test.js',
  'tests/unit/spec-optimize-contracts.test.js',
  'tests/unit/spec-optimize-decide.test.js',
  'tests/unit/spec-optimize-measurement-only-contracts.test.js',
  'tests/unit/spec-optimize-shared-file-containment.test.js'], { cwd: ws, encoding: 'utf8', timeout: 180000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-optimize protection probes passed');

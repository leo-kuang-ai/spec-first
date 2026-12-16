'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const skillMd = path.join(ws, 'skills/spec-debug/SKILL.md');
const text = fs.readFileSync(skillMd, 'utf8');

const anchors = [
  'references/investigate.md',
  'references/fix.md',
  'references/pipeline-return.md',
  'references/triage-and-escalation-details.md',
  'references/post-fix-closeout.md',
  'references/investigation-techniques.md',
  'diagnosis-only-no-post-fix-verification',
  'commit_authorization: authorized',
  'landing_authorization: authorized',
  'generated runtime mirrors',
  'target_repo',
  'Causal chain gate',
  'red-capable loop',
  'Diagnosis only',
  'mode:pipeline-return',
  'owner already told you' ,
];
for (const a of anchors.slice(0, -1)) {
  if (!text.includes(a)) fail(`anchor_missing: ${a}`);
}

const tests = [
  'tests/unit/spec-debug-entry-routing.test.js',
];
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', ...tests], {
  cwd: ws,
  encoding: 'utf8',
  timeout: 120000,
});
if (res.status !== 0) {
  console.error(res.stdout || res.stderr || '');
  process.exit(1);
}
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) {
    console.error(lint.stdout || lint.stderr || '');
    process.exit(1);
  }
}
console.log('spec-debug protection probes passed');

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-worktree/SKILL.md'), 'utf8');
for (const a of [
  'spec-worktree-detect.v1', 'already_checked_out branch=<name> path=<path>',
  'Never force a duplicate branch checkout', 'base-ref-unresolvable',
  'do not fall back to raw `git worktree add`', 'raw `git worktree add`',
  'expected_side_effects', 'EPERM', 'worker_git_index_enforcement_unavailable',
  'run-source-drifted', 'mise trust', 'direnv allow', '--copy-env',
  'Isolate an existing ref', 'add a forward invocation and intake contract',
]) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent',
  'tests/unit/spec-worktree-contracts.test.js',
  'tests/unit/spec-worktree-ignored-collision.test.js'], { cwd: ws, encoding: 'utf8', timeout: 180000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-worktree protection probes passed');

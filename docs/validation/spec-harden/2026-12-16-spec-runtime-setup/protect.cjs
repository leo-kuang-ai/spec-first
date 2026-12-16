'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-runtime-setup/SKILL.md'), 'utf8');
for (const a of [
  'references/project-config.md', 'references/provider-readiness.md', 'references/supported-mcp-tools.md',
  'references/provider-and-host-modes.md', 'references/workspace-graph-multi-repo.md', 'references/output-and-boundaries.md',
  'setup-registry.v11', 'MCP_SETUP_HOST=claude|codex|cursor|kiro|opencode|qoder|zcode|pi|agy',
  'host-config-jsonc-precedence-blocked', 'Read-only requests do not grant `--verify-only`',
  'Skill loaded does not equal user request to install',
  'Never append or run `--refresh` solely because the status is unknown',
  'verified-external', 'GRAPHIFY_OUT=.graphify', 'Missing local config is not a blocker',
  'scripts/setup.cjs', 'verify-agy.cjs', 'spec-plan=md', 'spec-brainstorm=md', 'spec-ideate=html',
  'The only public entry point is `spec-runtime-setup`', '## Workflow Modes',
  '**Project hooks:**', '**External hooks:**', 'defaults-active', 'Readiness Handoff',
]) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent',
  'tests/unit/spec-runtime-setup-entry-routing.test.js',
  'tests/unit/runtime-setup-host-pin-injection.test.js',
  'tests/unit/spec-runtime-setup-auto-recovery.test.js',
  'tests/unit/spec-runtime-setup-containment-declaration.test.js',
  'tests/unit/spec-runtime-setup-double-failure.test.js',
  'tests/unit/spec-runtime-setup-facts-symlink-restore.test.js',
  'tests/unit/spec-runtime-setup-recovery-regression.test.js'], { cwd: ws, encoding: 'utf8', timeout: 180000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-runtime-setup protection probes passed');

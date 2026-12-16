'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = (rel) => fs.readFileSync(path.join(ws, 'skills/spec-compound', rel), 'utf8');
const skill = text('SKILL.md');
for (const a of [
  'references/modes.md', 'references/research.md', 'references/assembly.md',
  'references/promotion.md', 'references/report.md',
  'mode:headless', 'docs/solutions/', 'provider_untrusted', 'invalidation condition',
  'verification', 'CONCEPTS.md', 'spec-compound-refresh',
]) if (!skill.includes(a)) fail(`skill_anchor_missing: ${a}`);
const modes = text('references/modes.md');
for (const a of ['mode:headless', 'worker_dispatch_authorization', 'restricted_read_authorization_missing', 'High-risk learnings use Full mode', 'Documentation skipped', 'dispatch_authorization_missing']) if (!modes.includes(a)) fail(`modes_anchor_missing: ${a}`);
const yaml = text('references/yaml-schema.md');
for (const a of ['Classification Contract v2', 'source_refs', 'invalidation_condition', 'YAML Safety Rules', 'docs/solutions/']) if (!yaml.includes(a)) fail(`yaml_anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', 'tests/unit/compound-template-category-contracts.test.js', 'tests/unit/frontmatter-validator-utf8.test.js', 'tests/unit/session-history-scripts.test.js'], { cwd: ws, encoding: 'utf8', timeout: 120000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-compound protection probes passed');

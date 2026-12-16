'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const text = fs.readFileSync(path.join(ws, 'skills/spec-compound-refresh/SKILL.md'), 'utf8');
for (const a of [
  'references/modes.md', 'references/worth-audit.md', 'references/scope.md',
  'references/investigate.md', 'references/classify.md', 'references/per-action-flows.md',
  'references/publication.md', 'references/concepts-vocabulary.md', 'references/vocabulary-refresh.md',
  'references/discoverability.md', 'references/report.md', 'references/commit.md',
  'worker_dispatch_authorization', 'dispatch_authorization_missing',
  'commit_authorization: authorized | missing', 'landing_authorization: authorized | missing',
  'provider_untrusted', 'mode:non-interactive', 'mode:headless',
  'Delete, don\'t archive', 'Deletion requires the complete evidence gate',
  'Keep/Update/Consolidate/Replace/Delete/Stale', 'A candidate is never an Applied result',
]) if (!text.includes(a)) fail(`anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent',
  'tests/unit/compound-template-category-contracts.test.js',
  'tests/unit/frontmatter-validator-utf8.test.js'], { cwd: ws, encoding: 'utf8', timeout: 120000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-compound-refresh protection probes passed');

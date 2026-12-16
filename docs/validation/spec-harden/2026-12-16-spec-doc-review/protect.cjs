'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const fail = (msg) => { console.error(msg); process.exit(1); };
const skillText = fs.readFileSync(path.join(ws, 'skills/spec-doc-review/SKILL.md'), 'utf8');
const synthText = fs.readFileSync(path.join(ws, 'skills/spec-doc-review/references/synthesis-and-presentation.md'), 'utf8');
const anchors = {
  'SKILL.md': [
    'references/modes.md',
    'references/document-intake.md',
    'references/persona-selection.md',
    'references/dispatch.md',
    'references/rendering-floor.md',
    'references/synthesis-and-presentation.md',
    'references/walkthrough.md',
    'references/bulk-preview.md',
    'references/task-pack-review-lens.md',
    'references/subagent-template.md',
    'references/findings-schema.json',
    'worker_dispatch_authorization',
    'mode:non-interactive',
    'mutation:apply-fixes',
    'report-only',
    'markdown-write',
    'provider_untrusted',
  ],
  'synthesis': [
    '3.1b Admit by Consequence',
    'P0',
    'P1',
    'P2',
    'P3',
    'Zero findings is valid',
    'semantic judgment',
    'autofix_class',
    'report-only',
    'markdown-write',
  ],
};
for (const a of anchors['SKILL.md']) if (!skillText.includes(a)) fail(`skill_anchor_missing: ${a}`);
for (const a of anchors['synthesis']) if (!synthText.includes(a)) fail(`synthesis_anchor_missing: ${a}`);
const jest = path.join(ws, 'node_modules/jest/bin/jest.js');
const res = spawnSync(process.execPath, [jest, '--runInBand', '--silent', '--testNamePattern=dormant document peer output contract|all lazy reference files exist on disk|all lazy references are reachable from an execution spine', 'tests/unit/spec-doc-review-contracts.test.js'], { cwd: ws, encoding: 'utf8', timeout: 120000 });
if (res.status !== 0) { console.error(res.stdout || res.stderr || ''); process.exit(1); }
for (const script of ['scripts/lint-workflow-entry-budget.js', 'scripts/lint-skill-entrypoints.js']) {
  const lint = spawnSync(process.execPath, [path.join(ws, script)], { cwd: ws, encoding: 'utf8', timeout: 120000 });
  if (lint.status !== 0) { console.error(lint.stdout || lint.stderr || ''); process.exit(1); }
}
console.log('spec-doc-review protection probes passed');

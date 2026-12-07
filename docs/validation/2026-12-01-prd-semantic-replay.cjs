'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repo = process.cwd();
const validation = path.join(repo, 'docs/validation');
const { fixture } = require(path.join(validation, '2026-11-29-core-skill-handoffs/prd-read-path/package-confirmation.json'));
const { authors } = require(path.join(validation, '2026-11-30-prd-handoff/author-evidence.json'));
const { artifact } = authors.find(author => author.name === 'final-author');
const preview = path.join(repo, 'skills/spec-prd/scripts/finalize-prd-artifact.js');
const scope = fs.mkdtempSync(path.join(os.tmpdir(), 'prd-semantic-replay-'));

try {
  for (const [name, text] of Object.entries(fixture)) {
    const file = path.join(scope, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  const prd = path.join(scope, artifact.target);
  fs.mkdirSync(path.dirname(prd), { recursive: true });
  const original = artifact.current_text;
  assert.equal(original.split('120 克').length - 1, 2);
  assert.ok(original.includes('- can_enter_spec_plan: no\n'));
  const cases = [
    ['原稿', original],
    ['两处验收克数改为 100', original.replaceAll('120 克', '100 克')],
    ['删除规划状态', original.replace('- can_enter_spec_plan: no\n', '')],
  ];
  for (const [label, text] of cases) {
    fs.writeFileSync(prd, text);
    const result = spawnSync(process.execPath, [preview, artifact.target, '--inputs-from-frontmatter', '--check-only'], { cwd: scope, encoding: 'utf8' });
    if (result.error) throw result.error;
    assert.equal(result.signal, null);
    const output = JSON.parse(result.stdout);
    console.log(JSON.stringify({ sample: label, exit: result.status, status: output.status, findings: output.checker.finding_count, reasons: output.closeout_blocking_reason_codes }));
  }
} finally {
  fs.rmSync(scope, { recursive: true, force: true });
}

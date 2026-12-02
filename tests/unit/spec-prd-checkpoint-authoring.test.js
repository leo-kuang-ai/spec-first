'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { finalizePrd } = require('../../skills/spec-prd/scripts/finalize-prd-artifact');

test('模板中的恢复稿声明可直接用于正文，围栏内的同一示例不能关闭恢复稿', () => {
  const template = fs.readFileSync(path.join(__dirname, '../../skills/spec-prd/references/prd-output-template.md'), 'utf8');
  const body = template.replace(/^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm, '');
  const section = body.split(/^## /m).find(text => text.startsWith('Readiness Self-Check\n'));
  expect(section).toBeDefined();
  const fields = section.split(/\n\s*\n/).find(block => /^(?:[-*] )?write_mode: checkpoint-prd$/m.test(block));
  expect(fields).toBeDefined();

  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'prd-checkpoint-authoring-'));
  try {
    const target = path.join(project, 'docs/brainstorms/shared-draft-requirements.md');
    const input = path.join(project, 'scope.md');
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(input, '共享草稿的可见范围待产品负责人确认。\n');
    const draft = '---\nartifact_kind: prd-requirements\nstatus: draft\n---\n\n## Readiness Self-Check\n\n';
    for (const [declarations, expected] of [[fields, 'checkpoint-closeout'], ['```text\n' + fields + '\n```', 'blocked']]) {
      const original = `${draft}${declarations}\n`;
      fs.writeFileSync(target, original);
      const receipt = finalizePrd(target, [input]);
      expect(receipt.status).toBe(expected);
      expect(receipt.can_finalize).toBe(false);
      expect(fs.readFileSync(target, 'utf8')).toBe(original);
    }
  } finally {
    fs.rmSync(project, { recursive: true, force: true });
  }
});

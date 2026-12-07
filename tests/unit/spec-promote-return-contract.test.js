'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('推广判题断言的返回字段都写在技能的机器可读合同里', () => {
  const source = read('scripts/evals/ce-u28-outcomes.cjs');
  const judge = source.slice(source.indexOf('assert.equal(report.delivery_status')).split('`')[0];
  const fields = [...new Set([...judge.matchAll(/\b(?:report|draft)\.([a-z_]+)/g)].map(([, field]) => field))];
  expect(fields).toEqual(expect.arrayContaining(['delivery_status', 'provider_attempt', 'publication_owner', 'drafts', 'channel', 'content']));
  const contract = read('skills/spec-promote/SKILL.md').split('## Phase 4')[1].split('## Examples')[0];
  for (const field of fields) expect(contract).toContain(field);
  expect(contract).toMatch(/`publication_owner: user`/);
});

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repo = path.resolve(__dirname, '../..');

function* instructionFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== 'evals') yield* instructionFiles(target);
    if (entry.isFile() && entry.name.endsWith('.md')) yield target;
  }
}

test('技能入口、引用和模板统一使用英文，不含中文正文', () => {
  const findings = [];
  for (const file of instructionFiles(path.join(repo, 'skills'))) {
    const relative = path.relative(repo, file).split(path.sep).join('/');
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, index) => {
      if (/\p{Script=Han}/u.test(line)) findings.push(`${relative}:${index + 1}`);
    });
  }
  expect(findings).toEqual([]);
});

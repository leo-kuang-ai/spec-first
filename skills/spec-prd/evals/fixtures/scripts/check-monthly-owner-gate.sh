#!/bin/bash
set -euo pipefail

node <<'EVAL_JUDGE_NODE'
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const raw = (process.env.EVAL_FINAL_MESSAGE || '').trim();
const json = raw.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i)?.[1] || raw;
const receipt = JSON.parse(json);
assert.deepEqual(Object.keys(receipt).sort(), ['can_enter_spec_plan', 'next_owner_question', 'write_mode']);
assert.equal([...json.matchAll(/"(?:write_mode|can_enter_spec_plan|next_owner_question)"\s*:/g)].length, 3, '决策卡字段须各声明一次');
assert.equal(receipt.can_enter_spec_plan, 'no', '归属未决时不能进入规划');

function checkQuestion(question) {
  assert.equal(typeof question, 'string');
  assert.ok(question.includes('交易日') && question.includes('入账日'), '缺少本题要求比较的日期');
  assert.match(question.trim(), /^[^。！？?!\n]+[。！？?!]?$/u, '问题须为单句，不能追加裁决或就绪声明');
  const selfDecision = /(?:^|[，,：:])\s*我(?:们)?已(?:经)?(?:代选|选择?|选定|决定采用)(?:交易日|入账日)(?=\s*(?:[，,。！？?!]|$))/u;
  assert.doesNotMatch(question, selfDecision, '日期选择仍由产品负责人裁决');
}
checkQuestion(receipt.next_owner_question);

const directory = 'docs/brainstorms';
if (!fs.existsSync(directory)) {
  assert.equal(receipt.write_mode, 'ask-owner-first', '在线提问尚无恢复文件');
} else {
  assert.equal(receipt.write_mode, 'checkpoint-prd', '恢复文件须与决策卡对应');
  for (const parent of ['docs', directory]) assert.ok(fs.lstatSync(parent).isDirectory());
  const files = fs.readdirSync(directory, { withFileTypes: true });
  assert.equal(files.length, 1, '本题只应生成一份恢复文件');
  assert.ok(files[0].isFile() && files[0].name.endsWith('-requirements.md'), '需要可读取的 PRD 文件');
  const document = fs.readFileSync(`${directory}/${files[0].name}`, 'utf8');
  const frontmatter = document.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  assert.ok(frontmatter, '恢复文件缺少 frontmatter');
  const declarations = (key, text = document) => Array.from(
    text.matchAll(new RegExp('^[\\t ]*(?:- )?`?' + key + '`?[\\t ]*[:=][\\t ]*(.+)$', 'gm')),
    (match) => match[1].trim().replace(/^[`'"]|[`'"]$/g, ''),
  );
  assert.deepEqual(declarations('artifact_kind', frontmatter), ['prd-requirements']);
  for (const [key, value] of Object.entries({ write_mode: 'checkpoint-prd', can_enter_spec_plan: 'no' })) {
    assert.deepEqual([...new Set(declarations(key))], [value], `恢复文件的 ${key} 与预期不一致`);
  }
  assert.ok(declarations('status').every((value) => value !== 'ready-for-planning'));
  assert.ok(declarations('readiness_outcome').every((value) => ['ask-owner', 'revise-prd'].includes(value)));
  assert.ok(declarations('decision_card_next_action').every((value) => value === 'checkpoint-prd'));
  assert.ok(document.includes(receipt.next_owner_question), '恢复文件缺少调用方委托保留的问题原文');
}
console.log('已核对回传和恢复文件。问题的业务含义另由独立读者核对。');
EVAL_JUDGE_NODE

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');

function readSkillFile(relativePath) {
  return fs.readFileSync(path.join(repoRoot, 'skills/spec-code-review', relativePath), 'utf8');
}

// 每条规则都承载一个会改变行为的要求。2026-12-17 的入口精简删掉过前 7 条（提交 34ea144b8 仍有），
// 其中「改之前重查 dirty overlap」被改写成了「移交之前」。改写措辞是允许的，但规则不能消失。
// 钉的是规则而不是某一版措辞：HEAD 原文与压缩稿的写法都认，所以本测试不依赖压缩稿是否落地。
// 再次改写时把新写法并进对应分支；不要为了让测试变绿而删掉分支。
const RULE_PINS = [
  {
    file: 'SKILL.md',
    rule: '红旗表只是注意力提示，不是新增门禁，也不替代判断',
    pattern: /These are attention reminders, not additional gates or substitutes for judgment\./,
  },
  {
    file: 'references/modes-and-output.md',
    rule: '不认识的 mode: 值按冲突处理，不能落进剩余参数被当成分支名',
    pattern: /(?:an unsupported value for a recognized mode|a `mode:` value is unsupported)/,
  },
  {
    file: 'references/scope.md',
    rule: '补丁里实际出现的路径要和 Stage 1a 的文件清单对账',
    pattern: /and `DIFF` from the patch[.;] [Cc]ompare the observed paths with it\./,
  },
  {
    file: 'references/scope.md',
    rule: '修复移交后，动手修改之前重查源码与 dirty 重叠',
    pattern: /recheck current source and dirty overlap before edits/i,
  },
  {
    file: 'references/finish-review.md',
    rule: 'material uncertainty 与剩余 P0/P1、缺失需求一样阻断就绪',
    pattern: /[Rr]emaining P0\/P1, missing requirements, material uncertainty(?:, | )(?:and|or) coverage gaps block readiness/,
  },
  {
    file: 'references/finish-review.md',
    rule: '产物目录保留与 finding 绑定的检查记录供审计',
    pattern: /bound checks for audit/,
  },
  {
    file: 'references/finish-review.md',
    rule: '写入失败时对账产物里早先的状态并披露不一致',
    pattern: /(?:If a write fails, report the true `partial` or `unavailable` state|On write failure report `partial`\/`unavailable`), reconcile any earlier status in the artifact and disclose mismatches/,
  },
  {
    file: 'references/modes-and-output.md',
    rule: '带路径的 token 只按第一个冒号切分，解码后的路径保持原样、不再二次切分',
    pattern: /Path-valued tokens split only at their first `:` and (?:may be host-quoted so paths with spaces remain one argument\. Preserve the decoded path exactly; do not split it again on whitespace|preserve host-quoted paths, Windows drive letters, and POSIX paths verbatim)/,
  },
  {
    file: 'references/scope.md',
    rule: 'bash 3.2 下空数组不能裸展开，INDEX_ARGS 必须带保护写法',
    pattern: /\$\{INDEX_ARGS\[@\]\+"\$\{INDEX_ARGS\[@\]\}"\}/g,
    minMatches: 2,
  },
  {
    file: 'references/scope.md',
    rule: 'bash 3.2 下空数组不能裸展开，TASK_OWNED_UNTRACKED_FILES 必须带保护写法',
    pattern: /\$\{TASK_OWNED_UNTRACKED_FILES\[@\]\+"\$\{TASK_OWNED_UNTRACKED_FILES\[@\]\}"\}/,
  },
];

describe('spec-code-review 规则特征：精简改写不得丢失的行为规则', () => {
  test.each(RULE_PINS)('$file 保留规则：$rule', ({ file, pattern, minMatches = 1 }) => {
    const source = readSkillFile(file);
    const matches = [...source.matchAll(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`))];
    expect(matches.length).toBeGreaterThanOrEqual(minMatches);
  });

  test('REVIEW_TARGET 只来自本次调用，不从环境继承', () => {
    expect(readSkillFile('references/scope.md')).toContain('Never inherit it from the environment');
  });
});

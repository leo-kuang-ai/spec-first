'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const subagentTemplate = fs.readFileSync(
  path.join(repoRoot, 'skills/spec-code-review/references/subagent-template.md'),
  'utf8',
);

describe('spec-code-review current contracts', () => {
  test('the retired root-level PR resolver prompt is absent', () => {
    expect(fs.existsSync(path.join(repoRoot, 'agents/spec-pr-comment-resolver.agent.md'))).toBe(false);
  });

  test('reviewer template embeds large-content placeholders exactly once', () => {
    const template = subagentTemplate.replace(/^\|\s*`\{[a-z_]+\}`\s*\|.*$/gm, '');
    // 排除变量说明表。模板内重复出现的大内容占位符会重复注入 reviewer prompt。
    expect([...template.matchAll(/\{file_list\}/g)]).toHaveLength(1);
    expect([...template.matchAll(/\{diff\}/g)]).toHaveLength(1);
  });
});

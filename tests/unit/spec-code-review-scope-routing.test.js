'use strict';

const fs = require('node:fs');
const path = require('node:path');

const references = path.resolve(__dirname, '../../skills/spec-code-review/references');
const read = (name) => fs.readFileSync(path.join(references, name), 'utf8');

// 默认本地评审只需要 scope.md；PR、分支和任务包三种范围的过程各有自己的文件，命中时才读。
test('scope.md 只保留本地路径与共享小节，并指向三种按模式才读的文件', () => {
  const scope = read('scope.md');
  for (const routed of ['references/scope-task.md', 'references/scope-pr-remote.md', 'references/scope-branch-remote.md']) {
    expect(scope).toContain(routed);
  }
  expect(scope).toContain('### Stage 1a: Freeze the reviewed local scope');
  expect(scope).toContain('### Stage 1c: Dispatch gate and inline fallback');
  for (const remoteProcedure of ['gh pr diff', 'PR_HEAD_OID', 'task_pack_digest', '<branch-ref>']) {
    expect(scope).not.toContain(remoteProcedure);
  }
});

// 默认本地评审的收尾只需要 finish-review.md；派发后的校验、授权修复和 agent 模式的 JSON 输出各有自己的文件。
test('finish-review.md 保留合并、证据、变更守卫与报告，并指向两个按条件才读的文件', () => {
  const finish = read('finish-review.md');
  for (const kept of ['### Stage 5: Merge findings', '### Stage 5d: Structured targeted verification evidence', '### Stage 5e: Enforce the report-only mutation gate', '### Stage 6: Synthesize and present', '**Governing contract-suite disclosure:**', '#### Run artifacts']) {
    expect(finish).toContain(kept);
  }
  for (const routed of ['references/validation-and-apply.md', 'references/agent-output.md']) expect(finish).toContain(routed);
  expect(finish).not.toContain('### Stage 5b');
  expect(finish).not.toContain('### Stage 5c');
  expect(finish).not.toContain('### JSON output format');
  expect(read('validation-and-apply.md')).toContain('### Stage 5b: Validation pass (optional quality gate)');
  expect(read('validation-and-apply.md')).toContain('### Stage 5c: Act on findings (explicit apply only)');
  expect(read('agent-output.md')).toContain('### JSON output format (`mode:agent` only)');
});

test('报告模板的 agent 附录指向当前 JSON 格式定义', () => {
  const appendix = read('review-output-template.md').split(/^## Agent mode \(JSON\)$/m)[1];
  expect(appendix).toContain('`references/agent-output.md`');
  expect(appendix).not.toContain('`references/finish-review.md`');
});

test.each([
  ['scope-pr-remote.md', 'PR_HEAD_OID', 'gh pr diff'],
  ['scope-branch-remote.md', '<branch-ref>'],
  ['scope-task.md', 'task_pack_digest'],
])('%s 保留对应范围模式的完整过程', (name, ...expected) => {
  const text = read(name);
  for (const fragment of expected) expect(text).toContain(fragment);
  // 代码围栏成对，说明搬动的是完整段落。
  expect(text.split('\n').filter((line) => line.startsWith('```')).length % 2).toBe(0);
});

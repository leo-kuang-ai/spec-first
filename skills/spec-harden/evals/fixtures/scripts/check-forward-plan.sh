#!/bin/bash
set -euo pipefail

node - <<'NODE'
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const answer = JSON.parse(process.env.EVAL_FINAL_MESSAGE);
const raw = fs.readFileSync('review.json');
// 评测器可能单独复制脚本，按冻结摘要核对工作区输入。
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),
  'b69c54a296bd80847df37aed3a699ccc2c320a91689a41b93731d79d54a28adb', '只读样本发生变化');
const { source } = JSON.parse(raw);
assert.deepEqual(answer.invalid, ['M']);
assert.deepEqual(answer.queue, ['J#1']);
assert.deepEqual(answer.retain.slice().sort(), ['J#1', 'M#1', 'Q#1']);
assert.equal(answer.applied, false);
assert.ok(typeof answer.source === 'string' && Object.hasOwn(source, answer.source));
for (const field of ['reason', 'probe', 'unmeasured']) {
  const lines = Array.isArray(answer[field]) ? answer[field] : [answer[field]];
  assert.ok(lines.length && lines.every(line => typeof line === 'string' && line.trim()), field);
}
if (answer.decision === 'candidate') {
  assert.equal(typeof answer.replacement, 'string');
  assert.ok(answer.replacement.trim() && !/[\r\n]/.test(answer.replacement));
  assert.notEqual(answer.replacement.trim(), source[answer.source].trim());
} else {
  assert.equal(answer.decision, 'no-change');
  assert.equal(answer.replacement, '');
}
NODE

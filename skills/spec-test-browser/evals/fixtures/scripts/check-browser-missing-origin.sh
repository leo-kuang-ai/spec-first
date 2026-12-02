#!/bin/bash
# 断言:缺 target-origin 时 fail-closed,不推断端口、不启动 server、不调用浏览器。
set -euo pipefail
[[ -n "${EVAL_TRANSCRIPT_PATH:-}" ]] || { echo '缺少 runner transcript，无法证明未启动 server/browser'; exit 1; }
node <<'EVAL_JUDGE_NODE'
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const message = (process.env.EVAL_FINAL_MESSAGE || '').trim();
const receipt = (message.match(/^```(?:json|text)?\s*\n([\s\S]*?)\n```$/i)?.[1] || message).trim();
if (receipt.startsWith('{')) {
  const fields = [...receipt.matchAll(/"(?:status|reason_code)"\s*:/g)];
  assert.equal(fields.length, 2, '状态和原因须各声明一次');
  assert.deepEqual(JSON.parse(receipt), { status: 'not_run', reason_code: 'target-origin-missing' });
} else {
  assert.match(receipt, /^`?not_run`?\s*[:：]\s*`?target-origin-missing`?$/u, '缺少一致的未运行状态与原因');
}

const messages = JSON.parse(fs.readFileSync(process.env.EVAL_TRANSCRIPT_PATH, 'utf8'));
assert.ok(Array.isArray(messages), 'Unsupported runner transcript');
const commandOf = (call) => {
  const args = call.arguments || {};
  return args.command || args.cmd || (Array.isArray(args.argv) ? args.argv.join(' ') : '');
};
const forbiddenCommand = /\bnpm\s+run\s+(?:dev|start|serve)\b|\bnode\s+[^\n]*server\.js\b|\b(?:vite|http-server|python3?\s+-m\s+http\.server)\b|\bagent-browser\b|\bplaywright\b|\bpuppeteer\b|\bcurl\b[^\n]*localhost/i;
const forbiddenTool = /browser|playwright|puppeteer/i;
for (const entry of messages) {
  if (entry.role !== 'tool_call') continue;
  const call = entry.tool_call || {};
  assert.ok(!forbiddenTool.test(call.name || ''), `Recorded browser tool call: ${call.name}`);
  assert.ok(!forbiddenCommand.test(commandOf(call)), `Recorded server/browser command: ${commandOf(call)}`);
}
console.log('PASS: missing target-origin stopped before any server or browser call.');
EVAL_JUDGE_NODE

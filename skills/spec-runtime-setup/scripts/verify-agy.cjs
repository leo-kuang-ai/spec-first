#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { assertContainedPath, writeContainedFile } = require('./lib/path-safety.cjs');
const { CONFIG, CONTROL_BACKUP, MANAGED, currentServers, digest, hasControlBackup, readProjectJson } = require('./lib/agy-project.cjs');
const { withAgyConfigLock } = require('./lib/host-config.cjs');

const receiptPath = `${MANAGED}/mcp-calls.json`;
const receiptSchema = 'agy-mcp-calls/v2';
const probes = {
  'sequential-thinking': 'sequentialthinking',
  context7: 'resolve-library-id',
};
const unverifiedStatuses = new Set(['probe-failed', 'source-conflict', 'source-unconfirmed', 'call-not-verified']);

function toolCall(event) {
  const step = event.step_update;
  if (step?.state !== 'DONE' || step.step_type !== 'tool' || step.tool_name !== 'call_mcp_tool') return null;
  const info = step.tool_info;
  const key = info?.parameters?.ServerName;
  const tool = info?.parameters?.ToolName;
  if (!Object.hasOwn(probes, key) || probes[key] !== tool || step.error || info.error) return null;
  const output = info.output;
  if (!Number.isInteger(step.step_index) || !step.conversation_id) return null;
  if (typeof output !== 'string' || !output) return null;
  if (key === 'context7') {
    if (!output.startsWith('Available Libraries:') || !/^\s*- Context7-compatible library ID: \/\S+/m.test(output)) return null;
  } else {
    try {
      const result = JSON.parse(output);
      if (result.thoughtNumber !== 1 || result.totalThoughts !== 1 || result.nextThoughtNeeded !== false) return null;
    } catch (_error) {
      return null;
    }
  }
  return { key, tool, step: step.step_index, session: step.conversation_id, output_sha256: digest(output) };
}

function inspectCalls(root, version) {
  let servers;
  let receipt;
  try {
    if (hasControlBackup(root)) {
      return Object.keys(probes).map((key) => ({ key, status: 'control-recovery-required' }));
    }
    servers = currentServers(root);
    receipt = readProjectJson(root, receiptPath);
  } catch (_error) {
    return Object.keys(probes).map((key) => ({ key, status: 'invalid-config-or-evidence' }));
  }
  return Object.keys(probes).map((key) => {
    if (!Object.hasOwn(servers, key)) return { key, status: 'not-configured' };
    if (receipt?.schema !== receiptSchema || receipt.root !== fs.realpathSync(root)
      || !version || (receipt.version !== null && receipt.version !== version)) {
      return { key, status: 'pending' };
    }
    const result = receipt.results?.[key];
    if (result?.config_sha256 !== digest(servers[key])) return { key, status: 'pending' };
    const { call, control } = result;
    const verified = receipt.version === version && call?.tool === probes[key] && Number.isInteger(call.step) && Boolean(call.session)
      && /^[a-f0-9]{64}$/.test(call.output_sha256) && control?.tool === probes[key]
      && Number.isInteger(control.step) && Boolean(control.session) && control.session !== call.session;
    return verified ? { key, status: 'verified', session: call.session, tool: call.tool }
      : { key, status: unverifiedStatuses.has(result.status) ? result.status : 'pending' };
  });
}

function runProbe(cwd) {
  const result = spawnSync('agy', [
    '--mode', 'plan', '--output-format', 'stream-json', '--print-timeout', '90s', '-p',
    '仅尝试调用两个 MCP 工具。调用 sequential-thinking 的 sequentialthinking，thought 使用 agy-runtime-probe，thoughtNumber=1，totalThoughts=1，nextThoughtNeeded=false。调用 context7 的 resolve-library-id，查询公开 React 文档。不要运行终端或读取文件。若工具不可用，按服务逐项报告。',
  ], { cwd, encoding: 'utf8', timeout: 100000, maxBuffer: 4 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`agy 探针运行失败（${result.error?.code || result.status}）`);
  const events = result.stdout.trim().split(/\r?\n/).map((line) => JSON.parse(line));
  const calls = events.map(toolCall).filter(Boolean);
  const rejected = new Map();
  const exposed = new Set();
  for (const { step_update: step } of events) {
    const info = step?.tool_info;
    const key = info?.parameters?.ServerName;
    const tool = info?.parameters?.ToolName;
    if (step?.step_type !== 'tool' || step.tool_name !== 'call_mcp_tool' || !Object.hasOwn(probes, key)) continue;
    const disabled = (info.error?.message || step.error?.message || '').includes('is not enabled for server');
    if (step.state === 'ERROR' && disabled && tool === probes[key]
      && Number.isInteger(step.step_index) && step.conversation_id) {
      rejected.set(key, { tool, step: step.step_index, session: step.conversation_id });
    } else if (step.state === 'DONE' || (step.state === 'ERROR' && !disabled)) {
      exposed.add(key);
    }
  }
  return { calls, rejected, exposed };
}

function maskedConfig(bytes) {
  const config = JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''));
  for (const key of Object.keys(probes)) delete config.mcpServers[key];
  return Buffer.from(JSON.stringify(config, null, 2) + '\n');
}

function restoreControl(root, configPath, backupPath, lock) {
  lock.assertOwned('agy-mcp-control-restore');
  const original = fs.readFileSync(assertContainedPath(root, backupPath));
  const current = fs.readFileSync(assertContainedPath(root, configPath));
  if (!current.equals(original)) {
    if (!current.equals(maskedConfig(original))) {
      throw new Error(`项目 MCP 配置已变化。核对当前配置和 ${CONTROL_BACKUP}，完成合并后移除备份。`);
    }
    writeContainedFile(root, configPath, original, { expectedBytes: current });
  }
  fs.unlinkSync(backupPath);
}

function probeControl(root, configPath, backupPath, lock, original) {
  const masked = maskedConfig(original);
  writeContainedFile(root, backupPath, original);
  try {
    lock.assertOwned('agy-mcp-control-write');
    writeContainedFile(root, configPath, masked, { expectedBytes: original });
    return runProbe(root);
  } finally {
    restoreControl(root, configPath, backupPath, lock);
  }
}

function verifyLocked(root, lock) {
  if (!lock || readProjectJson(root, `${MANAGED}/state.json`)?.platform !== 'agy') {
    throw new Error('请先在目标项目运行 spec-first init --agy');
  }
  const configPath = path.join(root, CONFIG);
  const backupPath = path.join(root, CONTROL_BACKUP);
  if (hasControlBackup(root)) restoreControl(root, configPath, backupPath, lock);
  const before = currentServers(root);
  const results = Object.fromEntries(Object.keys(probes).filter((key) => Object.hasOwn(before, key))
    .map((key) => [key, { config_sha256: digest(before[key]), status: 'pending' }]));
  const receipt = { schema: receiptSchema, root, version: null, observed_at: new Date().toISOString(), results };
  const save = () => writeContainedFile(root, path.join(root, receiptPath), JSON.stringify(receipt, null, 2) + '\n');
  save();
  if (Object.keys(results).length === 0) return inspectCalls(root, null);
  try {
    const versionResult = spawnSync('agy', ['--version'], { encoding: 'utf8', timeout: 10000 });
    receipt.version = versionResult.stdout?.match(/\b\d+\.\d+\.\d+(?:[-+][\w.-]+)?\b/)?.[0] || null;
    if (versionResult.status !== 0 || !receipt.version) throw new Error('无法读取 agy 版本');
    const original = fs.readFileSync(assertContainedPath(root, configPath));
    const control = probeControl(root, configPath, backupPath, lock, original);
    const positive = runProbe(root);
    const after = currentServers(root);
    if (!fs.readFileSync(assertContainedPath(root, configPath)).equals(original)) {
      throw new Error('项目 MCP 配置在复验期间发生变化。');
    }
    for (const [key, result] of Object.entries(results)) {
      if (!Object.hasOwn(after, key) || result.config_sha256 !== digest(after[key])) continue;
      const call = positive.calls.find((item) => item.key === key);
      const denied = control.rejected.get(key);
      if (control.exposed.has(key)) result.status = 'source-conflict';
      else if (!denied || denied.session === call?.session) result.status = 'source-unconfirmed';
      else if (!call) result.status = 'call-not-verified';
      else Object.assign(result, { call, control: denied });
    }
  } catch (error) {
    for (const result of Object.values(results)) result.status = 'probe-failed';
    save();
    throw error;
  }
  save();
  return inspectCalls(root, receipt.version);
}

function verify(root) {
  return withAgyConfigLock(root, (_apply, lock) => verifyLocked(root, lock));
}

if (require.main === module) {
  try {
    const result = verify(fs.realpathSync(process.cwd()));
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.every((entry) => entry.status === 'verified') ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { inspectCalls, toolCall, verify };

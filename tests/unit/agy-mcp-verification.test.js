'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const childProcess = require('node:child_process');
const { CONFIG, CONTROL_BACKUP, MANAGED } = require('../../skills/spec-runtime-setup/scripts/lib/agy-project.cjs');
const { captureSourceSnapshot } = require('../../skills/spec-runtime-setup/scripts/lib/source-snapshot.cjs');

jest.mock('node:child_process', () => ({ ...jest.requireActual('node:child_process'), spawnSync: jest.fn() }));
const { inspectCalls, verify } = require('../../skills/spec-runtime-setup/scripts/verify-agy.cjs');

const version = '1.5.21';
const tools = { 'sequential-thinking': 'sequentialthinking', context7: 'resolve-library-id' };
const outputs = {
  'sequential-thinking': JSON.stringify({ thoughtNumber: 1, totalThoughts: 1, nextThoughtNeeded: false }),
  context7: 'Available Libraries:\n- Context7-compatible library ID: /facebook/react',
};
const original = JSON.stringify({ mcpServers: {
  'sequential-thinking': { command: 'node' }, context7: { command: 'node' }, custom: { command: 'node' },
} });

function events(session, keys, denied = false) {
  return {
    status: 0,
    stdout: keys.map((key, index) => JSON.stringify({ step_update: {
      state: denied ? 'ERROR' : 'DONE', step_type: 'tool', tool_name: 'call_mcp_tool',
      step_index: index, conversation_id: session,
      tool_info: {
        parameters: { ServerName: key, ToolName: tools[key] },
        ...(denied ? { error: { message: `Tool ${tools[key]} is not enabled for server ${key}` } } : { output: outputs[key] }),
      },
    } })).join('\n') || '{}',
  };
}

let root;
beforeEach(() => {
  root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'agy-verification-')));
  fs.mkdirSync(path.join(root, MANAGED), { recursive: true });
  fs.writeFileSync(path.join(root, MANAGED, 'state.json'), JSON.stringify({ platform: 'agy' }));
  fs.writeFileSync(path.join(root, CONFIG), original);
  childProcess.spawnSync.mockReset();
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

function mockProbes(control, positive) {
  childProcess.spawnSync.mockImplementationOnce(() => ({ status: 0, stdout: version }));
  childProcess.spawnSync.mockImplementationOnce((_command, _args, { cwd }) => {
    expect(cwd).toBe(root);
    expect(JSON.parse(fs.readFileSync(path.join(root, CONFIG), 'utf8')).mcpServers).toEqual({ custom: { command: 'node' } });
    return typeof control === 'function' ? control() : control;
  });
  childProcess.spawnSync.mockImplementationOnce((_command, _args, { cwd }) => {
    expect(cwd).toBe(root);
    expect(fs.readFileSync(path.join(root, CONFIG), 'utf8')).toBe(original);
    return positive;
  });
}

const statuses = (results) => results.map(({ status }) => status);
const denied = events('control', Object.keys(tools), true);
const successful = events('positive', Object.keys(tools));

test('requires a same-project rejection and records attribution separately for each service', () => {
  mockProbes(events('control', ['context7'], true), successful);
  expect(statuses(verify(root))).toEqual(['source-unconfirmed', 'verified']);
  expect(fs.existsSync(path.join(root, CONTROL_BACKUP))).toBe(false);
});

test('failed retry supersedes the previous successful probe under the same config and version', () => {
  mockProbes(denied, successful);
  expect(statuses(verify(root))).toEqual(['verified', 'verified']);
  mockProbes(denied, { status: 2 });
  expect(() => verify(root)).toThrow('agy 探针运行失败');
  expect(statuses(inspectCalls(root, version))).toEqual(['probe-failed', 'probe-failed']);
});

test('interrupted control can recover the original config, while edits made during control survive', () => {
  const config = path.join(root, CONFIG);
  mockProbes(() => {
    fs.writeFileSync(config, JSON.stringify({ mcpServers: { userEdit: { command: 'node' } } }));
    return denied;
  }, successful);
  expect(() => verify(root)).toThrow('项目 MCP 配置已变化');
  expect(fs.readFileSync(config, 'utf8')).toContain('userEdit');
  expect(fs.readFileSync(path.join(root, CONTROL_BACKUP), 'utf8')).toBe(original);
  expect(statuses(inspectCalls(root, version))).toEqual(['control-recovery-required', 'control-recovery-required']);

  fs.writeFileSync(config, JSON.stringify({ mcpServers: { custom: { command: 'node' } } }, null, 2) + '\n');
  childProcess.spawnSync.mockReset();
  mockProbes(denied, successful);
  expect(statuses(verify(root))).toEqual(['verified', 'verified']);
  expect(fs.readFileSync(config, 'utf8')).toBe(original);
});

test('publishing a probe receipt in a non-Git project does not change the source snapshot', () => {
  const snapshot = () => captureSourceSnapshot({ repoRoot: root, host: 'agy', platform: process.platform });
  const before = snapshot();
  mockProbes(denied, successful);
  verify(root);
  const after = snapshot();
  expect(after.source_kind).toBe('folder');
  expect(after.source_content_sha256).toBe(before.source_content_sha256);
  expect(after.host_config_sha256).toBe(before.host_config_sha256);
});

function configTarget(root, key) {
  const project = { config_path: path.join(root, CONFIG), config_format: 'json', scope: 'project' };
  return {
    ...project, ok: true, authority_confirmed: true, host: 'agy', key,
    server: { command: 'node' }, containment_root: root, canonical_root: root,
    resolved_targets: { project },
  };
}

test('rollback keeps a concurrent user edit and the original backup after ownership publication fails', () => {
  const { applyHostConfig } = require('../../skills/spec-runtime-setup/scripts/lib/host-config.cjs');
  const { digest } = require('../../skills/spec-runtime-setup/scripts/lib/agy-project.cjs');
  const key = 'owned';
  const target = configTarget(root, key);
  fs.mkdirSync(path.join(root, MANAGED, `mcp-owner-${digest(key)}.json`));
  const result = applyHostConfig({ target, faultInjector(stage) {
    if (stage !== 'before-commit') return;
    const config = JSON.parse(fs.readFileSync(target.config_path, 'utf8'));
    config.mcpServers.userEdit = { command: 'node' };
    fs.writeFileSync(target.config_path, JSON.stringify(config));
  } });
  expect(result).toMatchObject({ ok: false, reason_code: 'agy-mcp-rollback-conflict' });
  expect(JSON.parse(fs.readFileSync(target.config_path, 'utf8')).mcpServers).toHaveProperty('userEdit');
  expect(fs.readFileSync(result.backup_path, 'utf8')).toBe(original);
});

test('Setup cannot write while the clean transaction holds the lock or after the install state is removed', () => {
  const { applyHostConfig, withAgyConfigLock } = require('../../skills/spec-runtime-setup/scripts/lib/host-config.cjs');
  const target = configTarget(root, 'owned');
  expect(applyHostConfig({ target })).toMatchObject({ ok: true, changed: true });
  withAgyConfigLock(root, (apply) => {
    expect(apply({ target, operation: 'remove' })).toMatchObject({ ok: true, changed: true });
    expect(applyHostConfig({ target, lock: { timeoutMs: 0 } })).toMatchObject({ ok: false, reason_code: 'host-config-lock-timeout' });
    fs.unlinkSync(path.join(root, MANAGED, 'state.json'));
  });
  expect(applyHostConfig({ target })).toMatchObject({ ok: false, reason_code: 'agy-project-not-installed' });
  expect(JSON.parse(fs.readFileSync(target.config_path, 'utf8')).mcpServers).not.toHaveProperty('owned');
});

test('default doctor output includes tested version and both MCP statuses', () => {
  const { formatDoctorHumanReport } = require('../../src/cli/commands/doctor');
  const report = {
    platforms: ['agy'], host_support: { agy: { detected_version: version, tested_versions: ['1.5.20'] } },
    platform_checks: { agy: [
      { level: 'PASS', name: 'agy MCP sequential-thinking', message: 'verified' },
      { level: 'WARNING', name: 'agy MCP context7', message: 'source-unconfirmed' },
    ] },
  };
  const output = formatDoctorHumanReport(report).join('\n');
  expect(output).toContain('本机版本 1.5.21，已有实机记录 1.5.20');
  expect(output).toContain('agy MCP sequential-thinking verified');
  expect(output).toContain('agy MCP context7 source-unconfirmed');
});

test('a receipt status alone cannot declare a service verified', () => {
  mockProbes(denied, successful);
  verify(root);
  const filename = path.join(root, MANAGED, 'mcp-calls.json');
  const receipt = JSON.parse(fs.readFileSync(filename, 'utf8'));
  const result = receipt.results.context7;
  delete result.control;
  result.status = 'verified';
  fs.writeFileSync(filename, JSON.stringify(receipt));
  expect(statuses(inspectCalls(root, version))).toEqual(['verified', 'pending']);
});

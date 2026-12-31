'use strict';

const fs = require('node:fs');
const path = require('node:path');

const {
  extractPins,
  semverDiff,
  classifyRow,
  internalChannelStatus,
  buildReport,
} = require('../../scripts/check-runtime-pin-drift.cjs');

const repoRoot = path.resolve(__dirname, '..', '..');
const registry = JSON.parse(fs.readFileSync(
  path.join(repoRoot, 'skills', 'spec-runtime-setup', 'setup-registry.json'),
  'utf8',
));

describe('runtime pin drift 检测', () => {
  test('从 registry 提取全部组件 pin 且无内部通道不一致', () => {
    const pins = extractPins(registry);
    const byId = Object.fromEntries(pins.map((pin) => [pin.id, pin]));

    expect(new Set(pins.map((pin) => pin.id))).toEqual(new Set([
      'sequential-thinking', 'context7', 'codegraph', 'graphify',
      'agent-browser', 'skills-cli', 'ast-grep', 'silicon', 'ast-grep-skill',
    ]));
    expect(byId['sequential-thinking']).toMatchObject({ kind: 'npm-package', blocking: true, version: expect.stringMatching(/^\d+\.\d+\.\d+$/) });
    expect(byId['context7']).toMatchObject({ kind: 'npm-package', blocking: true });
    expect(byId.codegraph).toMatchObject({ kind: 'npm-package', package: '@colbymchenry/codegraph', blocking: true });
    expect(byId.graphify).toMatchObject({ kind: 'pypi-package', package: 'graphifyy', blocking: true });
    expect(byId['agent-browser']).toMatchObject({ kind: 'npm-package', package: 'agent-browser', blocking: true });
    expect(byId['skills-cli']).toMatchObject({ kind: 'npm-package', package: 'skills', blocking: true });
    expect(byId['ast-grep']).toMatchObject({ kind: 'npm-package', package: '@ast-grep/cli', blocking: true });
    expect(byId.silicon).toMatchObject({ kind: 'github-tag', repo: 'Aloxaf/silicon', blocking: false });
    expect(byId['ast-grep-skill']).toMatchObject({ kind: 'github-commit', repo: 'ast-grep/agent-skill', blocking: false });

    // 多平台安装命令中的版本必须一致，否则传感器按 pin-inconsistent 报出
    for (const id of ['agent-browser', 'skills-cli', 'ast-grep']) {
      expect(internalChannelStatus(byId[id])).toMatchObject({ status: 'ok' });
    }
  });

  test('registry 缺少 resolved_dependency 时提取失败并给出可定位原因', () => {
    const broken = JSON.parse(JSON.stringify(registry));
    delete broken.tools.find((entry) => entry.id === 'context7').resolved_dependency;
    expect(() => extractPins(broken)).toThrow(/context7/);
  });

  test('semverDiff 区分 major/minor/patch 与本地超前', () => {
    expect(semverDiff('2.2.1', '2.2.1')).toBe('none');
    expect(semverDiff('2.2.1', '3.0.0')).toBe('major');
    expect(semverDiff('4.7.3', '4.9.13')).toBe('minor');
    expect(semverDiff('0.51.3', '0.51.4')).toBe('patch');
    expect(semverDiff('9.9.9', '1.0.0')).toBe('newer-local-pin');
    expect(semverDiff('v0.5.3', 'abc')).toBe(null);
  });

  test('预发布 latest 不构成漂移信号（PyPI 可能落在 rc/beta 版本）', () => {
    expect(semverDiff('0.9.130', '0.9.131rc1')).toBe('none');
    expect(semverDiff('2.2.1', '2.3.0-beta.1')).toBe('none');
    expect(semverDiff('0.9.130', '0.9.131')).toBe('patch');
  });

  test('平台覆盖版本不一致时保留 pin 并标记冲突，而不是静默丢 pin', () => {
    const broken = JSON.parse(JSON.stringify(registry));
    const agentBrowser = broken.helpers.find((entry) => entry.id === 'agent-browser');
    agentBrowser.platform_overrides.windows.installation.command =
      agentBrowser.platform_overrides.windows.installation.command.replace('agent-browser@', 'agent-browser@9.9.9@').replace(/agent-browser@9\.9\.9@[\d.]+/, 'agent-browser@9.9.9');
    const pins = extractPins(broken);
    const agentBrowserPin = pins.find((pin) => pin.id === 'agent-browser');
    expect(agentBrowserPin.pinConflict).toEqual(expect.arrayContaining([agentBrowserPin.version, '9.9.9']));
  });

  test('本地 pin 超前上游按 blocking drift 处理（exit 1）', () => {
    const rows = [{
      id: 'skills-cli', blocking: true, kind: 'npm-package', pinned: '9.9.9', latest: '1.11.0',
      status: 'newer-local-pin', upstream: { raw: '1.11.0', newerLocalPin: true },
    }];
    expect(buildReport(rows).exitCode).toBe(1);
    expect(buildReport(rows).blockingDrift).toHaveLength(1);
  });

  test('crates 通道行按契约阻断（drift=1 / unknown=2）', () => {
    const cratesDrift = { id: 'ast-grep:crates', blocking: true, kind: 'npm-package', pinned: '0.51.4', latest: '0.52.0', status: 'drift' };
    const cratesUnknown = { id: 'ast-grep:crates', blocking: true, kind: 'npm-package', pinned: '0.51.4', latest: null, status: 'unknown' };
    expect(buildReport([cratesDrift]).exitCode).toBe(1);
    expect(buildReport([cratesUnknown]).exitCode).toBe(2);
  });

  test('github-commit 行按 SHA 比对分级', () => {
    expect(classifyRow({ kind: 'github-commit', pinned: 'a'.repeat(40), latest: 'a'.repeat(40), status: 'checked' })).toBe('fresh');
    expect(classifyRow({ kind: 'github-commit', pinned: 'a'.repeat(40), latest: 'b'.repeat(40), status: 'checked' })).toBe('drift');
  });

  test('退出码契约：fresh=0，blocking drift=1，blocking unknown=2，advisory drift 不阻断', () => {
    const row = (overrides) => ({ id: 'x', blocking: true, status: 'fresh', pinned: '1.0.0', latest: '1.0.0', kind: 'npm-package', ...overrides });

    expect(buildReport([row()]).exitCode).toBe(0);

    expect(buildReport([row({ status: 'drift-minor', latest: '1.1.0' })]).exitCode).toBe(1);
    expect(buildReport([row({ status: 'pin-inconsistent' })]).exitCode).toBe(1);
    expect(buildReport([
      row(),
      { id: 'silicon', blocking: false, status: 'drift', pinned: 'v0.5.3', latest: 'v0.6.0', kind: 'github-tag' },
    ]).exitCode).toBe(0);

    expect(buildReport([row({ status: 'unknown', latest: null })]).exitCode).toBe(2);
    expect(buildReport([
      row(),
      { id: 'ast-grep-skill', blocking: false, status: 'unknown', pinned: 'a'.repeat(40), latest: null, kind: 'github-commit' },
    ]).exitCode).toBe(0);
    expect(buildReport([
      row({ status: 'drift-patch', latest: '1.0.1' }),
      row({ id: 'y', status: 'unknown', latest: null }),
    ]).exitCode).toBe(2);
  });
});

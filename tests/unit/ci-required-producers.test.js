'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const repoRoot = path.resolve(__dirname, '..', '..');
const checkoutLongPathEnv = {
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: 'core.longpaths',
  GIT_CONFIG_VALUE_0: 'true',
};
const isCheckout = (step) => (step.uses || '').startsWith('actions/checkout@');
const isNodeSetup = (step) => (step.uses || '').startsWith('actions/setup-node@');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

describe('required CI producers', () => {
  test('ai-dev-gate runs for every pull request with the stable required-check name', () => {
    const workflow = read('.github/workflows/ai-dev-quality-gate.yml');
    expect(workflow).toContain('pull_request:');
    expect(workflow).not.toContain('paths:');
    expect(workflow).toContain('name: ai-dev-gate');
    expect(workflow).toContain('run: npm run test:ai-dev:gate');
  });

  test('lint-skill-entrypoints runs for every pull request with the stable required-check name', () => {
    const workflow = read('.github/workflows/skill-entrypoint-gate.yml');
    expect(workflow).toContain('pull_request:');
    expect(workflow).not.toContain('paths:');
    expect(workflow).toContain('name: lint-skill-entrypoints');
    expect(workflow).toContain('run: npm run lint:skill-entrypoints');
    expect(workflow).toContain('run: npm run test:eval-fixtures');
    expect(workflow).toContain('run: npm run test:release:governance');
  });

  test('npm install matrix covers all supported CI operating systems and current Node baselines', () => {
    const workflow = read('.github/workflows/npm-install-matrix.yml');
    expect(workflow).toContain('pull_request:');
    expect(workflow).not.toContain('paths:');
    expect(workflow).toContain('os: [ubuntu-latest, macos-latest, windows-latest]');
    expect(workflow).toContain('node: [20, 22, 24]');
    expect(workflow).toContain('run: node scripts/npm-install-matrix-smoke.cjs');
    expect(read('README.md')).toContain('actions/workflows/npm-install-matrix.yml');
    expect(read('README.en.md')).toContain('actions/workflows/npm-install-matrix.yml');
    expect(read('README.zh-CN.md')).toContain('actions/workflows/npm-install-matrix.yml');
  });

  test('Windows 兼容性作业在检出步骤启用长路径，保留完整历史和回放', () => {
    const workflow = yaml.safeLoad(read('.github/workflows/windows-compatibility.yml'));
    const job = workflow.jobs.windows;
    const checkouts = job.steps.filter(isCheckout);
    expect(checkouts).toHaveLength(1);
    const [checkout] = checkouts;
    expect(checkout).toMatchObject({ env: checkoutLongPathEnv, with: { 'fetch-depth': 0 } });
    expect(checkout.if).toBeUndefined();
    expect(workflow).not.toHaveProperty('env.GIT_CONFIG_COUNT');
    expect(job).not.toHaveProperty('env.GIT_CONFIG_COUNT');
    const nodeSetup = job.steps.findIndex(isNodeSetup);
    const replay = job.steps.findIndex((step) => step.run?.includes('replay-runtime-contracts.cjs'));
    expect(nodeSetup).toBeGreaterThan(job.steps.indexOf(checkout));
    expect(replay).toBeGreaterThan(nodeSetup);
  });

  test('安装矩阵只在 Windows 检出步骤启用长路径', () => {
    const workflow = yaml.safeLoad(read('.github/workflows/npm-install-matrix.yml'));
    const job = workflow.jobs['install-tarball'];
    const checkouts = job.steps.filter(isCheckout);
    expect(checkouts).toHaveLength(2);
    const windows = checkouts.find((step) => step.if === "runner.os == 'Windows'");
    const other = checkouts.find((step) => step.if === "runner.os != 'Windows'");
    expect(windows).toMatchObject({ env: checkoutLongPathEnv });
    expect(other).toBeDefined();
    expect(other).not.toHaveProperty('env.GIT_CONFIG_COUNT');
    expect(workflow).not.toHaveProperty('env.GIT_CONFIG_COUNT');
    expect(job).not.toHaveProperty('env.GIT_CONFIG_COUNT');
    const nodeSetup = job.steps.findIndex(isNodeSetup);
    expect(nodeSetup).toBeGreaterThan(job.steps.indexOf(windows));
    expect(nodeSetup).toBeGreaterThan(job.steps.indexOf(other));
  });

  test('release publishing uses the shared npm CLI resolver instead of shell command lookup', () => {
    const releaseConsumers = [
      'scripts/release-publish.cjs',
      'scripts/check-release-continuity.cjs',
      'scripts/check-website-sync.cjs',
    ];
    const packageJson = JSON.parse(read('package.json'));
    for (const consumer of releaseConsumers) {
      const source = read(consumer);
      expect(source).toContain("require('./lib/npm-cli.cjs')");
      expect(source).not.toMatch(/spawnSync\(['"]npm/);
    }
    expect(packageJson.files).toContain('scripts/lib/npm-cli.cjs');
    // release-publish 的 git 门禁模块同样随包分发，缺失会让 tarball 内的
    // release-publish.cjs 在 require 时崩溃。
    expect(packageJson.files).toContain('scripts/lib/release-git.cjs');
    expect(read('scripts/release-publish.cjs')).toContain("require('./lib/release-git.cjs')");
  });
});

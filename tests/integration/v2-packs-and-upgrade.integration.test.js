'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const { readState } = require('../../src/cli/state');

const repoRoot = path.resolve(__dirname, '../..');
const cliPath = path.join(repoRoot, 'bin/spec-first.js');
const baselineV1Commit = 'c95c982cb';

function testWithCommit(commit) {
  const probe = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${commit}^{commit}`], { cwd: repoRoot });
  if (probe.error) throw probe.error;
  if (![0, 1].includes(probe.status)) throw new Error(probe.stderr.toString());
  return probe.status === 0 ? test : test.skip;
}

const testWithBaselineV1 = testWithCommit(baselineV1Commit);

function makeEnv(home) {
  return {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    CODEX_HOME: path.join(home, '.codex'),
    CLAUDE_CONFIG_DIR: path.join(home, '.claude'),
    XDG_CONFIG_HOME: path.join(home, '.config'),
  };
}

function runCli(args, cwd, home, entryPath = cliPath) {
  const result = spawnSync(process.execPath, [entryPath, ...args], {
    cwd,
    env: makeEnv(home),
    encoding: 'utf8',
    timeout: 120000,
  });
  if (result.error) throw result.error;
  return result;
}

describe('Phase 2 pack filtering, core default, and 1.x -> 2.0 upgrade', () => {
  let sandbox;
  let project;
  let home;

  beforeEach(() => {
    sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-v2-packs-'));
    project = path.join(sandbox, 'project');
    home = path.join(sandbox, 'home');
    fs.mkdirSync(project, { recursive: true });
    fs.mkdirSync(home, { recursive: true });
  });

  afterEach(() => fs.rmSync(sandbox, { recursive: true, force: true }));

  test('fresh init defaults to core-only and doctor verifies clean core installation', () => {
    const dryRun = runCli([
      'init', '--claude', '-y', '-u', 'pack-test', '--lang', 'en', '--dry-run',
    ], project, home);
    expect(dryRun.status).toBe(0);
    expect(dryRun.stdout).toContain('Skill packs: core');

    const apply = runCli([
      'init', '--claude', '--codex', '-y', '-u', 'pack-test', '--lang', 'en',
    ], project, home);
    expect(apply.status).toBe(0);

    expect(fs.existsSync(path.join(project, '.claude/skills/using-spec-first/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-git-landing/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(project, '.claude/spec-first/workflows/spec-plan/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-test-xcode'))).toBe(false);
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-harden'))).toBe(false);
    expect(fs.existsSync(path.join(project, '.claude/spec-first/workflows/spec-dogfood'))).toBe(false);
    expect(fs.existsSync(path.join(project, '.agents/skills/spec-optimize'))).toBe(false);
    expect(fs.readFileSync(path.join(project, '.spec-first/config.local.yaml'), 'utf8'))
      .toContain('spec_first_packs: [core]');

    const claudeState = readState(project, getAdapter('claude'));
    expect(claudeState.packs).toEqual(['core']);

    for (const host of ['claude', 'codex']) {
      const doctor = runCli(['doctor', `--${host}`, '--json'], project, home);
      expect(doctor.status).toBe(0);
      const report = JSON.parse(doctor.stdout);
      expect(report.install_health).toBe('pass');
      expect(report.checks.filter((c) => c.drift === true)).toEqual([]);
    }
  }, 120000);

  test('--packs installs selected optional packs, persists selection across re-init, and --core-only prunes removed packs', () => {
    fs.mkdirSync(path.join(project, '.spec-first'), { recursive: true });
    fs.writeFileSync(
      path.join(project, '.spec-first/config.local.yaml'),
      '# team preference\nplan_output: html\n',
      'utf8',
    );

    const first = runCli([
      'init', '--claude', '--packs', 'web-ui,experimentation', '-y', '-u', 'pack-test', '--lang', 'en',
    ], project, home);
    expect(first.status).toBe(0);
    const firstConfig = fs.readFileSync(path.join(project, '.spec-first/config.local.yaml'), 'utf8');
    expect(firstConfig).toContain('# team preference\nplan_output: html\n');
    expect(firstConfig).toContain('spec_first_packs: [core, web-ui, experimentation]');
    expect(fs.existsSync(path.join(project, '.claude/spec-first/workflows/spec-dogfood/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-harden/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-test-xcode'))).toBe(false);

    // Re-running init without flags retains persisted packs instead of silently dropping them
    // and emits zero spurious current_runtime_drift warnings or hard resets
    const reinit = runCli([
      'init', '--claude', '-y', '-u', 'pack-test', '--lang', 'en', '--dry-run',
    ], project, home);
    expect(reinit.status).toBe(0);
    expect(reinit.stdout).toContain('Skill packs: core, web-ui, experimentation');
    expect(`${reinit.stdout}\n${reinit.stderr}`).not.toContain('current_runtime_drift');
    expect(reinit.stdout).not.toContain('managed hard reset');

    // Explicit --core-only cleanly removes optional domain packs
    const shrink = runCli([
      'init', '--claude', '--core-only', '-y', '-u', 'pack-test', '--lang', 'en',
    ], project, home);
    expect(shrink.status).toBe(0);
    expect(fs.existsSync(path.join(project, '.claude/spec-first/workflows/spec-dogfood'))).toBe(false);
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-harden'))).toBe(false);
    expect(readState(project, getAdapter('claude')).packs).toEqual(['core']);
    expect(fs.readFileSync(path.join(project, '.spec-first/config.local.yaml'), 'utf8'))
      .toContain('spec_first_packs: [core]');

    const doctor = runCli(['doctor', '--claude', '--json'], project, home);
    expect(doctor.status).toBe(0);
    expect(JSON.parse(doctor.stdout).install_health).toBe('pass');
  }, 120000);

  test('rejects conflicting, empty-token, or unknown pack flags with exit code 2', () => {
    for (const badArgs of [
      ['init', '--codex', '--core-only', '--all-packs', '-y', '-u', 'pack-test', '--lang', 'en'],
      ['init', '--codex', '--packs', 'web-ui', '--core-only', '-y', '-u', 'pack-test', '--lang', 'en'],
      ['init', '--codex', '--packs', 'nonexistent-pack', '-y', '-u', 'pack-test', '--lang', 'en'],
      ['init', '--codex', '--packs=,,,', '-y', '-u', 'pack-test', '--lang', 'en'],
      ['init', '--codex', '--packs', '   ', '-y', '-u', 'pack-test', '--lang', 'en'],
    ]) {
      const res = runCli(badArgs, project, home);
      expect(res.status).toBe(2);
    }
  });

  testWithBaselineV1('1.x -> 2.0 upgrade auto-detects installed domain packs and safely prunes unmodified consolidated 1.x skills across hosts', () => {
    const v1Root = path.join(sandbox, 'v1-snapshot');
    fs.mkdirSync(v1Root, { recursive: true });
    const tarStream = execFileSync('git', ['archive', baselineV1Commit], { cwd: repoRoot, maxBuffer: 64 * 1024 * 1024 });
    const tarFile = path.join(sandbox, 'v1.tar');
    fs.writeFileSync(tarFile, tarStream);
    execFileSync('tar', ['-xf', tarFile, '-C', v1Root]);
    fs.symlinkSync(path.join(repoRoot, 'node_modules'), path.join(v1Root, 'node_modules'));

    // The archived 1.x CLI predates DSH, so keep the upgrade fixture on the
    // host set that the baseline package can actually initialize.
    const v1Hosts = getSupportedPlatforms().filter((host) => host !== 'dsh');
    const v1Init = runCli([
      'init', ...v1Hosts.map((h) => `--${h}`), '-y', '-u', 'upgrade-user', '--lang', 'en',
    ], project, home, path.join(v1Root, 'bin/spec-first.js'));
    expect(v1Init.status).toBe(0);

    // Customize one retired skill projection on cursor to verify digest preservation
    const customSimplified = path.join(project, '.cursor/skills/spec-simplify-code/SKILL.md');
    fs.appendFileSync(customSimplified, '\n<!-- team-customized -->\n', 'utf8');

    // Dry-run v2.0 upgrade without --packs should detect and retain 1.x domain packs + preview retirement
    const upgradeDry = runCli([
      'init', ...v1Hosts.map((h) => `--${h}`), '-y', '-u', 'upgrade-user', '--lang', 'en', '--dry-run',
    ], project, home);
    expect(upgradeDry.status).toBe(0);
    expect(upgradeDry.stdout).toContain('auto-detected and retained from existing 1.x installation');

    const upgrade = runCli([
      'init', ...v1Hosts.map((h) => `--${h}`), '-y', '-u', 'upgrade-user', '--lang', 'en',
    ], project, home);
    expect(upgrade.status).toBe(0);
    expect(upgrade.stderr).toContain('.cursor/skills/spec-simplify-code');

    // Unmodified retired consolidated skills & commands are cleanly removed
    for (const gone of [
      '.claude/skills/spec-commit',
      '.claude/skills/spec-commit-push-pr',
      '.claude/skills/spec-simplify-code',
      '.claude/commands/spec-compound-refresh.md',
      '.claude/commands/spec-write-tasks.md',
      '.claude/spec-first/workflows/spec-compound-refresh',
      '.claude/spec-first/workflows/spec-write-tasks',
      '.agents/skills/spec-commit',
      '.agents/skills/spec-write-tasks',
      '.qoder/commands/spec-write-tasks.md',
      '.opencode/commands/spec-compound-refresh.md',
    ]) {
      expect(fs.existsSync(path.join(project, gone))).toBe(false);
    }

    // Team-customized projection stays intact
    expect(fs.readFileSync(customSimplified, 'utf8')).toContain('<!-- team-customized -->');

    // Domain packs from 1.x stay installed + consolidated v2.0 skills exist
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-git-landing/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(project, '.claude/skills/spec-harden/SKILL.md'))).toBe(true);
    expect(fs.existsSync(path.join(project, '.claude/spec-first/workflows/spec-dogfood/SKILL.md'))).toBe(true);

    for (const host of v1Hosts) {
      const doctor = runCli(['doctor', `--${host}`, '--json'], project, home);
      expect(doctor.status).toBe(0);
      expect(JSON.parse(doctor.stdout).install_health).toBe('pass');
    }
  }, 180000);
});

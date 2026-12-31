'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// 默认透传真实实现；只有报告级用例会临时替换应答，用来确定性地模拟缺失的运行时。
jest.mock('../../src/cli/external-command', () => {
  const actual = jest.requireActual('../../src/cli/external-command');
  return {
    ...actual,
    spawnSyncWithTimeout: jest.fn((...args) => actual.spawnSyncWithTimeout(...args)),
  };
});

const { spawnSyncWithTimeout } = require('../../src/cli/external-command');
const {
  SKILL_SCRIPT_PYTHON_CANDIDATES,
  SKILL_SCRIPT_PYTHON_MIN_VERSION,
  buildDoctorReport,
  buildRuntimeStatusProjection,
  checkSkillScriptBash,
  checkSkillScriptPython,
  formatDoctorHumanReport,
  getDoctorExitCode,
} = require('../../src/cli/commands/doctor');

const repoRoot = path.resolve(__dirname, '../..');
const notFound = { status: null, stdout: '', stderr: '', error: { code: 'ENOENT' } };
const WINDOWS_CMD = 'C:\\Windows\\System32\\cmd.exe';

// 按命令名应答的假 runner；未登记的命令视为不存在，与真实环境一致。
function fakeRunner(responses) {
  const calls = [];
  const runner = (command, args) => {
    calls.push({ command, args });
    return responses[command] || notFound;
  };
  return { calls, runner };
}

function withSpawnResponses(responses, run) {
  spawnSyncWithTimeout.mockImplementation((command) => responses[command] || notFound);
  try {
    return run();
  } finally {
    spawnSyncWithTimeout.mockImplementation((...args) => (
      jest.requireActual('../../src/cli/external-command').spawnSyncWithTimeout(...args)
    ));
  }
}

function expectedHealth(checks) {
  if (checks.some((check) => check.level === 'ERROR')) return 'error';
  if (checks.some((check) => check.level === 'WARNING')) return 'warn';
  return 'pass';
}

// 取出某个处置分区（标题行到下一个空行）内的行；分区不存在时返回空数组。
function attentionSection(lines, title) {
  const start = lines.findIndex((line) => line.startsWith(`${title}：`));
  if (start === -1) return [];
  const rest = lines.slice(start + 1);
  const end = rest.indexOf('');
  return end === -1 ? rest : rest.slice(0, end);
}

describe('doctor 技能脚本运行时检查', () => {
  test('Python：前一个候选不可运行时按 python3、python、py -3 的顺序落到下一个', () => {
    const { calls, runner } = fakeRunner({
      python3: { status: 9, stdout: '', stderr: '' },
      python: { status: 0, stdout: 'Python 3.12.13\n' },
    });

    const check = checkSkillScriptPython({ platform: 'darwin', runner });

    expect(check).toMatchObject({
      level: 'PASS',
      name: 'Skill script Python',
      message: 'python (3.12.13)',
      detectedVersion: '3.12.13',
    });
    expect(calls).toEqual([
      { command: 'python3', args: ['--version'] },
      { command: 'python', args: ['--version'] },
    ]);
  });

  test('Python：所有候选都不可用时如实列出尝试过的命令，并且只是可选项', () => {
    const { calls, runner } = fakeRunner({});

    const check = checkSkillScriptPython({ platform: 'darwin', runner });

    expect(check).toMatchObject({
      level: 'WARNING',
      reasonCode: 'skill_script_python_unavailable',
      disposition: 'optional',
      fixSafety: 'safe',
    });
    expect(check.message).toBe('not found on PATH (tried python3, python, py -3)');
    expect(calls.map((call) => [call.command, ...call.args])).toEqual([
      ['python3', '--version'],
      ['python', '--version'],
      ['py', '-3', '--version'],
    ]);
  });

  test('Python：低于最低版本的解释器不算可用，并报出实际找到的版本', () => {
    const { runner } = fakeRunner({ python3: { status: 0, stderr: 'Python 3.9.18\n' } });

    const check = checkSkillScriptPython({ platform: 'darwin', runner });

    expect(check.level).toBe('WARNING');
    expect(check.message).toBe('found 3.9.18, needs >= 3.10');
  });

  test('Python：低于最低版本的候选被跳过，继续尝试后面的候选', () => {
    const { calls, runner } = fakeRunner({
      python3: { status: 0, stdout: 'Python 3.9.18\n' },
      python: { status: 0, stdout: 'Python 3.12.13\n' },
    });

    const check = checkSkillScriptPython({ platform: 'darwin', runner });

    expect(check).toMatchObject({ level: 'PASS', message: 'python (3.12.13)' });
    expect(calls.map((call) => call.command)).toEqual(['python3', 'python']);
  });

  test('Python：探测超时或输出无法识别时不谎报版本', () => {
    const timedOut = { status: null, stdout: '', stderr: '', error: { code: 'ETIMEDOUT' } };
    expect(checkSkillScriptPython({ platform: 'darwin', runner: fakeRunner({ python3: timedOut }).runner }))
      .toMatchObject({
        level: 'WARNING',
        message: 'version check timed out',
        reasonCode: 'skill_script_python_version_check_timeout',
        disposition: 'optional',
      });

    const unrecognized = { status: 0, stdout: 'Python was not found; install it from the Microsoft Store.\n' };
    expect(checkSkillScriptPython({ platform: 'win32', comSpec: WINDOWS_CMD, runner: fakeRunner({ [WINDOWS_CMD]: unrecognized }).runner }))
      .toMatchObject({
        level: 'WARNING',
        message: 'could not verify version',
        reasonCode: 'skill_script_python_version_check_failed',
        disposition: 'optional',
      });
  });

  test('Python：显式选择宿主时缺失运行时也不升级成必须处理', () => {
    const { runner } = fakeRunner({});

    const check = checkSkillScriptPython({ platform: 'darwin', runner });

    expect(buildRuntimeStatusProjection(check, { selectionMode: 'explicit' }).disposition).toBe('optional');
  });

  test('Python：Windows 上经 cmd.exe 探测，.cmd shim 也能被识别', () => {
    const { calls, runner } = fakeRunner({
      [WINDOWS_CMD]: { status: 0, stdout: 'Python 3.12.13\r\n' },
    });

    const check = checkSkillScriptPython({ platform: 'win32', comSpec: WINDOWS_CMD, runner });

    expect(check.level).toBe('PASS');
    expect(calls).toEqual([{ command: WINDOWS_CMD, args: ['/d', '/s', '/c', 'python3 --version'] }]);
  });

  test('bash：找到时报告版本首行', () => {
    const { calls, runner } = fakeRunner({
      bash: {
        status: 0,
        stdout: 'GNU bash, version 5.2.37(1)-release (x86_64-apple-darwin24.0.0)\nCopyright (C) 2022 Free Software Foundation, Inc.\n',
      },
    });

    const check = checkSkillScriptBash({ platform: 'darwin', runner });

    expect(check).toMatchObject({
      level: 'PASS',
      name: 'Skill script bash',
      message: 'GNU bash, version 5.2.37(1)-release (x86_64-apple-darwin24.0.0)',
    });
    expect(calls).toEqual([{ command: 'bash', args: ['--version'] }]);
  });

  test('bash：不在 PATH 上或探测超时都只是可选告警', () => {
    expect(checkSkillScriptBash({ platform: 'darwin', runner: fakeRunner({}).runner })).toMatchObject({
      level: 'WARNING',
      message: 'not found on PATH',
      reasonCode: 'skill_script_bash_not_found',
      disposition: 'optional',
      fixSafety: 'safe',
    });

    const { runner } = fakeRunner({ bash: { status: null, stdout: '', stderr: '', error: { code: 'ETIMEDOUT' } } });
    expect(checkSkillScriptBash({ platform: 'darwin', runner })).toMatchObject({
      level: 'WARNING',
      message: 'version check timed out',
      reasonCode: 'skill_script_bash_version_check_timeout',
      disposition: 'optional',
    });
  });

  test('bash：退出成功但不是 bash 的版本横幅，或 Windows 上命令不存在，都不算可用', () => {
    const launcher = fakeRunner({
      bash: { status: 0, stdout: 'Copyright (c) Microsoft Corporation. All rights reserved.\r\n' },
    });
    expect(checkSkillScriptBash({ platform: 'darwin', runner: launcher.runner })).toMatchObject({
      level: 'WARNING',
      message: 'could not verify version',
      reasonCode: 'skill_script_bash_version_check_failed',
      disposition: 'optional',
    });

    // cmd.exe 找不到命令时自身存在，只是以 9009 退出。
    const missing = fakeRunner({
      [WINDOWS_CMD]: { status: 9009, stdout: '', stderr: "'bash' is not recognized as an internal or external command.\r\n" },
    });
    expect(checkSkillScriptBash({ platform: 'win32', comSpec: WINDOWS_CMD, runner: missing.runner })).toMatchObject({
      level: 'WARNING',
      message: 'not found on PATH',
      reasonCode: 'skill_script_bash_not_found',
      disposition: 'optional',
    });
  });

  test('bash：Windows 上装了 WSL 发行版时，启动器转发的 Linux bash 横幅不算可用；Linux 本机的 bash 仍然算', () => {
    const linuxBanner = 'GNU bash, version 5.1.16(1)-release (x86_64-pc-linux-gnu)\nCopyright (C) 2020 Free Software Foundation, Inc.\n';
    const wsl = fakeRunner({ [WINDOWS_CMD]: { status: 0, stdout: `${linuxBanner}\r\n` } });

    const check = checkSkillScriptBash({ platform: 'win32', comSpec: WINDOWS_CMD, runner: wsl.runner });

    expect(check).toMatchObject({
      level: 'WARNING',
      name: 'Skill script bash',
      message: 'WSL launcher, not a bash for Windows paths: GNU bash, version 5.1.16(1)-release (x86_64-pc-linux-gnu)',
      reasonCode: 'skill_script_bash_wsl_launcher',
      disposition: 'optional',
      fixSafety: 'safe',
    });
    expect(check.fix).toContain('Git for Windows');

    // 同一条横幅出自 Linux 本机时 bash 确实可用；Git Bash 的三元组是 msys，也不受影响。
    const linuxHost = fakeRunner({ bash: { status: 0, stdout: linuxBanner } });
    expect(checkSkillScriptBash({ platform: 'linux', runner: linuxHost.runner })).toMatchObject({ level: 'PASS', message: linuxBanner.split('\n')[0] });
    const gitBash = fakeRunner({ [WINDOWS_CMD]: { status: 0, stdout: 'GNU bash, version 5.2.37(1)-release (x86_64-pc-msys)\r\n' } });
    expect(checkSkillScriptBash({ platform: 'win32', comSpec: WINDOWS_CMD, runner: gitBash.runner })).toMatchObject({ level: 'PASS' });
  });

  test('报告：运行时缺失时归入按需配置，不改写 install_health，也不改变退出码', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-skill-script-runtime-'));

    const report = withSpawnResponses({ git: { status: 0, stdout: 'git version 2.39.0\n' } }, () => (
      buildDoctorReport({ projectRoot, platforms: [], selectionMode: 'auto' })
    ));

    const runtimeChecks = report.common_checks.filter((check) => check.skill_script_runtime_layer);
    expect(runtimeChecks.map((check) => [check.name, check.level, check.disposition])).toEqual([
      ['Skill script bash', 'WARNING', 'optional'],
      ['Skill script Python', 'WARNING', 'optional'],
    ]);

    // CLI 自身的安装健康度只由 Node/Git/包级检查决定；可选运行时缺失不能把它变成 warn。
    const installChecks = report.common_checks.filter((check) => (
      !check.workspace_readiness_layer && !check.skill_script_runtime_layer
    ));
    expect(installChecks.map((check) => check.name)).not.toContain('Skill script Python');
    expect(report.install_health).toBe(expectedHealth(installChecks));

    const lines = formatDoctorHumanReport(report, { target: projectRoot });
    const optionalSection = attentionSection(lines, '按需配置').join('\n');
    expect(optionalSection).toContain('[通用环境] Skill script Python: not found on PATH (tried python3, python, py -3)');
    expect(optionalSection).toMatch(/\[通用环境\] Skill script bash: [^\n]+\n\s+按需操作：/);
    expect(optionalSection).toMatch(/\[通用环境\] Skill script Python: [^\n]+\n\s+按需操作：/);
    expect(attentionSection(lines, '需要处理').join('\n')).not.toContain('Skill script');
    expect(report.has_error).toBe(false);
    expect(getDoctorExitCode(report)).toBe(0);
  });

  test('真实环境：用 PATH 上的 stub 复现包装器契约，不可运行的 python3 被跳过', () => {
    if (process.platform === 'win32') return;
    const realPython = spawnSyncWithTimeout('python3', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' });
    if (realPython.status !== 0) return;

    const binDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-doctor-python-')), 'bin');
    fs.mkdirSync(binDir);
    fs.writeFileSync(path.join(binDir, 'python3'), '#!/bin/sh\nexit 9\n', { mode: 0o755 });
    fs.writeFileSync(path.join(binDir, 'python'), `#!/bin/sh\nexec "${realPython.stdout.trim()}" "$@"\n`, { mode: 0o755 });

    const originalPath = process.env.PATH;
    process.env.PATH = `${binDir}${path.delimiter}${originalPath}`;
    try {
      const check = checkSkillScriptPython({ platform: 'darwin' });
      expect(check).toMatchObject({ level: 'PASS', message: expect.stringMatching(/^python \(3\.\d+\.\d+\)$/) });
    } finally {
      process.env.PATH = originalPath;
    }
  });

  test('真实环境：公共检查始终包含这两项且不抛错', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-skill-script-common-'));
    const report = buildDoctorReport({ projectRoot, platforms: [], selectionMode: 'auto' });
    for (const name of ['Skill script bash', 'Skill script Python']) {
      const check = report.common_checks.find((item) => item.name === name);
      expect(['PASS', 'WARNING']).toContain(check.level);
      expect(check.skill_script_runtime_layer).toBe(true);
    }
  });

  test('与各 bash 解析器、原生 shell 探针共用同一候选顺序与最低版本', () => {
    expect(SKILL_SCRIPT_PYTHON_CANDIDATES).toEqual([['python3'], ['python'], ['py', '-3']]);
    expect(SKILL_SCRIPT_PYTHON_MIN_VERSION).toEqual([3, 10]);
    const probe = require('../../scripts/probe-skill-scripts-shell.cjs');
    expect(probe.PYTHON_CANDIDATES).toEqual(SKILL_SCRIPT_PYTHON_CANDIDATES);

    const skills = fs.readdirSync(path.join(repoRoot, 'skills'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(repoRoot, 'skills', entry.name, 'scripts', 'run-python.sh')))
      .map((entry) => `skills/${entry.name}/scripts/run-python.sh`);
    const commands = SKILL_SCRIPT_PYTHON_CANDIDATES.map((candidate) => candidate.join(' '));
    const [major, minor] = SKILL_SCRIPT_PYTHON_MIN_VERSION;
    // 三侧的版本门槛是同一条 Python 语句，由 doctor 的最低版本反推：任何一侧单独改动都会在这里变红。
    const gate = `import sys; raise SystemExit(0 if sys.version_info >= (${major}, ${minor}) else 1)`;
    expect(probe.PYTHON_GATE).toBe(gate);
    for (const relativePath of [
      ...skills,
      'skills/spec-optimize/scripts/measure.sh',
      'skills/spec-optimize/scripts/parallel-probe.sh',
      'skills/spec-code-review/scripts/cross-model-adversarial-review.sh',
    ]) {
      const source = fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
      expect(source).toContain(`for candidate in ${commands.slice(0, -1).join(' ')}`);
      expect(source).toContain(`"$candidate" -c '${gate}'`);
      expect(source).toContain(`${commands[commands.length - 1]} -c '${gate}'`);
    }
  });
});

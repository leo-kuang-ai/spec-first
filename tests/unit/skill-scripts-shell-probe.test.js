'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const yaml = require('js-yaml');

const repoRoot = path.resolve(__dirname, '../..');
const probeRelativePath = path.join('scripts', 'probe-skill-scripts-shell.cjs');
const probe = require(path.join(repoRoot, probeRelativePath));
const PROBE_TIMEOUT_MS = 240000;
const LINE_PATTERN = /^\[(PASS|FAIL|SKIP|SHELL-LIMIT|FACT)\] (\S+ )?(\S+): (.*)$/gm;
const scratchRoots = [];

// 探针行为依赖 pwsh。Windows 的真实结论由 advisory 作业负责，这里只验证探针自身的判定逻辑。
const nativeRun = process.platform === 'win32' || !hasPwsh() ? test.skip : test;

function hasPwsh() {
  return spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', 'exit 0'], { encoding: 'utf8' }).status === 0;
}

// 断言的是「探针自己清掉了哪些变量」，所以先清掉宿主环境里的同名变量，再按用例需要放回去。
function probeEnv(overrides = {}) {
  const env = { ...process.env };
  for (const key of [...probe.PYTHON_ENV_KEYS, 'GITHUB_STEP_SUMMARY']) delete env[key];
  return { ...env, ...overrides };
}

function runProbe(args, overrides = {}) {
  return spawnSync(process.execPath, [path.join(repoRoot, probeRelativePath), ...args], {
    cwd: repoRoot,
    env: probeEnv(overrides),
    encoding: 'utf8',
    timeout: PROBE_TIMEOUT_MS,
  });
}

function probeLines(stdout) {
  return [...String(stdout).matchAll(LINE_PATTERN)]
    .map((match) => ({ verdict: match[1], shell: match[2] ? match[2].trim() : null, check: match[3], detail: match[4] }));
}

function verdictsByCheck(lines) {
  return Object.fromEntries(lines.filter((line) => line.verdict !== 'FACT').map((line) => [line.check, line.verdict]));
}

// 往临时目录里放一份探针副本和被改坏的脚本副本；mutateProbe 改的是探针自己的源码。
function copySabotagedProbe(mutate, { mutateMechanics = null, mutateProbe = null } = {}) {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-shell-probe-teeth-'));
  scratchRoots.push(scratch);
  const scriptsDir = path.join(scratch, 'skills', 'spec-code-review', 'scripts');
  fs.mkdirSync(scriptsDir, { recursive: true });
  const probeCopy = path.join(scratch, probeRelativePath);
  fs.mkdirSync(path.dirname(probeCopy), { recursive: true });
  const writeSabotaged = (target, source, mutator) => {
    const sabotaged = mutator ? mutator(source) : source;
    // 锚点没命中时破坏等于没做，测试会在「没有任何 FAIL」上变红；这里把原因说清楚。
    if (mutator) expect(sabotaged).not.toBe(source);
    fs.writeFileSync(target, sabotaged);
  };
  writeSabotaged(probeCopy, fs.readFileSync(path.join(repoRoot, probeRelativePath), 'utf8'), mutateProbe);
  const sourceDir = path.join(repoRoot, 'skills', 'spec-code-review', 'scripts');
  writeSabotaged(path.join(scriptsDir, 'review-scope.py'), fs.readFileSync(path.join(sourceDir, 'review-scope.py'), 'utf8'), mutate);
  writeSabotaged(path.join(scriptsDir, 'findings-mechanics.py'), fs.readFileSync(path.join(sourceDir, 'findings-mechanics.py'), 'utf8'), mutateMechanics);
  return probeCopy;
}

// 去掉脚本里的 UTF-8 固定语句：脚本退回按系统代码页解码 stdin。
const removeUtf8Pin = (source) => source.replace('        sys.stdin.reconfigure(encoding="utf-8-sig", errors="strict")\n', '');

// 把 Windows PowerShell 5.1 的默认值搬进探针副本：5.1 的 $OutputEncoding 默认值属于 shell 进程本身，所以凡是启动时
// 没有显式设置的都按 ASCII 走。默认启动因此丢数据，对照启动显式设了 UTF-8。走完整的原生 shell 路径，确认成因
// 判定接在了判定上，也确认对照启动确实带着自己的编码设置。
const asciiPipeByDefault = (source) => source.replace(
  'function claimsCommand(python, fixture, prelude = []) {',
  "function claimsCommand(python, fixture, prelude = ['$OutputEncoding = [System.Text.ASCIIEncoding]::new()']) {",
);

function runSabotaged(sabotaged, args = []) {
  return spawnSync(process.execPath, [sabotaged, ...args], {
    cwd: repoRoot,
    env: probeEnv(),
    encoding: 'utf8',
    timeout: PROBE_TIMEOUT_MS,
  });
}

// 同一项检查会同时有结论行与事实行，按结论取。
const claimsLine = (lines, verdict) => lines.find((line) => line.check === 'claims-stdin' && line.verdict === verdict);

describe('skill scripts in native PowerShell probe', () => {
  afterEach(() => {
    for (const scratch of scratchRoots.splice(0)) {
      fs.rmSync(scratch, { recursive: true, force: true });
    }
  });

  test('CI job is advisory: its own runner, continue-on-error, and nothing depends on it', () => {
    const workflow = yaml.safeLoad(fs.readFileSync(
      path.join(repoRoot, '.github', 'workflows', 'windows-compatibility.yml'),
      'utf8',
    ));
    const job = workflow.jobs['skill-scripts-shell-probe'];
    expect(job).toMatchObject({ 'runs-on': 'windows-latest', 'continue-on-error': true });
    expect(job).not.toHaveProperty('needs');
    expect(job.steps.map((step) => step.uses || step.run)).toEqual(expect.arrayContaining([
      'actions/setup-python@v5',
      'node scripts/probe-skill-scripts-shell.cjs',
    ]));
    for (const other of Object.values(workflow.jobs)) {
      expect(other.needs || []).not.toContain('skill-scripts-shell-probe');
    }
    // 现有 Windows 作业的阻断结论保持原样，探针没有混进它的步骤。
    expect(workflow.jobs.windows.steps.map((step) => step.run || '')).toEqual(
      expect.not.arrayContaining([expect.stringContaining('probe-skill-scripts-shell')]),
    );
    expect(workflow.jobs.windows).not.toHaveProperty('continue-on-error');
    // 作业超时必须晚于探针自己的最坏耗时，否则脚本卡住时作业先被取消，探针来不及打印 FAIL。每个 shell 最多启动 7 次
    // （Python 解析、scope 3 次、基准、claims 2 次），每次最多 SHELL_TIMEOUT_MS；Windows 上探测两个 PowerShell。
    const worstCaseMinutes = (probe.SHELL_TIMEOUT_MS / 60000) * 7 * probe.shellCandidatesFor('win32').length;
    expect(Number(job['timeout-minutes'])).toBeGreaterThanOrEqual(worstCaseMinutes + 5);
  });

  test('probes both PowerShell builds on Windows and pwsh elsewhere', () => {
    expect(probe.shellCandidatesFor('win32')).toEqual(['pwsh', 'powershell']);
    expect(probe.shellCandidatesFor('darwin')).toEqual(['pwsh']);
    expect(probe.shellCandidatesFor('linux')).toEqual(['pwsh']);
    expect(probe.shellCandidatesFor('darwin', '/custom/pwsh-preview')).toEqual(['/custom/pwsh-preview']);
    expect(probe.CHECK_NAMES).toEqual(['python-resolution', 'scope-snapshot', 'scope-verify', 'claims-stdin']);
  });

  test('rejects unknown, empty, or shell-hostile arguments instead of guessing', () => {
    expect(probe.parseArgs([])).toEqual({ shell: null, emulateStdinEncoding: null, help: false, error: null });
    expect(probe.parseArgs(['--shell=pwsh-preview', '--emulate-stdin-encoding=cp936'])).toMatchObject({
      shell: 'pwsh-preview',
      emulateStdinEncoding: 'cp936',
      error: null,
    });
    expect(probe.parseArgs(['--bogus']).error).toContain('unknown argument --bogus');
    expect(probe.parseArgs(['--shell=']).error).toBe('--shell needs a value');
    expect(probe.parseArgs(['--emulate-stdin-encoding=cp936; rm -rf /']).error)
      .toBe('--emulate-stdin-encoding needs a Python codec name');
  });

  test('a missing shell is NOT-RUN with exit 2, never a silent pass', () => {
    const result = runProbe(['--shell=spec-first-probe-missing-shell']);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain('PROBE RESULT: NOT-RUN (spec-first-probe-missing-shell not available)');
    expect(result.stdout).toContain('[FACT] spec-first-probe-missing-shell shell: not available');
    expect(result.stdout).toContain('::warning title=skill-scripts-shell-probe not run::spec-first-probe-missing-shell shell: not available (');
    expect(probeLines(result.stdout).some((line) => line.verdict === 'PASS')).toBe(false);
  });

  test.each(['/etc/hosts', '/usr/bin'])('a path that is not a runnable shell (%s) is NOT-RUN, not a FAIL', (shell) => {
    const result = runProbe([`--shell=${shell}`]);
    expect(result.status).toBe(2);
    expect(result.stdout).toContain(`PROBE RESULT: NOT-RUN (${shell} not available)`);
    expect(result.stdout).toContain(`[FACT] ${shell} shell: not available (`);
    expect(result.stdout).not.toContain('[FAIL]');
  });

  test('bad arguments exit 2 with usage and without probing anything', () => {
    for (const args of [['--bogus'], ['--shell=']]) {
      const result = runProbe(args);
      expect(result.status).toBe(2);
      expect(result.stderr).toContain('Usage: node scripts/probe-skill-scripts-shell.cjs');
      expect(result.stdout).not.toContain('PROBE RESULT:');
    }
  });

  test('encoding variables are scrubbed whatever their case; a PYTHONIOENCODING passed in for the emulation goes back', () => {
    const base = { PATH: '/bin', HOME: '/h', PYTHONIOENCODING: 'latin-1', pythonutf8: '1', PyThOnUtf8: '0', PYTHONLEGACYWINDOWSSTDIO: '1' };
    expect(probe.scrubbedEnv({}, base)).toEqual({ PATH: '/bin', HOME: '/h' });
    expect(probe.scrubbedEnv({ PYTHONIOENCODING: 'cp1252' }, base)).toEqual({ PATH: '/bin', HOME: '/h', PYTHONIOENCODING: 'cp1252' });
  });

  test('marked rows survive junk in front of the first PROBE| line, the way the JSON reader tolerates prompt lines', () => {
    const stdout = '\u001b[?1h\u001b=\u001b[?2004hPROBE|resolved|python 3\r\nPROBE|shell|7.6.2|/usr/bin/pwsh|\r\n';
    expect(probe.parseMarkedLines(`${stdout}noise\r\n`)).toEqual([
      ['resolved', 'python 3'],
      ['shell', '7.6.2', '/usr/bin/pwsh', ''],
    ]);
    // 没有 PROBE| 标记的行正常情况下不出现；出现时留下来，只有 Windows 上才有的输出才有迹可查。
    expect(probe.unmarkedLines(stdout)).toEqual([]);
    expect(probe.unmarkedLines(`noise\n${stdout}`)).toEqual(['noise']);
  });

  test('an abort in a later shell does not hide the FAIL an earlier shell already recorded', () => {
    const platform = Object.getOwnPropertyDescriptor(process, 'platform');
    Object.defineProperty(process, 'platform', { value: 'win32' });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const stepSummary = process.env.GITHUB_STEP_SUMMARY;
    delete process.env.GITHUB_STEP_SUMMARY;
    let main;
    try {
      jest.isolateModules(() => {
        jest.doMock('node:child_process', () => ({
          ...jest.requireActual('node:child_process'),
          // pwsh 这一路停在 python-resolution 的 FAIL 上，stdout 开头还夹带一行终端转义序列；powershell 这一路启动即抛错。
          spawnSync: (file) => {
            if (file === 'powershell') throw Object.assign(new Error('spawnSync powershell EAGAIN'), { code: 'EAGAIN' });
            return { status: 0, stderr: '', stdout: '\u001b[?1h\u001b=\nPROBE|skipped|python3|exit 1\nPROBE|shell|7.6.2|/usr/bin/pwsh|not found\nPROBE|unresolved|\n' };
          },
        }));
        main = require(path.join(repoRoot, probeRelativePath)).main;
      });
      expect(main([])).toBe(1);
      const text = log.mock.calls.map((call) => call.join(' ')).join('\n');
      const lines = probeLines(text);
      expect(text).toContain('PROBE RESULT: FAIL (powershell aborted)');
      expect(verdictsByCheck(lines)).toEqual({
        'python-resolution': 'FAIL',
        'scope-snapshot': 'SKIP',
        'scope-verify': 'SKIP',
        'claims-stdin': 'SKIP',
      });
      expect(lines.find((line) => line.check === 'intro-stdout'))
        .toEqual({ verdict: 'FACT', shell: 'pwsh', check: 'intro-stdout', detail: '1 line(s) without a PROBE| marker: "\\u001b[?1h\\u001b="' });
      expect(lines.find((line) => line.check === 'probe')).toEqual({
        verdict: 'FACT', shell: 'powershell', check: 'probe', detail: 'aborted: spawnSync powershell EAGAIN',
      });
      expect(text).toContain('::warning title=skill-scripts-shell-probe::pwsh python-resolution: ');
      expect(text).toContain('::warning title=skill-scripts-shell-probe not run::powershell probe: aborted: spawnSync powershell EAGAIN');
    } finally {
      jest.dontMock('node:child_process');
      log.mockRestore();
      Object.defineProperty(process, 'platform', platform);
      if (stepSummary !== undefined) process.env.GITHUB_STEP_SUMMARY = stepSummary;
    }
  });

  // 第一步启动超时说明 shell 起来了却没跑完（多半是某个 Python 候选卡住），是 FAIL；进程没能启动则这个 shell 没有结论。
  // 只把 ENOENT 当「不可用」时，EACCES 这类启动失败会被记成探针自己的 FAIL。
  test('a first launch that times out is a FAIL; a first launch that cannot start leaves that shell without a verdict', () => {
    const platform = Object.getOwnPropertyDescriptor(process, 'platform');
    Object.defineProperty(process, 'platform', { value: 'win32' });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const stepSummary = process.env.GITHUB_STEP_SUMMARY;
    delete process.env.GITHUB_STEP_SUMMARY;
    let main;
    try {
      jest.isolateModules(() => {
        jest.doMock('node:child_process', () => ({
          ...jest.requireActual('node:child_process'),
          spawnSync: (file) => ({ status: null, stdout: '', stderr: '', error: Object.assign(new Error(`spawnSync ${file} ${file === 'pwsh' ? 'ETIMEDOUT' : 'EACCES'}`), { code: file === 'pwsh' ? 'ETIMEDOUT' : 'EACCES' }) }),
        }));
        main = require(path.join(repoRoot, probeRelativePath)).main;
      });
      expect(main([])).toBe(1);
      const text = log.mock.calls.map((call) => call.join(' ')).join('\n');
      const lines = probeLines(text);
      expect(text).toContain('[FAIL] pwsh python-resolution: python gate did not finish: spawnSync pwsh ETIMEDOUT');
      expect(text).toContain('PROBE RESULT: FAIL (powershell not available)');
      expect(verdictsByCheck(lines)).toEqual({
        'python-resolution': 'FAIL',
        'scope-snapshot': 'SKIP',
        'scope-verify': 'SKIP',
        'claims-stdin': 'SKIP',
      });
      expect(text).toContain('::warning title=skill-scripts-shell-probe::pwsh python-resolution: python gate did not finish: ');
      expect(text).toContain('::warning title=skill-scripts-shell-probe not run::powershell shell: not available (spawnSync powershell EACCES)');
    } finally {
      jest.dontMock('node:child_process');
      log.mockRestore();
      Object.defineProperty(process, 'platform', platform);
      if (stepSummary !== undefined) process.env.GITHUB_STEP_SUMMARY = stepSummary;
    }
  });

  // 同一个 shell 里已经记下 FAIL 之后探针自己抛错：抛错前的结论必须留下，不能只剩一句 aborted。
  test('an abort inside a shell keeps the verdicts that shell had already recorded', () => {
    const sabotaged = copySabotagedProbe(null, {
      mutateProbe: (source) => source.replace(
        "      record('SKIP', 'scope-verify', 'scope-snapshot failed, so there is no snapshot to verify');\n",
        "      record('SKIP', 'scope-verify', 'scope-snapshot failed, so there is no snapshot to verify');\n      throw new Error('sabotaged: disk full');\n",
      ),
    });
    const realSpawnSync = jest.requireActual('node:child_process').spawnSync;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const stepSummary = process.env.GITHUB_STEP_SUMMARY;
    delete process.env.GITHUB_STEP_SUMMARY;
    let main;
    try {
      jest.isolateModules(() => {
        jest.doMock('node:child_process', () => ({
          ...jest.requireActual('node:child_process'),
          // shell 的第一步照常给出解析结果；scope 那一步给出一份没写完的快照。
          spawnSync: (file, args, options) => {
            if (file !== 'pwsh') return realSpawnSync(file, args, options);
            return options && options.cwd
              ? { status: 0, stdout: '{"status":"unknown","reason":"sabotaged"}\n', stderr: '' }
              : { status: 0, stderr: '', stdout: 'PROBE|resolved|python3\nPROBE|shell|7.6.2|/usr/bin/pwsh|not found\nPROBE|facts|3.12.13 UTF-8 0 utf-8\n' };
          },
        }));
        main = require(sabotaged).main;
      });
      expect(main([])).toBe(1);
      const text = log.mock.calls.map((call) => call.join(' ')).join('\n');
      const lines = probeLines(text);
      expect(text).toContain('[FAIL] pwsh scope-snapshot: status=unknown reason=sabotaged; ');
      expect(text).toContain('[SKIP] pwsh scope-verify: scope-snapshot failed, so there is no snapshot to verify');
      expect(text).toContain('[FACT] pwsh probe: aborted: sabotaged: disk full');
      expect(text).toContain('PROBE RESULT: FAIL (pwsh aborted)');
      expect(verdictsByCheck(lines)).toEqual({
        'python-resolution': 'PASS',
        'scope-snapshot': 'FAIL',
        'scope-verify': 'SKIP',
      });
      expect(text).toContain('::warning title=skill-scripts-shell-probe::pwsh scope-snapshot: ');
      expect(text).toContain('::warning title=skill-scripts-shell-probe not run::pwsh probe: aborted: sabotaged: disk full');
    } finally {
      jest.dontMock('node:child_process');
      log.mockRestore();
      if (stepSummary !== undefined) process.env.GITHUB_STEP_SUMMARY = stepSummary;
    }
  });

  nativeRun('clean environment: all four checks pass and preset encoding variables are removed', () => {
    const result = runProbe([], { PYTHONIOENCODING: 'latin-1', PYTHONUTF8: '1', PYTHONLEGACYWINDOWSSTDIO: '1' });
    const lines = probeLines(result.stdout);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('PROBE RESULT: PASS');
    expect(lines.find((line) => line.check === 'python-encoding-env').detail)
      .toBe('removed PYTHONIOENCODING=latin-1 PYTHONUTF8=1 PYTHONLEGACYWINDOWSSTDIO=1');
    // 带着 PYTHONUTF8=1 得到的绿色不代表用户机器上的结果，还会让没固定编码的脚本被误判成 shell 限制。
    for (const line of lines.filter((item) => item.check === 'python-resolution')) {
      expect(line.detail).toMatch(/\(version [\d.]+, preferred encoding [^,]+, utf8_mode 0, stdin /);
    }
    expect(verdictsByCheck(lines)).toEqual({
      'python-resolution': 'PASS',
      'scope-snapshot': 'PASS',
      'scope-verify': 'PASS',
      'claims-stdin': 'PASS',
    });
    expect(result.stdout).not.toContain('::warning');
  }, PROBE_TIMEOUT_MS);

  // 强制 Python 按系统代码页解码 stdin。脚本自己把解码固定成 UTF-8 之前，这两档分别是 script-failed 与悄悄变化的哈希。
  // 事实行写的是 Python 实际采用的解码（latin-1 的规范名是 iso8859-1），作为模拟确实生效的证据。
  nativeRun.each([['cp1252', 'cp1252'], ['latin-1', 'iso8859-1']])('stdin forced to %s still matches the UTF-8 oracle', (codec, pythonName) => {
    const result = runProbe([`--emulate-stdin-encoding=${codec}`]);
    const lines = probeLines(result.stdout);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('PROBE RESULT: PASS');
    expect(result.stdout).toContain(`emulation: PYTHONIOENCODING=${codec} on both claims-stdin launches (Python decodes stdin as ${pythonName}/strict); not a real Windows result`);
    expect(verdictsByCheck(lines)).toEqual({
      'python-resolution': 'PASS',
      'scope-snapshot': 'PASS',
      'scope-verify': 'PASS',
      'claims-stdin': 'PASS',
    });
    expect(result.stdout).not.toContain('::warning');
  }, PROBE_TIMEOUT_MS);

  // 模拟必须真的生效，否则没固定解码的脚本也能通过：解出来仍是 UTF-8 的名字与默认相同，等于没模拟。
  nativeRun.each(['utf-8', 'UTF_8', 'u8'])('--emulate-stdin-encoding=%s emulates nothing and is refused before probing', (codec) => {
    const result = runSabotaged(copySabotagedProbe(null, { mutateMechanics: removeUtf8Pin }), [`--emulate-stdin-encoding=${codec}`]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('the same as the default, so nothing is emulated');
    expect(result.stderr).toContain('Usage: node scripts/probe-skill-scripts-shell.cjs');
    expect(result.stdout).not.toContain('PROBE RESULT:');
  });

  // 编码名让 Python 一启动就失败，或者把脚本自己的输出改写得面目全非（unicode-escape 连换行都转义）：这是调用参数
  // 的问题，不能记成脚本的 FAIL。
  nativeRun.each([
    ['bogus', 'Python cannot decode stdin as bogus'],
    ['unicode-escape', 'does not carry plain text through Python unchanged'],
  ])('--emulate-stdin-encoding=%s is a usage error, not a verdict about the script', (codec, message) => {
    const result = runProbe([`--emulate-stdin-encoding=${codec}`]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain(message);
    expect(result.stderr).toContain('Usage: node scripts/probe-skill-scripts-shell.cjs');
    expect(result.stdout).not.toContain('PROBE RESULT:');
  });

  // 脚本一旦又依赖系统代码页，探针仍然抓得到，而且不会把它误判成 shell 限制：对照启动只换管道编码，救不回解码错误。
  nativeRun('a findings-mechanics.py that lets the system codec decode stdin fails claims-stdin and is not excused as a shell limitation', () => {
    const result = runSabotaged(copySabotagedProbe(null, { mutateMechanics: removeUtf8Pin }), ['--emulate-stdin-encoding=latin-1']);
    const lines = probeLines(result.stdout);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('PROBE RESULT: FAIL');
    expect(verdictsByCheck(lines)).toEqual({
      'python-resolution': 'PASS',
      'scope-snapshot': 'PASS',
      'scope-verify': 'PASS',
      'claims-stdin': 'FAIL',
    });
    expect(claimsLine(lines, 'FAIL').detail)
      .toMatch(/^hash-mismatch: claim_sha256=[0-9a-f]{12} but the UTF-8 oracle gave [0-9a-f]{12}; the launch with \$OutputEncoding=UTF-8 gave [0-9a-f]{12}, so a UTF-8 pipe does not explain it$/);
    expect(claimsLine(lines, 'FACT').detail).toBe('control launch with $OutputEncoding=UTF-8: hash-mismatch against the oracle');
    expect(result.stdout).toContain('::warning title=skill-scripts-shell-probe::pwsh claims-stdin: ');
    expect(result.stdout).not.toContain('shell limitation');
  }, PROBE_TIMEOUT_MS);

  // 基准哈希算不出来是探针自己的问题：不能报成脚本的 FAIL，也不能被其余三项的 PASS 盖成通过，结论行里要说明是哪一项
  // 没有结论。
  nativeRun.each([
    ['returns ENOENT', (file) => ({ status: null, stdout: '', stderr: '', error: Object.assign(new Error(`spawnSync ${file} ENOENT`), { code: 'ENOENT' }) })],
    ['throws EINVAL', (file) => { throw Object.assign(new Error(`spawnSync ${file} EINVAL`), { code: 'EINVAL' }); }],
  ])('a UTF-8 oracle that cannot be produced (%s) leaves claims-stdin SKIP and the verdict NOT-RUN', (_label, failWith) => {
    const realSpawnSync = jest.requireActual('node:child_process').spawnSync;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const stepSummary = process.env.GITHUB_STEP_SUMMARY;
    delete process.env.GITHUB_STEP_SUMMARY;
    let main;
    try {
      jest.isolateModules(() => {
        jest.doMock('node:child_process', () => ({
          ...jest.requireActual('node:child_process'),
          // 只拦 shell 之外的那一次基准调用并让它失败；其余调用原样放行。
          spawnSync: (file, args, options) => (options && Buffer.isBuffer(options.input)
            ? failWith(file)
            : realSpawnSync(file, args, options)),
        }));
        main = require(path.join(repoRoot, probeRelativePath)).main;
      });
      expect(main([])).toBe(2);
      const text = log.mock.calls.map((call) => call.join(' ')).join('\n');
      const lines = probeLines(text);
      expect(text).toContain('PROBE RESULT: NOT-RUN (pwsh claims-stdin not concluded)');
      expect(verdictsByCheck(lines)).toEqual({
        'python-resolution': 'PASS',
        'scope-snapshot': 'PASS',
        'scope-verify': 'PASS',
        'claims-stdin': 'SKIP',
      });
      expect(lines.find((line) => line.check === 'claims-stdin').detail)
        .toMatch(/^probe error: UTF-8 oracle could not be produced outside the shell: did not run: /);
      expect(lines.find((line) => line.check === 'probe')).toMatchObject({ verdict: 'FACT', shell: 'pwsh', check: 'probe' });
      expect(lines.find((line) => line.check === 'probe').detail)
        .toMatch(/^claims-stdin not concluded: the UTF-8 oracle could not be produced outside the shell \(did not run: /);
      expect(text).toContain('::warning title=skill-scripts-shell-probe not run::pwsh probe: claims-stdin not concluded: ');
      expect(text).not.toContain('::warning title=skill-scripts-shell-probe::');
    } finally {
      jest.dontMock('node:child_process');
      log.mockRestore();
      if (stepSummary !== undefined) process.env.GITHUB_STEP_SUMMARY = stepSummary;
    }
  }, PROBE_TIMEOUT_MS);

  // 基准那一次启动超时：解释器起来了却没跑完，脚本在 shell 之外也卡住，是真实结论，不能记成「没跑成」。
  nativeRun('a UTF-8 oracle launch that times out is a FAIL, not an inconclusive SKIP', () => {
    const realSpawnSync = jest.requireActual('node:child_process').spawnSync;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const stepSummary = process.env.GITHUB_STEP_SUMMARY;
    delete process.env.GITHUB_STEP_SUMMARY;
    let main;
    try {
      jest.isolateModules(() => {
        jest.doMock('node:child_process', () => ({
          ...jest.requireActual('node:child_process'),
          spawnSync: (file, args, options) => (options && Buffer.isBuffer(options.input)
            ? { status: null, stdout: '', stderr: '', error: Object.assign(new Error(`spawnSync ${file} ETIMEDOUT`), { code: 'ETIMEDOUT' }) }
            : realSpawnSync(file, args, options)),
        }));
        main = require(path.join(repoRoot, probeRelativePath)).main;
      });
      expect(main([])).toBe(1);
      const text = log.mock.calls.map((call) => call.join(' ')).join('\n');
      const lines = probeLines(text);
      expect(text).toContain('PROBE RESULT: FAIL');
      expect(verdictsByCheck(lines)).toEqual({
        'python-resolution': 'PASS',
        'scope-snapshot': 'PASS',
        'scope-verify': 'PASS',
        'claims-stdin': 'FAIL',
      });
      expect(lines.find((line) => line.check === 'claims-stdin').detail)
        .toMatch(/^launch-failed outside any shell: did not run: spawnSync \S+ ETIMEDOUT$/);
      expect(text).toContain('::warning title=skill-scripts-shell-probe::pwsh claims-stdin: launch-failed outside any shell: ');
    } finally {
      jest.dontMock('node:child_process');
      log.mockRestore();
      if (stepSummary !== undefined) process.env.GITHUB_STEP_SUMMARY = stepSummary;
    }
  }, PROBE_TIMEOUT_MS);

  // 脚本退出 0，给出的 claim_sha256 却不是 64 位十六进制（数值）。拿它比较哈希没有意义，更不能让探针在比较时抛错：
  // 那样同一个 shell 里前面已经得出的 FAIL 会跟着消失。
  nativeRun('a malformed claim_sha256 is a FAIL and keeps the FAIL an earlier check already recorded', () => {
    const sabotaged = copySabotagedProbe((source) => source.replace('path = os.fsdecode(name)', 'path = name.decode("ascii", "replace")'));
    const realSpawnSync = jest.requireActual('node:child_process').spawnSync;
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const stepSummary = process.env.GITHUB_STEP_SUMMARY;
    delete process.env.GITHUB_STEP_SUMMARY;
    let main;
    try {
      jest.isolateModules(() => {
        jest.doMock('node:child_process', () => ({
          ...jest.requireActual('node:child_process'),
          // 基准调用与两次 claims 启动都给出数值型哈希，相当于脚本自己算出了这样的输出；其余调用原样放行。
          spawnSync: (file, args, options) => {
            const command = args && args[0] === '-NoProfile' ? Buffer.from(args[args.indexOf('-EncodedCommand') + 1], 'base64').toString('utf16le') : '';
            return options && Buffer.isBuffer(options.input) || command.includes('--claims')
              ? { status: 0, stdout: '[{"claim_sha256": 42}]\n', stderr: '' }
              : realSpawnSync(file, args, options);
          },
        }));
        main = require(sabotaged).main;
      });
      expect(main([])).toBe(1);
      const text = log.mock.calls.map((call) => call.join(' ')).join('\n');
      const lines = probeLines(text);
      expect(text).toContain('PROBE RESULT: FAIL');
      expect(verdictsByCheck(lines)).toEqual({
        'python-resolution': 'PASS',
        'scope-snapshot': 'FAIL',
        'scope-verify': 'SKIP',
        'claims-stdin': 'FAIL',
      });
      expect(lines.find((line) => line.check === 'claims-stdin').detail)
        .toBe('script-failed outside any shell: exit 0 but stdout has no well-formed claim_sha256: [{"claim_sha256": 42}]');
    } finally {
      jest.dontMock('node:child_process');
      log.mockRestore();
      if (stepSummary !== undefined) process.env.GITHUB_STEP_SUMMARY = stepSummary;
    }
  }, PROBE_TIMEOUT_MS);

  nativeRun.each([
    [
      'never reports a mutation',
      (source) => source.replace('"mutation_detected": mutation_detected,', '"mutation_detected": False,'),
      { 'scope-snapshot': 'PASS', 'scope-verify': 'FAIL', 'claims-stdin': 'PASS' },
      'scope-verify',
      'after editing app.py',
    ],
    [
      'mangles a non-ASCII path',
      (source) => source.replace('path = os.fsdecode(name)', 'path = name.decode("ascii", "replace")'),
      { 'scope-snapshot': 'FAIL', 'scope-verify': 'SKIP', 'claims-stdin': 'PASS' },
      'scope-snapshot',
      'status=unknown',
    ],
  ])('a sabotaged review-scope.py that %s turns the right checks red', (_label, mutate, expected, check, detail) => {
    const sabotaged = copySabotagedProbe(mutate);
    const result = spawnSync(process.execPath, [sabotaged], {
      cwd: repoRoot,
      env: probeEnv(),
      encoding: 'utf8',
      timeout: PROBE_TIMEOUT_MS,
    });
    const lines = probeLines(result.stdout);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('PROBE RESULT: FAIL');
    expect(verdictsByCheck(lines)).toEqual({ 'python-resolution': 'PASS', ...expected });
    expect(lines.find((line) => line.check === check).detail).toContain(detail);
  }, PROBE_TIMEOUT_MS);

  describe('claims-stdin 的成因判定', () => {
    const ORACLE = 'a'.repeat(64);
    const hash = (character) => character.repeat(64);
    const matched = (value) => ({ ok: true, hash: value });
    const failed = { ok: false, detail: 'exit 2: boom' };
    const mismatch = (direct) => `hash-mismatch: claim_sha256=${direct.slice(0, 12)} but the UTF-8 oracle gave ${ORACLE.slice(0, 12)}`;

    test('默认启动对上基准就是 PASS，不跑对照', () => {
      const runControl = jest.fn();
      expect(probe.claimsOutcome(matched(ORACLE), ORACLE, runControl)).toEqual({
        verdict: 'PASS',
        detail: `claim_sha256=${ORACLE.slice(0, 12)} matches the UTF-8 oracle`,
        control: null,
        fact: null,
      });
      expect(runControl).not.toHaveBeenCalled();
    });

    test('默认启动对不上，只改管道编码的对照对上了：丢数据的是 shell 的默认管道编码，记为 SHELL-LIMIT', () => {
      expect(probe.claimsOutcome(matched(hash('b')), ORACLE, () => matched(ORACLE))).toEqual({
        verdict: 'SHELL-LIMIT',
        detail: `${mismatch(hash('b'))}; the same launch with $OutputEncoding=UTF-8 matches the oracle, so this shell's default pipe encoding loses the payload before Python reads it`,
        control: matched(ORACLE),
        fact: 'control launch with $OutputEncoding=UTF-8: same hash as the oracle',
      });
    });

    test.each([
      [
        '对照也对不上',
        matched(hash('c')),
        `; the launch with $OutputEncoding=UTF-8 gave ${hash('c').slice(0, 12)}, so a UTF-8 pipe does not explain it`,
        'control launch with $OutputEncoding=UTF-8: hash-mismatch against the oracle',
      ],
      [
        '对照启动失败',
        failed,
        '; the launch with $OutputEncoding=UTF-8 failed: exit 2: boom',
        'control launch with $OutputEncoding=UTF-8: script-failed: exit 2: boom',
      ],
      [
        '对照启动根本没跑起来',
        { ok: false, spawnError: true, detail: 'did not run: spawnSync pwsh ENOENT' },
        '; the launch with $OutputEncoding=UTF-8 failed: did not run: spawnSync pwsh ENOENT',
        'control launch with $OutputEncoding=UTF-8: launch-failed: did not run: spawnSync pwsh ENOENT',
      ],
    ])('默认启动对不上、%s：仍然算 FAIL', (_label, control, suffix, fact) => {
      expect(probe.claimsOutcome(matched(hash('b')), ORACLE, () => control))
        .toEqual({ verdict: 'FAIL', detail: `${mismatch(hash('b'))}${suffix}`, control, fact });
    });

    // 脚本自己失败叫 script-failed；shell 进程没起来或超时叫 launch-failed——同样算 FAIL（脚本卡住是真实结论），但不赖在脚本头上。
    test.each([
      ['输出失败的 JSON', failed, 'script-failed'],
      ['根本没有跑起来', { ok: false, spawnError: true, detail: 'did not run: spawnSync pwsh ENOENT' }, 'launch-failed'],
    ])('脚本在默认启动下自己失败（%s）：不跑对照，直接 FAIL', (_label, direct, label) => {
      const runControl = jest.fn();
      expect(probe.claimsOutcome(direct, ORACLE, runControl)).toEqual({
        verdict: 'FAIL',
        detail: `${label}: ${direct.detail}`,
        control: null,
        fact: null,
      });
      expect(runControl).not.toHaveBeenCalled();
    });
  });

  describe('shell 限制的呈现', () => {
    const limit = {
      verdict: 'SHELL-LIMIT', shell: 'powershell', check: 'claims-stdin', detail: 'hash-mismatch: a|b',
    };

    // 探针往 stdout 打印结论；这里把打印收进字符串，免得测试输出被刷屏。
    function reportText(run) {
      const log = jest.spyOn(console, 'log').mockImplementation(() => {});
      try {
        const exitCode = run();
        return { exitCode, text: log.mock.calls.map((call) => call.join(' ')).join('\n') };
      } finally {
        log.mockRestore();
      }
    }

    test('有 shell 限制时结论是 PASS (1 shell limitation)、退出码 0，并带独立标题的 warning', () => {
      const lines = [{ verdict: 'PASS', shell: 'pwsh', check: 'claims-stdin', detail: 'x' }, { ...limit }];
      expect(probe.verdictOf(lines)).toBe('PASS');
      const { exitCode, text } = reportText(() => probe.report('PASS', lines));
      expect(exitCode).toBe(0);
      expect(text).toContain('[SHELL-LIMIT] powershell claims-stdin: hash-mismatch: a|b');
      expect(text).toContain('PROBE RESULT: PASS (1 shell limitation)');
      expect(text).toContain('::warning title=skill-scripts-shell-probe shell limitation::powershell claims-stdin: ');
      expect(text).not.toContain('::warning title=skill-scripts-shell-probe::');
    });

    test('shell 限制与 FAIL 并存时结论是 FAIL、退出码 1，两者各打各的 warning', () => {
      const lines = [{ ...limit }, { verdict: 'FAIL', shell: 'pwsh', check: 'scope-verify', detail: 'boom' }];
      expect(probe.verdictOf(lines)).toBe('FAIL');
      const { exitCode, text } = reportText(() => probe.report('FAIL', lines));
      expect(exitCode).toBe(1);
      expect(text).toContain('PROBE RESULT: FAIL (1 shell limitation)');
      expect(text).toContain('::warning title=skill-scripts-shell-probe shell limitation::powershell claims-stdin: ');
      expect(text).toContain('::warning title=skill-scripts-shell-probe::pwsh scope-verify: ');
    });

    test('step summary 的标题带限制数量，表格列结论行与 shell / probe 事实行，并转义竖线', () => {
      const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-shell-probe-summary-'));
      scratchRoots.push(scratch);
      const stepSummary = path.join(scratch, 'summary.md');
      const previous = process.env.GITHUB_STEP_SUMMARY;
      process.env.GITHUB_STEP_SUMMARY = stepSummary;
      let reported;
      try {
        reported = reportText(() => probe.report('PASS', [
          limit,
          { ...limit, shell: 'pwsh-preview', detail: 'second' },
          { verdict: 'FACT', shell: null, check: 'python-encoding-env', detail: 'none preset' },
          { verdict: 'FACT', shell: 'powershell', check: 'shell', detail: 'not available (spawnSync powershell ENOENT)' },
        ]));
      } finally {
        if (previous === undefined) delete process.env.GITHUB_STEP_SUMMARY;
        else process.env.GITHUB_STEP_SUMMARY = previous;
      }
      expect(reported.exitCode).toBe(0);
      const summary = fs.readFileSync(stepSummary, 'utf8');
      expect(summary).toContain('### Skill scripts in native PowerShell: PASS (2 shell limitations; powershell not available)');
      expect(summary).toContain('| powershell | claims-stdin | SHELL-LIMIT | hash-mismatch: a\\|b |');
      expect(summary).toContain('| powershell | shell | FACT | not available (spawnSync powershell ENOENT) |');
      expect(summary).not.toContain('python-encoding-env');
    });

    // 没跑起来的 shell 如果只留在日志里，摘要上就只剩另一个 shell 的 PASS，看上去像全部跑过。
    test('a shell that could not be launched is named in the result line and annotated instead of disappearing', () => {
      const missing = { verdict: 'FACT', shell: 'powershell', check: 'shell', detail: 'not available (spawnSync powershell ENOENT)' };
      const lines = [{ verdict: 'PASS', shell: 'pwsh', check: 'claims-stdin', detail: 'x' }, missing];
      expect(probe.verdictOf(lines)).toBe('PASS');
      const { exitCode, text } = reportText(() => probe.report('PASS', lines));
      expect(exitCode).toBe(0);
      expect(text).toContain('PROBE RESULT: PASS (powershell not available)');
      expect(text).toContain('::warning title=skill-scripts-shell-probe not run::powershell shell: not available (spawnSync powershell ENOENT)');
      expect(text).not.toContain('::warning title=skill-scripts-shell-probe::');
    });

    // ::warning 是 GitHub 的 workflow command：% 、回车、换行在里面都有含义；详情截到 400 字符。
    test('annotations escape the characters workflow commands reserve and stop at 400 characters', () => {
      const { text } = reportText(() => probe.report('FAIL', [
        { verdict: 'FAIL', shell: 'pwsh', check: 'scope-verify', detail: 'a%\rb\nc' },
        { verdict: 'FAIL', shell: 'pwsh', check: 'scope-snapshot', detail: `x${'y'.repeat(450)}` },
      ]));
      const annotations = text.split('\n').filter((line) => line.startsWith('::warning '));
      expect(annotations).toEqual([
        '::warning title=skill-scripts-shell-probe::pwsh scope-verify: a%25%0Db%0Ac',
        `::warning title=skill-scripts-shell-probe::pwsh scope-snapshot: x${'y'.repeat(399)}`,
      ]);
    });
  });

  nativeRun('a shell whose default pipe is ASCII is cleared by the UTF-8 control launch and reported as a shell limitation', () => {
    const sabotaged = copySabotagedProbe(null, { mutateProbe: asciiPipeByDefault });
    const result = runSabotaged(sabotaged);
    const lines = probeLines(result.stdout);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('PROBE RESULT: PASS (1 shell limitation)');
    expect(verdictsByCheck(lines)).toEqual({
      'python-resolution': 'PASS',
      'scope-snapshot': 'PASS',
      'scope-verify': 'PASS',
      'claims-stdin': 'SHELL-LIMIT',
    });
    expect(claimsLine(lines, 'SHELL-LIMIT').detail)
      .toMatch(/^hash-mismatch: claim_sha256=[0-9a-f]{12} but the UTF-8 oracle gave [0-9a-f]{12}; the same launch with \$OutputEncoding=UTF-8 matches the oracle, so this shell's default pipe encoding loses the payload before Python reads it$/);
    expect(claimsLine(lines, 'FACT').detail).toBe('control launch with $OutputEncoding=UTF-8: same hash as the oracle');
    expect(result.stdout).toContain('::warning title=skill-scripts-shell-probe shell limitation::pwsh claims-stdin: ');
    expect(result.stdout).not.toContain('::warning title=skill-scripts-shell-probe::');
  }, PROBE_TIMEOUT_MS);

  // 评审里的反例：ASCII 管道下脚本自己回归（又依赖系统代码页）。默认启动的失败形态与上一条一字不差，
  // 但对照启动同样对不上基准——探针自己的事实行就写着对不上——所以必须判 FAIL。
  nativeRun('a regressed script behind an ASCII pipe fails the UTF-8 control launch too, so it stays a real FAIL', () => {
    const result = runSabotaged(
      copySabotagedProbe(null, { mutateMechanics: removeUtf8Pin, mutateProbe: asciiPipeByDefault }),
      ['--emulate-stdin-encoding=latin-1'],
    );
    const lines = probeLines(result.stdout);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('PROBE RESULT: FAIL');
    expect(verdictsByCheck(lines)).toEqual({
      'python-resolution': 'PASS',
      'scope-snapshot': 'PASS',
      'scope-verify': 'PASS',
      'claims-stdin': 'FAIL',
    });
    expect(claimsLine(lines, 'FAIL').detail)
      .toMatch(/^hash-mismatch: claim_sha256=[0-9a-f]{12} but the UTF-8 oracle gave [0-9a-f]{12}; the launch with \$OutputEncoding=UTF-8 gave [0-9a-f]{12}, so a UTF-8 pipe does not explain it$/);
    expect(claimsLine(lines, 'FACT').detail).toBe('control launch with $OutputEncoding=UTF-8: hash-mismatch against the oracle');
    expect(result.stdout).toContain('::warning title=skill-scripts-shell-probe::pwsh claims-stdin: ');
    expect(result.stdout).not.toContain('shell limitation');
  }, PROBE_TIMEOUT_MS);

  // 模拟模式同时作用于两次启动，只差的那一个变量仍然是 $OutputEncoding：脚本正确时结论与不模拟时相同。
  nativeRun('emulation does not change the verdict for a correct script behind an ASCII pipe', () => {
    const result = runSabotaged(copySabotagedProbe(null, { mutateProbe: asciiPipeByDefault }), ['--emulate-stdin-encoding=cp1252']);
    const lines = probeLines(result.stdout);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('PROBE RESULT: PASS (1 shell limitation)');
    expect(result.stdout).toContain('emulation: PYTHONIOENCODING=cp1252 on both claims-stdin launches (Python decodes stdin as cp1252/strict); not a real Windows result');
    expect(verdictsByCheck(lines)).toEqual({
      'python-resolution': 'PASS',
      'scope-snapshot': 'PASS',
      'scope-verify': 'PASS',
      'claims-stdin': 'SHELL-LIMIT',
    });
    expect(claimsLine(lines, 'FACT').detail).toBe('control launch with $OutputEncoding=UTF-8: same hash as the oracle');
    expect(result.stdout).not.toContain('::warning title=skill-scripts-shell-probe::');
  }, PROBE_TIMEOUT_MS);
});

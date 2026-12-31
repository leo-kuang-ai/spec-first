#!/usr/bin/env node
'use strict';

// 技能脚本原生 shell 探针：只收集证据，不是门禁。
//
// 技能文档里的脚本入口是 `bash run-python.sh <script>.py`。这里问的是：去掉 bash 这一层，直接在
// Windows 原生 PowerShell 里用 Python 跑同一批脚本，结果是否仍然正确。以 spec-code-review 的
// review-scope.py 与 findings-mechanics.py 为代表，路径覆盖空格与中文。
//
// 退出码：0 = 脚本没有失败（shell 自身的限制、没能启动的 shell 单独列出，不计入）；1 = 有 FAIL；2 = 没跑成且没有
// FAIL（找不到 shell、探针自身出错，或某项检查因探针原因没得出结论）。中途出错也不会盖掉前面已经得出的 FAIL。
//
// shell 限制不是预先登记的名单，而是这一次运行里的对照结果：claims-stdin 默认启动对不上 UTF-8 基准时，
// 同一条命令只把管道换成 UTF-8 再跑一次，对上了才记为 SHELL-LIMIT——丢数据的是 shell 的默认管道编码。
// 对照仍然对不上，一律算 FAIL，哪怕失败形态与 shell 限制一字不差。
//
// 基准由同一个脚本在 shell 之外读 UTF-8 字节算出，所以 claims-stdin 检验的只是 shell 这条路有没有把数据原样
// 送到 Python，不检验脚本自己的解码对不对；后者由 spec-code-review-mechanics 的行为测试负责。
//
// 启动本身没跑起来（shell 进程没起来或超时）记 FAIL，前缀 launch-failed：可能是脚本卡住，不能当成探针没跑成而
// 略过。shell 根本没能启动（不存在、不可执行）则是这个 shell 没有结论，不算 FAIL。算基准的那一次启动若没能启动，
// 没有判据，记 SKIP，并在结论里写明 claims-stdin 没有结论；它超时同样记 FAIL——脚本在 shell 之外也卡住。
//
// --emulate-stdin-encoding 的编码名先在 shell 之外让 Python 试一次：Python 不认的、解出来仍是 UTF-8 的（与默认
// 相同，等于没有模拟）、会把纯文本改写的，都直接报错，不往下探测。
//
// 默认调用会清掉 PYTHONIOENCODING / PYTHONUTF8 / PYTHONLEGACYWINDOWSSTDIO（变量名不分大小写）：CI 镜像可能预置它们，
// 用户机器上通常没有，带着它们得到的绿色不代表用户会看到的结果。被清掉的值写进 [FACT] 行。

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '..');
const scriptsDir = path.join(repoRoot, 'skills', 'spec-code-review', 'scripts');
const SCOPE_SCRIPT = path.join(scriptsDir, 'review-scope.py');
const MECHANICS_SCRIPT = path.join(scriptsDir, 'findings-mechanics.py');
const SHELLS_BY_PLATFORM = { win32: ['pwsh', 'powershell'] };
const PYTHON_ENV_KEYS = ['PYTHONIOENCODING', 'PYTHONUTF8', 'PYTHONLEGACYWINDOWSSTDIO'];
// 候选顺序与版本门槛同 skills/*/scripts/run-python.sh，由 doctor-skill-script-runtime 测试对账。
const PYTHON_CANDIDATES = [['python3'], ['python'], ['py', '-3']];
const PYTHON_GATE = 'import sys; raise SystemExit(0 if sys.version_info >= (3, 10) else 1)';
const PYTHON_FACTS = 'import locale, sys; print(sys.version.split()[0], locale.getpreferredencoding(False), sys.flags.utf8_mode, sys.stdin.encoding)';
// 预检让 Python 把一行纯文本从 stdin 读进来、再从 stdout 写出去，结论直接按字节追加在后面，不经过 stdout 的
// 编码器：编码名一换，连 print 的换行都可能被转义，结论行就不是文本了。
const STDIN_CODEC_FACTS = [
  'import sys',
  "same = sys.stdin.read() == 'probe\\n'",
  "sys.stdout.write('probe\\n')",
  'sys.stdout.flush()',
  "sys.stdout.buffer.write(('TEXT %s %s %s\\n' % (sys.stdin.encoding, sys.stdin.errors, same)).encode('ascii'))",
].join('\n');
const CHECK_NAMES = ['python-resolution', 'scope-snapshot', 'scope-verify', 'claims-stdin'];
// claims-stdin 的对照启动：与默认启动只差这一行。旧版 PowerShell 的 $OutputEncoding 默认是 ASCII，管道里的
// 中文在 Python 读到之前就变成了 ?；换成不带 BOM 的 UTF-8 之后能否与基准一致，是判定成因的唯一依据。
const UTF8_PIPE_PRELUDE = ['$OutputEncoding = New-Object System.Text.UTF8Encoding($false)'];
const SHELL_TIMEOUT_MS = 120000;
const TRACKED_FILES = ['app.py', '文档/说明.md'];
const INCLUDED_UNTRACKED = 'notes/草稿.txt';
const USAGE = [
  'Usage: node scripts/probe-skill-scripts-shell.cjs [--shell=<name>] [--emulate-stdin-encoding=<codec>]',
  '',
  '  --shell=<name>                     只探测这一个 PowerShell 可执行文件。默认 Windows 用 pwsh 与 powershell，其余平台用 pwsh。',
  '  --emulate-stdin-encoding=<codec>   默认启动与对照启动都设 PYTHONIOENCODING=<codec>，确认脚本不靠系统代码页',
  '                                     解码 stdin。codec 须是 Python 认得、且不是 UTF-8 族的名字（如 latin-1、cp1252）。',
  '                                     不代表真实 Windows 的结论。',
  '',
  'Exit codes: 0 = 脚本没有失败（shell 限制单独列出），1 = 有 FAIL，2 = 没跑成。',
].join('\n');

// 与 tests/unit/spec-code-review-prevention.test.js 的草稿同形。标题与影响说明带中文，stdin 解码出错才会改变 claim 哈希。
const CLAIMS_PAYLOAD = `${JSON.stringify({
  mode: 'agent',
  status: 'complete',
  run_id: 'probe-claims',
  verdict: 'Ready to merge',
  reviewers: ['correctness'],
  mutation_policy: 'report-only',
  findings: [{
    '#': 1,
    file: 'price.js',
    line: 1,
    title: '金额错误',
    severity: 'P2',
    confidence: 100,
    owner: 'downstream-resolver',
    autofix_class: 'manual',
    pre_existing: false,
    requires_verification: true,
    reviewers: ['correctness'],
    why_it_matters: '零金额显示为小计，第一行',
    protected_subject: 'public-contract',
    evidence: ['price.js:1 return amount || subtotal'],
    first_evidence: 'price.js:1 return amount || subtotal',
  }],
  scope: {
    target: 'worktree',
    base: 'a',
    head_sha: 'b',
    diff_sha256: `sha256:${'a'.repeat(64)}`,
    files_changed: 1,
    changed_files: ['price.js'],
  },
  coverage: {
    validation: { dispatched: 1 },
    scenario_capability: 'full',
    reviewed_files: ['price.js'],
    required_gaps: [],
    high_risk: false,
    behavior_checks: [],
    verification_evidence: { status: 'not-produced', closeout_verdict: 'not-run', checks: [] },
  },
}, null, 2)}\n`;

function parseArgs(argv) {
  const options = { shell: null, emulateStdinEncoding: null, help: false, error: null };
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg.startsWith('--shell=')) {
      options.shell = arg.slice('--shell='.length).trim();
    } else if (arg.startsWith('--emulate-stdin-encoding=')) {
      options.emulateStdinEncoding = arg.slice('--emulate-stdin-encoding='.length).trim();
    } else {
      options.error = `unknown argument ${arg}`;
    }
  }
  if (!options.error && options.shell === '') options.error = '--shell needs a value';
  if (!options.error && options.emulateStdinEncoding !== null && !/^[A-Za-z0-9_.-]+$/.test(options.emulateStdinEncoding)) {
    options.error = '--emulate-stdin-encoding needs a Python codec name';
  }
  return options;
}

function shellCandidatesFor(platform, override) {
  if (override) return [override];
  return [...(SHELLS_BY_PLATFORM[platform] || ['pwsh'])];
}

function psQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function psCall(command, args) {
  return `& ${[...command, ...args].map(psQuote).join(' ')}`;
}

// 编码环境变量以 extra 为准：base 里的全部删掉，只把 extra 给的放回去。变量名不分大小写地比对——Windows 上
// pythonutf8 与 PYTHONUTF8 是同一个变量，只删大写的那一份等于没删。
const isEncodingEnvKey = (key) => PYTHON_ENV_KEYS.includes(key.toUpperCase());

function scrubbedEnv(extra = {}, base = process.env) {
  const kept = Object.entries(base).filter(([key]) => !isEncodingEnvKey(key));
  return { ...Object.fromEntries(kept), ...extra };
}

// 用 -EncodedCommand 传命令：路径里的空格和中文不经过 argv 引号规则，等价于在会话里输入这行命令。
function runInShell(shell, commandText, options = {}) {
  const encoded = Buffer.from(commandText, 'utf16le').toString('base64');
  return spawnSync(shell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
    cwd: options.cwd,
    env: scrubbedEnv(options.env),
    encoding: 'utf8',
    timeout: SHELL_TIMEOUT_MS,
  });
}

function tail(text) {
  return String(text || '').trim().split(/\r?\n/).filter(Boolean).slice(-3).join(' / ').slice(0, 400);
}

function describeFailure(result) {
  return result.error ? result.error.message : `exit ${result.status}: ${tail(result.stderr || result.stdout)}`;
}

// 脚本的 JSON 永远是 stdout 的最后一行；往前找是为了容忍 shell 偶尔夹带的提示行。
function lastJsonLine(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines.slice().reverse()) {
    try {
      return { ok: true, value: JSON.parse(line) };
    } catch {
      // 不是 JSON，继续看上一行。
    }
  }
  return { ok: false, value: null };
}

function buildFixture() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first probe 草稿-'));
  const repo = path.join(base, 'repo 草稿');
  const out = path.join(base, 'out 草稿');
  const cleanup = () => {
    try {
      fs.rmSync(base, { recursive: true, force: true });
    } catch {
      // Windows 上文件可能被杀毒软件短暂占用；临时目录留在系统临时目录里即可。
    }
  };
  const write = (relativePath, content) => {
    const target = path.join(repo, relativePath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  try {
    fs.mkdirSync(out);
    fs.mkdirSync(repo);
    const git = (...args) => {
      const result = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
      if (result.status !== 0) throw new Error(`git ${args[0]} failed: ${tail(result.stderr)}`);
      return result.stdout;
    };
    git('init', '--quiet');
    // 只用仓库级配置，不继承调用者的签名与钩子设置。
    for (const [key, value] of [
      ['user.name', 'spec-first probe'],
      ['user.email', 'probe@example.invalid'],
      ['commit.gpgsign', 'false'],
      ['core.autocrlf', 'false'],
    ]) {
      git('config', key, value);
    }
    fs.mkdirSync(path.join(repo, '.git', 'probe-hooks'));
    git('config', 'core.hooksPath', path.join('.git', 'probe-hooks'));
    write(TRACKED_FILES[0], 'def total(amount):\n    return amount\n');
    write(TRACKED_FILES[1], '# 说明\n\n初稿。\n');
    git('add', '--', ...TRACKED_FILES);
    git('commit', '--quiet', '--message', 'init');
    write(TRACKED_FILES[0], 'def total(amount):\n    return amount\n\n\ndef net(amount):\n    return amount\n');
    write(TRACKED_FILES[1], '# 说明\n\n修改稿。\n');
    write(INCLUDED_UNTRACKED, '草稿：未跟踪。\n');
    const payload = path.join(out, 'claims payload 草稿.json');
    fs.writeFileSync(payload, CLAIMS_PAYLOAD);
    return { repo, out, payload, snapshot: path.join(out, 'scope snapshot 草稿.json'), cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}

function introCommand() {
  const candidates = PYTHON_CANDIDATES.map((candidate) => `@(${candidate.map(psQuote).join(', ')})`).join(', ');
  return [
    `$candidates = ${candidates}`,
    'foreach ($cand in $candidates) {',
    '  $name = [string]$cand[0]',
    '  $rest = @($cand | Select-Object -Skip 1)',
    '  if (-not (Get-Command -Name $name -ErrorAction SilentlyContinue)) {',
    "    Write-Output ('PROBE|skipped|' + ($cand -join ' ') + '|not found')",
    '    continue',
    '  }',
    `  & $name @rest -c ${psQuote(PYTHON_GATE)}`,
    '  $code = $LASTEXITCODE',
    "  if ($code -eq 0) { Write-Output ('PROBE|resolved|' + ($cand -join ' ')); break }",
    "  Write-Output ('PROBE|skipped|' + ($cand -join ' ') + '|exit ' + $code)",
    '}',
    '$version = $PSVersionTable.PSVersion.ToString()',
    '$exe = (Get-Process -Id $PID).Path',
    '$bash = Get-Command -Name bash -ErrorAction SilentlyContinue | Select-Object -First 1',
    "if ($bash) { $bash = $bash.Source } else { $bash = 'not found' }",
    "Write-Output ('PROBE|shell|' + $version + '|' + $exe + '|' + $bash)",
    'if ($name -and $code -eq 0) {',
    `  $facts = & $name @rest -c ${psQuote(PYTHON_FACTS)}`,
    "  Write-Output ('PROBE|facts|' + ($facts -join '|'))",
    '} else {',
    "  Write-Output 'PROBE|unresolved|'",
    '}',
    'exit 0',
  ].join('\n');
}

// 带 PROBE| 标记的行承载探针自己的事实；行首前面若夹带了别的内容（例如终端转义序列），从第一个 PROBE| 起算，
// 与 lastJsonLine 容忍提示行的口径一致。
function markedText(text) {
  return String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).map((line) => line.trim());
}

function parseMarkedLines(text) {
  return markedText(text).filter((line) => line.includes('PROBE|'))
    .map((line) => line.slice(line.indexOf('PROBE|') + 'PROBE|'.length).split('|'));
}

// 不带标记的非空行：正常情况下没有；出现时记进事实行，只有 Windows 上才有的输出才有迹可查。
function unmarkedLines(text) {
  return markedText(text).filter((line) => line && !line.includes('PROBE|'));
}

function scopeCommand(python, fixture, args) {
  return [
    `Set-Location -LiteralPath ${psQuote(fixture.repo)}`,
    psCall(python, [SCOPE_SCRIPT, ...args]),
    '$code = $LASTEXITCODE',
    'if ($null -eq $code) { $code = 97 }',
    'exit $code',
  ].join('\n');
}

function claimsCommand(python, fixture, prelude = []) {
  return [
    ...prelude,
    `Get-Content -Raw -LiteralPath ${psQuote(fixture.payload)} -Encoding utf8 | ${psCall(python, [MECHANICS_SCRIPT, '--claims'])}`,
    '$code = $LASTEXITCODE',
    'if ($null -eq $code) { $code = 97 }',
    'exit $code',
  ].join('\n');
}

// 以下三个 evaluate* 都返回问题描述；空串表示符合预期。
function evaluateSnapshot(result, fixture) {
  if (result.error) return `did not run: ${result.error.message}`;
  if (result.status !== 0) return `exit ${result.status}: ${tail(result.stderr || result.stdout)}`;
  const parsed = lastJsonLine(result.stdout);
  if (!parsed.ok) return `no JSON on stdout: ${tail(result.stdout || result.stderr)}`;
  const scope = parsed.value;
  const problems = [];
  if (scope.status !== 'complete') problems.push(`status=${scope.status} reason=${scope.reason}`);
  if (scope.snapshot_written !== true) problems.push('snapshot_written is not true');
  // --include-untracked 的文件直接出现在 changed_files 里；它的内容指纹只写进快照文件。
  const observed = [...(Array.isArray(scope.changed_files) ? scope.changed_files : [])].sort();
  if (JSON.stringify(observed) !== JSON.stringify(expectedChangedFiles())) {
    problems.push(`changed_files=${JSON.stringify(scope.changed_files)}`);
  }
  if (!/^sha256:[0-9a-f]{64}$/.test(scope.diff_sha256 || '')) problems.push(`diff_sha256=${scope.diff_sha256}`);
  if (scope.snapshot_written === true) {
    let snapshotFile = { ok: false, value: null };
    try {
      snapshotFile = lastJsonLine(fs.readFileSync(fixture.snapshot, 'utf8'));
    } catch (error) {
      problems.push(`snapshot file unreadable: ${error.message}`);
    }
    const included = snapshotFile.ok ? (snapshotFile.value.included_untracked || {})[INCLUDED_UNTRACKED] : null;
    const expectedSha = crypto.createHash('sha256').update(fs.readFileSync(path.join(fixture.repo, INCLUDED_UNTRACKED))).digest('hex');
    if (!included || included.kind !== 'file') {
      problems.push(`snapshot included_untracked=${JSON.stringify(snapshotFile.ok ? snapshotFile.value.included_untracked : null)}`);
    } else if (included.sha256 !== expectedSha) {
      problems.push('included untracked file sha256 mismatch');
    }
  }
  return problems.join('; ');
}

function expectedChangedFiles() {
  return [...TRACKED_FILES, INCLUDED_UNTRACKED].sort();
}

function evaluateVerification(result, expectMutation) {
  if (result.error) return `did not run: ${result.error.message}`;
  if (result.status !== 0) return `exit ${result.status}: ${tail(result.stderr || result.stdout)}`;
  const parsed = lastJsonLine(result.stdout);
  if (!parsed.ok) return `no JSON on stdout: ${tail(result.stdout || result.stderr)}`;
  const report = parsed.value;
  if (report.status !== 'complete') return `status=${report.status} reason=${report.reason}`;
  if (report.mutation_detected !== expectMutation) return `mutation_detected=${report.mutation_detected}`;
  if (expectMutation && JSON.stringify(report.mutated_paths) !== JSON.stringify([TRACKED_FILES[0]])) {
    return `mutated_paths=${JSON.stringify(report.mutated_paths)}`;
  }
  return '';
}

const isClaimHash = (hash) => typeof hash === 'string' && /^[0-9a-f]{64}$/.test(hash);

// 返回值里的 notLaunched 区分两种没跑完：进程没能启动（找不到、不可执行）与起来了却超时。
function evaluateClaims(result) {
  if (result.error) {
    return {
      ok: false,
      spawnError: true,
      notLaunched: result.error.code !== 'ETIMEDOUT',
      detail: `did not run: ${result.error.message}`,
    };
  }
  const parsed = lastJsonLine(result.stdout);
  const hash = parsed.ok && Array.isArray(parsed.value) && parsed.value[0] ? parsed.value[0].claim_sha256 : null;
  if (result.status !== 0) {
    const reason = parsed.ok && parsed.value && parsed.value.reason ? parsed.value.reason : tail(result.stderr || result.stdout);
    return { ok: false, detail: `exit ${result.status}: ${reason}` };
  }
  // 退出 0 却没有给出 64 位十六进制的 claim_sha256（数值、对象、空值都算）：拿它比较哈希没有意义，按脚本失败处理。
  if (!isClaimHash(hash)) return { ok: false, detail: `exit 0 but stdout has no well-formed claim_sha256: ${tail(result.stdout)}` };
  return { ok: true, hash };
}

function runClaimsOracle(python) {
  // 已知正确的基准：Node 直接把 UTF-8 字节喂给 Python 并强制 UTF-8 模式，不经过 shell。
  const input = Buffer.from(CLAIMS_PAYLOAD, 'utf8');
  const env = scrubbedEnv({ PYTHONUTF8: '1' });
  try {
    return spawnSync(python[0], [...python.slice(1), MECHANICS_SCRIPT, '--claims'], {
      input,
      env,
      encoding: 'utf8',
      timeout: SHELL_TIMEOUT_MS,
    });
  } catch (error) {
    // Windows 上候选若是 .cmd shim，Node 会同步抛 EINVAL。这同样是「基准没算出来」，不是脚本的结论。
    return { error };
  }
}

// 在 shell 之外按 run-python.sh 的顺序找一个过了版本门槛的 Python：Windows 上 python3 可能只是应用商店的占位程序。
function firstWorkingPython() {
  for (const candidate of PYTHON_CANDIDATES) {
    try {
      const gate = spawnSync(candidate[0], [...candidate.slice(1), '-c', PYTHON_GATE], { encoding: 'utf8', timeout: SHELL_TIMEOUT_MS });
      if (!gate.error && gate.status === 0) return candidate;
    } catch {
      // Windows 上候选若是 .cmd shim，Node 会同步抛 EINVAL，换下一个候选。
    }
  }
  return null;
}

// 模拟用的编码先在 shell 之外让 Python 试一次，免得把探针自己的配置问题记到脚本头上：Python 不认的名字会让脚本
// 一启动就失败；解出来仍是 UTF-8 的名字与默认相同，等于没有模拟，没固定解码的脚本也能通过；改写纯文本的名字
// （unicode-escape 之类）会让脚本自己的输出面目全非。这三种都直接报错。
// 返回的 encoding / errors 是 Python 实际用来解码 stdin 的，作为模拟确实生效的证据。
function resolveEmulatedCodec(name) {
  const python = firstWorkingPython();
  if (!python) {
    return { error: 'could not check --emulate-stdin-encoding: no Python >= 3.10 candidate passed the gate outside the shell' };
  }
  let result;
  try {
    result = spawnSync(python[0], [...python.slice(1), '-c', STDIN_CODEC_FACTS], {
      input: 'probe\n',
      env: scrubbedEnv({ PYTHONIOENCODING: name }),
      encoding: 'utf8',
      timeout: SHELL_TIMEOUT_MS,
    });
  } catch (error) {
    result = { error };
  }
  if (result.error) return { error: `could not check --emulate-stdin-encoding: ${result.error.message}` };
  if (result.status !== 0) return { error: `Python cannot decode stdin as ${name}: ${tail(result.stderr || result.stdout)}` };
  const facts = /\bTEXT (\S+) (\S+) (True|False)\r?\n$/.exec(String(result.stdout));
  // 纯文本进出都不变的编码才拿来模拟：否则脚本的失败可能只是这个编码把它自己的输出改写了，与脚本怎么解码无关。
  if (!facts || facts[3] !== 'True' || !/^probe\r?\n/.test(String(result.stdout))) {
    return {
      error: `--emulate-stdin-encoding=${name} does not carry plain text through Python unchanged, so a failure under it would say nothing about the script`,
    };
  }
  const [, encoding, errors] = facts;
  if (/^utf-?8/i.test(encoding)) {
    return {
      error: `--emulate-stdin-encoding=${name} makes Python decode stdin as ${encoding}, the same as the default, so nothing is emulated; use a non-UTF-8 codec such as latin-1 or cp1252`,
    };
  }
  return { encoding, errors };
}

// recorded 是这个 shell 已得出的结论行；探针中途抛错时，调用方靠它把抛错前的结论留下来。
function probeShell(shell, options, recorded = []) {
  const lines = recorded;
  const record = (verdict, check, detail) => lines.push({ verdict, shell, check, detail });
  const fact = (topic, detail) => record('FACT', topic, detail);

  const intro = runInShell(shell, introCommand());
  if (intro.error && intro.error.code === 'ETIMEDOUT') {
    // shell 起来了但探针自己的第一步没跑完（多半是某个 Python 候选卡住），不能说成 shell 不可用。
    record('FAIL', 'python-resolution', `python gate did not finish: ${intro.error.message}`);
    for (const check of CHECK_NAMES.slice(1)) record('SKIP', check, 'python-resolution failed, check not run');
    return { available: true, lines, incomplete: false };
  }
  const rows = parseMarkedLines(intro.stdout);
  const identity = rows.find((row) => row[0] === 'shell');
  if (intro.error || intro.status !== 0 || !identity) {
    // shell 没能启动（不存在、不可执行、路径不是可执行文件）或第一步就异常退出：这个 shell 没有结论。
    return { available: false, reason: describeFailure(intro) };
  }
  fact('shell', `${identity[1]} (${identity[2]}); bash on PATH: ${identity[3]}`);
  const noise = unmarkedLines(intro.stdout);
  if (noise.length) fact('intro-stdout', `${noise.length} line(s) without a PROBE| marker: ${JSON.stringify(noise.join('\n')).slice(0, 300)}`);

  const resolved = rows.find((row) => row[0] === 'resolved');
  if (!resolved) {
    const skipped = rows.filter((row) => row[0] === 'skipped').map((row) => `${row[1]} ${row[2]}`).join('; ');
    record('FAIL', 'python-resolution', `no candidate passed the >= 3.10 gate (${skipped})`);
    for (const check of CHECK_NAMES.slice(1)) record('SKIP', check, 'Python unavailable, check not run');
    return { available: true, lines, incomplete: false };
  }
  const python = resolved[1].split(' ');
  const facts = (rows.find((row) => row[0] === 'facts') || []).slice(1).join(' ').split(/\s+/).filter(Boolean);
  const [version = '?', preferredEncoding = '?', utf8Mode = '?', stdinEncoding = '?'] = facts;
  record('PASS', 'python-resolution', `${resolved[1]} (version ${version}, preferred encoding ${preferredEncoding}, utf8_mode ${utf8Mode}, stdin ${stdinEncoding})`);

  const fixture = buildFixture();
  // true 表示有检查因探针自身原因没得出结论；此时其余 PASS 不足以支撑整体 PASS。
  let incomplete = false;
  try {
    const snapshot = runInShell(shell, scopeCommand(python, fixture, [
      '--base', 'HEAD', '--snapshot-out', fixture.snapshot, '--include-untracked', INCLUDED_UNTRACKED,
    ]), { cwd: fixture.repo });
    const snapshotProblem = evaluateSnapshot(snapshot, fixture);
    const verify = () => runInShell(shell, scopeCommand(python, fixture, ['--verify-snapshot', fixture.snapshot]), { cwd: fixture.repo });
    if (snapshotProblem) {
      record('FAIL', 'scope-snapshot', snapshotProblem);
      record('SKIP', 'scope-verify', 'scope-snapshot failed, so there is no snapshot to verify');
    } else {
      record('PASS', 'scope-snapshot', `changed_files=${JSON.stringify(expectedChangedFiles())}; snapshot pins the untracked file's sha256`);
      const before = evaluateVerification(verify(), false);
      const after = before ? 'not run' : evaluateVerification(runAfterEdit(verify, fixture), true);
      const verifyProblem = before ? `before any edit: ${before}` : after ? `after editing ${TRACKED_FILES[0]}: ${after}` : '';
      record(verifyProblem ? 'FAIL' : 'PASS', 'scope-verify', verifyProblem
        || `no mutation before edits; ${TRACKED_FILES[0]} edit detected after`);
    }

    const oracle = evaluateClaims(runClaimsOracle(python));
    if (!oracle.ok && oracle.notLaunched) {
      // 基准哈希没在 shell 之外算出来是探针自身没跑成，不是 claims-stdin 的结论；结论行里点名，不留成一句 SKIP。
      record('SKIP', 'claims-stdin', `probe error: UTF-8 oracle could not be produced outside the shell: ${oracle.detail}`);
      incomplete = true;
      fact('probe', `claims-stdin not concluded: the UTF-8 oracle could not be produced outside the shell (${oracle.detail})`);
    } else if (!oracle.ok) {
      record('FAIL', 'claims-stdin', `${failureLabel(oracle)} outside any shell: ${oracle.detail}`);
    } else {
      // 两次启动只差 $OutputEncoding。模拟模式的 PYTHONIOENCODING 两次都带，否则对照就多了一个变量。
      const launchEnv = options.emulateStdinEncoding ? { PYTHONIOENCODING: options.emulateStdinEncoding } : {};
      const direct = evaluateClaims(runInShell(shell, claimsCommand(python, fixture), { cwd: fixture.out, env: launchEnv }));
      const outcome = claimsOutcome(direct, oracle.hash, () => evaluateClaims(runInShell(
        shell,
        claimsCommand(python, fixture, UTF8_PIPE_PRELUDE),
        { cwd: fixture.out, env: launchEnv },
      )));
      if (outcome.fact) fact('claims-stdin', outcome.fact);
      record(outcome.verdict, 'claims-stdin', outcome.detail);
    }
  } finally {
    fixture.cleanup();
  }
  return { available: true, lines, incomplete };
}

// 改动夹具后再复查，对应「审查期间有人动了工作树」这一场景。
function runAfterEdit(verify, fixture) {
  fs.appendFileSync(path.join(fixture.repo, TRACKED_FILES[0]), '\n\ndef gross(amount):\n    return amount * 2\n');
  return verify();
}

function verdictOf(lines) {
  return lines.some((line) => line.verdict === 'FAIL') ? 'FAIL' : 'PASS';
}

// claims-stdin 的判定只看这一次运行的证据。默认启动对上基准就是 PASS；对不上时才跑对照启动（runControl，
// 只把管道换成 UTF-8），对照也对上基准才说明丢数据的是 shell 的默认管道编码（SHELL-LIMIT，不计入失败）。
// 脚本自己失败，或对照也对不上，都算 FAIL。返回值带上对照结果与对应的事实行；没跑对照时两者为 null。
// 两种失败前缀：script-failed 是脚本给出失败输出，或退出 0 却没有可用的 claim_sha256；launch-failed 是启动没跑起来
// 或超时（见文件头的说明）。
const failureLabel = (result) => (result.spawnError ? 'launch-failed' : 'script-failed');

function claimsOutcome(direct, oracleHash, runControl) {
  if (direct.ok && direct.hash === oracleHash) {
    return { verdict: 'PASS', detail: `claim_sha256=${oracleHash.slice(0, 12)} matches the UTF-8 oracle`, control: null, fact: null };
  }
  if (!direct.ok) return { verdict: 'FAIL', detail: `${failureLabel(direct)}: ${direct.detail}`, control: null, fact: null };
  const mismatch = `hash-mismatch: claim_sha256=${direct.hash.slice(0, 12)} but the UTF-8 oracle gave ${oracleHash.slice(0, 12)}`;
  const control = runControl();
  const cleared = control.ok && control.hash === oracleHash;
  const factText = `control launch with $OutputEncoding=UTF-8: ${cleared
    ? 'same hash as the oracle'
    : control.ok ? 'hash-mismatch against the oracle' : `${failureLabel(control)}: ${control.detail}`}`;
  if (cleared) {
    return {
      verdict: 'SHELL-LIMIT',
      detail: `${mismatch}; the same launch with $OutputEncoding=UTF-8 matches the oracle, so this shell's default pipe encoding loses the payload before Python reads it`,
      control,
      fact: factText,
    };
  }
  return {
    verdict: 'FAIL',
    detail: control.ok
      ? `${mismatch}; the launch with $OutputEncoding=UTF-8 gave ${control.hash.slice(0, 12)}, so a UTF-8 pipe does not explain it`
      : `${mismatch}; the launch with $OutputEncoding=UTF-8 failed: ${control.detail}`,
    control,
    fact: factText,
  };
}

function formatLine(line) {
  return `[${line.verdict}] ${line.shell ? `${line.shell} ` : ''}${line.check}: ${line.detail}`;
}

// 没能启动的 shell 与中途出错的探针：结论里点名并打 warning，免得摘要上只剩跑成了的那一路，看上去像全部跑过。
const notRunLines = (lines) => lines.filter((line) => line.verdict === 'FACT'
  && (line.check === 'probe' || (line.check === 'shell' && line.detail.startsWith('not available'))));

function report(verdict, lines) {
  for (const line of lines) console.log(formatLine(line));
  const shellLimits = lines.filter((line) => line.verdict === 'SHELL-LIMIT').length;
  const notRun = notRunLines(lines);
  const notes = [
    ...(shellLimits ? [`${shellLimits} shell limitation${shellLimits > 1 ? 's' : ''}`] : []),
    // probe 事实行冒号前的短语就是没得出结论的那一项（aborted、claims-stdin not concluded）。
    ...notRun.map((line) => (line.check === 'probe' ? `${line.shell} ${line.detail.split(':')[0]}` : `${line.shell} not available`)),
  ];
  const result = `${verdict}${notes.length ? ` (${notes.join('; ')})` : ''}`;
  console.log(`PROBE RESULT: ${result}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    try {
      // shell / probe 事实行说明哪些 shell 跑了、哪些没跑成；其余事实行只在日志里。
      const visible = (line) => line.verdict !== 'FACT' || line.check === 'shell' || line.check === 'probe';
      const cell = (detail) => detail.slice(0, 400).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
      const rows = lines.filter(visible).map((line) => `| ${line.shell || ''} | ${line.check} | ${line.verdict} | ${cell(line.detail)} |`);
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
        `### Skill scripts in native PowerShell: ${result}`,
        '',
        '| shell | check | result | detail |',
        '|---|---|---|---|',
        ...rows,
        '',
      ].join('\n'));
    } catch (error) {
      console.log(`[FACT] step-summary: not written: ${error.message}`);
    }
  }
  // 失败、shell 限制与没跑成的部分都用 warning 标注而不是 error：探针的结论供人判断，不充当阻断原语。三者靠标题区分。
  const annotate = (title, line) => {
    const detail = line.detail.slice(0, 400).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    console.log(`::warning title=${title}::${line.shell} ${line.check}: ${detail}`);
  };
  for (const line of lines) {
    if (line.verdict === 'FAIL') annotate('skill-scripts-shell-probe', line);
    else if (line.verdict === 'SHELL-LIMIT') annotate('skill-scripts-shell-probe shell limitation', line);
    else if (notRun.includes(line)) annotate('skill-scripts-shell-probe not run', line);
  }
  return verdict === 'PASS' ? 0 : verdict === 'FAIL' ? 1 : 2;
}

function main(argv) {
  const options = parseArgs(argv);
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  if (options.error) {
    console.error(`probe-skill-scripts-shell: ${options.error}\n\n${USAGE}`);
    return 2;
  }
  let emulation = null;
  if (options.emulateStdinEncoding) {
    emulation = resolveEmulatedCodec(options.emulateStdinEncoding);
    if (emulation.error) {
      console.error(`probe-skill-scripts-shell: ${emulation.error}\n\n${USAGE}`);
      return 2;
    }
  }
  const preset = Object.entries(process.env).filter(([key]) => isEncodingEnvKey(key)).map(([key, value]) => `${key}=${value}`);
  const lines = [{ verdict: 'FACT', shell: null, check: 'python-encoding-env', detail: preset.length ? `removed ${preset.join(' ')}` : 'none preset' }];
  if (emulation) {
    lines.push({
      verdict: 'FACT',
      shell: null,
      check: 'emulation',
      detail: `PYTHONIOENCODING=${options.emulateStdinEncoding} on both claims-stdin launches (Python decodes stdin as ${emulation.encoding}/${emulation.errors}); not a real Windows result`,
    });
  }
  let probed = 0;
  // true 表示有检查因探针自身原因没得出结论；此时其余 PASS 不足以支撑整体 PASS。
  let incomplete = false;
  for (const shell of shellCandidatesFor(process.platform, options.shell)) {
    const recorded = [];
    let result;
    try {
      result = probeShell(shell, options, recorded);
    } catch (error) {
      // 这个 shell 抛错前已经得出的结论保留下来，后面的 shell 不再跑。
      lines.push(...recorded);
      lines.push({ verdict: 'FACT', shell, check: 'probe', detail: `aborted: ${error.message}` });
      incomplete = true;
      break;
    }
    if (!result.available) {
      lines.push({ verdict: 'FACT', shell, check: 'shell', detail: `not available (${result.reason})` });
    } else {
      probed += 1;
      incomplete = incomplete || Boolean(result.incomplete);
      lines.push(...result.lines);
    }
  }
  // 有检查因探针自身没跑成而被跳过时，剩下的 PASS 不足以支撑整体 PASS。
  return report(verdictOf(lines) === 'FAIL' ? 'FAIL' : !probed || incomplete ? 'NOT-RUN' : 'PASS', lines);
}

module.exports = {
  CHECK_NAMES,
  PYTHON_CANDIDATES,
  PYTHON_ENV_KEYS,
  PYTHON_GATE,
  SHELL_TIMEOUT_MS,
  UTF8_PIPE_PRELUDE,
  claimsOutcome,
  main,
  parseArgs,
  parseMarkedLines,
  report,
  scrubbedEnv,
  shellCandidatesFor,
  unmarkedLines,
  verdictOf,
};

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

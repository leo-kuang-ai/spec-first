'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '../..');
const pythonWrapper = path.join(repoRoot, 'skills/spec-code-review/scripts/run-python.sh');
const reviewScope = path.join(repoRoot, 'skills/spec-code-review/scripts/review-scope.py');
const findingsMechanics = path.join(repoRoot, 'skills/spec-code-review/scripts/findings-mechanics.py');

describe('spec-code-review mechanical floor', () => {
  test('无提交仓库不得把缺基线当空diff；显式基线仍排除未跟踪文件', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-unborn-'));
    try {
      git(root, ['init', '-q']);
      git(root, ['config', 'user.email', 'test@example.invalid']);
      git(root, ['config', 'user.name', 'Fixture']);
      fs.writeFileSync(path.join(root, 'owned.js'), 'module.exports = 1;\n');
      fs.writeFileSync(path.join(root, 'unrelated.js'), 'module.exports = 2;\n');
      const missing = JSON.parse(runPython(reviewScope, ['--base', 'HEAD'], { cwd: root }).stdout);
      expect(missing).toMatchObject({ status: 'unknown', lite_eligible: false });
      expect(missing.files_changed).toBeUndefined();
      git(root, ['add', '--', 'owned.js']);
      expect(JSON.parse(runPython(reviewScope, ['--base', 'HEAD'], { cwd: root }).stdout).status).toBe('unknown');
      const tree = spawnSync('git', ['hash-object', '-t', 'tree', '--stdin', '-w'], { cwd: root, input: '', encoding: 'utf8' });
      expect(tree.status).toBe(0);
      const base = git(root, ['commit-tree', tree.stdout.trim(), '-m', 'review baseline']).stdout.trim();
      const before = git(root, ['status', '--porcelain']).stdout;
      const scoped = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(scoped).toMatchObject({ status: 'complete', files_changed: 1, changed_files: ['owned.js'] });
      expect(git(root, ['status', '--porcelain']).stdout).toBe(before);
      expect(spawnSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd: root }).status).not.toBe(0);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test.each(['modify', 'delete', 'add', 'stage', 'outside', 'symlink', 'directory'])('任务未跟踪文件快照：%s', (action) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-untracked-'));
    try {
      git(root, ['init', '-q']);
      git(root, ['config', 'user.email', 'test@example.invalid']);
      git(root, ['config', 'user.name', 'Fixture']);
      git(root, ['config', 'core.hooksPath', '/dev/null']);
      git(root, ['config', 'commit.gpgsign', 'false']);
      fs.writeFileSync(path.join(root, 'base.js'), 'module.exports = 0;\n');
      git(root, ['add', 'base.js']); git(root, ['commit', '-qm', 'base']);
      const base = git(root, ['rev-parse', 'HEAD']).stdout.trim();
      const owned = path.join(root, 'owned file.js');
      if (action !== 'add') fs.writeFileSync(owned, 'module.exports = 1;\n');
      const snapshot = path.join(root, 'snapshot.json');
      const captured = runPython(reviewScope, ['--base', base, '--include-untracked', 'owned file.js', '--snapshot-out', snapshot], { cwd: root });
      expect(captured.status).toBe(0);
      expect(JSON.parse(captured.stdout)).toMatchObject({ status: 'complete', snapshot_written: true, lite_eligible: false });
      if (action === 'modify' || action === 'add') fs.writeFileSync(owned, 'module.exports = 2;\n');
      if (action === 'delete') fs.unlinkSync(owned);
      if (action === 'stage') git(root, ['add', 'owned file.js']);
      if (action === 'outside') fs.writeFileSync(path.join(root, 'unrelated.js'), 'outside\n');
      if (action === 'symlink' || action === 'directory') {
        fs.unlinkSync(owned);
        if (action === 'symlink') fs.symlinkSync(path.join(root, 'base.js'), owned);
        else fs.mkdirSync(owned);
      }
      const verified = JSON.parse(runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root }).stdout);
      if (action === 'symlink' || action === 'directory') {
        expect(verified).toMatchObject({ status: 'unknown', mutation_detected: null });
      } else {
        expect(verified).toMatchObject({ status: 'complete', mutation_detected: action !== 'outside' });
        if (action !== 'outside') expect(verified.mutated_paths).toContain('owned file.js');
      }
      const legacy = JSON.parse(fs.readFileSync(snapshot, 'utf8'));
      legacy.schema_version = 'spec-code-review-scope-snapshot/v1';
      fs.writeFileSync(snapshot, JSON.stringify(legacy));
      expect(JSON.parse(runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root }).stdout)).toMatchObject({ status: 'unknown', reason_code: 'scope_snapshot_invalid' });
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('非法 snapshot 结构与编码必须结构化 fail closed', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-invalid-snapshot-'));
    try {
      git(root, ['init', '-q']);
      git(root, ['config', 'user.email', 'test@example.invalid']);
      git(root, ['config', 'user.name', 'Fixture']);
      git(root, ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-qm', 'base']);
      const snapshot = path.join(root, 'snapshot.json');
      expect(runPython(reviewScope, ['--base', 'HEAD', '--snapshot-out', snapshot], { cwd: root }).status).toBe(0);
      const valid = JSON.parse(fs.readFileSync(snapshot, 'utf8'));
      for (const patch of [
        { changed_files: 1 }, { changed_files: ['x', 1] }, { changed_files: ['x', 'x'], files_changed: 2 },
        { files_changed: -1 }, { files_changed: undefined }, { files_changed: false },
        { base: [] }, { base: 'HEAD' }, { head: undefined }, { diff_sha256: 'bad' },
        { included_untracked: undefined }, { included_untracked: { x: { kind: 'file', sha256: 'bad', mode: 420 } } },
      ]) {
        fs.writeFileSync(snapshot, JSON.stringify({ ...valid, ...patch }));
        const result = runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root });
        expect(result.status).toBe(0);
        expect(JSON.parse(result.stdout)).toMatchObject({ status: 'unknown', mutation_detected: null, reason_code: 'scope_snapshot_invalid' });
      }
      fs.writeFileSync(snapshot, Buffer.from([0xff]));
      const result = runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root });
      expect(result.status).toBe(0);
      expect(JSON.parse(result.stdout)).toMatchObject({ status: 'unknown', mutation_detected: null, reason_code: 'scope_snapshot_unreadable' });
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('scope helper fails closed for an invalid endpoint', () => {
    const result = runPython(reviewScope, ['--base', 'definitely-missing-ref'], { cwd: repoRoot });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: 'unknown',
      exec_lines: null,
      uncounted_files: 1,
      lite_eligible: false,
    });
  });

  test('scope helper distinguishes a small code-only diff from uncounted prose', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-scope-'));
    git(root, ['init', '-q']);
    git(root, ['config', 'user.email', 'test@example.com']);
    git(root, ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(root, 'sample.js'), 'module.exports = 1;\n');
    git(root, ['add', 'sample.js']);
    git(root, ['commit', '-qm', 'base']);
    const base = git(root, ['rev-parse', 'HEAD']).stdout.trim();
    fs.writeFileSync(path.join(root, 'sample.js'), 'module.exports = 2;\n');

    let result = runPython(reviewScope, ['--base', base], { cwd: root });
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: 'complete',
      exec_lines: 2,
      uncounted_files: 0,
      lite_eligible: true,
    });

    fs.writeFileSync(path.join(root, 'README.md'), '# Changed\n');
    git(root, ['add', 'README.md']);
    result = runPython(reviewScope, ['--base', base], { cwd: root });
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: 'complete',
      uncounted_files: 1,
      lite_eligible: false,
    });
  });

  test('scope helper freezes the reviewed diff and detects reviewer mutation', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-freeze-'));
    const snapshot = path.join(root, 'artifacts', 'scope-snapshot.json');
    git(root, ['init', '-q']);
    git(root, ['config', 'user.email', 'test@example.com']);
    git(root, ['config', 'user.name', 'Test']);
    fs.writeFileSync(path.join(root, 'orders.js'), 'module.exports = { tenantCheck: true };\n');
    git(root, ['add', 'orders.js']);
    git(root, ['commit', '-qm', 'base']);
    const base = git(root, ['rev-parse', 'HEAD']).stdout.trim();
    fs.writeFileSync(path.join(root, 'orders.js'), 'module.exports = { tenantCheck: false };\n');

    let result = runPython(reviewScope, ['--base', base, '--snapshot-out', snapshot], { cwd: root });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: 'complete',
      files_changed: 1,
      snapshot_written: true,
    });

    result = runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root });
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: 'complete',
      mutation_detected: false,
      reason_code: null,
    });

    fs.writeFileSync(path.join(root, 'orders.js'), 'module.exports = { tenantCheck: true };\n');
    result = runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root });
    expect(JSON.parse(result.stdout)).toMatchObject({
      status: 'complete',
      mutation_detected: true,
      reason_code: 'reviewer_mutation_detected',
      mutated_paths: ['orders.js'],
    });
  });

  test.each(['unicode', ...(process.platform === 'win32' ? [] : ['control-path']), 'rename', 'binary', 'deletion'])('scope 保留精确路径且未知计数不得走 lite：%s', (scenario) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-paths-'));
    try {
      git(root, ['init', '-q']);
      git(root, ['config', 'user.email', 'test@example.invalid']);
      git(root, ['config', 'user.name', 'Fixture']);
      git(root, ['config', 'core.quotePath', 'true']);
      const name = scenario === 'unicode' || scenario === 'deletion' ? '订单.js'
        : scenario === 'control-path' ? 'order\tline\nitem.js' : 'orders.js';
      fs.writeFileSync(path.join(root, name), 'module.exports = 1;\n'.repeat(10));
      fs.writeFileSync(path.join(root, 'other.js'), 'module.exports = 0;\n');
      git(root, ['add', '--', name, 'other.js']);
      git(root, ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'base']);
      let expected = name;
      if (scenario === 'rename') {
        fs.mkdirSync(path.join(root, 'new'));
        expected = 'new/订单.js';
        git(root, ['mv', '--', name, expected]);
      } else if (scenario === 'deletion') fs.unlinkSync(path.join(root, name));
      else if (scenario === 'binary') fs.writeFileSync(path.join(root, name), Buffer.from([0, 1, 2]));
      else fs.appendFileSync(path.join(root, name), 'module.exports.extra = true;\n');
      fs.writeFileSync(path.join(root, 'other.js'), 'module.exports = 2;\n');
      const snapshot = path.join(root, 'snapshot.json');
      const result = runPython(reviewScope, ['--base', 'HEAD', '--snapshot-out', snapshot], { cwd: root });
      expect(result.status).toBe(0);
      const output = JSON.parse(result.stdout);
      expect(output.status).toBe('complete');
      expect(output.changed_files).toEqual([expected, 'other.js'].sort());
      if (scenario === 'binary') expect(output).toMatchObject({ uncounted_files: 1, lite_eligible: false });
      else {
        expect(output.uncounted_files).toBe(0);
        expect(output.exec_lines).toBe(scenario === 'rename' ? 2 : scenario === 'deletion' ? 12 : 3);
      }
      if (scenario === 'deletion') expect(output.deleted_files).toEqual([name]);
      expect(JSON.parse(runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root }).stdout))
        .toMatchObject({ status: 'complete', mutation_detected: false });
      fs.writeFileSync(path.join(root, expected), 'module.exports = 99;\n');
      const recheck = JSON.parse(runPython(reviewScope, ['--verify-snapshot', snapshot], { cwd: root }).stdout);
      expect(recheck).toMatchObject({ status: 'complete', mutation_detected: true });
      expect(recheck.mutated_paths).toContain(expected);
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test('固定提交的非 UTF-8 Git 路径返回受控的范围未知', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-git-bytes-'));
    try {
      git(root, ['init', '-q']);
      const rawGit = (args, input) => {
        const result = spawnSync('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
          '-c', 'commit.gpgsign=false', ...args], { cwd: root, input, encoding: 'utf8' });
        expect(result.status).toBe(0);
        return result.stdout.trim();
      };
      const empty = rawGit(['mktree'], '');
      const base = rawGit(['commit-tree', empty], 'base');
      const blob = rawGit(['hash-object', '-w', '--stdin'], 'text');
      const tree = rawGit(['mktree', '-z'], Buffer.concat([
        Buffer.from(`100644 blob ${blob}\t`), Buffer.from([0xff]), Buffer.from('.js\0'),
      ]));
      const head = rawGit(['commit-tree', tree, '-p', base], 'head');
      const result = runPython(reviewScope, ['--base', base, '--head', head], { cwd: root });
      expect(result.status).toBe(0);
      expect(JSON.parse(result.stdout)).toMatchObject({ status: 'unknown',
        reason: 'Git path cannot be represented as UTF-8 for review', lite_eligible: false });
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
  });

  test.each([0, 25, 50])('P0 confidence %s without evidence never enters primary', (confidence) => {
    const source = finding({ confidence });
    Object.assign(source.findings[0], { severity: 'P0' });
    delete source.findings[0].first_evidence;
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([source]) }).stdout);
    expect(output.findings).toEqual([]);
  });

  test('an evidenced P0 at anchor 50 retains its disclosed critical exception', () => {
    const source = finding({ confidence: 50 });
    source.findings[0].severity = 'P0';
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([source]) }).stdout);
    expect(output.findings).toHaveLength(1);
  });

  test.each([true, 'true', {}, ['claimed conflict']])('settled conflict %j cannot bypass confidence', (settled) => {
    const source = finding({ confidence: 0 });
    source.findings[0].settled_conflict = settled;
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([source]) }).stdout);
    expect(output.findings).toEqual([]);
  });

  test('case-distinct source paths remain separate finding identities', () => {
    const sources = ['src/A.js', 'src/a.js'].map((file) => {
      const source = finding(); source.findings[0].file = file; return source;
    });
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify(sources) }).stdout);
    expect(output.findings).toHaveLength(2);
  });

  test.each([
    { title: '' }, { file: ' ' }, { suggested_fix: true },
    { evidence: [{}] }, { reviewers: ['correctness', 2] },
    { validation_status: 'unresolved' },
    { validation_status: 'confirmed', validation_reason: ' ', protected_subject: null },
  ])('malformed optional fields are rejected: %j', (fields) => {
    const source = finding(); Object.assign(source.findings[0], fields);
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([source]) }).stdout);
    expect(output.findings).toEqual([]);
    expect(output.malformed_findings).toBe(1);
    expect(output.input_status).toBe('invalid');
  });

  test('rechecking synthesis does not promote the same peer consensus twice', () => {
    const sources = [finding({ reviewer: 'correctness', confidence: 50 }), finding({ reviewer: 'adversarial-codex', confidence: 50, independence_verified: true })];
    const first = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify(sources) }).stdout);
    const second = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([{ reviewer: 'synthesis', findings: first.findings, residual_risks: [], testing_gaps: [] }]) }).stdout);
    expect(second.findings[0].confidence).toBe(first.findings[0].confidence);
  });

  test('findings helper rejects malformed input and applies exact deterministic mechanics', () => {
    const exact = finding({ title: 'Missing owner check', reviewer: 'security' });
    const corroborating = finding({ title: '  missing   OWNER check ', reviewer: 'correctness' });
    const malformed = { reviewer: 'broken', findings: [{}], residual_risks: [], testing_gaps: [] };
    const result = runPython(findingsMechanics, [], {
      input: JSON.stringify([exact, corroborating, malformed]),
    });
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output.status).toBe('complete');
    expect(output.malformed_findings).toBe(1);
    expect(output.findings).toHaveLength(1);
    expect(output.findings[0]).toMatchObject({
      '#': 1,
      confidence: 75,
      reviewers: ['security', 'correctness'],
      independent_reviewers: ['security', 'correctness'],
    });
  });

  test.each([false, true])('只有已验证跨模型 peer 的共识才能提分：%s', (verified) => {
    const local = finding({ reviewer: 'correctness', confidence: 50 });
    const peer = finding({ reviewer: 'adversarial-codex', confidence: 50, independence_verified: verified });
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([local, peer]) }).stdout);
    expect(output.findings).toHaveLength(verified ? 1 : 0);
    if (verified) expect(output.findings[0]).toMatchObject({ confidence: 75, independent_reviewers: ['correctness', 'adversarial-codex'] });
    else expect(output.suppressed_by_confidence).toEqual({ '50': 1 });
  });

  test('两个普通 persona 的低置信度共识保留记录但不能变成 actionable finding', () => {
    const sources = ['security', 'correctness'].map(reviewer => finding({ reviewer, confidence: 50 }));
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify(sources) }).stdout);
    expect(output.findings).toEqual([]);
    expect(output.suppressed_findings[0]).toMatchObject({ confidence: 50, reviewers: ['security', 'correctness'] });
  });

  test.each([undefined, '', '   '])('完整 evidence 首项可回填缺失引文：%j', (firstEvidence) => {
    const source = finding({ confidence: 100 });
    source.findings[0].first_evidence = firstEvidence;
    source.findings[0].evidence = ['src/orders.js:42 -- lookup(input.id)'];
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([source]) }).stdout);
    expect(output.first_evidence_backfilled).toBe(1);
    expect(output.findings[0]).toMatchObject({ confidence: 100, first_evidence: source.findings[0].evidence[0] });
  });

  test.each([[], ['', 'src/orders.js:42 -- lookup(input.id)'], [null], 'not-an-array'])('不能从无效或非首项 evidence 补出引文：%j', (evidence) => {
    const source = finding({ confidence: 100 });
    delete source.findings[0].first_evidence;
    source.findings[0].evidence = evidence;
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([source]) }).stdout);
    expect(output.first_evidence_backfilled).toBe(0);
    expect(output.findings).toEqual([]);
    expect(output.malformed_findings).toBe(1);
    expect(output.input_status).toBe('invalid');
  });

  test('回填不能修复错误字段类型或让 malformed finding 计入成功数', () => {
    const badType = finding();
    badType.findings[0].first_evidence = 42;
    badType.findings[0].evidence = ['src/orders.js:42 -- lookup(input.id)'];
    const badLine = finding();
    delete badLine.findings[0].first_evidence;
    badLine.findings[0].evidence = ['src/orders.js:42 -- lookup(input.id)'];
    badLine.findings[0].line = '42';
    const output = JSON.parse(runPython(findingsMechanics, [], { input: JSON.stringify([badType, badLine]) }).stdout);
    expect(output).toMatchObject({ findings: [], malformed_findings: 2, first_evidence_backfilled: 0 });
  });

  test('findings helper does not promote fast-pass or unverified peer independence', () => {
    const fast = finding({ reviewer: 'fast-pass', confidence: 100 });
    const peer = finding({ reviewer: 'adversarial-codex', confidence: 50, independence_verified: false });
    const result = runPython(findingsMechanics, [], { input: JSON.stringify([fast, peer]) });
    const output = JSON.parse(result.stdout);
    expect(output.findings).toHaveLength(0);
    expect(output.suppressed_by_confidence).toEqual({ '50': 1 });
  });

  test('findings helper demotes high confidence without first evidence', () => {
    const source = finding({ reviewer: 'testing', confidence: 100 });
    delete source.findings[0].first_evidence;
    const result = runPython(findingsMechanics, [], { input: JSON.stringify([source]) });
    const output = JSON.parse(result.stdout);
    expect(output.findings).toHaveLength(0);
    expect(output.suppressed_by_confidence).toEqual({ '50': 1 });
  });

  test.each(['42', 'unknown', '', 0, -1, true, 1.5])('finding 行号 %j 不能冒充正整数', (line) => {
    const source = finding();
    source.findings[0].line = line;
    const result = runPython(findingsMechanics, [], { input: JSON.stringify([source]) });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).findings).toEqual([]);
  });

  test('stdin 固定按 UTF-8 解码：系统代码页与管道开头的 BOM 都不改变结果，坏字节直接失败', () => {
    const input = Buffer.from(JSON.stringify(claimableReport()), 'utf8');
    const run = (args, bytes, codec) => runPython(findingsMechanics, args, {
      input: bytes, env: codec ? { ...process.env, PYTHONIOENCODING: codec } : process.env,
    });
    const expected = JSON.parse(run(['--claims'], input).stdout);
    // claim 哈希必须覆盖非 ASCII 字段：管道把中文换成 ? 之后哈希不变的话，原生 shell 探针拿这个哈希做基准就看不出丢数据。
    const mangled = Buffer.from(input.toString('utf8').replace('金额错误', '??'), 'utf8');
    expect(JSON.parse(run(['--claims'], mangled).stdout)[0].claim_sha256).not.toBe(expected[0].claim_sha256);

    // Windows 原生 PowerShell 下 Python 默认按系统代码页解码管道输入。
    for (const codec of ['cp1252', 'latin-1']) {
      const result = run(['--claims'], input, codec);
      expect(result.status).toBe(0);
      expect(JSON.parse(result.stdout)).toEqual(expected);
    }
    // 三种模式都经同一次 json.load 读 stdin。PowerShell 里常见的 $OutputEncoding = [System.Text.Encoding]::UTF8
    // 会在管道开头带上 BOM：它不是数据，任何一种模式都不能因此失败或改变输出。
    const withBom = (bytes) => Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), bytes]);
    for (const [args, bytes] of [
      [[], Buffer.from(JSON.stringify([finding()]), 'utf8')],
      [['--claims'], input],
      [['--finalize'], Buffer.from(JSON.stringify({ report: claimableReport(), dispatches: [], validations: [], grouping: 'auto' }), 'utf8')],
    ]) {
      const plain = run(args, bytes);
      const bom = run(args, withBom(bytes));
      expect(plain.status).toBe(0);
      expect(bom.status).toBe(0);
      expect(bom.stdout).toBe(plain.stdout);
    }
    // 把标题里「金额」的第一个字节换成非法 UTF-8：替换式解码或单字节码页会悄悄给出另一个哈希，标尺脚本必须拒绝。
    const corrupted = Buffer.from(input);
    corrupted[corrupted.indexOf(Buffer.from('金额', 'utf8'))] = 0xff;
    for (const codec of ['utf-8:replace', 'latin-1']) {
      const result = run(['--claims'], corrupted, codec);
      expect(result.status).toBe(2);
      expect(JSON.parse(result.stdout).status).toBe('failed');
    }
  });

  test('scope helper emits one_way_door_flags (including root migrations/api/openapi, excluding tests) and preserves snapshot v3 / index-v1', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-owd-'));
    const snapshotPath = path.join(root, 'artifacts', 'scope-snapshot.json');
    const indexSnapPath = path.join(root, 'artifacts', 'index-snapshot.json');
    try {
      git(root, ['init', '-q']);
      git(root, ['config', 'user.email', 'test@example.com']);
      git(root, ['config', 'user.name', 'Test']);
      for (const rel of [
        'src/cli/contracts/order.js',
        'migrations/001_init.sql',
        'api/users.js',
        'openapi.yaml',
        'src/adapters/host.js',
        'tests/unit/adapters/host.test.js',
      ]) {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.writeFileSync(path.join(root, rel), '// v1\n');
      }
      git(root, ['add', '.']);
      git(root, ['commit', '-qm', 'base']);
      const base = git(root, ['rev-parse', 'HEAD']).stdout.trim();

      // 仅改测试目录里的 adapters 单测不应误触发 one_way_door_flags
      fs.writeFileSync(path.join(root, 'tests/unit/adapters/host.test.js'), '// v2\n');
      let out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.one_way_door_flags).toEqual([]);
      expect(out.lite_eligible).toBe(true);
      git(root, ['checkout', '--', 'tests/unit/adapters/host.test.js']);

      // 验证仓库根级 migrations / api / openapi / adapters / cli_entrypoints 全量命中且快照 v3 零变更
      fs.writeFileSync(path.join(root, 'migrations/001_init.sql'), '-- v2\n');
      fs.writeFileSync(path.join(root, 'api/users.js'), '// v2\n');
      fs.writeFileSync(path.join(root, 'openapi.yaml'), 'openapi: 3.1.0\n');
      fs.writeFileSync(path.join(root, 'src/adapters/host.js'), '// v2\n');
      fs.writeFileSync(path.join(root, 'src/cli/contracts/order.js'), '// v2\n');
      const result = runPython(reviewScope, ['--base', base, '--snapshot-out', snapshotPath], { cwd: root });
      expect(result.status).toBe(0);
      out = JSON.parse(result.stdout);
      expect(out.one_way_door_flags).toEqual(
        expect.arrayContaining(['contracts', 'migrations', 'public_api', 'adapters', 'cli_entrypoints']),
      );
      expect(out.lite_eligible).toBe(false);
      expect(out.snapshot_written).toBe(true);
      const snap = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
      expect(snap.schema_version).toBe('spec-code-review-scope-snapshot/v3');
      const verifyV3 = JSON.parse(runPython(reviewScope, ['--verify-snapshot', snapshotPath], { cwd: root }).stdout);
      expect(verifyV3.mutation_detected).toBe(false);

      // 暂存改动验证 index-v1 快照往返同样零破坏
      git(root, ['add', 'api/users.js']);
      const idxRes = JSON.parse(
        runPython(reviewScope, ['--base', base, '--cached', '--snapshot-out', indexSnapPath], { cwd: root }).stdout,
      );
      expect(idxRes.one_way_door_flags).toEqual(['public_api']);
      const idxSnap = JSON.parse(fs.readFileSync(indexSnapPath, 'utf8'));
      expect(idxSnap.schema_version).toBe('spec-code-review-scope-snapshot/index-v1');
      const verifyIdx = JSON.parse(runPython(reviewScope, ['--verify-snapshot', indexSnapPath], { cwd: root }).stdout);
      expect(verifyIdx.mutation_detected).toBe(false);

      // fail_closed 也包含新可选字段默认值
      const failed = JSON.parse(runPython(reviewScope, ['--base', 'nonexistent-ref'], { cwd: root }).stdout);
      expect(failed).toMatchObject({
        one_way_door_flags: [],
        high_fanin_files: [],
        fanin_probe_degraded: false,
        touched_layers: [],
        cross_layer_seam: false,
        supply_chain_or_release: false,
        reviewability_warning: null,
        lite_eligible: false,
      });
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('scope helper emits cross_layer_seam, supply_chain_or_release, and reviewability_warning accurately without false positives', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-phase-a-'));
    try {
      git(root, ['init', '-q']);
      git(root, ['config', 'user.email', 'test@example.com']);
      git(root, ['config', 'user.name', 'Test']);

      for (const rel of [
        'src/services/billing.js',
        'src/models/invoice.js',
        'src/pages/api/users.js',
        'src/components/Cart.js',
        'backend/models/user.py',
        'frontend/queries/useOrders.ts',
        'src/cli/hooks/pre-run.js',
        '.qoder/hooks/guard.js',
        'app/webhooks/stripe/route.ts',
        'app/orders/page.tsx',
        'app/orders/actions.ts',
        'alembic/versions/001_init.py',
        '.github/workflows/ci-test.yml',
        'web.Dockerfile',
        'requirements/prod.txt',
        'feature-flags.mjs',
        'package.json',
        'tests/fixtures/package.json',
        'tests/unit/components/Cart.test.js',
        'tests/unit/services/billing.test.js',
        'src/big.js',
        'src/big.vue',
      ]) {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
        fs.writeFileSync(path.join(root, rel), '// v1\n');
      }
      for (let i = 1; i <= 5; i += 1) {
        const p = path.join(root, `src/ren_${i}.js`);
        fs.writeFileSync(p, `const x${i} = ${i};\n`.repeat(10));
      }
      git(root, ['add', '.']);
      git(root, ['commit', '-qm', 'base']);
      const base = git(root, ['rev-parse', 'HEAD']).stdout.trim();

      // 1) 单文件只能归入唯一主层，绝不因路径同时包含 backend/models、frontend/queries、cli/hooks 或隐藏目录 hooks 误报 cross_layer_seam
      for (const [singleFile, expectedLayers] of [
        ['src/services/billing.js', ['backend']],
        ['src/pages/api/users.js', ['backend']],
        ['backend/models/user.py', ['data']],
        ['frontend/queries/useOrders.ts', ['frontend']],
        ['src/cli/hooks/pre-run.js', ['backend']],
        ['.qoder/hooks/guard.js', []],
      ]) {
        fs.writeFileSync(path.join(root, singleFile), '// v2\n');
        const singleOut = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
        expect({ file: singleFile, layers: singleOut.touched_layers, seam: singleOut.cross_layer_seam }).toEqual({
          file: singleFile,
          layers: expectedLayers,
          seam: false,
        });
        git(root, ['checkout', '--', singleFile]);
      }

      // 2) Next.js App Router route.ts + Alembic migration 以及 RSC page.tsx + Server Action actions.ts 跨层命中
      fs.writeFileSync(path.join(root, 'app/webhooks/stripe/route.ts'), '// v2\n');
      fs.writeFileSync(path.join(root, 'alembic/versions/001_init.py'), '# v2\n');
      let out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.touched_layers).toEqual(['backend', 'data']);
      expect(out.cross_layer_seam).toBe(true);
      expect(out.lite_eligible).toBe(false);
      git(root, ['checkout', '--', 'app/webhooks/stripe/route.ts', 'alembic/versions/001_init.py']);

      fs.writeFileSync(path.join(root, 'app/orders/page.tsx'), 'export default function Page() { return null; }\n');
      fs.writeFileSync(path.join(root, 'app/orders/actions.ts'), '"use server"; export async function save() {}\n');
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.touched_layers).toEqual(['frontend', 'backend']);
      expect(out.cross_layer_seam).toBe(true);
      expect(out.lite_eligible).toBe(false);
      git(root, ['checkout', '--', 'app/orders/page.tsx', 'app/orders/actions.ts']);

      // 3) 跨前端 + 后端（2 层）触发 cross_layer_seam；纯测试文件不误触发
      fs.writeFileSync(path.join(root, 'tests/unit/components/Cart.test.js'), '// v2\n');
      fs.writeFileSync(path.join(root, 'tests/unit/services/billing.test.js'), '// v2\n');
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.touched_layers).toEqual([]);
      expect(out.cross_layer_seam).toBe(false);
      git(root, ['checkout', '--', 'tests/unit/components/Cart.test.js', 'tests/unit/services/billing.test.js']);

      fs.writeFileSync(path.join(root, 'src/components/Cart.js'), '// v2\n');
      fs.writeFileSync(path.join(root, 'src/services/billing.js'), '// v2\n');
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.touched_layers).toEqual(['frontend', 'backend']);
      expect(out.cross_layer_seam).toBe(true);
      expect(out.lite_eligible).toBe(false);
      git(root, ['checkout', '--', 'src/components/Cart.js', 'src/services/billing.js']);

      // 4) supply_chain_or_release：CI test workflow、prefix Dockerfile、requirements/prod.txt、feature-flags.mjs 与重命名移出均触发；tests/fixtures/package.json 不误触发
      fs.writeFileSync(path.join(root, 'tests/fixtures/package.json'), '{"a":1}\n');
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.supply_chain_or_release).toBe(false);
      git(root, ['checkout', '--', 'tests/fixtures/package.json']);

      for (const scFile of ['package.json', '.github/workflows/ci-test.yml', 'web.Dockerfile', 'requirements/prod.txt', 'feature-flags.mjs']) {
        fs.writeFileSync(path.join(root, scFile), '# v2\n');
        const scOut = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
        expect({ scFile, flag: scOut.supply_chain_or_release, lite: scOut.lite_eligible }).toEqual({
          scFile,
          flag: true,
          lite: false,
        });
        git(root, ['checkout', '--', scFile]);
      }

      // 将 .github/workflows/ci-test.yml 重命名移出敏感目录时，旧路径 (from) 仍应触发 supply_chain_or_release
      fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
      git(root, ['mv', '.github/workflows/ci-test.yml', 'docs/ci.yml.bak']);
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.supply_chain_or_release).toBe(true);
      git(root, ['reset', '--hard', base]);

      // 5) reviewability_warning：>400 行（含 .vue 等全栈后缀）触发 oversized_diff_consider_split
      fs.writeFileSync(path.join(root, 'src/big.vue'), '<div>x</div>\n'.repeat(405));
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.reviewability_warning).toBe('oversized_diff_consider_split');
      git(root, ['checkout', '--', 'src/big.vue']);

      // 6) reviewability_warning：>=5 重命名 + >=150 行触发 mixed_rename_and_behavior_consider_split
      for (let i = 1; i <= 5; i += 1) {
        git(root, ['mv', `src/ren_${i}.js`, `src/renamed_${i}.js`]);
      }
      fs.writeFileSync(path.join(root, 'src/big.js'), 'const b = 2;\n'.repeat(160));
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.reviewability_warning).toBe('mixed_rename_and_behavior_consider_split');
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  test('scope helper detects high_fanin_files from root and subdirs, enforces word-boundary/code-only/generic-upgrade, and verifies positive+negative cached/head isolation', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-review-fanin-'));
    try {
      git(root, ['init', '-q']);
      git(root, ['config', 'user.email', 'test@example.com']);
      git(root, ['config', 'user.name', 'Test']);

      for (const rel of [
        'src/core/token_budget.js',
        'src/core/order.js',
        'src/helpers/utils.js',
        'src/index.js',
        'dir_a/a.js',
        'dir_b/b.js',
        'dir_c/c.js',
        'docs/guide/ref1.md',
        'docs/guide2/ref2.md',
        'docs/guide3/ref3.md',
      ]) {
        fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      }
      fs.writeFileSync(path.join(root, 'src/core/token_budget.js'), 'module.exports = 100;\n');
      fs.writeFileSync(path.join(root, 'src/core/order.js'), 'module.exports = 1;\n');
      fs.writeFileSync(path.join(root, 'src/helpers/utils.js'), 'module.exports = 1;\n');
      fs.writeFileSync(path.join(root, 'src/index.js'), 'module.exports = 1;\n');
      // 3 个外部代码目录引用 token_budget 与 helpers/utils，但对 order 仅含子串 border/reorder（-w 不应误命中）
      fs.writeFileSync(path.join(root, 'dir_a/a.js'), 'require("../src/core/token_budget"); require("../src/helpers/utils"); const border = 1;\n');
      fs.writeFileSync(path.join(root, 'dir_b/b.js'), 'require("../src/core/token_budget"); require("../src/helpers/utils"); const reorder = 1;\n');
      fs.writeFileSync(path.join(root, 'dir_c/c.js'), 'require("../src/core/token_budget"); require("../src/helpers/utils"); const ordered = 1;\n');
      // 3 个纯 .md 散文目录提及 order，不应计入运行时代码扇入
      fs.writeFileSync(path.join(root, 'docs/guide/ref1.md'), 'See order details\n');
      fs.writeFileSync(path.join(root, 'docs/guide2/ref2.md'), 'See order details\n');
      fs.writeFileSync(path.join(root, 'docs/guide3/ref3.md'), 'See order details\n');
      git(root, ['add', '.']);
      git(root, ['commit', '-qm', 'base']);
      const base = git(root, ['rev-parse', 'HEAD']).stdout.trim();

      // 1) 通用名 src/index.js 与仅被子串/散文提及的 order.js 均不误触发
      fs.writeFileSync(path.join(root, 'src/index.js'), 'module.exports = 2;\n');
      fs.writeFileSync(path.join(root, 'src/core/order.js'), 'module.exports = 2;\n');
      let out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.high_fanin_files).toEqual([]);
      expect(out.fanin_probe_degraded).toBe(false);
      expect(out.lite_eligible).toBe(true);
      git(root, ['checkout', '--', 'src/index.js', 'src/core/order.js']);

      // 2) 两段路径升级：helpers/utils.js 精准命中 3 目录
      fs.writeFileSync(path.join(root, 'src/helpers/utils.js'), 'module.exports = 2;\n');
      out = JSON.parse(runPython(reviewScope, ['--base', base], { cwd: root }).stdout);
      expect(out.high_fanin_files).toEqual([{ path: 'src/helpers/utils.js', ref_dir_count: 3 }]);
      expect(out.lite_eligible).toBe(false);
      git(root, ['checkout', '--', 'src/helpers/utils.js']);

      // 3) 从子目录 cwd 调用也能全仓检测 token_budget.js（验证 -- :/ 全仓搜索）
      fs.writeFileSync(path.join(root, 'src/core/token_budget.js'), 'module.exports = 200;\n');
      const subdirOut = JSON.parse(
        runPython(reviewScope, ['--base', base], { cwd: path.join(root, 'src/core') }).stdout,
      );
      expect(subdirOut.high_fanin_files).toEqual([{ path: 'src/core/token_budget.js', ref_dir_count: 3 }]);
      expect(subdirOut.fanin_probe_degraded).toBe(false);
      expect(subdirOut.lite_eligible).toBe(false);

      // 4) 正向验证 --cached（暂存态）与 --head（远端提交态）均能命中并剥离 <head>: 前缀
      git(root, ['add', 'src/core/token_budget.js']);
      const positiveCached = JSON.parse(
        runPython(reviewScope, ['--base', base, '--cached'], { cwd: path.join(root, 'src/core') }).stdout,
      );
      expect(positiveCached.high_fanin_files).toEqual([{ path: 'src/core/token_budget.js', ref_dir_count: 3 }]);
      expect(positiveCached.fanin_probe_degraded).toBe(false);
      expect(positiveCached.lite_eligible).toBe(false);

      git(root, ['commit', '-qm', 'edit token_budget']);
      const headWithFanin = git(root, ['rev-parse', 'HEAD']).stdout.trim();
      const positiveRemote = JSON.parse(
        runPython(reviewScope, ['--base', base, '--head', headWithFanin], { cwd: path.join(root, 'src/core') }).stdout,
      );
      expect(positiveRemote.high_fanin_files).toEqual([{ path: 'src/core/token_budget.js', ref_dir_count: 3 }]);
      expect(positiveRemote.fanin_probe_degraded).toBe(false);
      expect(positiveRemote.lite_eligible).toBe(false);

      // 5) 反向隔离：工作树未提交引用绝不泄漏进 --head 或 --cached
      fs.mkdirSync(path.join(root, 'src/leaf'), { recursive: true });
      fs.writeFileSync(path.join(root, 'src/leaf/isolated_helper.js'), 'module.exports = 1;\n');
      git(root, ['add', 'src/leaf/isolated_helper.js']);
      git(root, ['commit', '-qm', 'add leaf']);
      const leafBase = git(root, ['rev-parse', 'HEAD']).stdout.trim();

      fs.writeFileSync(path.join(root, 'src/leaf/isolated_helper.js'), 'module.exports = 2;\n');
      git(root, ['add', 'src/leaf/isolated_helper.js']);
      git(root, ['commit', '-qm', 'edit leaf']);
      const leafHead = git(root, ['rev-parse', 'HEAD']).stdout.trim();

      fs.writeFileSync(path.join(root, 'dir_a/a.js'), 'require("../src/leaf/isolated_helper");\n');
      fs.writeFileSync(path.join(root, 'dir_b/b.js'), 'require("../src/leaf/isolated_helper");\n');
      fs.writeFileSync(path.join(root, 'dir_c/c.js'), 'require("../src/leaf/isolated_helper");\n');

      const remoteOut = JSON.parse(
        runPython(reviewScope, ['--base', leafBase, '--head', leafHead], { cwd: root }).stdout,
      );
      expect(remoteOut.high_fanin_files).toEqual([]);
      expect(remoteOut.fanin_probe_degraded).toBe(false);
      expect(remoteOut.lite_eligible).toBe(true);

      fs.writeFileSync(path.join(root, 'src/leaf/isolated_helper.js'), 'module.exports = 3;\n');
      git(root, ['add', 'src/leaf/isolated_helper.js']);
      const cachedOut = JSON.parse(
        runPython(reviewScope, ['--base', leafBase, '--cached'], { cwd: root }).stdout,
      );
      expect(cachedOut.high_fanin_files).toEqual([]);
      expect(cachedOut.fanin_probe_degraded).toBe(false);
      expect(cachedOut.lite_eligible).toBe(true);

      // 6) 超过 FANIN_MAX_FILES (25) 触发截断时必须 fail-closed：fanin_probe_degraded=true 且 lite_eligible=false
      git(root, ['reset', '--hard', leafHead]);
      fs.mkdirSync(path.join(root, 'src/bulk'), { recursive: true });
      for (let i = 1; i <= 26; i += 1) {
        fs.writeFileSync(path.join(root, `src/bulk/mod_${String(i).padStart(2, '0')}.js`), 'module.exports = 1;\n');
      }
      git(root, ['add', 'src/bulk']);
      git(root, ['commit', '-qm', 'add 26 files']);
      const bulkBase = git(root, ['rev-parse', 'HEAD']).stdout.trim();
      for (let i = 1; i <= 26; i += 1) {
        // 每文件 1 行改动 -> 总计 26 行 <= 39 行，验证 lite_eligible 仅靠 fanin_probe_degraded 闭环拒绝
        fs.writeFileSync(path.join(root, `src/bulk/mod_${String(i).padStart(2, '0')}.js`), 'module.exports = 1;\n// x\n');
      }
      const bulkOut = JSON.parse(runPython(reviewScope, ['--base', bulkBase], { cwd: root }).stdout);
      expect(bulkOut.exec_lines).toBe(26);
      expect(bulkOut.fanin_probe_degraded).toBe(true);
      expect(bulkOut.lite_eligible).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

// 与 tests/unit/spec-code-review-prevention.test.js 的草稿同形：标题与影响说明带中文。
function claimableReport() {
  return {
    mode: 'agent', status: 'complete', run_id: 'review-stdin', verdict: 'Ready to merge',
    reviewers: ['correctness'], mutation_policy: 'report-only',
    findings: [{
      '#': 1, file: 'price.js', line: 1, title: '金额错误', severity: 'P2',
      confidence: 100, owner: 'downstream-resolver', autofix_class: 'manual',
      pre_existing: false, requires_verification: true, reviewers: ['correctness'],
      why_it_matters: '零金额显示为小计', protected_subject: 'public-contract',
      evidence: ['price.js:1 return amount || subtotal'], first_evidence: 'price.js:1 return amount || subtotal',
    }],
    scope: { target: 'worktree', base: 'a', head_sha: 'b', diff_sha256: `sha256:${'a'.repeat(64)}`, files_changed: 1, changed_files: ['price.js'] },
    coverage: {
      validation: { dispatched: 1 }, scenario_capability: 'full', reviewed_files: ['price.js'], required_gaps: [],
      high_risk: false, behavior_checks: [], verification_evidence: { status: 'not-produced', closeout_verdict: 'not-run', checks: [] },
    },
  };
}

function finding(overrides = {}) {
  const reviewer = overrides.reviewer || 'correctness';
  const source = {
    reviewer,
    findings: [{
      title: overrides.title || 'Missing owner check',
      severity: 'P1',
      file: 'src/orders.js',
      line: 42,
      confidence: overrides.confidence === undefined ? 75 : overrides.confidence,
      autofix_class: 'gated_auto',
      owner: 'downstream-resolver',
      requires_verification: true,
      pre_existing: false,
      first_evidence: 'src/orders.js:42 -- lookup(input.id)',
    }],
    residual_risks: [],
    testing_gaps: [],
  };
  if (overrides.independence_verified !== undefined) {
    source.independence_verified = overrides.independence_verified;
  }
  return source;
}

function runPython(script, args, options = {}) {
  return spawnSync('bash', [pythonWrapper, script, ...args], {
    cwd: options.cwd || repoRoot,
    input: options.input,
    env: options.env,
    encoding: 'utf8',
  });
}

function git(cwd, args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr);
  return result;
}

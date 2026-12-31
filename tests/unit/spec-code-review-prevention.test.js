'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const scripts = path.resolve(__dirname, '../../skills/spec-code-review/scripts');
function invoke(script, args, payload, cwd) {
  const output = execFileSync('bash', [path.join(scripts, 'run-python.sh'), path.join(scripts, script), ...args], {
    cwd, input: JSON.stringify(payload), encoding: 'utf8',
  });
  return JSON.parse(output);
}

function mechanics(payload, ...args) {
  return invoke('findings-mechanics.py', args, payload);
}

function draft(severities = []) {
  const findings = severities.map((severity, i) => ({
    '#': i + 1, file: 'price.js', line: i + 1, title: `金额错误 ${i}`, severity,
    confidence: 100, owner: 'downstream-resolver', autofix_class: 'manual',
    pre_existing: false, requires_verification: true, reviewers: ['correctness'],
    why_it_matters: '零金额显示为小计', protected_subject: 'public-contract',
    evidence: ['price.js:1 return amount || subtotal'], first_evidence: 'price.js:1 return amount || subtotal',
  }));
  return {
    mode: 'agent', status: 'complete', run_id: 'review-1', verdict: 'Ready to merge',
    reviewers: ['correctness'], mutation_policy: 'report-only', findings,
    scope: { target: 'worktree', base: 'a', head_sha: 'b', diff_sha256: `sha256:${'a'.repeat(64)}`, files_changed: 1, changed_files: ['price.js'] },
    coverage: {
      validation: { dispatched: findings.length }, scenario_capability: 'full',
      reviewed_files: ['price.js'], required_gaps: [], high_risk: false, behavior_checks: [],
      verification_evidence: { status: 'not-produced', closeout_verdict: 'not-run', checks: [] },
    },
  };
}

function bound(report) {
  const dispatches = mechanics(report, '--claims').map(pair => ({
    ...pair, validator: `validator-${pair.finding_number}`, job_id: `job-${pair.finding_number}`, outcome: 'completed',
  }));
  const validations = dispatches.map(({ outcome, ...pair }) => ({
    ...pair, status: 'confirmed', protected_subject: 'public-contract', reason: '实际返回小计',
  }));
  return { report, dispatches, validations };
}

function finish(payload) {
  return mechanics(payload, '--finalize');
}

describe('审查出口与回执', () => {
  test.each([['P0', 'Not ready'], ['P1', 'Not ready'], ['P2', 'Ready with fixes']])('%s 的就绪上限', (severity, expected) => {
    const result = finish(bound(draft([severity])));
    expect(result.verdict).toBe(expected);
    expect(result.actionable_findings).toHaveLength(1);
  });

  test.each([
    ['缺统计', p => delete p.report.coverage.validation],
    ['缺派发', p => delete p.dispatches],
    ['数量矛盾', p => { p.report.coverage.validation.dispatched = 1; }],
    ['复用任务', p => { p.dispatches[1].job_id = p.dispatches[0].job_id; }],
    ['复用验证者', p => { p.dispatches[1].validator = p.dispatches[0].validator; }],
    ['派发摘要过期', p => { p.dispatches[0].claim_sha256 = 'old'; }],
    ['验证未完成', p => { p.dispatches[0].outcome = 'timeout'; }],
    ['回执错位', p => { p.validations[0].job_id = 'job-2'; }],
    ['验证者不匹配', p => { p.validations[0].validator = 'other'; }],
  ])('%s 不得全部确认', (_label, corrupt) => {
    const payload = bound(draft(['P1', 'P1']));
    const control = finish(payload);
    expect(control.actionable_findings).toHaveLength(2);
    corrupt(payload);
    const result = finish(payload);
    expect(result.actionable_findings.length).toBeLessThan(2);
    expect(result.findings.some(item => item.validation_status === 'unresolved')).toBe(true);
  });

  test('受保护主张只接受已定位的反证', () => {
    const payload = bound(draft(['P0']));
    const record = payload.validations[0];
    Object.assign(record, { status: 'rejected', reason: '全套测试通过' });
    for (const counterevidence of [null, {}, { kind: 'source', ref: '全套测试通过' }, { kind: 'test', ref: 'suite' }]) {
      record.counterevidence = counterevidence;
      expect(finish(payload).findings[0]?.validation_status).toBe('unresolved');
    }
    record.counterevidence = { kind: 'source', ref: 'caller.js:23' };
    record.reason = '调用方在进入此分支前已单独处理零金额';
    expect(finish(payload).findings).toHaveLength(0);
  });

  test.each([
    ['范围不完整', c => { c.scenario_capability = 'partial'; }],
    ['显式任务门禁', c => { c.task_scope = { required_gate_eligible: false }; }],
    ['覆盖缺失', c => { c.reviewed_files = []; }],
    ['同数错路径', c => { c.reviewed_files = ['other.js']; }],
    ['必要需求遗漏', c => { c.required_gaps = ['R3']; }],
    ['高风险缺反例', c => { c.high_risk = true; }],
    ['检查未解决', c => { c.behavior_checks = [{ status: 'gap' }]; }],
    ['必要验证失败', c => { c.verification_evidence = { status: 'recorded', closeout_verdict: 'verified', checks: [{ status: 'failed' }] }; }],
    ['验证降级', c => { c.verification_evidence = { status: 'degraded', closeout_verdict: 'degraded' }; }],
  ])('零发现仍拦截%s', (_label, change) => {
    const report = draft();
    change(report.coverage);
    expect(finish({ report }).verdict).toBe('Not ready');
  });

  test('已完成反例检查的高风险零发现仍可就绪', () => {
    const report = draft();
    report.coverage.high_risk = true;
    report.coverage.behavior_checks.push({ invariant: '显式零保留', trigger: '零金额', consumer: '显示总计', evidence: 'test.js:5', status: 'checked' });
    expect(finish({ report }).verdict).toBe('Ready to merge');
  });

  test('不能用缺失目标、虚报派发或未对账命令取得就绪', () => {
    const report = draft();
    const evidence = { status: 'recorded', run_summary_ref: 'logs/summary.json', closeout_verdict: 'verified',
      checks: [{ id: 'total', status: 'passed' }] };
    report.coverage.verification_evidence = evidence;
    expect(finish({ report }).verdict).toBe('Ready to merge');
    for (const extra of [{ ran: false }, { exit_code: 2 }, { id: '' }]) {
      evidence.checks = [{ id: 'total', status: 'passed', ...extra }];
      expect(finish({ report }).verdict).toBe('Not ready');
    }
    evidence.checks = [{ id: 'total', status: 'passed' }];
    report.coverage.validation.dispatched = 1;
    expect(finish({ report }).verdict).toBe('Not ready');
    report.coverage.validation.dispatched = 0;
    delete report.scope.target;
    expect(finish({ report }).verdict).toBe('Not ready');
  });

  test('暂存区只能报告，不能转交自动修复', () => {
    const report = draft(['P1']);
    report.scope.target = 'index';
    expect(finish(bound(report)).actionable_findings).toEqual([]);
    report.mode = 'default';
    report.mutation_policy = 'apply-fixes';
    expect(() => finish(bound(report))).toThrow();
  });

  test('修复销项绑定对应编号、改后差异和实际通过的检查', () => {
    const report = draft(['P1']);
    report.mode = 'default';
    report.mutation_policy = 'apply-fixes';
    const payload = bound(report);
    payload.applied_numbers = [1];
    expect(() => finish(payload)).toThrow();
    report.coverage.verification_evidence = { status: 'recorded', run_summary_ref: 'logs/summary.json',
      closeout_verdict: 'verified', checks: [{ id: 'total', status: 'passed' }] };
    const fixed = { finding_number: 1, claim_sha256: payload.validations[0].claim_sha256, check_ids: ['total'] };
    payload.post_fix = { diff_sha256: `sha256:${'b'.repeat(64)}`, rechecked: [fixed] };
    expect(finish(payload).actionable_findings).toEqual([]);
    expect(finish(payload).verdict).toBe('Ready to merge');
    for (const extra of [{ claim_sha256: 'old' }, { finding_number: 2 }, { check_ids: ['other'] }]) {
      payload.post_fix.rechecked = [{ ...fixed, ...extra }];
      expect(() => finish(payload)).toThrow();
    }
    payload.post_fix.rechecked = [fixed];
    payload.post_fix.diff_sha256 = report.scope.diff_sha256;
    expect(() => finish(payload)).toThrow();
  });

  test('直接确认仅限机械事实，旧独立回执需重验', () => {
    const report = draft(['P2']);
    report.findings[0].protected_subject = null;
    report.coverage.validation.dispatched = 0;
    const payload = bound(report);
    payload.dispatches = [];
    Object.assign(payload.validations[0], { validator: 'direct', mechanical: true, protected_subject: null });
    delete payload.validations[0].job_id;
    expect(finish(payload).actionable_findings).toHaveLength(1);
    const old = bound(draft(['P1']));
    delete old.dispatches;
    expect(finish(old).actionable_findings).toHaveLength(0);
  });

  test('相同指纹的引文和影响按稳定顺序保留，紧急弱证据单独补证', () => {
    const rows = ['a', 'b'].map(reviewer => ({
      reviewer, residual_risks: [], testing_gaps: [], findings: [{ ...draft(['P1']).findings[0],
        first_evidence: reviewer, evidence: [reviewer, '共同证据'], why_it_matters: `影响${reviewer}` }],
    }));
    const first = mechanics(rows).findings[0];
    expect(first).toEqual(mechanics([...rows].reverse()).findings[0]);
    expect(first.evidence).toEqual(['a', '共同证据', 'b']);
    expect(first.why_it_matters).toContain('影响b');
    rows[0].reviewer = 'fast-pass';
    const folded = mechanics([rows[0]]);
    expect(folded.findings).toHaveLength(0);
    expect(folded.needs_evidence[0].title).toBe(rows[0].findings[0].title);
  });
});

describe('实际 Git 审查对象', () => {
  let cwd;
  function git(...args) { return execFileSync('git', args, { cwd, encoding: 'utf8' }); }
  function scope(...args) { return invoke('review-scope.py', args, null, cwd); }
  function write(name, text) { fs.writeFileSync(path.join(cwd, name), text); }
  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'review-index-'));
    git('init', '-q');
    git('config', 'user.email', 'fixture@example.invalid');
    git('config', 'user.name', 'Fixture');
    git('config', 'diff.renames', 'false');
    write('price.js', 'module.exports = (x, y) => x * y;\n');
    write('main.js', "console.log(require('./price')(2, 3));\n");
    git('add', '.');
    git('-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'base');
  });
  afterEach(() => fs.rmSync(cwd, { recursive: true, force: true }));

  test('重命名保留旧消费者路径，正常迁移后入口能运行', () => {
    git('mv', 'price.js', '新 价格.js');
    const result = scope('--base', 'HEAD');
    expect(result.renamed_files).toEqual([{ from: 'price.js', to: '新 价格.js' }]);
    expect(result.deleted_files).toEqual([]);
    const run = () => execFileSync(process.execPath, ['main.js'], { cwd, encoding: 'utf8', stdio: 'pipe' });
    expect(run).toThrow();
    write('main.js', "console.log(require('./新 价格')(2, 3));\n");
    expect(run().trim()).toBe('6');
  });

  test.each([
    ['缺失旧路径', { change_kind: 'renamed' }],
    ['旧路径为 null', { change_kind: 'renamed', old_path: null }],
    ['非重命名携带旧路径', { change_kind: 'modified', old_path: 'price.js' }],
    ['新增路径类型错误', { change_kind: 'added', path: ['新 价格.js'] }],
  ])('任务审查拒绝错误归属：%s', (_label, invalid) => {
    git('mv', 'price.js', '新 价格.js');
    const snapshot = scope('--base', 'HEAD');
    const [{ from, to }] = snapshot.renamed_files;
    const digest = 'sha256:' + 'b'.repeat(64);
    const report = draft();
    Object.assign(report.scope, {
      target: 'task', task_id: 'T1', task_pack_digest: digest,
      changed_files: [from, to], files_changed: 2,
    });
    report.coverage.reviewed_files = [from, to];
    const rename = { path: to, old_path: from, change_kind: 'renamed' };
    const task = {
      task_id: 'T1', expected_task_pack_digest: digest, observed_task_pack_digest: digest,
      task_diff_isolation: 'exact-file', required_gate_eligible: true,
      task_delta_files: [rename], task_owned_untracked_files: [],
    };
    report.coverage.task_scope = task;
    expect(finish({ report }).verdict).toBe('Ready to merge');
    // Git 把旧路径单列在 renamed_files。仅核对目标路径会漏掉旧消费者。
    if (invalid.change_kind === 'renamed') {
      report.scope.changed_files = snapshot.changed_files;
      report.scope.files_changed = snapshot.files_changed;
      report.coverage.reviewed_files = snapshot.changed_files;
    }
    task.task_delta_files = [{ path: to, ...invalid }];
    const result = finish({ report });
    expect(result.verdict).toBe('Not ready');
    expect(result.coverage.task_scope.required_gate_eligible).toBe(false);
    report.findings = draft(['P2']).findings;
    report.findings[0].file = to;
    report.coverage.validation.dispatched = 1;
    expect(finish(bound(report)).actionable_findings).toEqual([]);
  });

  test('工作区抵消暂存变更时分别冻结，检测后续索引漂移', () => {
    write('price.js', 'module.exports = (x, y) => x + y;\n');
    git('add', 'price.js');
    git('restore', '--source=HEAD', '--worktree', 'price.js');
    const local = scope('--base', 'HEAD');
    expect(local.changed_files).toEqual([]);
    expect(local.index_worktree_delta).toEqual(['price.js']);
    const staged = scope('--base', 'HEAD', '--cached', '--snapshot-out', 'staged.json');
    expect(staged.target).toBe('index');
    expect(staged.changed_files).toEqual(['price.js']);
    expect(staged.diff_sha256).not.toBe(local.diff_sha256);
    expect(scope('--verify-snapshot', 'staged.json').mutation_detected).toBe(false);
    write('price.js', 'changed\n');
    expect(scope('--verify-snapshot', 'staged.json').mutated_paths).toEqual(['price.js']);
    git('restore', '--source=HEAD', '--worktree', 'price.js');
    git('add', 'price.js');
    expect(scope('--verify-snapshot', 'staged.json').index_changed).toBe(true);
  });

  test('索引和远端知识库均以审查对象为准，拒绝混合输入', () => {
    fs.mkdirSync(path.join(cwd, 'docs/solutions'), { recursive: true });
    write('docs/solutions/note.md', '本地资料');
    expect(scope('--base', 'HEAD', '--cached').has_learnings_corpus).toBe(false);
    git('add', 'docs');
    expect(scope('--base', 'HEAD', '--cached').has_learnings_corpus).toBe(true);
    expect(scope('--base', 'HEAD', '--head', 'HEAD').has_learnings_corpus).toBe(false);
    expect(scope('--base', 'HEAD', '--cached', '--head', 'HEAD').status).toBe('unknown');
    expect(scope('--base', 'HEAD', '--cached', '--include-untracked', 'new.js').status).toBe('unknown');
  });

  test('存在未合并路径时不能冻结可用的索引', () => {
    const oid = git('rev-parse', 'HEAD:price.js').trim();
    execFileSync('git', ['update-index', '--index-info'], { cwd,
      input: `0 ${'0'.repeat(oid.length)}\tprice.js\n100644 ${oid} 2\tprice.js\n` });
    expect(scope('--base', 'HEAD', '--cached').status).toBe('unknown');
  });
});

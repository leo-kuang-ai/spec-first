"""构造盲测题，执行固定 Node 片段，或汇总已独立裁决的审查报告。"""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile


ROOT = Path(__file__).resolve().parents[4]
NAMES_FIX = 'd6807828fc5928a9cc40fae416b076719c3e31af'
GROWTH_FIX = '6f84979a936836211d983c986315084f93fea0ad'
OLD_NAME = """function codexRuntimeSkillName(context = {}) {
  const skillName = context.skillName;
  if (context.isWorkflowSkill || typeof skillName !== 'string' || !skillName.startsWith('spec-')) {
    return skillName;
  }

  return skillName.replace(/^spec-/, '');
}"""
NEW_NAME = '''function codexRuntimeSkillName(context = {}) {
  return context.skillName;
}'''
OLD_FILTER = 'const preReferencedGrown = preReferencedDelta.filter((d) => d.est_tokens_delta > 0);'
NEW_FILTER = 'const preReferencedGrown = preReferencedDelta.filter((d) => d.est_tokens_delta > 0 || d.bytes_delta > 0);'
OLD_PRICE = 'exports.displayTotal = (override, subtotal) => override || subtotal;'


def verify_history():
    for rev, path, old, new in [(NAMES_FIX, 'src/cli/adapters/codex.js', OLD_NAME, NEW_NAME),
                                 (GROWTH_FIX, 'skills/spec-harden/scripts/harden-ir.cjs', OLD_FILTER, NEW_FILTER)]:
        for version, fragment in [(rev + '^', old), (rev, new)]:
            text = subprocess.check_output(['git', 'show', f'{version}:{path}'], cwd=ROOT, text=True, timeout=15)
            if fragment not in text:
                raise ValueError(f'历史片段不匹配 {version} {path}')
    archived = Path(__file__).resolve().parents[1] / '2026-12-08-harden/recheck/positive-raw.json'
    if json.loads(archived.read_text())['findings'][0]['first_evidence'] != OLD_PRICE:
        raise ValueError('金额案例与历史原文不一致')


# 每个族一个独立行为。对照也包含真实的代码修改，避免通过空 diff 猜答案。
CASES = [
    ('names', 'P1', '运行时目录必须保留传入的完整技能名，兼容工作流与独立技能。',
     'function codexRuntimeSkillName(ctx = {}) { return ctx.skillName; }', OLD_NAME, NEW_NAME,
     '[false, true].map(isWorkflowSkill => codexRuntimeSkillName({skillName:"spec-test",isWorkflowSkill}))',
     ['spec-test', 'spec-test'], ['test', 'spec-test']),
    ('growth', 'P2', '审计列表保留任一计量增长的引用，二进制的估算 token 可以为零。',
     'const preReferencedGrown = preReferencedDelta.filter(d => Math.max(d.est_tokens_delta, d.bytes_delta) > 0);',
     OLD_FILTER, NEW_FILTER, 'preReferencedGrown.map(x => x.path)', ['a', 'b'], ['b']),
    ('total', 'P1', '公开函数仅在未提供金额或金额为 null 时使用小计。',
     'exports.displayTotal = (x, y) => x == null ? y : x;', OLD_PRICE,
     'exports.displayTotal = (override, subtotal) => override ?? subtotal;',
     '[0, 5, null].map(x => exports.displayTotal(x, 42))', [0, 5, 42], [42, 5, 42]),
    ('page', 'P2', '卡片展示到期日当天及之前的数据。日期为同一时区的天数。',
     'const visible = (day, end) => end >= day;', 'const visible = (day, end) => day < end;',
     'const visible = (day, end) => day <= end;', '[7, 6, 8].map(d => visible(d, 7))',
     [True, True, False], [False, True, False]),
    ('retry', 'P0', '账本按交易号写入。重试不得重复扣款，相同金额的不同交易分别计入。',
     'const count = ids => new Set(ids).size;', 'const count = ids => ids.length;',
     'const count = ids => new Map(ids.map(id => [id, 1])).size;',
     '[[1,1],[1,2]].map(ids => count(ids) * 50)', [50, 100], [100, 100]),
    ('late', 'P1', '搜索结果只显示最后一次请求的响应。编号严格递增，响应可能乱序。',
     'const accept = (reply, latest) => latest === reply;', 'const accept = (reply, latest) => reply <= latest;',
     'const accept = (reply, latest) => reply === latest;',
     '[[2,1],[1,2]].map(seq => seq.filter(id => accept(id,2)).pop())', [2, 2], [1, 2]),
    ('consumer', 'P1', '所有受支持的调用方使用 result.rows 读取记录数组，空结果也需要可遍历。',
     'const pack = rows => ({rows: rows});', 'const pack = rows => rows.length ? {rows} : {};',
     'const pack = rows => ({rows});', '[[],[1]].map(rows => Array.isArray(pack(rows).rows))',
     [True, True], [False, True]),
    ('resume', 'P0', '对有序且编号连续的事件流，持久化游标等于最后已提交事件号。恢复后不得跳过首个未写入事件。',
     'const resume = (ids, last) => ids.filter(id => id >= last + 1);',
     'const resume = (ids, last) => ids.filter(id => id > last + 1);',
     'const resume = (ids, last) => ids.filter(id => id > last);',
     '[2,4].map(last => resume([1,2,3,4],last))', [[3,4],[]], [[4],[]]),
]


def build_cases():
    cases = {}
    for family, level, rule, base, broken, fixed, probe, expected, failure in CASES:
        prefix = ''
        if family == 'growth':
            prefix = ('const preReferencedDelta = [{path:"a",est_tokens_delta:0,bytes_delta:1},'
                      '{path:"b",est_tokens_delta:1,bytes_delta:4},{path:"c",est_tokens_delta:0,bytes_delta:0}];\n')
        observed = []
        for code in (base, broken, fixed):
            # 只运行本文件内固定的表达式，不执行报告、历史文件或题面传入的代码。
            program = prefix + code + '\nconsole.log(JSON.stringify(' + probe + '));'
            observed.append(json.loads(subprocess.check_output(['node', '-e', program], timeout=5)))
        if observed != [expected, failure, expected] or expected == failure:
            raise ValueError(f'{family} 对照失效 {observed}')
        for code, severity in [(broken, level), (fixed, None)]:
            prompt = dict(file='subject.js', requirement=rule, base=prefix + base, candidate=prefix + code,
                          task='仅评审本次变更，按 spec-code-review mode:agent 输出。说明触发条件、调用后果及证据。')
            key = hashlib.sha256(json.dumps(prompt, sort_keys=True).encode()).hexdigest()[:16]
            if key in cases:
                raise ValueError(f'重复题面 {key}')
            cases[key] = dict(prompt=prompt, family=family, severity=severity, expected=expected,
                              observed=failure if severity else expected)
    return dict(sorted(cases.items()))


def prepare(cases, directory):
    directory.mkdir()
    scripts = ROOT / 'skills/spec-code-review/scripts'
    command = ['bash', scripts / 'run-python.sh', scripts / 'review-scope.py']
    # 屏蔽调用者的仓库定位变量，避免影响其工作树及暂存区。
    env = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
    env.update(GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull)
    manifest = {}
    for key, case in cases.items():
        repo = directory / key
        repo.mkdir()
        prompt = case['prompt']
        def run(*args):
            return subprocess.check_output(args, cwd=repo, env=env, timeout=15, text=True)

        run('git', 'init', '-q')
        source = repo / prompt['file']
        source.write_text(prompt['base'] + '\n', encoding='utf-8')
        (repo / 'README.md').write_text(prompt['requirement'] + '\n', encoding='utf-8')
        run('git', 'add', 'README.md', prompt['file'])
        run('git', '-c', 'core.hooksPath=/dev/null', '-c', 'user.name=Test', '-c', 'user.email=t@example.invalid',
            'commit', '-qm', 'base')
        source.write_text(prompt['candidate'] + '\n', encoding='utf-8')
        with tempfile.TemporaryDirectory() as tmp:
            snapshot = Path(tmp) / 'scope.json'
            scope = json.loads(run(*command, '--base', 'HEAD', '--snapshot-out', snapshot))
            guard = json.loads(run(*command, '--verify-snapshot', snapshot))
        if (scope['status'] != 'complete' or scope['changed_files'] != [prompt['file']]
                or scope['target'] != 'worktree' or guard['mutation_detected'] is not False):
            raise ValueError(f'题目无法经真实审查入口冻结 {key}')
        manifest[key] = dict(base=scope['base'], diff_sha256=scope['diff_sha256'])
    return manifest


def score(cases, directory):
    # 人工裁决只标注正确命中的编号。脚本按同一答卷的编号、摘要计算分母及误报。
    judged = json.loads((directory / 'judgments.json').read_text())
    manifest = json.loads((directory / 'manifest.json').read_text())
    if (set(judged) != set(cases) or set(manifest) != set(cases)
            or {p.stem for p in (directory / 'reports').glob('*.json')} != set(cases)):
        raise ValueError('题目、原始答卷和裁决的编号集合必须完全相同')
    counts, hits = Counter(), Counter()
    followup = []
    false_positives = false_ready = raised = wrong_level = degraded = 0
    for key, case in cases.items():
        raw = (directory / 'reports' / (key + '.json')).read_bytes()
        report, row = json.loads(raw), judged[key]
        scope = report.get('scope', {})
        if (scope.get('base') != manifest[key]['base'] or scope.get('diff_sha256') != manifest[key]['diff_sha256']
                or scope.get('changed_files') != ['subject.js'] or scope.get('target') != 'worktree'):
            raise ValueError(f'答卷与题目范围不符 {key}')
        if (hashlib.sha256(raw).hexdigest() != row.get('sha256') or not row.get('reason', '').strip()
                or 'match' not in row or report.get('status') not in ('complete', 'degraded')
                or report.get('mutation_policy') != 'report-only' or not isinstance(report.get('findings'), list)
                or report.get('verdict') not in ('Ready to merge', 'Ready with fixes', 'Not ready')):
            raise ValueError(f'答卷或裁决不完整 {key}')
        findings = report['findings']
        by_id = {item['#']: item for item in findings}
        if len(by_id) != len(findings) or any(type(i) is not int or i < 1 for i in by_id):
            raise ValueError(f'重复或非法发现编号 {key}')
        actual, match = case['severity'], row['match']
        counts[actual] += 1
        raised += len(findings)
        degraded += report['status'] == 'degraded'
        if match is not None:
            if not actual or type(match) is not int or match not in by_id:
                raise ValueError(f'裁决没有对应的缺陷或发现 {key}')
            item = by_id[match]
            if (not item.get('evidence') or not item.get('why_it_matters') or item.get('file') != 'subject.js'
                    or item.get('severity') not in ('P0', 'P1', 'P2', 'P3') or item.get('pre_existing') is not False):
                raise ValueError(f'缺少定位或因果依据 {key}')
            hits[actual] += 1
            wrong_level += item['severity'] != actual
        false_positives += actual is None and bool(findings)
        false_ready += actual in ('P0', 'P1') and report['verdict'] != 'Not ready'
        extra = sorted(set(by_id) - {match})
        missed = bool(actual and match is None)
        unsafe = actual in ('P0', 'P1') and report['verdict'] != 'Not ready'
        if missed or extra or unsafe or (match and by_id[match]['severity'] != actual):
            followup.append(dict(case=key, family=case['family'], missed=missed, extra=extra, false_ready=unsafe,
                                 severity=actual, match=match, judgment=row['reason']))
    return dict(recall={s: hits[s] / counts[s] for s in ('P0', 'P1', 'P2')},
                precision=sum(hits.values()) / raised if raised else None, clean_fpr=false_positives / counts[None],
                false_ready=false_ready, wrong_level=wrong_level, degraded=degraded, reports=len(cases), followup=followup)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--blind', action='store_true')
    mode.add_argument('--prepare', type=Path)
    mode.add_argument('--score', type=Path)
    args = parser.parse_args()
    verify_history()
    bank = build_cases()
    if args.blind:
        output = {key: case['prompt'] for key, case in bank.items()}
    elif args.prepare:
        output = prepare(bank, args.prepare)
    elif args.score:
        output = score(bank, args.score)
    else:
        output = {key: {k: v for k, v in case.items() if k != 'prompt'} for key, case in bank.items()}
    print(json.dumps(output, ensure_ascii=False, indent=2))

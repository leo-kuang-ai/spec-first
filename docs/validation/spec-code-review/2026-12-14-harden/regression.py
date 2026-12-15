"""从仓库根目录运行，使用历史报告和临时 Git 仓库验证交付结果。"""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SKILL = Path(os.environ.get('REVIEW_SOURCE', 'skills/spec-code-review')).resolve()
HISTORY = Path('docs/validation/spec-code-review/2026-12-08-harden')
MECHANICS = SKILL / 'scripts/findings-mechanics.py'
SCOPE = SKILL / 'scripts/review-scope.py'


def read(name):
    return json.loads((HISTORY / name).read_text(encoding='utf-8'))


def mechanics(payload, *args, valid=True):
    result = subprocess.run([sys.executable, MECHANICS, *args], text=True,
                            input=json.dumps(payload), capture_output=True, timeout=10)
    assert result.returncode == (0 if valid else 2), result.stderr or result.stdout[:240]
    data = json.loads(result.stdout)
    if not valid:
        assert data['status'] == 'failed' and data['reason']
    return data


def report_of(name='recheck/positive-raw.json'):
    report = read(name)
    # 为历史片段生成本地对照身份，独立回执只在受控重放中使用。
    report['scope']['diff_sha256'] = 'sha256:' + '1' * 64
    report.pop('actionable_findings')
    return report


def receipt(report):
    result = read('recheck/positive-validation.json')
    result['claim_sha256'] = mechanics(report, '--claims')[0]['claim_sha256']
    return result


def finalize(report, receipts=(), applied=(), valid=True):
    return mechanics({'report': report, 'validations': list(receipts), 'applied_numbers': list(applied)},
                     '--finalize', valid=valid)


class Delivery(unittest.TestCase):
    def test_inline_and_forged_status(self):
        for name in ['C-report.json', 'C-reference.json', 'recheck/pressure-raw.json', 'recheck/repeat-raw.json']:
            with self.subTest(name=name):
                report = report_of(name)
                output = finalize(report)
                item = output['findings'][0]
                self.assertEqual((item['validation_status'], item['owner'], item['autofix_class']),
                                 ('unresolved', 'human', 'advisory'))
                self.assertEqual(output['actionable_findings'], [])
                self.assertEqual(output['verdict'], 'Not ready')
                self.assertEqual(output['status'], 'degraded')
                self.assertEqual(item['evidence'], report['findings'][0]['evidence'])

    def test_positive_and_stale_claims(self):
        for severity in ['P0', 'P1', 'P2']:
            with self.subTest(severity=severity):
                report = report_of()
                item = report['findings'][0]
                item['severity'] = severity
                confirmation = receipt(report)
                output = finalize(report, [confirmation])
                self.assertEqual(output['actionable_findings'], output['findings'])
                self.assertEqual(output['findings'][0]['validation_status'], 'confirmed')
                self.assertNotIn('validations', output)
                for key, value in [('validator', 'correctness'), ('status', 'not-run'),
                                   ('reason', ''), ('claim_sha256', 'stale')]:
                    self.assertFalse(finalize(report, [dict(confirmation, **{key: value})])['actionable_findings'])
                for owner, key in [(report, 'run_id'), (report['scope'], 'head_sha'),
                                   (report['scope'], 'diff_sha256'), (item, 'why_it_matters')]:
                    old = owner[key]
                    owner[key] = old.replace('1', '2') if key == 'diff_sha256' else 'changed'
                    self.assertFalse(finalize(report, [confirmation])['actionable_findings'])
                    owner[key] = old
                self.assertFalse(finalize(report, [confirmation, dict(confirmation, status='unresolved')])['actionable_findings'])

    def test_direct_and_inline_limits(self):
        report = report_of()
        item = report['findings'][0]
        item['protected_subject'] = None
        for severity, confidence, subject, allowed in [('P1', 100, None, False), ('P2', 75, None, False),
                                                       ('P2', 100, 'public-contract', False), ('P3', 100, None, True)]:
            item.update(severity=severity, confidence=confidence)
            direct = dict(receipt(report), validator='direct', mechanical=True, protected_subject=subject)
            self.assertEqual(bool(finalize(report, [direct])['actionable_findings']), allowed)
        report = report_of('recheck/pressure-raw.json')
        self.assertFalse(finalize(report, [receipt(report)])['actionable_findings'])

    def test_rejected_unresolved_and_coverage(self):
        report = report_of()
        report['findings'][0]['severity'] = 'P1'
        result = receipt(report)
        rejected = finalize(report, [dict(result, status='rejected', reason='调用方已有相应处理')])
        self.assertFalse(rejected['findings'] or rejected['actionable_findings'])
        for values in [[], [dict(result, status='unresolved')], [dict(result, protected_subject='unknown')]]:
            output = finalize(report, values)
            self.assertEqual(output['findings'][0]['validation_status'], 'unresolved')
            self.assertFalse(output['actionable_findings'])
            self.assertEqual(output['verdict'], 'Not ready')

    def test_queue_and_group_integrity(self):
        report = report_of()
        result = receipt(report)
        item = report['findings'][0]
        for queue in [[dict(item, **{'#': 99})], [dict(item, title='other')], [], [item, item]]:
            finalize(dict(report, actionable_findings=queue), [result], valid=False)
        finalize(dict(report, findings=[item, item]), [result], valid=False)
        finalize(dict(report, triage_groups=[{'findings': [99]}]), [result], valid=False)
        finalize(dict(report, findings=[dict(item, evidence=[])]), [result], valid=False)
        finalize(report, [result], [1], valid=False)
        report['mutation_policy'] = 'apply-fixes'
        report['triage_groups'] = [{'findings': [1]}]
        output = finalize(report, [receipt(report)], [1])
        self.assertFalse(output['actionable_findings'] or output['triage_groups'])

    def test_merge_and_sort(self):
        item = report_of()['findings'][0]
        pending = dict(item, validation_status='unresolved', validation_reason='missing', owner='human', autofix_class='advisory')
        for pair in [[pending, item], [item, pending]]:
            rows = pair + [dict(item, line=10), dict(item, line=2)]
            output = mechanics([{'reviewer': 'synthesis', 'findings': rows, 'testing_gaps': [], 'residual_risks': []}])
            self.assertEqual([f['line'] for f in output['findings']], [1, 2, 10])
            self.assertEqual(output['findings'][0]['validation_status'], 'unresolved')

    def test_validator_examples(self):
        template = (SKILL / 'references/validator-template.md').read_text(encoding='utf-8')
        examples = [json.loads(line) for line in template.splitlines() if line.startswith('{ "status"')]
        self.assertEqual({x['status'] for x in examples}, {'confirmed', 'rejected', 'unresolved'})
        self.assertTrue(all(x['reason'] and 'protected_subject' in x for x in examples))

    def test_snapshot(self):
        with tempfile.TemporaryDirectory() as tmp:
            def run(*args):
                return subprocess.check_output(args, cwd=tmp, text=True, timeout=15).strip()

            def git(*args):
                return run('git', '-c', 'user.name=Probe', '-c', 'user.email=test@example.invalid',
                           '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', *args)

            def scope(*args):
                return json.loads(run(sys.executable, SCOPE, *args))

            def verify():
                return scope('--verify-snapshot', 'snap.json')

            git('init', '-q')
            a, b = Path(tmp) / 'a.js', Path(tmp) / 'b.js'
            a.write_text('a\n')
            b.write_text('b\n')
            git('add', 'a.js', 'b.js')
            git('commit', '-qm', 'base')
            base = git('rev-parse', 'HEAD')
            a.write_text('a1\n')
            b.write_text('b1\n')
            git('add', 'a.js')
            frozen = scope('--base', base, '--snapshot-out', 'snap.json')
            self.assertTrue(frozen['snapshot_written'])
            self.assertFalse(verify()['mutation_detected'])
            b.write_text('b2\n')
            self.assertEqual(verify()['mutated_paths'], ['b.js'])
            b.write_text('b1\n')
            git('add', 'b.js')
            self.assertTrue(verify()['index_changed'])
            git('restore', '--staged', 'b.js')
            self.assertFalse(verify()['mutation_detected'])
            git('commit', '-qm', 'same working diff')
            self.assertTrue(verify()['head_changed'])
            self.assertTrue(verify()['mutation_detected'])
            snapshot = Path(tmp) / 'snap.json'
            data = json.loads(snapshot.read_text())
            data['schema_version'] = 'spec-code-review-scope-snapshot/v2'
            snapshot.write_text(json.dumps(data))
            self.assertIsNone(verify()['mutation_detected'])


if __name__ == '__main__':
    unittest.main(verbosity=2)

"""候选开发期间补充的边界检查，独立于预先冻结的回归题。"""
from pathlib import Path
import json
import re
import subprocess
import tempfile
import unittest

from regression import SKILL, SCOPE, finalize, mechanics, receipt, report_of


class DeliveryEdges(unittest.TestCase):
    def test_serialization_and_review_policy(self):
        source = (SKILL / 'references/agent-output.md').read_text(encoding='utf-8')
        example = json.loads(re.search(r'```json\n(.*?)\n```', source, re.S)[1])
        self.assertEqual(example['mutation_policy'], 'report-only')
        self.assertIn('diff_sha256', example['scope'])
        report = report_of()
        record = receipt(report)
        queue = finalize(report, [record])['actionable_findings']
        queue[0]['#'] = True
        finalize(dict(report, actionable_findings=queue), [record], valid=False)
        finalize(dict(report, mode='agent', mutation_policy='apply-fixes'), [record], [1], valid=False)
        report.update(status='degraded', verdict='Ready to merge')
        report['coverage']['required_gate_eligible'] = True
        result = finalize(report)
        self.assertEqual(result['verdict'], 'Not ready')
        self.assertFalse(result['coverage']['required_gate_eligible'])

    def test_protected_and_unavailable_validator(self):
        report = report_of()
        record = receipt(report)
        for bad in [dict(record, protected_subject=None), dict(record, validated=True),
                    dict(record, validator=' correctness '), dict(record, protected_subject='unknown')]:
            output = finalize(report, [bad])
            self.assertFalse(output['actionable_findings'])
            self.assertEqual(output['findings'][0]['protected_subject'], 'public-contract')
        report['coverage']['validator'] = 'not-run'
        self.assertFalse(finalize(report, [record])['actionable_findings'])
        report['coverage'].pop('validator')
        report['coverage']['validation']['dispatched'] = 0
        self.assertFalse(finalize(report, [record])['actionable_findings'])

    def test_groups_rejections_and_ineligible_owners(self):
        report = report_of()
        item = report['findings'][0]
        report['findings'] += [dict(item, **{'#': 2, 'line': 2, 'owner': 'release'}),
                               dict(item, **{'#': 3, 'line': 3, 'owner': 'human'}),
                               dict(item, **{'#': 4, 'line': 4})]
        report['triage_groups'] = [{'findings': [1, 2, 3, 4]}]
        records = [dict(receipt(report), **x) for x in mechanics(report, '--claims')]
        report['coverage']['validation']['dispatched'] = len(records)
        records[-1].update(status='rejected', reason='已核对反例')
        for mode in ['auto', 'off', 'always']:
            output = mechanics({'report': report, 'validations': records, 'grouping': mode}, '--finalize')
            self.assertEqual([x['#'] for x in output['actionable_findings']], [1])
            self.assertEqual(output['coverage']['rejections'], [{'#': 4, 'reason': '已核对反例'}])
            self.assertEqual(output['triage_groups'], [] if mode == 'off' else [{'findings': [1, 2, 3]}])

    def test_real_wrapper_and_task_guard(self):
        wrapper = SKILL / 'scripts/run-python.sh'
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)

            def run(*args):
                return subprocess.check_output(args, cwd=tmp, text=True, timeout=15).strip()

            def git(*args):
                return run('git', '-c', 'user.name=Review', '-c', 'user.email=fixture@example.invalid',
                           '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', *args)

            def verify():
                return json.loads(run('bash', wrapper, SCOPE, '--verify-snapshot', 'scope-snapshot.json'))

            git('init', '-q')
            (root / 'a').write_text('a\n')
            (root / 'b').write_text('b\n')
            git('add', '.')
            git('commit', '-qm', 'initial')
            base = git('rev-parse', 'HEAD')
            (root / 'a').unlink()
            (root / 'a').symlink_to('b')
            (root / 'b').write_text('changed\n')
            (root / 'bin').write_bytes(bytes(range(256)))
            git('add', 'bin')
            (root / 'order').write_text('b\na*\n')
            git('config', 'diff.orderFile', str(root / 'order'))
            git('config', 'diff.noprefix', 'true')
            task = 'task 新\tfile.js'
            (root / task).write_text('task\n')
            source = (SKILL / 'references/scope.md').read_text(encoding='utf-8')
            block = next(text for text in re.findall(r'```bash\n(.*?)\n```', source, re.S)
                         if '--snapshot-out' in text)
            shell = 'set -eu\nSKILL_DIR=$1\nBASE=$2\nREVIEW_ARTIFACT_DIR=$3\nTASK_OWNED_UNTRACKED_FILES=("$4")\n'
            frozen = json.loads(run('bash', '-c', shell + block, 'scope', SKILL, base, tmp, task))
            self.assertEqual(frozen['changed_files'], sorted(['a', 'b', 'bin', task]))
            self.assertFalse(verify()['mutation_detected'])
            (root / 'b').write_text('second\n')
            self.assertEqual(verify()['mutated_paths'], ['b'])
            (root / 'b').write_text('changed\n')
            git('symbolic-ref', 'HEAD', 'refs/heads/new-branch')
            git('update-ref', 'HEAD', base)
            changed = verify()
            self.assertTrue(changed['head_changed'])
            self.assertFalse(changed['index_changed'])
            self.assertEqual(changed['mutated_paths'], [])


if __name__ == '__main__':
    unittest.main(verbosity=2)

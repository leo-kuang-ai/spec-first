"""从仓库根运行。重放历史输入，派发与命令记录均为合成合同夹具。"""
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '2026-12-14-harden'))
import edges
import regression
from regression import SKILL, mechanics, receipt, report_of


def current(severity='P1', apply=False):
    report = report_of()
    report.update(mode='default' if apply else 'agent', verdict='Ready to merge',
                  mutation_policy='apply-fixes' if apply else 'report-only')
    report['scope'].update(target='worktree', changed_files=['totals.js'])
    report['findings'][0]['severity'] = severity
    report['coverage'].update(reviewed_files=['totals.js'], required_gaps=[], high_risk=False,
                              behavior_checks=[], verification_evidence={
                                  'status': 'not-produced', 'closeout_verdict': 'not-run', 'checks': []})
    return report


def fixture(report):
    claims = mechanics(report, '--claims')
    report['coverage']['validation'] = {'dispatched': len(claims)}
    jobs, answers = [], []
    for pair in claims:
        n = pair['finding_number']
        job = dict(pair, validator=f'fixture-worker-{n}', job_id=f'fixture-job-{n}')
        jobs.append(dict(job, outcome='completed'))
        answers.append({**receipt(report), **job})
    return dict(report=report, dispatches=jobs, validations=answers)


def finish(payload, valid=True):
    return mechanics(payload, '--finalize', valid=valid)


class Migration(regression.Delivery):
    def test_legacy_receipt(self):
        report = report_of()
        result = regression.finalize(report, [receipt(report)])
        self.assertFalse(result['actionable_findings'])
        self.assertEqual(result['findings'][0]['validation_status'], 'unresolved')
        self.assertEqual(result['verdict'], 'Not ready')

    def test_positive_and_stale_claims(self):
        for severity in ('P0', 'P1', 'P2'):
            report = current(severity)
            payload = fixture(report)
            answer = payload['validations'][0]
            output = finish(payload)
            self.assertEqual(output['actionable_findings'], output['findings'])
            self.assertEqual(output['findings'][0]['validation_status'], 'confirmed')
            self.assertTrue({'dispatches', 'validations'}.isdisjoint(output))
            for obj, key, new in [(report, 'run_id', 'next'), (report['scope'], 'head_sha', 'new'),
                                  (report['scope'], 'diff_sha256', 'sha256:' + '2' * 64),
                                  (report['findings'][0], 'why_it_matters', '其他原因'),
                                  (answer, 'reason', ''), (answer, 'status', 'not-run'),
                                  (answer, 'validator', 'correctness'), (answer, 'claim_sha256', 'old')]:
                old = obj[key]
                obj[key] = new
                self.assertFalse(finish(payload)['actionable_findings'], key)
                obj[key] = old
            payload['validations'].append(dict(answer, status='unresolved'))
            self.assertFalse(finish(payload)['actionable_findings'])

    def test_rejected_unresolved_and_coverage(self):
        payload = fixture(current())
        result = payload['validations'][0]
        result.update(status='rejected', reason='夹具中的调用方已处理零值')
        for answers in [[], [result], [dict(result, status='unresolved')], [dict(result, protected_subject='unknown')]]:
            output = finish(dict(payload, validations=answers))
            self.assertEqual(output['findings'][0]['validation_status'], 'unresolved')
            self.assertFalse(output['actionable_findings'])
            self.assertEqual(output['verdict'], 'Not ready')
        for proof in [dict(kind='source', ref='caller.js:12'), dict(kind='commit', ref='a' * 40),
                      dict(kind='guarantee', ref='contract.md', version='1', configuration='default'),
                      dict(kind='test', ref='caller.test.js:3', revision='a' * 40, runtime='node22',
                           configuration='default', trigger='0', assertion='=== 0', observed='0')]:
            result['counterevidence'] = proof
            output = finish(payload)
            self.assertFalse(output['findings'] or output['actionable_findings'])
            self.assertEqual(output['verdict'], 'Ready to merge')

    def test_queue_and_group_integrity(self):
        report = current()
        payload = fixture(report)
        item = report['findings'][0]
        for queue in [[dict(item, **{'#': 99})], [dict(item, title='other')], [], [item, item]]:
            finish(dict(payload, report=dict(report, actionable_findings=queue)), valid=False)
        for patch in [dict(findings=[item, item]), dict(triage_groups=[{'findings': [99]}]),
                      dict(findings=[dict(item, evidence=[])])]:
            finish(dict(payload, report={**report, **patch}), valid=False)
        finish(dict(payload, applied_numbers=[1]), valid=False)
        report = current(apply=True)
        report['triage_groups'] = [{'findings': [1]}]
        payload = fixture(report)
        payload['applied_numbers'] = [1]
        finish(payload, valid=False)
        report['coverage']['verification_evidence'] = dict(status='recorded', closeout_verdict='verified',
            run_summary_ref='fixture/summary.json', checks=[dict(id='total', status='passed')])
        row = dict(finding_number=1, claim_sha256=payload['validations'][0]['claim_sha256'], check_ids=['total'])
        payload['post_fix'] = dict(diff_sha256='sha256:' + '2' * 64, rechecked=[row])
        output = finish(payload)
        self.assertFalse(output['actionable_findings'] or output['triage_groups'])
        self.assertEqual(output['verdict'], 'Ready to merge')


class Edges(edges.DeliveryEdges):
    def test_same_quote_reverse_order(self):
        item = current()['findings'][0]
        rows = [dict(reviewer=name, findings=[item], residual_risks=[], testing_gaps=[])
                for name in ('correctness', 'testing')]
        self.assertEqual(mechanics(rows), mechanics(rows[::-1]))

    def test_inconsistent_task_identity(self):
        report = current('P2')
        digest = 'sha256:' + '1' * 64
        report['scope'].update(target='task', task_id='T1', task_pack_digest=digest)
        task = dict(task_id='T1', required_gate_eligible=True, expected_task_pack_digest=digest,
                    observed_task_pack_digest=digest, task_diff_isolation='exact-file',
                    task_delta_files=[{'path': 'totals.js', 'change_kind': 'modified'}], task_owned_untracked_files=[])
        report['coverage']['task_scope'] = task
        self.assertEqual(finish(fixture(report))['verdict'], 'Ready with fixes')
        for patch in [dict(task_id='T2'), dict(observed_task_pack_digest='sha256:' + '2' * 64),
                      dict(expected_task_pack_digest='old'), dict(task_diff_isolation='degraded')]:
            report['coverage']['task_scope'] = {**task, **patch}
            result = finish(fixture(report))
            self.assertEqual(result['verdict'], 'Not ready')
            self.assertFalse(result['actionable_findings'])

    def test_task_paths_match_bundle(self):
        report = current('P2')
        digest = 'sha256:' + 'a' * 64
        report['scope'].update(target='task', task_id='T1', task_pack_digest=digest,
                               files_changed=2, changed_files=['totals.js', 'new.js'])
        report['coverage']['reviewed_files'] = ['new.js', 'totals.js']
        task = dict(task_id='T1', required_gate_eligible=True, expected_task_pack_digest=digest,
                    observed_task_pack_digest=digest, task_diff_isolation='mixed',
                    task_delta_files=[{'path': 'totals.js', 'change_kind': 'modified'},
                                      {'path': 'new.js', 'change_kind': 'added'}],
                    task_owned_untracked_files=['new.js'])
        report['coverage']['task_scope'] = task
        self.assertEqual(finish(fixture(report))['verdict'], 'Ready with fixes')
        renamed = dict(task, task_delta_files=[{'path': 'renamed.js', 'old_path': 'old.js', 'change_kind': 'renamed'},
                                               {'path': 'new.js', 'change_kind': 'added'}])
        report['scope'].update(files_changed=3, changed_files=['new.js', 'old.js', 'renamed.js'])
        report['coverage']['reviewed_files'] = ['new.js', 'old.js', 'renamed.js']
        report['coverage']['task_scope'] = renamed
        self.assertEqual(finish(fixture(report))['verdict'], 'Ready with fixes')
        report['scope'].update(files_changed=2, changed_files=['new.js', 'totals.js'])
        report['coverage']['reviewed_files'] = ['new.js', 'totals.js']
        for patch in [dict(task_delta_files=task['task_delta_files'] + [{'path': 'omitted.js'}]),
                      dict(task_delta_files=['wrong.js', 'new.js']), dict(task_delta_files=None),
                      dict(task_delta_files=['totals.js', 'new.js', 'new.js']),
                      dict(task_delta_files=[{'path': 'new.js', 'change_kind': 'modified'},
                                             {'path': 'totals.js', 'change_kind': 'modified'}]),
                      dict(task_owned_untracked_files=['other.js']), dict(task_owned_untracked_files=[{}])]:
            with self.subTest(patch=patch):
                report['coverage']['task_scope'] = {**task, **patch}
                result = finish(fixture(report))
                self.assertEqual(result['verdict'], 'Not ready')
                self.assertFalse(result['actionable_findings'])
                self.assertFalse(result['coverage']['task_scope']['required_gate_eligible'])

    def test_conflicting_protections_survive_synthesis(self):
        report = current('P2')
        item = report['findings'][0]
        rows = [dict(reviewer=name, findings=[dict(item, protected_subject=subject)], residual_risks=[], testing_gaps=[])
                for name, subject in [('testing', 'concurrency'), ('correctness', 'public-contract')]]
        merged = mechanics(rows)['findings']
        self.assertEqual(merged, mechanics(rows[::-1])['findings'])
        report['findings'] = mechanics([dict(rows[0], reviewer='synthesis', findings=merged)])['findings']
        report['reviewers'] = ['testing', 'correctness']
        report['coverage']['validation']['dispatched'] = 0
        self.assertEqual(finish(dict(report=report))['verdict'], 'Not ready')
        for status in ['rejected', 'confirmed']:
            payload = fixture(report)
            payload['validations'][0].update(status=status, protected_subject=None)
            output = finish(payload)
            self.assertEqual(output['verdict'], 'Not ready')
            self.assertFalse(output['actionable_findings'])
            self.assertEqual(output['findings'][0]['validation_status'], 'unresolved')
            self.assertIn('concurrency', output['findings'][0]['validation_reason'])
            self.assertIn('public-contract', output['findings'][0]['validation_reason'])

    def test_direct_with_inconsistent_launch_count(self):
        report = current('P2')
        report['findings'][0]['protected_subject'] = None
        payload = fixture(report)
        answer = payload['validations'][0]
        answer.update(validator='direct', mechanical=True, protected_subject=None)
        del answer['job_id']
        report['coverage']['validation']['dispatched'] = 0
        self.assertTrue(finish(dict(payload, dispatches=[]))['actionable_findings'])
        result = finish(payload)
        self.assertFalse(result['actionable_findings'])
        self.assertEqual(result['findings'][0]['validation_status'], 'unresolved')
        self.assertEqual(result['verdict'], 'Not ready')

    def test_unknown_target(self):
        report = current('P2')
        report['scope']['target'] = 'typo'
        self.assertFalse(finish(fixture(report))['actionable_findings'])

    def test_direct_conflicts_with_launch(self):
        report = current('P2')
        report['findings'][0]['protected_subject'] = None
        payload = fixture(report)
        payload['validations'][0].update(validator='direct', mechanical=True, protected_subject=None)
        self.assertFalse(finish(payload)['actionable_findings'])

    def test_blank_counterevidence(self):
        payload = fixture(current())
        payload['validations'][0].update(status='rejected', counterevidence={'kind': 'source', 'ref': ' :3'})
        self.assertEqual(finish(payload)['verdict'], 'Not ready')

    def test_serialization_and_review_policy(self):
        source = (SKILL / 'references/agent-output.md').read_text()
        example = json.loads(re.search(r'```json\n(.*?)\n```', source, re.S)[1])
        self.assertEqual(example['mutation_policy'], 'report-only')
        self.assertIn('diff_sha256', example['scope'])
        report = current()
        payload = fixture(report)
        queue = finish(payload)['actionable_findings']
        queue[0]['#'] = True
        finish(dict(payload, report=dict(report, actionable_findings=queue)), valid=False)
        finish(dict(payload, report=dict(report, mutation_policy='apply-fixes')), valid=False)
        report.update(status='degraded', verdict='Ready to merge')
        report['coverage']['required_gate_eligible'] = True
        output = finish(payload)
        self.assertFalse(output['coverage']['required_gate_eligible'])
        self.assertEqual(output['verdict'], 'Not ready')

    def test_groups_rejections_and_ineligible_owners(self):
        report = current()
        for n, owner in enumerate(['release', 'human', 'downstream-resolver'], 2):
            report['findings'].append(dict(report['findings'][0], **{'#': n, 'owner': owner, 'line': n}))
        report['triage_groups'] = [{'findings': [1, 2, 3, 4]}]
        payload = fixture(report)
        payload['validations'][-1].update(status='rejected', reason='夹具反证',
                                           counterevidence={'kind': 'source', 'ref': 'caller.js:3'})
        for mode in ['auto', 'off', 'always']:
            output = finish(dict(payload, grouping=mode))
            self.assertEqual([x['#'] for x in output['actionable_findings']], [1])
            self.assertEqual(output['coverage']['rejections'], [{'#': 4, 'reason': '夹具反证'}])
            self.assertEqual(output['triage_groups'], [] if mode == 'off' else [{'findings': [1, 2, 3]}])

    def test_index_shell(self):
        source = (SKILL / 'references/scope.md').read_text()
        snapshot = next(block for block in re.findall(r'```bash\n(.*?)\n```', source, re.S) if '--snapshot-out' in block)
        diff = next(line for line in source.splitlines() if line.startswith('git diff --find-renames'))
        with tempfile.TemporaryDirectory() as tmp:
            def run(*args):
                return subprocess.check_output(args, cwd=tmp, text=True, timeout=10)
            run('git', 'init', '-q')
            path = Path(tmp) / 'price.js'
            path.write_text('base\n')
            run('git', 'add', 'price.js')
            run('git', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', '-c', 'user.name=Test',
                '-c', 'user.email=t@example.invalid', 'commit', '-qm', 'base')
            path.write_text('staged\n')
            run('git', 'add', 'price.js')
            path.write_text('working\n')
            shell = 'set -eu\nSKILL_DIR=$1\nBASE=HEAD\nREVIEW_ARTIFACT_DIR=$2\nREVIEW_TARGET=index\n'
            result = run('bash', '-c', shell + snapshot + '\n' + diff, 'test', SKILL, tmp)
            frozen, patch = result.split('\n', 1)
            self.assertEqual(json.loads(frozen)['target'], 'index')
            self.assertIn('+staged', patch)
            self.assertNotIn('+working', patch)


if __name__ == '__main__':
    unittest.main(verbosity=2)

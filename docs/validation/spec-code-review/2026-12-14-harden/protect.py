"""在仓库根目录运行原有保护检查。输出路径由 spec-harden 提供。"""
import json
import os
from pathlib import Path
import subprocess

SUITES = [
    'spec-code-review-contracts', 'spec-code-review-mechanics', 'spec-code-review-pr-head',
    'spec-code-review-peer-runner', 'anti-rationalization-contracts', 'rule-based-judge-calibration',
    'skill-source-language', 'workflow-entry-budget', 'project-graph-consumption-contracts',
    'private-scratch-migration-contracts', 'verification-run-summary', 'python-runtime-resolution-contracts',
    'dispatch-authorization-matrix-contracts', 'spec-work-implementation-quality-contracts',
]


def run(label, args):
    result = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180)
    if os.environ.get('HARDEN_OUTPUT_DIR'):
        (Path(os.environ['HARDEN_OUTPUT_DIR']) / (label + '.log')).write_bytes(result.stdout)
    print(label, result.returncode, result.stdout.decode(errors='replace')[-1200:])
    result.check_returncode()


if __name__ == '__main__':
    root = Path('skills/spec-code-review')
    fixture = Path('skills/spec-harden/evals/fixtures/repos/spec-code-review-harden/review.json')
    for key, text in json.loads(fixture.read_text(encoding='utf-8'))['source'].items():
        path, line = key.rsplit(':', 1)
        assert (root / path).read_text(encoding='utf-8').splitlines()[int(line) - 1] == text, key
    for name in ('skill-entrypoints', 'workflow-entry-budget'):
        run(name, ['node', 'scripts/lint-' + name + '.js'])
    run('jest', ['node', 'node_modules/jest/bin/jest.js', '--runInBand', '--runTestsByPath',
                 *[f'tests/unit/{name}.test.js' for name in SUITES]])

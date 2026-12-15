"""在临时目录用相同的历史测试对照父提交和修复提交，输出逐例断言结果。"""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[4]
JEST = ROOT / 'node_modules/jest/bin/jest.js'
ENV = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
# 两侧使用同一份测试。每条选择器限定唯一标题，防止没有执行测试却得到绿色结果。
TRIALS = {
    'd6807828fc5928a9cc40fae416b076719c3e31af': {
        'team-standards-governance-contracts': ['runtime sync preserves spec-prefixed',
                                                'standalone skill uses spec-prefixed'],
    },
    '2519a7ed6eb17a1ae5b87c1657fa5080c744c3a2': {
        'version-reminder-contracts': ['cli package gate records already-latest', 'startup gate records already-latest',
                                       'busy cli attempt lock', 'busy startup attempt lock',
                                       'cli cooldown reset removes', 'startup cooldown reset removes'],
        'cli-entry-contracts': ['subcommand help does not consume'],
        'codex-session-start-hook': ['runs inside a package with type module'],
        'update-contracts': ['successful update remains successful', 'failed update does not clear'],
    },
    '095165b5cdc39495daab8a9076926c1d944b8ee3': {
        'update-command-spawn': ['fails and skips runtime refresh when npm leaves'],
    },
    'b633cec9df6b93a1baac8128f23b741a559ab34c': {
        'spec-harden-verification': ['第三臂汇总被改成失败', '入口链接的范围外文档在 bench 后被换成同名目录',
                                     '入口本来就链接一个目录'],
    },
    '6f84979a936836211d983c986315084f93fea0ad': {
        'spec-harden-verification': ['基线就已引用的二进制范围外文件变大', '台账告警超过 10 条时截断留痕',
                                     '基线就已引用的文档变小'],
    },
    '186d581ac438b22b8c11819ac0b60bba6d07fac5': {
        'init-workspace-contract': ['keeps a nested non-Git workspace', 'keeps a regular Git subdirectory'],
    },
    '56cdd14e6d1e34e4a0fb6567f10e85fac4c3bb21': {
        'dependency-readiness-baseline': ['normalizer provider projection satisfies', 'normalizer keeps v1 compatible'],
    },
    '0ed738ebd4dd1c3fae7ceaa455b66a150cd1881d': {
        'gitignore-policy': ['renders one managed block with narrow default patterns', 'adds a managed block to empty'],
    },
    '5d7367a81aa316703e76c3d67f962527a314b321': {
        'review-pre-facts-helper': ['validateProviderResults rejects facts that violate', 'rendered excerpts stay within'],
    },
    'e5f7a6a4143a301877fbd1e18d8c07d5a8c8790e': {
        'atomic-write': ['state executor uses the shared atomic helper', 'operation plan preserves buffer writes',
                         'managed state file writes do not leave'],
    },
    '68065e70b3c2a085cf96c0c85ba0546364e8a7c1': {
        'coding-guidelines': ['stays scoped to execution posture', 'is idempotent and coexists with language'],
    },
}


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, env=ENV, timeout=60)


def run(revision, suites, tests):
    with tempfile.TemporaryDirectory(prefix='review-replay-') as tmp:
        repo = Path(tmp) / 'repo'
        repo.mkdir()
        if 'spec-harden-verification' in suites:
            paths = ['skills/spec-harden/scripts']
        else:
            candidates = ['bin', 'src', 'scripts', 'templates', 'skills', 'package.json', 'agents',
                          'docs/contracts/provider-readiness.schema.json']
            paths = git('ls-tree', '--name-only', revision, '--', *candidates).decode().splitlines()
        archive = git('archive', revision, '--', *paths)
        subprocess.run(['tar', '-xf', '-', '-C', repo], input=archive, timeout=60, check=True)
        (repo / 'node_modules').symlink_to(ROOT / 'node_modules', target_is_directory=True)
        (repo / 'tests/unit').mkdir(parents=True, exist_ok=True)
        for path, contents in tests.items():
            (repo / path).write_bytes(contents)
        output = Path(tmp) / 'results.json'
        selectors = [pattern for group in suites.values() for pattern in group]
        command = ['node', JEST, '--config', json.dumps({'rootDir': str(repo), 'transform': {}}),
                   '--runInBand', '--no-cache', '--json', '--outputFile', output,
                   '--testNamePattern', '|'.join(re.escape(s) for s in selectors), '--runTestsByPath', *tests]
        result = subprocess.run(command, cwd=repo, env=ENV, text=True, capture_output=True, timeout=90)
        if result.returncode not in (0, 1) or not output.exists():
            raise RuntimeError(result.stderr[-1200:])
        report = json.loads(output.read_text())
        if report['numRuntimeErrorTestSuites'] or report['numPassedTests'] + report['numFailedTests'] != len(selectors):
            raise RuntimeError(result.stderr[:1500])
        rows = {}
        for suite in report['testResults']:
            suite_name = Path(suite['name']).resolve().relative_to(repo.resolve() / 'tests/unit').name
            expected = suites[suite_name[:-len('.test.js')]]
            for test in suite['assertionResults']:
                if test['status'] == 'pending':
                    continue
                matches = [s for s in expected if s in test['title']]
                if len(matches) != 1 or matches[0] in rows:
                    raise ValueError(test['title'])
                row = dict(status=test['status'])
                if test['status'] == 'failed':
                    failure = test['failureMessages'][0]
                    row['assertion'] = failure.split('\n    at ')[0][:230].replace(str(repo), '<repo>')
                rows[matches[0]] = row
        if set(rows) != set(selectors) or bool(result.returncode) != bool(report['numFailedTests']):
            raise ValueError('测试标题或退出码与逐项结果不一致')
        return rows


def replay():
    records = []
    for fix, suites in TRIALS.items():
        parent = git('rev-parse', fix + '^').decode().strip()
        paths = [f'tests/unit/{suite}.test.js' for suite in suites]
        tests = {path: git('show', f'{fix}:{path}') for path in paths}
        before = run(parent, suites, tests)
        after = run(fix, suites, tests)
        if not any(row['status'] == 'failed' for row in before.values()):
            raise ValueError(f'父版本没有重现预期差异 {parent}')
        if any(row['status'] != 'passed' for row in after.values()):
            raise ValueError(f'修复版仍有失败 {fix} {after}')
        records.append(dict(fix=fix, parent=parent, tests={p: hashlib.sha256(v).hexdigest() for p, v in tests.items()},
                            before=before, after=after))
    return records


if __name__ == '__main__':
    print(json.dumps(replay(), indent=2, ensure_ascii=False, sort_keys=True))

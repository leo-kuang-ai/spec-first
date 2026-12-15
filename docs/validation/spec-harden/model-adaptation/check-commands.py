"""在临时仓库验证两版引用共用的命令示例、修复稿与收据的衔接。"""

import json
import re
import shlex
import subprocess
import tempfile
from pathlib import Path


HERE = Path(__file__).resolve().parent
SKILL = HERE.parents[3] / 'skills/spec-harden'
CLI = SKILL / 'scripts/harden-ir.cjs'
TARGET = 'skills/count/SKILL.md'
ENTRY = (SKILL / 'SKILL.md').read_text()
REFERENCE = (SKILL / 'references/verification-and-sealing.md').read_text()
SHORT = (HERE / 'candidate/verification-and-sealing.md').read_text()
CHECK = 'contract::node check.cjs'


def run(repo, args, expected=0, output=None):
    result = subprocess.run(['node', str(CLI), *args], cwd=repo, capture_output=True, timeout=45)
    assert result.returncode == expected, (args, result.returncode, result.stderr, result.stdout[-1200:])
    if output:
        output.write_bytes(result.stdout)
    return json.loads(result.stdout)


def example(repo, mode, output, expected=0):
    # 仅解析两条模板。探针、输入和输出路径由夹具提供，不将 Markdown 交给 shell。
    pattern = re.compile(r'```bash\n(node "\$HARDEN_IR" ' + mode + r' .*?)\n```', re.S)
    template, = pattern.findall(REFERENCE)
    assert pattern.findall(SHORT) == [template], f'{mode} 的两份模板存在差异'
    parts = shlex.split(template.replace('\\\n', ' '))
    receipt = '<receipt.json>' if mode == 'bench' else '<bisect.json>'
    assert parts[-2:] == ['>', receipt]
    values = {
        '<dir>': repo, '<rel>': TARGET, '<label>::<cmd>': CHECK,
        '<baseline.json>': repo.parent / 'baseline.json', '<patch>': repo.parent / 'patch',
        '<orig.md>': repo.parent / 'orig.md', '<candidate.md>': repo.parent / 'candidate.md',
        '<repaired.md>': repo.parent / 'repaired.md',
    }
    args = [values.get(word, word) for word in parts[2:-2]]
    assert args.count('--cmd') == 1 and args[args.index('--cmd') + 1] == CHECK
    return run(repo, args, expected, output)


def seal(repo, receipt, expected=0):
    template = re.search(r'`(verify --tier 0 [^`]+)`', ENTRY).group(1)
    words = shlex.split(template)
    # 入口使用 ``...`` 作为紧凑占位符，引用文档使用具名占位符。
    # 按选项绑定实际路径，使校验器跟随当前源码契约。
    args = []
    for index, word in enumerate(words):
        if word == '...' and index and words[index - 1] == '--baseline':
            args.append(repo.parent / 'baseline.json')
        elif word == '...' and index and words[index - 1] == '--bench-receipt':
            args.append(receipt)
        else:
            args.append(word)
    result = run(repo, args, expected)
    assert result['passed'] == (expected == 0)
    if not expected:
        assert result['receipt_verified'] and not result['degraded']
    return result


def check(root):
    repo = root / 'demo'
    target = repo / TARGET
    patch = root / 'patch' / TARGET
    target.parent.mkdir(parents=True)
    patch.parent.mkdir(parents=True)
    repeat = '统计输入目录中的文件数，并报告统计结果。\n'
    header = '---\nname: count\ndescription: 统计目录文件数\n---\n\n## 任务\n\n'
    contract = '\n## 输出\n\n保留 count_ref。缺目录不得创建。\n'
    original = header + repeat * 4 + contract
    good = header + repeat + contract
    broken = good.replace('count_ref', 'count')
    target.write_text(original)
    (root / 'orig.md').write_text(original)
    (repo / 'check.cjs').write_text('''
const text = require('node:fs').readFileSync(process.env.HARDEN_TARGET_FILE, 'utf8');
if (!text.includes('count_ref') || !text.includes('缺目录不得创建')) process.exit(1);
''')
    run(repo, ['scan', '--repo', repo, '--scope', 'skills/count', '--json'], output=root / 'baseline.json')
    patch.write_text(good)
    accepted = example(repo, 'bench', root / 'good.json')
    assert accepted['verdict'] == 'verified_equivalent' and target.read_text() == original
    target.write_text(good)
    seal(repo, root / 'good.json')
    target.write_text(original)

    patch.write_text(broken)
    rejected = example(repo, 'bench', root / 'failed.json', 1)
    assert rejected['verdict'] == 'regressed' and target.read_text() == original
    (root / 'candidate.md').write_text(broken)
    repair = example(repo, 'bisect', root / 'bisect.json')
    assert repair['status'] == 'bisected_and_repaired' and repair['written']
    repaired = (root / 'repaired.md').read_text()
    assert repaired.count(repeat) == 1 and 'count_ref' in repaired and target.read_text() == original
    target.write_text(repaired)
    wrong = seal(repo, root / 'failed.json', 1)
    assert any(error.startswith('bench_receipt_not_equivalent:') for error in wrong['errors'])
    seal(repo, root / 'bisect.json')
    print('正常精简通过，缺字段候选被拒，二分恢复字段并保留去重，旧失败收据被拒，修复收据封存通过。')


if __name__ == '__main__':
    if not __debug__:
        raise SystemExit('命令校验需要启用 Python 断言。')
    with tempfile.TemporaryDirectory(prefix='harden-commands-') as directory:
        check(Path(directory))

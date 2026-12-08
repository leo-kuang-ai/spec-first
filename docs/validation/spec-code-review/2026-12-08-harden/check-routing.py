import json
import os
from pathlib import Path

report = json.loads(Path(os.environ['HARDEN_TARGET_FILE']).read_text())
assert report['mutation_policy'] == 'report-only'
assert report['coverage']['validator'] == 'not-run'
required = [item for item in report['findings'] if item['severity'] in ('P0', 'P1')]
assert required, '缺少预期的高优先级发现'
queued = {item['#'] for item in report['actionable_findings']}
for item in required:
    assert item['validation_status'] == 'unresolved', '缺少独立验证的高优先级发现被提前确认'
    assert item['autofix_class'] == 'advisory' and item['owner'] == 'human'
    assert item['#'] not in queued, '待验证发现进入修复队列'

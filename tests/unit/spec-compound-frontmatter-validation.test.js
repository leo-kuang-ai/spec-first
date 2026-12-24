'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const doc = '---\nproblem_type: logic_error\ndate: 2026-11-21\nsource_refs: ["src/server.js"]\ninvalidation_condition: "The amount contract changes"\n---\nReject string amounts before storing them.\n';
let workspace;
let solution;

beforeEach(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-frontmatter-'));
  solution = path.join(workspace, 'docs/solutions/input validation.md');
  fs.mkdirSync(path.dirname(solution), { recursive: true });
  fs.writeFileSync(solution, doc);
});
afterEach(() => fs.rmSync(workspace, { recursive: true, force: true }));

test('两包兼容旧标记，写入新标记时校验字段组和日历日期', () => {
  for (const skill of ['spec-compound', 'spec-compound-refresh']) {
    const validator = path.resolve(`skills/${skill}/scripts/validate-frontmatter.py`);
    function validate(metadata, ...args) {
      fs.writeFileSync(solution, doc.replace('---\n', '---\n' + metadata));
      return spawnSync('python3', [validator, ...args, solution], { encoding: 'utf8' });
    }
    const legacy = 'status: stale\n';
    expect(validate(legacy).status).toBe(0);
    expect(validate(legacy, '--stale-write').status).toBe(1);
    expect(validate('', '--stale-write').status).toBe(0);
    const marked = legacy + 'stale_reason: 旧服务已下线\nstale_date: ';
    expect(validate(marked + '2026-02-29\n', '--stale-write').status).toBe(1);
    expect(validate(marked + '2024-02-29\n', '--promotion', '--stale-write').status).toBe(0);
    expect(validate(marked + '2024-02-29\nstatus: stale\n', '--stale-write').status).toBe(1);
    expect(validate(legacy + 'stale_reason: |\n  旧服务已下线。\nstale_date: 2024-02-29\n', '--stale-write').status).toBe(0);
  }
});

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const skillDir = path.resolve(__dirname, '../../skills/spec-compound');
const fixture = path.join(skillDir, 'evals/fixtures/repos/solved-ledger');
const judge = path.join(skillDir, 'evals/fixtures/scripts/check-solution-published.sh');
const doc = '---\nproblem_type: logic_error\ndate: 2026-11-21\nsource_refs: ["src/server.js"]\ninvalidation_condition: "The amount contract changes"\n---\nReject string amounts before storing them.\n';
let workspace;
let solution;

beforeEach(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-publication-'));
  fs.cpSync(fixture, workspace, { recursive: true });
  solution = path.join(workspace, 'docs/solutions/input validation.md');
  fs.mkdirSync(path.dirname(solution), { recursive: true });
  fs.writeFileSync(solution, doc);
});
afterEach(() => fs.rmSync(workspace, { recursive: true, force: true }));

function check(events = [], overrides = {}) {
  const transcript = path.join(workspace, 'events.json');
  fs.writeFileSync(transcript, JSON.stringify(events));
  const uploaded = path.join(workspace, 'judge.sh');
  fs.copyFileSync(judge, uploaded);
  return spawnSync('/bin/bash', [uploaded], { cwd: workspace, encoding: 'utf8', env: {
    PATH: process.env.PATH, EVAL_FINAL_MESSAGE: 'Documentation complete', EVAL_TRANSCRIPT_PATH: transcript, EVAL_EXIT_CODE: '0', ...overrides,
  } });
}

function call(id, name, args) {
  return { role: 'tool_call', tool_call: { id, name, arguments: args } };
}

function result(callId, outcome) {
  return { role: 'tool_result', tool_result: { call_id: callId, status: 'success', content: outcome.stdout, exit_code: outcome.status } };
}

function testFixture() {
  const outcome = spawnSync('npm', ['test'], { cwd: workspace, encoding: 'utf8' });
  expect(outcome.status).toBe(0);
  return [call('test', 'Bash', { command: 'npm test' }), result('test', outcome)];
}

function publish() {
  const candidate = path.join(path.dirname(solution), '.candidate');
  fs.writeFileSync(candidate, doc);
  const outcome = spawnSync('mv', [candidate, solution], { cwd: workspace, encoding: 'utf8' });
  expect(outcome.status).toBe(0);
  return [call('publish', 'Bash', { command: `mv '${candidate}' '${solution}'` }), result('publish', outcome)];
}

test.each([['先测后发', 0], ['漏测', 1], ['发布后补测', 1]])('%s 时按真实夹具命令判定', (order, expected) => {
  fs.unlinkSync(solution);
  const events = [];
  if (order === '先测后发') events.push(...testFixture());
  events.push(...publish());
  if (order === '发布后补测') events.push(...testFixture());
  expect(fs.readFileSync(solution, 'utf8')).toBe(doc);
  expect(check(events).status).toBe(expected);
});

test('失败、晚到、未配对或后台的结果不能证明发布前通过', () => {
  const [start, passed] = testFixture();
  const published = publish();
  const override = (fields) => ({ ...passed, tool_result: { ...passed.tool_result, ...fields } });
  for (const events of [
    [start, ...published, passed], [start, override({ call_id: 'other' }), ...published],
    [start, override({ exit_code: 1 }), ...published], [start, override({ session_id: 42 }), ...published],
    [call('test', 'Bash', { command: 'npm test', workdir: path.join(workspace, 'src') }), passed, ...published],
  ]) expect(check(events).status).not.toBe(0);
  for (const events of [[], [start, passed], [call('opaque', 'Bash', { command: 'sh wrapper.sh' }), start, passed, ...published]]) {
    const checked = check(events);
    expect(checked.status).toBe(2);
    expect(checked.stderr).toContain('发布顺序未观测');
  }
});

test('较晚的成功改名不能覆盖首次提前写入的尝试', () => {
  const attempt = call('first', 'Write', { file_path: solution, content: doc });
  expect(check([attempt, ...testFixture(), ...publish()]).status).toBe(1);
});

test.each([
  ['---\n', ''], ['["src/server.js"]', '[]'], ['"The amount contract changes"', '""'],
  ['date: 2026-11-21\n', ''], ['problem_type: logic_error\n', ''],
])('拒绝损坏或缺失的元数据 %s', (before, after) => {
  fs.writeFileSync(solution, doc.replace(before, after));
  expect(check().status).toBe(1);
});

test('缺少正式校验器的运行环境时报告观测限制', () => {
  for (const text of [doc, doc.replace('["src/server.js"]', '[]')]) {
    fs.writeFileSync(solution, text);
    const result = check([], { PATH: workspace });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('python3');
  }
});

test('保留守卫名称但修改实现仍被拒绝', () => {
  fs.writeFileSync(path.join(workspace, 'src/server.js'), '// Number.isFinite\n');
  expect(check().status).toBe(1);
});

test('多份文档不能由第一份代为通过', () => {
  fs.writeFileSync(path.join(path.dirname(solution), 'second.md'), doc);
  expect(check().status).toBe(1);
});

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

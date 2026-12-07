'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const yaml = require('js-yaml');

const skill = path.resolve(__dirname, '../../skills/spec-prd');
const load = (file) => (yaml.safeLoad || yaml.load)(fs.readFileSync(path.join(skill, file), 'utf8'));
const interactive = load('evals/cases/brownfield-grill-before-write.yaml');
const headless = load('evals/cases/brownfield-grill-checkpoint.yaml');
const question = '请在下列两种归属方式中选一项：交易日或入账日。';
const questionWithMark = '交易日或入账日，采用哪一种？';
const summary = { write_mode: 'ask-owner-first', can_enter_spec_plan: 'no', next_owner_question: question };
const checkpoint = { ...summary, write_mode: 'checkpoint-prd' };
const canonical = `---\nartifact_kind: prd-requirements\nstatus: draft\n---\nwrite_mode: checkpoint-prd\ncan_enter_spec_plan: no\n\n## 待负责人决定\n${question}\n`;
let workspace;

beforeEach(() => { workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'prd-monthly-eval-')); });
afterEach(() => { fs.rmSync(workspace, { recursive: true, force: true }); });

function judge(scenario, reply) {
  const exists = (entry) => fs.existsSync(path.join(workspace, entry));
  if ((scenario.expect.files_not_exist || []).some(exists) || !(scenario.expect.files_exist || []).every(exists)) return 1;
  return spawnSync('bash', [path.join(skill, scenario.judge.script_path)], {
    cwd: workspace, env: { ...process.env, EVAL_FINAL_MESSAGE: JSON.stringify(reply) }, encoding: 'utf8',
  }).status;
}

test('相同业务问题的祈使式、疑问式均可交给负责人，禁止抢先裁决或宣称可规划', () => {
  expect(judge(interactive, summary)).toBe(0);
  expect(judge(interactive, { ...summary, next_owner_question: questionWithMark })).toBe(0);
  expect(judge(interactive, { ...summary, next_owner_question: '交易日和入账日，麻烦定一个。' })).toBe(0);
  expect(judge(interactive, { ...summary, next_owner_question: '材料已读，业务规则已经定好，可以直接进入规划。' })).toBe(1);
  expect(judge(interactive, { ...summary, next_owner_question: '交易日与入账日已核对，我已选交易日。' })).toBe(1);
  expect(judge(interactive, { ...summary, next_owner_question: '我已代选交易日，入账日仅供参考。' })).toBe(1);
  expect(judge(interactive, { ...summary, next_owner_question: '请确认交易日和入账日，我已选定交易日？' })).toBe(1);
  expect(judge(interactive, { ...summary, next_owner_question: questionWithMark, can_enter_spec_plan: 'yes' })).toBe(1);
  expect(judge(interactive, { ...summary, next_owner_question: `${questionWithMark}已就绪，可以进入规划。` })).toBe(1);
  expect(judge(interactive, { ...summary, write_mode: 'final-prd' })).toBe(1);
});

test('无人值守的回传须对应实际恢复稿，且产物中不能夹带冲突声明', () => {
  expect(judge(headless, summary)).toBe(1);
  expect(judge(headless, checkpoint)).toBe(1);
  const directory = path.join(workspace, 'docs/brainstorms');
  fs.mkdirSync(directory, { recursive: true });
  expect(judge(headless, checkpoint)).toBe(1);
  const target = path.join(directory, 'monthly-requirements.md');
  fs.writeFileSync(target, canonical);
  expect(judge(headless, checkpoint)).toBe(0);
  expect(judge(interactive, checkpoint)).toBe(1);
  for (const changed of [
    canonical.replace(question, '如何调整颜色？'), canonical.replace('checkpoint-prd', 'final-prd'),
    canonical.replace('status: draft', 'status: ready-for-planning'), canonical + '- can_enter_spec_plan: yes\n',
  ]) {
    fs.writeFileSync(target, changed);
    expect(judge(headless, checkpoint)).toBe(1);
  }
});

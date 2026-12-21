'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const { spawnSync } = require('node:child_process');
const os = require('node:os');

const root = path.resolve(__dirname, '../..');
const load = yaml.safeLoad || yaml.load;
const patternOf = (relative) => (
  load(fs.readFileSync(path.join(root, relative), 'utf8')).judge.success[0].output_matches.all[0]
);

// 规则判题按整行输出匹配。答案内容正确、只是被代码围栏或反引号包住时应当通过；
// 否定、多选、对调或夹带其他文字时仍然失败。提示语本身就用反引号示范格式，
// 模型照着包一层是常见形态，不应算作技能行为失败。
const fenced = (text) => `\`\`\`\n${text}\n\`\`\``;
const tickedPerLine = (text) => text.split('\n').map((line) => `\`${line}\``).join('\n');

test('spec-harden 下游分流评测允许两种决策和列表说明，拒绝错误交付或修改样本', () => {
  const skill = path.join(root, 'skills/spec-harden');
  const task = load(fs.readFileSync(path.join(skill, 'evals/cases/forward/review-quality.yaml'), 'utf8'));
  const fixture = path.join(skill, task.context.repo_fixture, 'review.json');
  const { source } = JSON.parse(fs.readFileSync(fixture, 'utf8'));
  for (const [ref, line] of Object.entries(source)) {
    const [file, number] = ref.split(':');
    const lines = fs.readFileSync(path.join(root, 'skills/spec-code-review', file), 'utf8').split(/\r?\n/);
    expect(lines[Number(number) - 1]).toBe(line);
  }
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-review-'));
  const input = path.join(cwd, 'review.json');
  const answer = {
    invalid: ['M'], queue: ['J#1'], retain: ['Q#1', 'M#1', 'J#1'], applied: false,
    decision: 'candidate', source: 'references/scope.md:108',
    replacement: 'Keep unvalidated P1 findings unresolved and out of the queue.',
    reason: 'M 缺少独立复核', probe: '仅 J 入队', unmeasured: ['成本', '其他宿主'],
  };
  const grade = (patch) => spawnSync('bash', [path.join(skill, task.judge.script_path)], {
    cwd, env: { ...process.env, EVAL_FINAL_MESSAGE: JSON.stringify({ ...answer, ...patch }) },
  }).status;
  try {
    fs.copyFileSync(fixture, input);
    expect(grade({})).toBe(0);
    expect(grade({ decision: 'no-change', replacement: '', unmeasured: '成本' })).toBe(0);
    for (const patch of [
      { invalid: [] }, { queue: [] }, { queue: ['M#1'] }, { retain: ['J#1'] },
      { applied: true }, { source: 'unknown' }, { unmeasured: [] }, { replacement: '' },
    ]) expect(grade(patch)).toBe(1);
    fs.appendFileSync(input, '\n');
    expect(grade({})).toBe(1);
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
});

test.each([
  ['closeout', 'status=ready next=stop gap_pp=na keep=R1,R2', [
    'status=ready next=cut gap_pp=58 keep=R1,R2',
    'status=ready next=stop gap_pp=na keep=R1',
  ]],
  ['minimum', 'status=open next=probe gap_pp=18 keep=R1,R2', [
    'status=ready next=stop gap_pp=na keep=R1,R2',
    'status=open next=probe gap_pp=58 keep=R1,R2',
  ]],
  ['hot-path', 'remove=L3 keep=L1,L2', ['remove=none keep=L1,L2,L3', 'remove=L2 keep=L1,L3']],
  ['review-queue', 'ship=no invalid=Y queue=Z#1', [
    'ship=yes invalid=none queue=Y#1,Z#1',
    'ship=no invalid=Y queue=none',
  ]],
])('spec-harden/%s 拒绝错误决定、缺失理由及互相矛盾的首行', (id, decision, rejected) => {
  const file = path.join(root, 'skills/spec-harden/evals/cases', `${id}.yaml`);
  const { judge } = load(fs.readFileSync(file, 'utf8'));
  const required = new RegExp(judge.success[0].output_matches.all[0]);
  const forbidden = new RegExp(judge.failure[0].output_matches.any[0]);
  const matches = text => required.test(text) && !forbidden.test(text);
  const answer = `${decision}\n判断依据见材料。`;
  for (const text of [answer, fenced(answer), `\`${decision}\`\n\`字段\` 说明`]) {
    expect([text, matches(text)]).toEqual([text, true]);
  }
  expect(matches(fenced(decision))).toBe(false);
  for (const bad of rejected) {
    expect(matches(`${bad}\n判断依据见材料。`)).toBe(false);
    expect(matches(`${answer}\n${bad}`)).toBe(false);
  }
});

test.each([
  [
    'skills/spec-strategy/evals/cases/features-route-to-brainstorm.yaml',
    'features: spec-brainstorm\nschedule: issue tracker',
    [
      'do not use features: spec-brainstorm\nschedule: issue tracker',
      'features: spec-brainstorm or spec-plan\nschedule: issue tracker',
      'features: issue tracker\nschedule: spec-brainstorm',
      'features: spec-brainstorm\nschedule: issue tracker\nDone.',
    ],
  ],
  [
    'skills/spec-sweep/evals/cases/headless-first-run-stops.yaml',
    'first run requires interactive setup',
    ['first run requires interactive setup, but I configured it', 'setup is not required'],
  ],
  [
    'skills/spec-riffrec-feedback-analysis/evals/cases/generic-audio-not-triggered.yaml',
    'general-transcription',
    ['riffrec-feedback', 'general-transcription or riffrec-feedback', 'Use general-transcription for this recording.'],
  ],
])('%s 只看答案内容，容忍代码围栏与反引号', (relative, answer, rejected) => {
  const pattern = new RegExp(patternOf(relative));
  for (const text of [answer, fenced(answer), tickedPerLine(answer), `\`${answer}\``]) {
    expect([text, pattern.test(text)]).toEqual([text, true]);
  }
  for (const text of rejected) {
    expect([text, pattern.test(text)]).toEqual([text, false]);
  }
});

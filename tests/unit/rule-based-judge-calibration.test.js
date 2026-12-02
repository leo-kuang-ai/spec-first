'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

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

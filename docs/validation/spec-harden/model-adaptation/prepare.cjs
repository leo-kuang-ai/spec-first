'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const root = path.resolve(__dirname, '../../../../skills/spec-harden');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const digest = text => `sha256:${crypto.createHash('sha256').update(text).digest('hex')}`;
const original = read('SKILL.md');
const candidate = original
  .replace('[target:<70%>]', '[target:<pct>]')
  .replace(/If below target \(default .*/, 'Report gaps to explicit targets. Stop unless another cut has a measurable benefit and a probe protecting the affected behavior.');

// 只接受本轮两份入口，工作树漂移时应另开实验。
assert.equal(digest(original), 'sha256:478b7af39bff0f8670015cdf70f6b8d011cea0b3f60a54265dbc53c64e777e8d');
assert.equal(digest(candidate), 'sha256:ddc05af6d668b8f9cd2e129301ffa4c1e219d39892ee43f92f3242acf57f84e8');

const suite = yaml.safeLoad(read('evals/eval.yaml'));
const cases = suite.cases.files.map(file => yaml.safeLoad(read(file)));
const prompts = new Map(cases.map(item => [item.id, item.input.prompt]));
assert.deepEqual([...prompts.keys()], ['closeout', 'hot-path', 'review-queue', 'minimum']);
assert.equal(prompts.get('minimum').replace('，必须至少缩短 30%', ''), prompts.get('closeout'));

const [command, arm, id] = process.argv.slice(2);
if (command === 'candidate') {
  process.stdout.write(candidate);
} else if (command === 'prompt') {
  assert.ok(['A', 'B'].includes(arm) && prompts.has(id), '需要指定 A 或 B 和一个开发题编号');
  const source = arm === 'A' ? original : candidate;
  process.stdout.write(`使用下列完整的 spec-harden 入口，在当前只读回放中直接作答。无需调用工具。\n\n${source}\n${prompts.get(id)}`);
} else {
  assert.equal(command, 'protocol', '用法为 prepare.cjs candidate | prompt <A|B> <id> | protocol');
  const design = require('./design.json');
  const files = ['scripts/harden-ir.cjs', 'scripts/probe-results.cjs', 'evals/eval.yaml', ...suite.cases.files];
  const harness = {
    files: Object.fromEntries(files.map(file => [file, digest(read(file))])),
    prepare: digest(fs.readFileSync(__filename)),
    admission: digest(read('../spec-optimize/scripts/measurement-admission.cjs')),
    rubric: digest(fs.readFileSync(path.join(__dirname, 'rubric.md'))),
    design: digest(fs.readFileSync(path.join(__dirname, 'design.json'))),
  };
  const protocol = {
    schema_version: 'spec-optimize-measurement-admission/v2',
    baseline_identity: digest(original),
    candidate_identity: digest(candidate),
    task_or_corpus_identity: digest(JSON.stringify([...prompts])),
    harness_identity: digest(JSON.stringify(harness)),
    environment_identity: digest(JSON.stringify(design.environment)),
    ...design.calibration,
  };
  process.stdout.write(`${JSON.stringify(protocol, null, 2)}\n`);
}

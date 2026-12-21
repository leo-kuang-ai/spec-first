'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const schema = fs.readFileSync(
  path.join(repoRoot, 'skills/spec-write-tasks/references/task-pack-schema.md'),
  'utf8',
);
const casesPath = path.join(repoRoot, 'skills/spec-write-tasks/evals/output-quality-cases.json');
const failureCasesPath = path.join(repoRoot, 'skills/spec-write-tasks/evals/failure-cases.json');

describe('spec-write-tasks current contracts', () => {
  test('示例卡片与结构化任务的执行字段一致', () => {
    const contract = JSON.parse(schema.match(/^```json\n([\s\S]*?)\n```/m)[1]);
    const card = require('js-yaml').safeLoad(schema.split('### Recommended Human-Readable Task Card Example')[1].match(/```yaml\n([\s\S]*?)\n```/)[1]);
    expect(card).toEqual(contract.tasks.find(task => task.task_id === card.task_id));
  });
  test('output-quality cases are parseable and reference current source', () => {
    const fixture = JSON.parse(fs.readFileSync(casesPath, 'utf8'));
    expect(fixture.cases.length).toBeGreaterThan(0);
    for (const sourceRef of fixture.source_refs) {
      expect(fs.existsSync(path.join(repoRoot, sourceRef))).toBe(true);
    }
  });

  test('failure fixtures no longer reject executable packs only because spec_id is absent', () => {
    const fixture = JSON.parse(fs.readFileSync(failureCasesPath, 'utf8'));
    expect(fixture.cases.map((entry) => entry.expected_failure)).not.toContain('missing_spec_id');
    expect(fixture.cases.map((entry) => entry.id)).toContain('source-plan-path-escape');
  });

  // 2026-11-04 复活：该测试曾于 e9fe0769（2026-08-04）重写测试文件时被删未迁移，
  // 导致 schema「a parity test enforces bidirectional sync」承诺落空（全量审查批次1 X02·P2）。
  test('task pack schema stays in parity with validator task fields', () => {
    const {
      REQUIRED_TASK_FIELDS: required,
      ALLOWED_TASK_FIELDS: allowed,
    } = require(path.join(repoRoot, 'src/cli/task-pack.js'));

    const taskCardsStart = schema.indexOf('## Task Cards');
    const taskCardsEnd = schema.indexOf('## Orientation Evidence');
    expect(taskCardsStart).toBeGreaterThan(-1);
    expect(taskCardsEnd).toBeGreaterThan(taskCardsStart);
    const taskCardsSection = schema.slice(taskCardsStart, taskCardsEnd);
    const documentedTaskFields = new Set(
      [...taskCardsSection.matchAll(/^\| `([a-z_]+)` \| /gm)].map((match) => match[1]),
    );

    for (const field of required) {
      expect(allowed.has(field)).toBe(true);
    }
    for (const field of allowed) {
      expect(documentedTaskFields.has(field)).toBe(true);
    }
    for (const field of documentedTaskFields) {
      expect(allowed.has(field)).toBe(true);
    }
  });
});

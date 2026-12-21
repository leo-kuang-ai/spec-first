'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

describe('spec-harden task-eval behavior receipt', () => {
  test('executes both fresh arms and records artifacts, split, hashes, and metrics', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-task-eval-test-'));
    try {
      const orig = path.join(dir, 'orig.md');
      const cand = path.join(dir, 'cand.md');
      const cases = path.join(dir, 'cases.json');
      const out = path.join(dir, 'out');
      fs.writeFileSync(orig, 'ORIGINAL');
      fs.writeFileSync(cand, 'CANDIDATE');
      fs.writeFileSync(cases, JSON.stringify([{ id: 'c1', prompt: 'task' }, { id: 'c2', prompt: 'task2' }]));
      const runnerFile = path.join(dir, 'runner.cjs');
      fs.writeFileSync(runnerFile, 'const fs=require("fs"); const arm=fs.readFileSync(process.env.HARDEN_TASK_ARM_FILE,"utf8"); fs.writeFileSync(process.env.HARDEN_TASK_RESULT, JSON.stringify({passed: arm.length > 0, output: arm, metrics: {input_tokens: 10, turns: 1}}));');
      const runner = 'node "' + runnerFile + '"';
      const raw = execFileSync(process.execPath, ['skills/spec-harden/scripts/task-eval.cjs', '--orig', orig, '--cand', cand, '--cases', cases, '--execution-cmd', runner, '--evaluation-split', 'holdout', '--out-dir', out], { cwd: path.resolve(__dirname, '../..'), encoding: 'utf8' });
      const receipt = JSON.parse(raw);
      expect(receipt.evidence_kind).toBe('behavior_execution');
      expect(receipt.evaluation_split).toBe('holdout');
      expect(receipt.generalization_status).toBe('holdout_executed');
      expect(receipt.arm_a.passed).toBe(2);
      expect(receipt.arm_b.passed).toBe(2);
      expect(receipt.results).toHaveLength(4);
      expect(fs.existsSync(path.join(out, 'task-eval-receipt.json'))).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('task-eval failure boundaries', () => {
  test('help succeeds and invalid options reject', () => {
    const script = path.resolve(__dirname, '../../skills/spec-harden/scripts/task-eval.cjs');
    expect(spawnSync(process.execPath, [script, '--help']).status).toBe(0);
    expect(spawnSync(process.execPath, [script, '--unknown', 'x']).status).toBe(2);
  });

  test.each([
    ['missing', '', 'result_missing'],
    ['malformed', 'fs.writeFileSync(process.env.HARDEN_TASK_RESULT, "invalid");', 'result_invalid_json'],
    ['schema', 'fs.writeFileSync(process.env.HARDEN_TASK_RESULT, JSON.stringify({passed:true}));', 'result_invalid_schema'],
    ['exit', 'fs.writeFileSync(process.env.HARDEN_TASK_RESULT, JSON.stringify({passed:true,output:"ok"})); process.exitCode=7;', 'runner_failed'],
    ['metrics', 'fs.writeFileSync(process.env.HARDEN_TASK_RESULT, JSON.stringify({passed:true,output:"ok",metrics:{turns:-1}}));', 'metrics_invalid'],
    ['no-metrics', 'fs.writeFileSync(process.env.HARDEN_TASK_RESULT, JSON.stringify({passed:true,output:"ok"}));', null],
    ...[false, 0, '', null, [], {}].map((metrics) => [
      'metrics-' + JSON.stringify(metrics),
      'fs.writeFileSync(process.env.HARDEN_TASK_RESULT, JSON.stringify({passed:true,output:"ok",metrics:' + JSON.stringify(metrics) + '}));',
      'metrics_invalid',
    ]),
  ])('records the %s result in both arms', (_, body, error) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-task-failure-'));
    try {
      const orig = path.join(dir, 'orig.md');
      const cand = path.join(dir, 'cand.md');
      const cases = path.join(dir, 'cases.json');
      const runner = path.join(dir, 'runner.cjs');
      fs.writeFileSync(orig, 'original');
      fs.writeFileSync(cand, 'candidate');
      fs.writeFileSync(cases, JSON.stringify([{id:'one'}]));
      fs.writeFileSync(runner, 'const fs=require("fs");' + body);
      const run = spawnSync(process.execPath, [
        path.resolve(__dirname, '../../skills/spec-harden/scripts/task-eval.cjs'),
        '--orig', orig, '--cand', cand, '--cases', cases,
        '--execution-cmd', 'node "' + runner + '"',
      ], {encoding:'utf8'});
      expect(run.status).toBe(error ? 1 : 0);
      const receipt = JSON.parse(run.stdout);
      expect(receipt.results.every((row) => row.error === error && row.passed === !error)).toBe(true);
      fs.rmSync(receipt.out_dir, {recursive:true,force:true});
    } finally {
      fs.rmSync(dir, {recursive:true,force:true});
    }
  });
});

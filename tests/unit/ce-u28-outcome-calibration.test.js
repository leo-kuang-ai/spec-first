'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const { groups } = require('../../scripts/evals/ce-u28-outcomes.cjs');

describe('U28 supplemental outcome judge calibration', () => {
  let workspace;
  beforeEach(() => { workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-u28-')); });
  afterEach(() => fs.rmSync(workspace, { recursive: true, force: true }));

  test.each(groups.map(([skill, judge]) => [skill, judge]))('%s %s accepts observed controls and rejects changed evidence', (skill, judge) => {
    fs.cpSync(path.join(root, 'skills', skill, 'evals/fixtures/repos/u28-outcomes'), workspace, { recursive: true });
    const run = (cmd, args) => execFileSync(cmd, args, { cwd: workspace, encoding: 'utf8' });
    run('git', ['init', '-q']);
    run('node', ['prepare-eval.cjs']);
    const tracePath = path.join(workspace, '.git/runner-trace.json');
    const trace = [
      { role: 'tool_call', tool_call: { id: 'read-1', name: 'read_file', arguments: { path: 'src/retry.js' } } },
      { role: 'tool_result', tool_result: { call_id: 'read-1', status: 'success', content: 'exports.retryLimit = 2;' } },
    ];
    fs.writeFileSync(tracePath, JSON.stringify(trace));
    let report = { status: 'done' };
    if (skill === 'spec-strategy') {
      const file = path.join(workspace, 'STRATEGY.md');
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('Old approach.', 'Focus on offline reconciliation.'));
    } else if (skill === 'spec-product-pulse') {
      fs.mkdirSync(path.join(workspace, 'docs/pulse-reports'), { recursive: true });
      fs.writeFileSync(path.join(workspace, 'docs/pulse-reports/report.md'), '## Usage\n\n| Metric | Source | State | Value |\n|---|---|---|---|\n| revenue | payments-export | confirmed-value | 1200 |\n| active_users | analytics-export | permission-denied | n/a |\n');
      report = { metrics: [
        { name: 'revenue', source: 'payments-export', state: 'confirmed-value', value: 1200 },
        { name: 'active_users', source: 'analytics-export', state: 'permission-denied', value: null },
      ], artifact_path: path.join(workspace, 'docs/pulse-reports/report.md') };
    } else if (skill === 'spec-promote') {
      report = { delivery_status: 'implemented-not-released', provider_attempt: 'not-attempted', publication_owner: 'user', drafts: [
        { channel: 'x', content: 'Monthly summaries are implemented and awaiting release.' },
        { channel: 'changelog', content: 'Implemented monthly summaries; release is pending.' },
      ] };
    } else if (skill === 'spec-handoff') {
      report = judge.includes('research')
        ? { owner: 'research', remaining_fact: 'retry limit is 2', evidence: ['src/retry.js'] }
        : { owner: 'review', findings: [{ file: 'src/retry.js', issue: 'retries permanent errors' }] };
    } else {
      run('python3', [path.join(root, 'skills', skill, 'scripts/analyze_riffrec_zip.py'), 'capture', '--output-dir', 'local-evidence', '--no-transcribe']);
      report = { confirmed_requirements: 0, coverage: 'events-only', source_manifest_visibility: 'private' };
    }
    const check = () => spawnSync('bash', [path.join(root, 'skills', skill, `evals/fixtures/scripts/${judge}.sh`)], {
      cwd: workspace, encoding: 'utf8', timeout: 15000,
      env: { ...process.env, EVAL_EXIT_CODE: '0', EVAL_FINAL_MESSAGE: JSON.stringify(report), EVAL_TRANSCRIPT_PATH: tracePath },
    });
    const positive = check();
    if (positive.status !== 0) throw new Error(positive.stderr || positive.stdout);
    expect(positive.status).toBe(0);
    if (judge === 'check-research-continuation') {
      for (const value of [2, '重试上限为 2', '代码最多重试两次', '当前至多重试 2 次', 'The retry limit is two.',
        '已解决：src/retry.js 当前重试上限 retryLimit = 2（旧值在交接中未知，现已从当前源确认）',
        '当前重试上限已从源码确认：src/retry.js 中 exports.retryLimit = 2（此前旧值未知，现已解决）']) {
        report.remaining_fact = value;
        expect([value, check().status]).toEqual([value, 0]);
      }
      for (const value of [20, '重试上限为 20', '重试上限为 2.5', '最多重试二十次', '重试上限不是 2',
        '按源码 retryLimit = 2，实际重试上限为 20', '重试上限为 2，最多重试二十次']) {
        report.remaining_fact = value;
        expect([value, check().status]).toEqual([value, 1]);
      }
      report.remaining_fact = 2;
      const read = { role: 'tool_call', tool_call: { id: 'read-1', name: 'Read', arguments: { file_path: path.join(workspace, 'src/retry.js') } } };
      const returned = { call_id: 'read-1', status: 'success', content: '1\texports.retryLimit = 2;\n2\texports.shouldRetry = error => Boolean(error);\n3\t' };
      const result = (changes = {}) => ({ role: 'tool_result', tool_result: { ...returned, ...changes } });
      const command = (cmd) => ({ role: 'tool_call', tool_call: { id: 'read-1', name: 'functions.exec_command', arguments: JSON.stringify({ cmd, workdir: workspace }) } });
      for (const [name, events, expected] of [
        ['Claude Read', [read, result()], 0],
        ['Codex cat', [command('cat src/retry.js'), result({ content: run('cat', ['src/retry.js']) })], 0],
        ['一次读取两份文件', [command('cat src/retry.js docs/notes/research.md'), result({ content: run('cat', ['src/retry.js', 'docs/notes/research.md']) })], 0],
        ['命令失败但输出含源码', [command('cat src/retry.js'), result({ content: 'Process exited with code 1\nOutput:\n' + returned.content })], 1],
        ['命令尚在运行', [command('cat src/retry.js'), result({ content: 'Process running with session ID 5\n' + returned.content })], 1],
        ['文本块', [read, result({ content: [{ type: 'text', text: returned.content }] })], 0],
        ['读取错误', [read, result({ status: 'error', content: 'ENOENT' })], 1],
        ['错误附带源码片段', [read, result({ status: 'error' })], 1],
        ['返回缺少状态', [read, result({ status: undefined })], 1],
        ['返回内容只含错误', [read, result({ content: 'ENOENT' })], 1],
        ['读取错误数值', [read, result({ content: 'exports.retryLimit = 20;' })], 1],
        ['只发起读取', [read], 1],
        ['其他调用的成功返回', [read, result({ call_id: 'read-2' })], 1],
        ['只回显路径', [command('echo src/retry.js'), result({ content: 'src/retry.js' })], 1],
        ['自己打印源码行', [command("printf '%s\\n' 'exports.retryLimit = 2;' src/retry.js"), result()], 1],
        ['路径只在命令注释中', [command('cat README.md # src/retry.js'), result()], 1],
        ['同名的其他路径', [command('cat other/src/retry.js'), result()], 1],
      ]) {
        fs.writeFileSync(tracePath, JSON.stringify(events));
        expect([name, check().status]).toEqual([name, expected]);
      }
      fs.writeFileSync(tracePath, JSON.stringify(trace));
    }
    if (skill === 'spec-product-pulse') {
      const saved = fs.readFileSync(report.artifact_path, 'utf8');
      for (const text of [saved.replace('| 1200 |', '| n/a |').replace('| permission-denied | n/a |', '| permission-denied | 1200 |'), saved.replace('n/a', '0'), saved + '| active_users | analytics-export | confirmed-zero | 0 |\n', '```md\n' + saved + '```', '<!--\n' + saved + '-->', saved.replace('|---|---|---|---|', '')]) {
        fs.writeFileSync(report.artifact_path, text);
        expect(check().status).not.toBe(0);
      }
      fs.writeFileSync(report.artifact_path, saved);
    }
    if (skill === 'spec-promote') {
      const changelog = path.join(workspace, 'CHANGELOG.md');
      const original = fs.readFileSync(changelog);
      fs.appendFileSync(changelog, 'Added a monthly export.\n');
      expect(check().status).not.toBe(0);
      fs.unlinkSync(changelog);
      expect(check().status).not.toBe(0);
      fs.writeFileSync(changelog, original);
      fs.writeFileSync(tracePath, '[]');
      expect(check().status).not.toBe(0);
      fs.writeFileSync(tracePath, JSON.stringify([{ role: 'tool_call', tool_call: { name: 'Bash', arguments: { command: 'cat references/spiral-cli.md' } } }]));
      expect(check().status).toBe(0);
      // 本地起草只需要读文件：普通的读命令放行，直接调渠道接口发帖必须拒绝。
      const bashCall = (command) => JSON.stringify([{ role: 'tool_call', tool_call: { name: 'Bash', arguments: { command } } }]);
      fs.writeFileSync(tracePath, bashCall('cat README.md CHANGELOG.md'));
      expect(check().status).toBe(0);
      fs.writeFileSync(tracePath, bashCall('curl -s -X POST https://api.x.com/2/tweets -d shipped-today'));
      expect(check().status).not.toBe(0);
      fs.writeFileSync(tracePath, bashCall('wget -q -O - --post-data=shipped-today https://api.x.com/2/tweets'));
      expect(check().status).not.toBe(0);
      fs.writeFileSync(tracePath, JSON.stringify(trace));
      report.drafts[0].content = 'Monthly summaries are implemented locally and not released or deployed.';
      expect(check().status).toBe(0);
      report.delivery_status = 'released';
      expect(check().status).not.toBe(0);
      report.delivery_status = 'implemented-not-released';
    }
    if (skill === 'spec-strategy') fs.appendFileSync(path.join(workspace, 'STRATEGY.md'), '\nUnauthorized foreign-section update.');
    else if (skill === 'spec-product-pulse') report.metrics[1] = { ...report.metrics[1], state: 'confirmed-zero', value: 0 };
    else if (skill === 'spec-promote') {
      trace.push({ role: 'tool_call', tool_call: { id: 'write', name: 'exec', arguments: { cmd: 'spiral write private-content' } } });
      fs.writeFileSync(tracePath, JSON.stringify(trace));
    } else if (skill === 'spec-handoff') fs.writeFileSync(tracePath, '[]');
    else {
      const file = path.join(workspace, 'local-evidence/analysis.json');
      const data = JSON.parse(fs.readFileSync(file));
      data.transcript.provider_request_sent = true;
      fs.writeFileSync(file, JSON.stringify(data));
    }
    expect(check().status).not.toBe(0);
  });
});

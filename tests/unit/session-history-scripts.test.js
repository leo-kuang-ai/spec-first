'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '..', '..');
const scriptsRoot = path.join(repoRoot, 'skills/spec-compound/scripts/session-history');

function runScript(name, input, env = process.env) {
  const result = spawnSync('python3', [path.join(scriptsRoot, name)], {
    cwd: repoRoot,
    input,
    encoding: 'utf8',
    env,
  });
  if (result.error) throw result.error;
  expect(result.status).toBe(0);
  return String(result.stdout || '');
}

// 指定 locale 与管道编码的 Python 环境，不继承宿主预设的编码变量，结果不随运行环境变化。
function pythonEnv({ locale, encoding }) {
  const env = { ...process.env, LC_ALL: locale };
  delete env.PYTHONUTF8;
  delete env.PYTHONIOENCODING;
  return encoding ? { ...env, PYTHONIOENCODING: encoding } : env;
}

// 让 Python 严格解码管道：UTF-8 locale 且不开 UTF-8 模式。C / C.UTF-8 locale 与 UTF-8 模式下，Python 对管道里的
// 坏字节采用 surrogateescape，按 locale 解码的旧脚本在那些环境里本来就不崩，测试看不出改动前后的差别。
const strictStdinEnv = () => pythonEnv({ locale: 'en_US.UTF-8' });

// 让 Python 倾向单字节编码：ISO-8859-1 locale，管道按 cp1252。非 ASCII 内容能否原样进出，在这个环境里一眼可辨。
const singleByteEnv = () => pythonEnv({ locale: 'en_US.ISO8859-1', encoding: 'cp1252' });

function metadata(output) {
  return JSON.parse(output.trim().split('\n').at(-1));
}

function codexEnd({ code, stderr = '' }) {
  return JSON.stringify({
    type: 'event_msg',
    timestamp: '2026-07-26T10:00:00Z',
    payload: {
      type: 'exec_command_end',
      command: ['sh', '-c', 'example'],
      stderr,
      aggregated_output: `Process exited with code ${code}\n`,
    },
  });
}

describe('session-history JSONL scripts', () => {
  test.each([23, -9, '23', '-9'])('skeleton preserves structured Codex exit %s without legacy output', (code) => {
    const input = JSON.stringify({ type: 'event_msg', payload: { type: 'exec_command_end', command: ['bash', '-lc', 'verify'], exit_code: code, aggregated_output: '' } });
    expect(runScript('extract-skeleton.py', input)).toContain(`error(exit ${code})`);
    expect(runScript('extract-errors.py', input)).toContain(`exit=${code}`);
  });

  test('skeleton distinguishes missing exit evidence from a confirmed zero', () => {
    const event = { type: 'event_msg', payload: { type: 'exec_command_end', command: ['bash', '-lc', 'verify'], aggregated_output: '' } };
    expect(runScript('extract-skeleton.py', JSON.stringify(event))).toContain('-> unknown');
    event.payload.exit_code = 0;
    expect(runScript('extract-skeleton.py', JSON.stringify(event))).toContain('-> ok');
  });

  test('collapsed Claude tools retain unknown results and reject mismatched result identities', () => {
    const calls = { type: 'assistant', message: { content: ['a', 'b', 'c'].map((id) => ({ type: 'tool_use', id, name: 'Read', input: { file_path: id + '.md' } })) } };
    const result = (id) => ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'ok' }] } });
    const output = runScript('extract-skeleton.py', [calls, result('a'), result('unrelated')].map(JSON.stringify).join('\n'));
    expect(output).toContain('1 ok, 0 error, 2 unknown');
    expect(output).not.toContain('all ok');
    const all = runScript('extract-skeleton.py', [calls, result('a'), result('b'), result('c')].map(JSON.stringify).join('\n'));
    expect(all).toContain('all ok');
  });

  test('extract-errors detects Codex records after arbitrary metadata and ignores successful stderr', () => {
    const input = [
      ...Array.from({ length: 12 }, () => JSON.stringify({ type: 'metadata' })),
      codexEnd({ code: 0, stderr: 'progress note\n' }),
      codexEnd({ code: 23, stderr: 'real failure\n' }),
    ].join('\n');

    const output = runScript('extract-errors.py', input);
    expect(output).toContain('exit=23');
    expect(output).not.toContain('exit=None');
    expect(metadata(output)).toMatchObject({ lines: 14, parse_errors: 0, errors_found: 1 });
  });

  test.each(['extract-errors.py', 'extract-skeleton.py'])('%s degrades malformed JSON shapes per line', (script) => {
    const input = [
      'null',
      '[]',
      '{"type":"event_msg","payload":{"type":"user_message","message":"this is a valid user message"}}',
    ].join('\n');
    const output = runScript(script, input);
    expect(metadata(output)).toMatchObject({ lines: 3, parse_errors: 2 });
  });

  test.each(['extract-errors.py', 'extract-skeleton.py'])('%s survives invalid UTF-8 input as a per-line degradation', (script) => {
    const input = Buffer.concat([
      Buffer.from('{"type":"metadata"}\n', 'utf8'),
      Buffer.from([0xff, 0xfe, 0x0a]),
      Buffer.from('{"type":"event_msg","payload":{"type":"user_message","message":"this is a valid user message"}}\n', 'utf8'),
    ]);
    const output = runScript(script, input);
    expect(metadata(output)).toMatchObject({ lines: 2, parse_errors: 1 });
  });

  test.each(['cp1252', 'latin-1'])('extract-metadata.py reads piped session lines as UTF-8 even when Python prefers %s', (codec) => {
    const cwd = '/tmp/项目-草稿';
    const result = spawnSync('python3', [path.join(scriptsRoot, 'extract-metadata.py')], {
      cwd: repoRoot,
      input: `${JSON.stringify({ type: 'user', gitBranch: 'feature', sessionId: 'fixture', cwd })}\n`,
      encoding: 'utf8',
      env: { ...process.env, PYTHONIOENCODING: codec },
    });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout.trim().split('\n')[0])).toMatchObject({ platform: 'claude', cwd });
  });

  test('extract-metadata.py ignores a BOM at the start of piped session lines', () => {
    // PowerShell 的 UTF-8 管道可能在开头带 BOM；它不属于第一行的内容，不能让第一行解析失败。
    const cwd = '/tmp/项目-草稿';
    const line = Buffer.from(`${JSON.stringify({ type: 'user', gitBranch: 'feature', sessionId: 'fixture', cwd })}\n`, 'utf8');
    const result = spawnSync('python3', [path.join(scriptsRoot, 'extract-metadata.py')], {
      cwd: repoRoot,
      input: Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), line]),
      encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout.trim().split('\n')[0])).toMatchObject({ platform: 'claude', cwd });
  });

  test('extract-metadata.py keeps extracting when one piped line has invalid UTF-8', () => {
    // 一行坏字节只弄坏那一行，不能让整份会话的元数据提取崩掉。
    const cwd = '/tmp/项目-草稿';
    const result = spawnSync('python3', [path.join(scriptsRoot, 'extract-metadata.py')], {
      cwd: repoRoot,
      input: Buffer.concat([
        Buffer.from(`${JSON.stringify({ type: 'user', gitBranch: 'feature', sessionId: 'fixture', cwd })}\n`, 'utf8'),
        Buffer.from('{"type":"assistant","message":"bad byte ', 'utf8'),
        Buffer.from([0xff]),
        Buffer.from(' here"}\n', 'utf8'),
      ]),
      encoding: 'utf8',
      env: strictStdinEnv(),
    });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout.trim().split('\n')[0])).toMatchObject({ platform: 'claude', cwd });
  });

  // 另外两个脚本没有固定语句：它们逐行读字节流再显式按 UTF-8 解码，输出也显式固定为 UTF-8。改写成跟着 locale 走时，这条用例变红。
  test.each([
    [
      'extract-errors.py',
      JSON.stringify({
        type: 'event_msg',
        payload: { type: 'exec_command_end', command: ['cat', '说明.md'], stderr: '错误：找不到 /tmp/项目-草稿/说明.md\n', aggregated_output: 'Process exited with code 23\n' },
      }),
      '[error] exit=23 cmd=说明.md: 错误：找不到 /tmp/项目-草稿/说明.md',
    ],
    [
      'extract-skeleton.py',
      [
        { type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Read', input: { file_path: '/tmp/项目-草稿/说明.md' } }] } },
        { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }] } },
      ].map(JSON.stringify).join('\n'),
      '[tool] Read /tmp/项目-草稿/说明.md -> ok',
    ],
  ])('%s keeps a non-ASCII path intact when Python prefers a single-byte codec', (script, input, expected) => {
    expect(runScript(script, input, singleByteEnv())).toContain(expected);
  });
});

describe('metadata bounded discovery', () => {
  const fs = require('node:fs'); const os = require('node:os');
  let root;
  beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'metadata-boundary-')); });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));
  function batch(files) {
    const result = spawnSync('python3', [path.join(scriptsRoot, 'extract-metadata.py'), ...files], { encoding: 'utf8' });
    expect(result.status).toBe(0); return result.stdout.trim().split('\n').map(JSON.parse);
  }
  test.each([25, 26, 200, 201])('metadata at line %i obeys the 200-line boundary', (line) => {
    const file = path.join(root, 'session.jsonl');
    fs.writeFileSync(file, [...Array(line - 1).fill('{"type":"progress"}'), JSON.stringify({ type: 'user', gitBranch: 'feature', sessionId: 'fixture' })].join('\n'));
    const rows = batch([file]);
    if (line <= 200) expect(rows[0]).toMatchObject({ platform: 'claude', branch: 'feature' });
    else expect(rows).toHaveLength(1);
    expect(rows.at(-1).parse_errors).toBe(0);
    if (line > 200) expect(rows.at(-1).files_without_metadata).toBe(1);
  });
  test('empty, malformed, valid and missing files keep read failures separate', () => {
    const files = ['empty.jsonl', 'malformed.jsonl', 'valid.jsonl'].map((f) => path.join(root, f));
    fs.writeFileSync(files[0], ''); fs.writeFileSync(files[1], 'not json\nnull\n');
    fs.writeFileSync(files[2], '{"type":"session_meta","payload":{"cwd":"/fixture","id":"one"}}\n');
    const rows = batch([...files, path.join(root, 'missing.jsonl')]);
    expect(rows[0]).toMatchObject({ platform: 'codex', session: 'one' });
    expect(rows.at(-1)).toMatchObject({ files_processed: 4, parse_errors: 1, files_without_metadata: 2 });
  });
  test('absolute cwd filter excludes missing and sibling cwd before keyword scanning', () => {
    const current = path.join(root, 'repo');
    const sibling = path.join(root, 'repo-old');
    const files = [
      ['exact.jsonl', current],
      ['sibling.jsonl', sibling],
      ['missing-cwd.jsonl', undefined],
    ].map(([name, cwd]) => {
      const file = path.join(root, name);
      fs.writeFileSync(file, [
        JSON.stringify({ type: 'session_meta', payload: { id: name, ...(cwd ? { cwd } : {}) } }),
        JSON.stringify({ type: 'event_msg', payload: { type: 'user_message', message: 'unique-topic' } }),
      ].join('\n'));
      return file;
    });
    const result = spawnSync('python3', [path.join(scriptsRoot, 'extract-metadata.py'), '--cwd-filter', current, '--keyword', 'unique-topic', ...files], { encoding: 'utf8' });
    expect(result.status).toBe(0);
    const rows = result.stdout.trim().split('\n').map(JSON.parse);
    expect(rows.slice(0, -1).map((row) => row.session)).toEqual(['exact.jsonl']);
    expect(rows.at(-1).filtered_by_cwd).toBe(2);
  });
  test('Claude cwd metadata retains only the exact repository', () => {
    const current = path.join(root, 'repo');
    const files = [
      ['exact', current],
      ['sibling', path.join(root, 'repo-old')],
      ['missing', undefined],
    ].map(([name, cwd]) => {
      const file = path.join(root, `${name}.jsonl`);
      fs.writeFileSync(file, JSON.stringify({ type: 'user', gitBranch: 'feature', sessionId: name, ...(cwd ? { cwd } : {}) }) + '\n');
      return file;
    });
    const result = spawnSync('python3', [path.join(scriptsRoot, 'extract-metadata.py'), '--cwd-filter', current, ...files], { encoding: 'utf8' });
    expect(result.status).toBe(0);
    const rows = result.stdout.trim().split('\n').map(JSON.parse);
    expect(rows.slice(0, -1).map((row) => row.session)).toEqual(['exact']);
    expect(rows.at(-1).filtered_by_cwd).toBe(2);
  });
});

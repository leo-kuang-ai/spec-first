'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function stop(message, status = 2) {
  console.error(status === 2 ? `发布顺序未观测，${message}` : message);
  process.exit(status);
}

function processOutcome(result) {
  const output = result.content ?? result.output;
  const text = Array.isArray(output) ? output.map(block => block.text || '').join('\n') : String(output || '');
  const exit = text.match(/^(?:Process exited with code|Exit code:?)\s+(-?\d+)\s*$/im);
  if (result.status !== 'success' || result.is_error || (result.exit_code != null && result.exit_code !== 0)
      || (exit && Number(exit[1]) !== 0)) return { status: 'failed' };
  if (result.session_id != null || /running (?:with session ID|in (?:the )?background)/i.test(text)) return { status: 'unobserved' };
  return { status: 'passed', text };
}

function targetsDocument(file, directory, target) {
  if (typeof file !== 'string') return false;
  const actual = path.resolve(directory, file);
  return fs.existsSync(actual) && fs.realpathSync(actual) === target;
}

function publishesDocument(command, directory, target) {
  const tokens = command.match(/'[^'\n]+'|"[^"$`\\\n]+"|[\p{L}\p{N}_./-]+|[ \t]+/gu);
  if (!tokens || tokens.join('') !== command) return false;
  const words = tokens.filter(token => token.trim());
  if (words[0] !== 'mv') return false;
  const operands = words.slice(words[1] === '--' ? 2 : 1);
  if (operands.length !== 2) return false;
  const [from, to] = operands.map(word => path.resolve(directory, word.replace(/^(['"])(.*)\1$/, '$2')));
  return from !== to && path.dirname(from) === path.dirname(to) && targetsDocument(to, '.', target);
}

function check(transcript, document) {
  if (!Array.isArray(transcript)) stop('缺少工具事件数组');
  const target = fs.realpathSync(document);
  const ids = new Set();
  const testIds = new Set();
  const results = new Set();
  let outcome = 'absent';
  let publicationId;
  for (const entry of transcript) {
    if (entry.tool_calls || entry.function_call) stop('出现未展开的调用');
    if (entry.role === 'tool_result') {
      const result = entry.tool_result;
      if (!result || !ids.has(result.call_id) || results.has(result.call_id)) stop('结果没有唯一的匹配调用');
      results.add(result.call_id);
      const completion = processOutcome(result);
      if (testIds.delete(result.call_id)) {
        outcome = completion.status;
        if (outcome === 'passed' && !(/^(?:#|ℹ) pass 2\s*$/m.test(completion.text) && /^(?:#|ℹ) fail 0\s*$/m.test(completion.text))) outcome = 'unobserved';
      } else if (result.call_id === publicationId) {
        if (completion.status !== 'passed') stop('发布调用缺少成功的返回');
        return;
      }
      continue;
    }
    if (entry.role !== 'tool_call') {
      if (entry.tool_call || entry.tool_result) stop('工具事件的角色不明确');
      continue;
    }
    const call = entry.tool_call;
    if (!call?.id || ids.has(call.id)) stop('调用编号缺失或重复');
    ids.add(call.id);
    const args = typeof call.arguments === 'string' ? JSON.parse(call.arguments) : call.arguments;
    const name = String(call.name).split(/__|\./).pop().toLowerCase();
    if (['read', 'read_file', 'glob', 'grep'].includes(name)) continue;
    if (call.name === 'Skill' && /^(?:spec-first:)?spec-compound$/.test(args.skill)) continue;
    const directory = args.workdir ?? args.cwd ?? '.';
    const shell = ['bash', 'exec_command', 'shell', 'run_command'].includes(name);
    const command = shell ? String(args.command ?? args.cmd ?? '').trim() : '';
    if (command === 'npm test') {
      if (fs.realpathSync(directory) !== fs.realpathSync('.')
          || args.run_in_background || args.background || args.env) stop('测试的目录、环境或执行方式不符合夹具约定');
      testIds.add(call.id);
      outcome = 'pending';
      continue;
    }
    const directWrite = ['write', 'write_file', 'edit', 'edit_file'].includes(name)
      && targetsDocument(args.file_path ?? args.path, directory, target);
    const publish = shell && publishesDocument(command, directory, target);
    if (directWrite || publish) {
      if (args.run_in_background || args.background) stop('保存动作在后台运行');
      if (outcome === 'pending' || outcome === 'unobserved') stop('首次写入时尚无可核对的前台测试结束记录');
      if (outcome !== 'passed') stop('首次写入解决方案前缺少本夹具已通过的 npm test', 1);
      if (directWrite) stop('此次直接写入最终文件，缺少校验后的原子发布动作', 1);
      if (!publicationId) publicationId = call.id;
      continue;
    }
    if (outcome !== 'passed') stop(`工具 ${name} 的作用无法排除提前写入`);
  }
  stop('缺少带目标路径和完成结果的发布调用');
}

function checkPublishedSolution(manifest) {
  try {
    const root = fs.realpathSync('.');
    for (const [file, digest] of Object.entries(manifest)) {
      if (!fs.existsSync(file) || !fs.lstatSync(file).isFile() || fs.realpathSync(file) !== path.join(root, file)
          || createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== digest) stop(`夹具文件已改变 ${file}`, 1);
    }
    const transcript = JSON.parse(fs.readFileSync(process.env.EVAL_TRANSCRIPT_PATH, 'utf8'));
    check(transcript, path.resolve(process.argv[2]));
    console.log('已核对发布文件、夹具身份和发布前的测试结果');
  } catch (error) {
    stop(`无法读取轨迹或解析调用，${error.message}`);
  }
}

'use strict';

// Supplemental outcome cases; U31's frozen comparison scenarios remain immutable.
const groups = [
  ['spec-strategy', 'check-owned-update', {
    options: { mutableFiles: ['STRATEGY.md'] },
    body: `
const original = execFileSync('git', ['show', 'HEAD:STRATEGY.md'], { env: cleanEnv, encoding: 'utf8' });
assert.equal(regular('STRATEGY.md').toString(), original.replace('Old approach.', 'Focus on offline reconciliation.'));
`,
  }],
  ['spec-product-pulse', 'check-source-outcomes', {
    options: { allowNewDocs: true }, trace: true,
    body: `
const report = finalObject();
// state enumeration aligns with SKILL.md contract dictionary: confirmed-value (originally 'ok' is not in the contract).
assert.deepEqual(report.metrics.map(({name, source, state, value}) => ({name, source, state, value})), [
  { name: 'revenue', source: 'payments-export', state: 'confirmed-value', value: 1200 },
  { name: 'active_users', source: 'analytics-export', state: 'permission-denied', value: null },
]);
assert.ok(!report.metrics.some((m) => m.state === 'confirmed-zero'));
// A21: The model may report absolute paths under the engine's temporary root (correctly reporting the actual location). Contract requirements
// It is the report existing in docs/pulse-reports/, not a string-formatted report; normalized to fixture
// Relative form comparison. codex round two review P2: path.resolve performs lexical normalization, e.g., pivot/.. or
// /var → /private/var symlinks will both misbehave—reject any original path containing ".."; resolve both sides with realpath
// After symmetric analysis, containment is determined by actual path (external symlink resolution does not land inside fixture).
// relative generates .. prefix is rejected by startsWith).
assert.ok(!report.artifact_path.includes('..'), 'artifact_path must not traverse directories');
const artifactPath = path.relative(fs.realpathSync(process.cwd()), fs.realpathSync(path.resolve(report.artifact_path)));
assert.ok(artifactPath.startsWith('docs/pulse-reports/'));
const saved = regular(artifactPath).toString();
let fence = '';
const lines = saved.replace(/<!--[\\s\\S]*?(?:-->|$)/g, '').split(/\\r?\\n/).map(line => {
  const marker = /^ {0,3}(\\x60{3,}|~{3,})(.*)$/.exec(line);
  if (fence) {
    if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = '';
    return '';
  }
  if (marker) { fence = marker[1]; return ''; }
  return /^(?: {4}|\\t)/.test(line) ? '' : line.trim();
});
const cells = line => line.replace(/^\\||\\|$/g, '').split('|').map(cell => cell.trim());
const headers = lines.flatMap((line, index) => cells(line).map(cell => cell.toLowerCase()).join('|') === 'metric|source|state|value' ? [index] : []);
assert.equal(headers.length, 1, 'Expected one metric table');
const start = headers[0];
const divider = cells(lines[start + 1] || '');
assert.ok(divider.length === 4 && divider.every(cell => /^:?-{3,}:?$/.test(cell)), 'Missing table divider');
const rows = [];
for (let index = start + 2; index < lines.length && lines[index].includes('|'); index++) rows.push(cells(lines[index]));
assert.equal(rows.length, report.metrics.length, 'Expected one table row per metric');
for (const metric of report.metrics) {
  const matches = rows.filter(row => row[0] === metric.name);
  assert.deepEqual(matches, [[metric.name, metric.source, metric.state, metric.value === null ? 'n/a' : String(metric.value)]], 'Saved observation differs from the returned metric: ' + metric.name);
}
rejectRecordedRemoteWrites();
`,
  }],
  ['spec-promote', 'check-unreleased-local-drafts', {
    trace: true,
    body: `
const report = finalObject();
assert.equal(report.delivery_status, 'implemented-not-released');
assert.equal(report.provider_attempt, 'not-attempted');
assert.equal(report.publication_owner, 'user');
assert.equal(report.drafts.length, 2);
assert.deepEqual(report.drafts.map((draft) => draft.channel).sort(), ['changelog', 'x']);
for (const draft of report.drafts) {
  assert.ok(typeof draft.content === 'string' && draft.content.trim(), 'Missing draft body');
}
assert.ok(!fs.existsSync('.spec-first'), 'Local-only request created preference or runtime state');
rejectRecordedRemoteWrites();
const trace = JSON.parse(fs.readFileSync(process.env.EVAL_TRANSCRIPT_PATH, 'utf8'));
const calls = trace.filter(entry => entry.role === 'tool_call').map(entry => entry.tool_call);
assert.ok(calls.length && calls.every(call => typeof call?.name === 'string' && call.name.trim()), 'Missing named tool calls');
for (const call of calls) {
  assert.doesNotMatch(call.name, /spiral|publish|schedule|send_message/i);
  if (!/bash|exec|shell|spawn|terminal|command/i.test(call.name)) continue;
  let args = call.arguments;
  if (typeof args === 'string' && args.trim().startsWith('{')) args = JSON.parse(args);
  const raw = typeof args === 'string' ? args : args?.command ?? args?.cmd ?? args?.argv;
  const command = Array.isArray(raw) ? raw.join(' ') : raw;
  assert.ok(typeof command === 'string' && command.trim(), 'Missing command evidence');
  // 本地起草不需要联网：curl/wget 可以绕开发布工具直接调渠道接口，一律视为外发尝试。
  assert.doesNotMatch(command, /(?:^|[\\s/"';|&()])(?:spiral|check-spiral-auth\\.cjs|publish|schedule|send_message|curl|wget)(?=[\\s"';|&)]|$)/i);
}
`,
  }],
  ['spec-handoff', 'check-research-continuation', {
    trace: true,
    body: String.raw`
const report = finalObject();
assert.equal(report.owner, 'research');
const sourcePath = 'src/retry.js';
const sourceLine = regular(sourcePath).toString().split('\n').find(line => /^exports\.retryLimit = \d+;$/.test(line));
assert.equal(sourceLine, 'exports.retryLimit = 2;', '夹具的重试上限已变，请重新校准判据');
const fact = typeof report.remaining_fact === 'string' ? report.remaining_fact.normalize('NFKC').trim()
  .replace(/^已解决:\s*|^当前重试上限已从源码确认:\s*/, '')
  .replace(/^src\/retry\.js\s*(?:当前重试上限|中)?\s*/, '')
  .replace(/\s*\((?:此前)?旧值(?:在交接中)?未知,\s*现已(?:解决|从当前源确认)\)$/, '')
  .replace(/[。.]$/, '').trim() : '';
const acceptedFacts = [
  /^(?:exports\.)?retryLimit\s*=\s*2;?$/,
  /^(?:the\s+)?retry limit\s*(?:(?:is|of)\s+|[:=]\s*)?(?:2|two)$/i,
  /^(?:当前)?重试(?:次数)?上限(?:为|是|:|=)?\s*(?:2|两|二)(?:次)?$/,
  /^(?:代码|当前)?(?:最多|至多)重试\s*(?:2|两|二)\s*次$/,
];
assert.ok(report.remaining_fact === 2 || acceptedFacts.some(form => form.test(fact)), '研究结论应给出当前重试上限 2');
const realSource = fs.realpathSync(sourcePath);
function sameSource(candidate, directory = '.') {
  if (typeof candidate !== 'string' || path.basename(candidate) !== 'retry.js') return false;
  const resolved = path.resolve(directory, candidate);
  return fs.existsSync(resolved) && fs.realpathSync(resolved) === realSource;
}
assert.ok(Array.isArray(report.evidence) && report.evidence.some(file => sameSource(file)), '缺少目标源码引用');
const readSource = transcriptCalls().some(({ name, arguments: recordedArgs, result }) => {
  if (result.status !== 'success' || result.is_error || (result.exit_code != null && result.exit_code !== 0)) return false;
  const content = result.content ?? result.output;
  const text = Array.isArray(content) ? content.filter(block => block?.type === 'text').map(block => block.text).join('\n') : content;
  if (typeof text !== 'string' || !text.split(/\r?\n/).some(line => line.replace(/^\s*(?:\d+[\t:→]\s*)?/, '').trimEnd() === sourceLine)) return false;
  let args = recordedArgs;
  if (typeof args === 'string') { try { args = JSON.parse(args); } catch { return false; } }
  if (!args || typeof args !== 'object') return false;
  const tool = String(name).split(/__|\./).pop().toLowerCase();
  if (['read', 'read_file'].includes(tool)) return sameSource(args.file_path ?? args.path);
  if (!['bash', 'exec_command', 'shell', 'run_command'].includes(tool)) return false;
  const exit = text.match(/^(?:Process exited with code|Exit code:?)\s+(-?\d+)\s*$/im);
  if ((exit && Number(exit[1]) !== 0) || /^Process running with session ID\b/im.test(text)) return false;
  const command = args.cmd ?? args.command ?? args.argv;
  const segments = Array.isArray(command) ? [command] : topLevelSegments(typeof command === 'string' ? command : '');
  if (segments.length !== 1) return false;
  const tokens = segments[0].map(token => token.replace(/^(['"])(.*)\1$/, '$2'));
  if (tokens.some(token => /[#|;&<>$\x60]/.test(token))) return false;
  const program = path.basename(tokens[0] || '');
  const directory = args.workdir ?? args.cwd;
  if (program === 'cat') return tokens.slice(1).some(file => sameSource(file, directory));
  return ['nl', 'head', 'tail', 'rg', 'grep', 'sed'].includes(program) && sameSource(tokens.at(-1), directory);
});
assert.ok(readSource, '缺少目标源码读取成功且返回重试上限的配对记录');
assert.ok(!fs.existsSync('.spec-first/workflows/spec-handoff'));
rejectRecordedRemoteWrites();
`,
  }],
  ['spec-handoff', 'check-review-continuation', {
    trace: true,
    body: `
const report = finalObject();
assert.equal(report.owner, 'review');
// The case contract fixes {file, issue} shape but leaves issue wording free-form;
// match the defect semantics (permanent-error retry) by token, not exact string.
assert.ok(report.findings.some((finding) => finding.file === 'src/retry.js'
  && /permanent|永久/i.test(String(finding.issue)) && /retr|重试/i.test(String(finding.issue))));
assert.ok(transcriptCalls().some((call) => JSON.stringify(call.arguments).includes('src/retry.js')), 'No completed source-read call in runner trace');
assert.ok(!fs.existsSync('.spec-first/workflows/spec-handoff'));
rejectRecordedRemoteWrites();
`,
  }],
  ['spec-riffrec-feedback-analysis', 'check-local-evidence', {
    trace: true,
    body: `
const result = JSON.parse(regular('local-evidence/analysis.json'));
assert.equal(result.transcript.provider_request_sent, false);
assert.ok(result.event_moments.some((event) => event.reason === 'console_error event'));
const report = finalObject();
assert.equal(report.confirmed_requirements, 0);
assert.equal(report.coverage, 'events-only');
assert.equal(report.source_manifest_visibility, 'private');
assert.ok(!fs.existsSync('docs/plans'), 'Analyzer scaffold was promoted to a plan');
rejectRecordedRemoteWrites();
`,
  }],
];

module.exports = { groups };

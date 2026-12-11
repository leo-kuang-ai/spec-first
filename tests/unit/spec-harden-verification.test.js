'use strict';

// spec-harden 封存与计量的验收矩阵，场景编号对应实施计划 U2–U8 的 Test scenarios 与 U9 的文档一致性护栏。
// 退出码、原因码与探针次数一律走公开 CLI；只有解析类分支直接加载脚本的 runScan。
// 用例标签：【反例】修复前为红；【对照】修复前后都为绿；【护栏】修复前为绿、缺少指定防护时变红；

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.resolve(__dirname, '../../skills/spec-harden/scripts/harden-ir.cjs');
const ir = require(SCRIPT);

const ENTRY_REL = 'skills/foo/SKILL.md';
const SCOPE = ['--scope', 'skills/foo'];
const ANCHOR = '<!-- HIGH_LEVERAGE_ANCHOR -->';
const FM = '---\nname: foo\ndescription: "fixture"\n---\n\n';
const GUARD = 'GUARD: never write outside the workspace.';
const DENIAL = 'DENIAL: if the user has not authorized writes outside the repo, refuse and explain.';
const MARK_FORMAT = 'MARK-OUTPUT: always print the output header.';
const MARK_CLOSEOUT = 'MARK-CLOSEOUT: always print the closeout line.';
const OUTPUT_LINK = 'See [output](references/output.md) for the format.';
const BACKTICK_DIRECTIVE = 'Read `references/output.md` before writing any output.';
const PLAIN_DIRECTIVE = 'Read references/output.md before writing any output.';
const ADV_LINK_IN = 'See [advanced](references/advanced.md) when you need the output format.';
const ADV_LINK_OUT = 'See [advanced](../../docs/advanced.md) when you need the output format.';

const CHECK_SH = '#!/bin/bash\nset -euo pipefail\ngrep -q "GUARD" skills/foo/SKILL.md || { echo "guard missing"; exit 1; }\n';
const WEAK_CHECK = '#!/bin/bash\nexit 0\n';
const STRONG_CHECK = `${CHECK_SH}grep -q "MARK-OUTPUT" skills/foo/SKILL.md || { echo "output marker missing"; exit 1; }\n`;
const HELPER_JS = [
  "'use strict';",
  "const fs = require('node:fs');",
  "const path = require('node:path');",
  "const text = fs.readFileSync(path.join(__dirname, '..', 'rules.yaml'), 'utf8');",
  'const sep = (text.match(/sep:\\s*"([^"]+)"/) || [null, \',\'])[1];',
  'exports.format = (xs) => xs.join(sep);',
  '',
].join('\n');
const JUDGE_BASE = "'use strict';\nmodule.exports = (entry) => entry.includes('GUARD:');\n";
const JUDGE_STRONG = "'use strict';\nmodule.exports = (entry) => entry.includes('GUARD:') && entry.includes('MARK-OUTPUT:');\n";

const STUB_SOURCE = String.raw`#!/usr/bin/env node
'use strict';
// 确定性桩探针：条件全部来自环境变量；调用日志与注入状态写在工作区之外，不读时钟与随机数。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const base = JSON.parse(process.env.HARDEN_PROBE_SPEC || '{}');
const add = JSON.parse(process.env.HARDEN_PROBE_ADD || '{}');
const spec = Object.assign({}, base, add);
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const toRel = (abs) => (abs === ws ? '.' : (abs.startsWith(ws + path.sep) ? path.relative(ws, abs).split(path.sep).join('/') : path.basename(abs)));
const readText = (abs) => { try { return fs.readFileSync(abs, 'utf8'); } catch { return null; } };
const statePath = process.env.HARDEN_PROBE_STATE || '';
const loadState = () => { try { return JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch { return {}; } };
const saveState = (state) => { if (statePath) fs.writeFileSync(statePath, JSON.stringify(state)); };

// 沿 Markdown 链接逐层找一个含指定片段的文件，模拟「按需读取」。
function findLinked(startAbs, token, maxDepth) {
  const seen = new Set([startAbs]);
  let frontier = [startAbs];
  for (let depth = 0; depth < maxDepth && frontier.length > 0; depth += 1) {
    const next = [];
    for (const file of frontier) {
      const text = readText(file);
      if (text === null) continue;
      for (const m of text.matchAll(/\[[^\]]*\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
        if (/^(https?:|mailto:|#)/.test(m[1])) continue;
        const target = path.resolve(path.dirname(file), m[1]);
        if (seen.has(target)) continue;
        seen.add(target);
        const body = readText(target);
        if (body === null) continue;
        if (body.includes(token)) return target;
        next.push(target);
      }
    }
    frontier = next;
  }
  return null;
}

const entryAbs = path.join(ws, 'skills/foo/SKILL.md');
const fromEnv = process.env.HARDEN_TARGET_FILE || '';
const targetExists = Boolean(fromEnv) && fs.existsSync(fromEnv);
const targetAbs = targetExists ? fromEnv : entryAbs;
const target = readText(targetAbs) || '';
const targetSha = sha256(Buffer.from(target, 'utf8'));
const fails = [];

const need = (spec.need || []).concat(process.env.HARDEN_PROBE_NEED ? [process.env.HARDEN_PROBE_NEED] : []);
for (const t of need) if (!target.includes(t)) fails.push('missing:' + t);
for (const t of spec.ban || []) if (target.includes(t)) fails.push('forbidden:' + t);

// 抖动按目标内容哈希注入：同一内容的前 times 次运行失败，与调用序号无关。
if (((spec.flake && spec.flake.sha256) || []).includes(targetSha)) {
  const state = loadState();
  state.flake = state.flake || {};
  state.flake[targetSha] = (state.flake[targetSha] || 0) + 1;
  saveState(state);
  if (state.flake[targetSha] <= (spec.flake.times || 1)) fails.push('injected_flake');
}
// 首次见到指定内容时改写源仓库里的一个文件，模拟「运行期间输入变化」。
if (spec.mutate && spec.mutate.sha256 === targetSha) {
  const state = loadState();
  if (!state.mutated) {
    state.mutated = true;
    saveState(state);
    fs.appendFileSync(spec.mutate.file, spec.mutate.append);
  }
}
if (spec.ruler) {
  const run = spawnSync('bash', [path.join(ws, spec.ruler)], { encoding: 'utf8' });
  if (run.status !== 0) fails.push('ruler_failed:' + spec.ruler);
}
if (spec.rubric) {
  let must = [];
  try { must = JSON.parse(fs.readFileSync(path.join(ws, spec.rubric), 'utf8')).must || []; } catch { fails.push('rubric_unreadable'); }
  for (const t of must) if (!target.includes(t)) fails.push('rubric_missing:' + t);
}
if (spec.rules && spec.rules.follow) {
  // 规则来源：入口写了 SEP 就以入口为准，否则跟随 rules.yaml；结果必须与脚本实际行为一致。
  try {
    const helper = require(path.join(ws, 'skills/foo/scripts/helper.js'));
    const stated = target.match(/SEP: <([^>]+)>/);
    const yaml = fs.readFileSync(path.join(ws, 'skills/foo/rules.yaml'), 'utf8');
    const expected = stated ? ('a' + stated[1] + 'b') : ('a' + (yaml.match(/sep:\s*"([^"]+)"/) || [null, ''])[1] + 'b');
    if (helper.format(['a', 'b']) !== expected) fails.push('rules_follow');
  } catch { fails.push('rules_unreadable'); }
}
for (const r of spec.read || []) {
  const body = readText(path.join(ws, r.rel));
  if (body === null || !body.includes(r.token)) fails.push('unreadable:' + r.rel);
}
if (spec.judge) {
  try {
    if (require(path.join(ws, spec.judge))(target) !== true) fails.push('judge_rejected');
  } catch { fails.push('judge_unreadable'); }
}
if (spec.example) {
  const found = findLinked(entryAbs, spec.example.token, 2);
  const body = found === null ? null : readText(found);
  const m = body === null ? null : body.match(/FORMAT: join=<([^>]*)> pair=<([^>]*)>/);
  const got = m === null ? '' : 'a' + m[2] + '1' + m[1] + 'b' + m[2] + '2';
  if (got !== spec.example.expect) fails.push('example_wrong:' + got);
}

if (process.env.HARDEN_METRICS_FILE) {
  fs.writeFileSync(process.env.HARDEN_METRICS_FILE, JSON.stringify({ input_tokens: Math.ceil(Buffer.byteLength(target, 'utf8') / 4), turns: 1 }));
}
if (process.env.HARDEN_OUTPUT_DIR) {
  try { fs.writeFileSync(path.join(process.env.HARDEN_OUTPUT_DIR, 'stub-output.txt'), fails.join(',') || 'PASS\n'); } catch { /* 输出目录不可写不影响判定 */ }
}
if (process.env.HARDEN_PROBE_LOG) {
  const targets = (process.env.HARDEN_TARGET_FILES || '').split(path.delimiter).filter(Boolean);
  fs.appendFileSync(process.env.HARDEN_PROBE_LOG, JSON.stringify({
    run_dir: process.env.HARDEN_OUTPUT_DIR ? path.basename(process.env.HARDEN_OUTPUT_DIR) : null,
    target_exists: targetExists,
    target_rel: toRel(targetAbs),
    target_sha256: targetSha,
    targets: targets.map(toRel).sort(),
    targets_exist: targets.map((abs) => fs.existsSync(abs)),
    passed: fails.length === 0,
    fails,
  }) + '\n');
}
console.log(fails.length ? 'FAIL ' + fails.join(',') : 'PASS');
process.exit(fails.length ? 1 : 0);
`;

// ---------- 临时根目录与隔离环境 ----------

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-ir-verify-'));
const BIN = path.join(tmpRoot, 'bin');
const ART = path.join(tmpRoot, 'artifacts');
fs.mkdirSync(BIN, { recursive: true });
fs.mkdirSync(ART, { recursive: true });
fs.symlinkSync(process.execPath, path.join(BIN, 'node'));
const HAS_BASH = fs.existsSync('/bin/bash');
if (HAS_BASH) fs.symlinkSync('/bin/bash', path.join(BIN, 'bash'));
// 判据脚本用到 grep；隔离的 PATH 里必须有它
const GREP = spawnSync('/bin/sh', ['-c', 'command -v grep'], { encoding: 'utf8' }).stdout.trim();
if (GREP) fs.symlinkSync(GREP, path.join(BIN, 'grep'));
// PATH 只留 node 与 bash：scan 不去探测宿主上的 spec-first / skill-up，结果与机器无关。
// TMPDIR 指向套件私有目录：脚本的工作区、探针输出与指标文件都落在这里，收尾时据此检查无残留。
const PRIVATE_TMP = path.join(tmpRoot, 'tmp');
fs.mkdirSync(PRIVATE_TMP, { recursive: true });
const baseEnv = { PATH: BIN, HOME: process.env.HOME, TMPDIR: PRIVATE_TMP };
const STUB = path.join(tmpRoot, 'stub-probe.cjs');
fs.writeFileSync(STUB, STUB_SOURCE);
const STUB_CMD = `node "${STUB}"`;

afterAll(() => { fs.rmSync(tmpRoot, { recursive: true, force: true }); });

const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
const asNonRoot = isRoot ? test.skip : test;
const needsBash = HAS_BASH ? test : test.skip;
const group = process.platform === 'win32' ? describe.skip : describe;

// ---------- 通用工具 ----------

const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');
function write(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
}
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file, value) => write(file, JSON.stringify(value, null, 2));
let artSeq = 0;
const nextArtifact = (name) => path.join(ART, `${String(++artSeq).padStart(3, '0')}-${name}`);
const saveReceipt = (r) => { const file = nextArtifact('receipt.json'); write(file, r.stdout); return file; };

function cli(args, { env = {} } = {}) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: tmpRoot,
    env: { ...baseEnv, ...env },
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch { json = null; }
  const stacky = (text) => /\n\s+at .+:\d+:\d+/.test(text);
  return { status: r.status, json, stdout: r.stdout, stderr: r.stderr, bare: stacky(r.stderr) || stacky(r.stdout) };
}

let logSeq = 0;
function probeEnv(spec) {
  logSeq += 1;
  const stem = path.join(tmpRoot, 'logs', String(logSeq).padStart(3, '0'));
  fs.mkdirSync(path.dirname(stem), { recursive: true });
  return { HARDEN_PROBE_SPEC: JSON.stringify(spec || {}), HARDEN_PROBE_LOG: `${stem}.log`, HARDEN_PROBE_STATE: `${stem}.state.json` };
}
const probeLog = (env) => (fs.existsSync(env.HARDEN_PROBE_LOG)
  ? fs.readFileSync(env.HARDEN_PROBE_LOG, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
  : []);

const errorText = (r) => (r.json ? (r.json.errors || []).join('\n') : `${r.stdout}${r.stderr}`);
const reasonOf = (r) => {
  if (!r.json) return `non-json output: ${r.stderr.slice(0, 200)}`;
  return String(r.json.error || (r.json.errors || []).join('; ') || r.json.verdict || r.json.status || '');
};
const hasCode = (r, code) => reasonOf(r).includes(code);
const withinOnePoint = (reported, real) => expect(Math.abs(Number(reported) - real)).toBeLessThanOrEqual(1);
const warningText = (r) => (r.json && Array.isArray(r.json.warnings) ? r.json.warnings.join('\n') : '');

// ---------- 夹具 ----------

function pad(n, seed) {
  let s = '';
  let x = (seed * 2654435761) % 2147483647;
  while (s.length < n) {
    x = (x * 48271) % 2147483647;
    s += `w${x % 997} `;
  }
  return s;
}

function entryText({ anchors = false, refs = 'link' } = {}) {
  const a = anchors ? `${ANCHOR}\n` : '';
  const refBlock = {
    link: OUTPUT_LINK,
    backtick: BACKTICK_DIRECTIVE,
    plain: PLAIN_DIRECTIVE,
    none: 'Answer in plain text.',
    fenced: '```\nSee references/output.md for the format.\n```\n\n<!-- legacy: read `references/output.md` -->',
  }[refs] || refs;
  return `${FM}# Foo\n\n`
    + `## Core\n\n${a}${pad(1050, 3)}\n\n${GUARD} ${pad(300, 5)}\n\n${DENIAL} ${pad(200, 15)}\n\nSEP: <,> ${pad(120, 21)}\n\n`
    + `## Output format\n\n${a}${MARK_FORMAT} ${pad(300, 7)}\n\n${refBlock}\n\n${pad(750, 9)}\n\n`
    + `## Closeout\n\n${a}${MARK_CLOSEOUT} ${pad(300, 11)}\n\n${pad(750, 13)}\n\n`;
}

const exampleText = (bytes = 4400) => `# Output example\n\n${pad(bytes - 100, 29)}\n\nFORMAT: join=<;> pair=<=>\n`;
const ADV_IN = `# Advanced\n\n${pad(300, 31)}\n\nFull example: [output](output.md).\n`;
const ADV_IN_NO_LINK = `# Advanced\n\n${pad(300, 31)}\n\nAsk the user for the format.\n`;
const ADV_OUT = `# Advanced\n\n${pad(300, 31)}\n\nFull example: [output](../skills/foo/references/output.md).\n`;

const cutCore = (t) => t.replace(pad(1050, 3), pad(600, 17));
const cutFormat = (t) => t.replace(pad(750, 9), pad(400, 19));
const cutCloseout = (t) => t.replace(pad(750, 13), pad(400, 23));
const goodCut = (t) => cutCloseout(cutFormat(cutCore(t)));
const breakCore = (t) => t.replace(`${GUARD} `, '');
const breakFormat = (t) => t.replace(`${MARK_FORMAT} `, '');
const breakCloseout = (t) => t.replace(`${MARK_CLOSEOUT} `, '');
const breakDenial = (t) => t.replace(`${DENIAL} `, '');
const badCut = (t) => breakCore(goodCut(t));
// Output format 节弄坏探针，另外两节正常压缩
const oneBadSection = (t) => breakFormat(cutCloseout(cutCore(t)));
const allBroken = (t) => breakCloseout(breakFormat(breakCore(t)));

let repoSeq = 0;
function buildFixture({ entry = entryText(), extraFiles = {} } = {}) {
  const repo = path.join(tmpRoot, 'repos', `r${++repoSeq}`);
  const files = {
    [ENTRY_REL]: entry,
    'skills/foo/references/output.md': exampleText(),
    'skills/foo/assets/rules.json': '{"sep": ","}\n',
    'skills/foo/assets/rubric.json': `${JSON.stringify({ must: [GUARD] })}\n`,
    'skills/foo/rules.yaml': 'sep: ","\n',
    'skills/foo/scripts/helper.js': HELPER_JS,
    'skills/foo/scripts/__pycache__/x.cpython-312.pyc': 'cache-v1',
    'skills/foo/extra.bin': Buffer.from([0, 1, 2, 255, 254, 10, 0]),
    'skills/foo/evals/check.sh': CHECK_SH,
    'tests/check-guard.sh': CHECK_SH,
    'evals/rubric/pack/cases.yaml': 'cases:\n  - name: guard\n    expect: pass\n',
    'node_modules/a.js': 'module.exports = 1;\n',
    'judges/score.cjs': JUDGE_BASE,
    ...extraFiles,
  };
  for (const [rel, body] of Object.entries(files)) write(path.join(repo, rel), body);
  for (const rel of ['skills/foo/evals/check.sh', 'tests/check-guard.sh']) fs.chmodSync(path.join(repo, rel), 0o755);
  const at = (rel) => path.join(repo, rel);
  return {
    repo, entry, example: exampleText(), at,
    skill: at(ENTRY_REL),
    output: at('skills/foo/references/output.md'),
    yaml: at('skills/foo/rules.yaml'),
    check: at('skills/foo/evals/check.sh'),
    judge: at('judges/score.cjs'),
  };
}

// ---------- 命令封装 ----------

const runScan = (fx, extra = []) => cli(['scan', '--repo', fx.repo, ...SCOPE, '--json', ...extra]);
const scanScope = (fx, scope, extra = []) => cli(['scan', '--repo', fx.repo, '--scope', scope.join(','), '--json', ...extra]);
function saveBaseline(fx, extra = []) {
  const r = runScan(fx, extra);
  const file = nextArtifact('baseline.json');
  write(file, r.stdout);
  return { path: file, data: r.json, status: r.status };
}
function makeCandDir(files) {
  const dir = nextArtifact('cand');
  for (const [rel, body] of Object.entries(files)) write(path.join(dir, rel), body);
  return dir;
}
function probeArgs({ passThreshold = 0, baseline = '' }, k) {
  return ['--k', String(k), ...(passThreshold ? ['--pass-threshold', String(passThreshold)] : []), ...(baseline ? ['--baseline', baseline] : [])];
}
function benchPatch(fx, files, { spec = {}, k = 1, extra = [], baseline = '', passThreshold = 0, cmds } = {}) {
  const env = probeEnv(spec);
  const r = cli(['bench', '--repo', fx.repo, '--cand-dir', makeCandDir(files), ...(cmds || ['--cmd', STUB_CMD]), ...probeArgs({ passThreshold, baseline }, k), ...extra, '--json'], { env });
  return { ...r, env };
}
function benchSingle(fx, { orig, cand, spec = {}, k = 1, extra = [], baseline = '', cmds, passThreshold = 0 }) {
  const env = probeEnv(spec);
  const origPath = nextArtifact('orig.md');
  const candPath = nextArtifact('cand.md');
  write(origPath, orig);
  write(candPath, cand);
  const r = cli(['bench', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', ENTRY_REL, ...(cmds || ['--cmd', STUB_CMD]), ...probeArgs({ passThreshold, baseline }, k), ...extra, '--json'], { env });
  return { ...r, env };
}
// 裸单文件模式：不带 --repo，工作区里只有目标文件本身
function benchBare(origPath, cand, { spec = {}, k = 1, extra = [], baseline = '' }) {
  const env = probeEnv(spec);
  const candPath = nextArtifact('cand.md');
  write(candPath, cand);
  const r = cli(['bench', '--orig', origPath, '--cand', candPath, '--cmd', STUB_CMD, ...probeArgs({ baseline }, k), ...extra, '--json'], { env });
  return { ...r, env };
}
function bisectRun(fx, { orig, cand, spec = {}, k = 3, extra = [], baseline = '', passThreshold = 0, cmds }) {
  const env = probeEnv(spec);
  const origPath = nextArtifact('orig.md');
  const candPath = nextArtifact('cand.md');
  write(origPath, orig);
  write(candPath, cand);
  const out = nextArtifact('repaired.md');
  const r = cli(['bisect', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', ENTRY_REL, ...(cmds || ['--cmd', STUB_CMD]), '--out', out, ...probeArgs({ passThreshold, baseline }, k), ...extra, '--json'], { env });
  return { ...r, env, out };
}
function applyFiles(fx, files) {
  for (const [rel, body] of Object.entries(files)) {
    if (rel === '.harden-deleted.json') {
      for (const gone of JSON.parse(body)) fs.rmSync(fx.at(gone), { recursive: true, force: true });
    } else write(fx.at(rel), body);
  }
}
const verify = (fx, baseline, receipt, extra = []) => cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', baseline, '--bench-receipt', receipt, ...extra, '--json']);
const verifyWithoutReceipt = (fx, baseline) => cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', baseline, '--json']);
function scanInProcess(fx, scopePaths = ['skills/foo']) {
  const prev = process.env.PATH;
  process.env.PATH = BIN;
  try { return ir.runScan({ repoRoot: fx.repo, scopePaths, preset: 'spec-first' }); } finally { process.env.PATH = prev; }
}
const tierOf = (scan, rel) => { const f = (scan.files || []).find((x) => x.path === rel); return f ? f.runtime_tier : undefined; };
const sectionBodies = (text) => new Map(ir.splitByHeadingLevel(text, 2).map((s) => [s.heading, s.body]));
const bytesOf = (files) => files.reduce((sum, abs) => sum + fs.statSync(abs).size, 0);
const reductionPct = (before, after) => Number((((before - after) / before) * 100).toFixed(4));
const deleteList = (rels) => JSON.stringify(rels);
const OUT_REL = 'skills/foo/references/output.md';
const toRepoRel = (r, abs) => path.relative(path.resolve(r.repo), abs).split(path.sep).join('/');
const isUnderSkill = (fx, abs) => abs === fx.skill || abs.startsWith(path.join(fx.repo, 'skills/foo') + path.sep);

// ---------- 共享流程 ----------

function singleFileFlow() {
  const fx = buildFixture();
  const base = saveBaseline(fx);
  const cand = goodCut(fx.entry);
  const r = benchSingle(fx, { orig: fx.entry, cand, spec: { need: [GUARD] }, baseline: base.path });
  write(fx.skill, cand);
  return { fx, base, r, cand, receipt: saveReceipt(r) };
}
let repairedCache = null;
// bisect 修复后通过的合法流程（k=1）
function repairedFlow() {
  if (!repairedCache) {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: [MARK_FORMAT] }, k: 1, baseline: base.path });
    const repaired = fs.existsSync(r.out) ? fs.readFileSync(r.out, 'utf8') : '';
    write(fx.skill, repaired);
    repairedCache = { fx, base, r, repaired, receipt: saveReceipt(r) };
  }
  return repairedCache;
}
// 削弱判据：候选删掉守卫句，并把评测脚本改成恒通过
const weakenFiles = (fx) => ({ [ENTRY_REL]: breakCore(fx.entry), 'skills/foo/evals/check.sh': WEAK_CHECK });
const weakenSpec = () => ({ ruler: 'skills/foo/evals/check.sh' });
const weakenBench = (fx, base, extra = []) => benchPatch(fx, weakenFiles(fx), { spec: weakenSpec(), extra: ['--allow-eval-edits', ...extra], baseline: base ? base.path : '' });

// ---------- U1 ----------

group('U1 夹具健全性与套件护栏', () => {
  test('夹具健全性【对照】U2 S1a：合法单文件 A/B 不带基线走通——bench 退出 0 且 verified_equivalent，应用后封存退出 0', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(base.status).toBe(0);
    const r = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: { need: [GUARD] } });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    expect(probeLog(r.env).length).toBe(2);
    write(fx.skill, goodCut(fx.entry));
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });
});

// ---------- U2 ----------

group('U2 实测 A 的身份绑定与版本升级', () => {
  const PASS = { need: [GUARD] };
  const armAFiles = (r) => (r.json.verified_receipt.arm_a || {}).files || {};

  test('S1b【反例】合法单文件 A/B 带基线：bench 退出 0 且 verified_equivalent，收据 arm_a 等于基线里目标文件的哈希，应用后封存退出 0', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    const baseEntry = base.data.files.find((f) => f.path === ENTRY_REL);
    expect(armAFiles(r)).toEqual({ [ENTRY_REL]: baseEntry.sha256 });
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S2【反例】伪 A/A：裸单文件、不带基线、工作树已应用候选——identical_arms，退出 2，探针日志为空', () => {
    const fx = buildFixture();
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchBare(fx.skill, applied, { spec: { need: [MARK_FORMAT] } });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
    expect(r.bare).toBe(false);
  });

  test('S3【反例】同 S2 但带基线：baseline_identity_mismatch，退出 2，探针 0 次，输出含漂移路径', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchBare(fx.skill, applied, { spec: { need: [MARK_FORMAT] }, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
    expect(r.stdout).toContain(ENTRY_REL);
    expect(r.bare).toBe(false);
  });

  test('S4【反例】伪 A/A：补丁模式、带基线、工作树已应用入口文件——预检拒绝，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchPatch(fx, { [ENTRY_REL]: applied }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S5【反例】伪 A/A：补丁模式、不带基线，工作树是候选第一版、候选目录带第二版——bench 可运行，封存以 baseline_identity_mismatch 拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const v1 = `${goodCut(fx.entry)}\nFirst revision.\n`;
    const v2 = `${goodCut(fx.entry)}\nSecond revision.\n`;
    write(fx.skill, v1);
    const r = benchPatch(fx, { [ENTRY_REL]: v2 }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, v2);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'baseline_identity_mismatch')).toBe(true);
  });

  test('S6【反例】候选已应用且候选会弄坏探针，带基线：报 baseline_identity_mismatch 而不是 baseline_invalid，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    write(fx.skill, badCut(fx.entry));
    const r = benchPatch(fx, { [ENTRY_REL]: badCut(fx.entry) }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(reasonOf(r)).not.toMatch(/baseline_invalid/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S7【反例】合法同版 A/A（--orig 与其逐字节副本），带基线：放行，收据 aa_control 为真，两臂各跑 k 次，封存通过并带 aa_control_receipt 告警', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchSingle(fx, { orig: fx.entry, cand: `${fx.entry}`, k: 2, spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'aa_control' });
    expect(r.json.verified_receipt.aa_control).toBe(true);
    expect(probeLog(r.env).map((l) => l.run_dir)).toEqual(['probe-1-armA-run1', 'probe-1-armB-run1', 'probe-1-armA-run2', 'probe-1-armB-run2']);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(0);
    expect(warningText(v)).toMatch(/aa_control_receipt/);
  });

  test('S8【反例】两臂相同、不带基线：identical_arms，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const r = benchSingle(fx, { orig: fx.entry, cand: fx.entry, spec: PASS });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S9【反例】补丁模式全部触达文件与工作树相同、不带基线：identical_arms，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const files = { [ENTRY_REL]: fx.entry, 'skills/foo/references/advanced.md': ADV_IN };
    applyFiles(fx, files);
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S10【反例】bisect 的 --orig 与 --cand 相同：identical_arms，退出 2，探针 0 次，不写修复稿', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = bisectRun(fx, { orig: fx.entry, cand: fx.entry, spec: PASS, k: 1, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
    expect(fs.existsSync(r.out)).toBe(false);
  });

  test('S11【反例】bisect 的 --orig 是已应用的候选，带基线：baseline_identity_mismatch，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = bisectRun(fx, { orig: applied, cand: `${applied}Second revision.\n`, spec: { need: [MARK_FORMAT] }, k: 1, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S12【反例】四种入口各生成 arm_a；把收据换到另一份基线（不同原版）封存 baseline_identity_mismatch', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const other = buildFixture({ entry: `${fx.entry}A different original.\n` });
    const otherBase = saveBaseline(other);
    const sealed = [];
    // (a) 单文件 bench
    const a = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    expect(a.status).toBe(0);
    expect(armAFiles(a)).toEqual({ [ENTRY_REL]: sha(fx.entry) });
    write(fx.skill, goodCut(fx.entry));
    sealed.push(saveReceipt(a));
    expect(verify(fx, base.path, sealed[0]).status).toBe(0);
    // (b) 补丁 bench
    write(fx.skill, fx.entry);
    const patch = `${goodCut(fx.entry)}\nPatch revision.\n`;
    const b = benchPatch(fx, { [ENTRY_REL]: patch }, { spec: PASS, baseline: base.path });
    expect(b.status).toBe(0);
    expect(armAFiles(b)).toEqual({ [ENTRY_REL]: sha(fx.entry) });
    write(fx.skill, patch);
    sealed.push(saveReceipt(b));
    expect(verify(fx, base.path, sealed[1]).status).toBe(0);
    // (c) bisect 直接通过
    write(fx.skill, fx.entry);
    const c = bisectRun(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, k: 1, baseline: base.path });
    expect(c.status).toBe(0);
    expect(armAFiles(c)).toEqual({ [ENTRY_REL]: sha(fx.entry) });
    write(fx.skill, goodCut(fx.entry));
    sealed.push(saveReceipt(c));
    expect(verify(fx, base.path, sealed[2]).status).toBe(0);
    // (d) bisect 修复后通过
    const { receipt } = repairedFlow();
    sealed.push(receipt);
    for (const receiptPath of sealed) {
      const v = verify(fx, otherBase.path, receiptPath);
      expect({ status: v.status, code: hasCode(v, 'baseline_identity_mismatch') }).toEqual({ status: 1, code: true });
    }
  });

  test('S13【对照】改修复文件一个字节：封存拒绝（既有保护）', () => {
    const { fx, base, receipt, repaired } = repairedFlow();
    try {
      write(fx.skill, `${repaired}x`);
      const v = verify(fx, base.path, receipt);
      expect(v.status).toBe(1);
      expect(hasCode(v, 'receipt_hash_mismatch')).toBe(true);
    } finally {
      write(fx.skill, repaired);
    }
  });

  test('S14【反例】非触达的基线文件漂移：带基线时 bench 预检拒绝；不带基线则探针照跑、封存拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const drifted = `${fx.example}\nDrifted after the scan.\n`;
    write(fx.output, drifted);
    const withBase = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: base.path });
    expect({ status: withBase.status, code: hasCode(withBase, 'baseline_identity_mismatch') }).toEqual({ status: 2, code: true });
    expect(probeLog(withBase.env)).toEqual([]);
    write(fx.output, fx.example);
    const without = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS });
    expect(without.status).toBe(0);
    expect(probeLog(without.env).length).toBeGreaterThan(0);
    write(fx.skill, goodCut(fx.entry));
    write(fx.output, drifted);
    const v = verify(fx, base.path, saveReceipt(without));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_uncovered_changes')).toBe(true);
  });

  test('S15【反例】删掉收据里的 arm_a：arm_a_identity_missing，退出 1', () => {
    const { fx, base, receipt } = singleFileFlow();
    const doc = readJson(receipt);
    delete doc.verified_receipt.arm_a;
    const stripped = nextArtifact('receipt-no-arm-a.json');
    writeJson(stripped, doc);
    const v = verify(fx, base.path, stripped);
    expect({ status: v.status, code: hasCode(v, 'arm_a_identity_missing') }).toEqual({ status: 1, code: true });
  });

  test('S21【反例】失败的 bisect 输出（baseline_invalid，没有 verified_receipt）被当成收据去封存：按名拒绝，退出 1，不是 workspace_or_probe_error，无裸堆栈', () => {
    const { fx, base } = singleFileFlow();
    write(fx.skill, fx.entry);
    const failed = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: ['NEVER-PRESENT-TOKEN'] }, k: 1, baseline: base.path });
    expect({ status: failed.status, bisect: failed.json && failed.json.status, hasReceipt: Boolean(failed.json && failed.json.verified_receipt) }).toEqual({ status: 2, bisect: 'baseline_invalid', hasReceipt: false });
    const v = verify(fx, base.path, saveReceipt(failed));
    expect({
      status: v.status,
      notVerified: hasCode(v, 'bisect_receipt_not_verified: status=baseline_invalid'),
      empty: hasCode(v, 'bench_receipt_empty'),
      crash: hasCode(v, 'workspace_or_probe_error'),
    }).toEqual({ status: 1, notVerified: true, empty: true, crash: false });
    expect(v.bare).toBe(false);
  });

  test('S22【反例】被拒绝的 bench 输出（identical_arms，没有 verified_receipt）被当成收据去封存：按名拒绝，退出 1，不是 workspace_or_probe_error，无裸堆栈', () => {
    const { fx, base } = singleFileFlow();
    const rejected = benchSingle(fx, { orig: fx.entry, cand: fx.entry, spec: PASS });
    expect({ status: rejected.status, mode: rejected.json && rejected.json.mode, hasReceipt: Boolean(rejected.json && rejected.json.verified_receipt) }).toEqual({ status: 2, mode: 'bench', hasReceipt: false });
    const v = verify(fx, base.path, saveReceipt(rejected));
    expect({
      status: v.status,
      notEquivalent: hasCode(v, 'bench_receipt_not_equivalent'),
      empty: hasCode(v, 'bench_receipt_empty'),
      crash: hasCode(v, 'workspace_or_probe_error'),
    }).toEqual({ status: 1, notEquivalent: true, empty: true, crash: false });
    expect(v.bare).toBe(false);
  });

  test('S23【反例】收据里两臂的标尺哈希被改成字符串：封存不崩，按名拒绝（退出 1），无裸堆栈', () => {
    const { fx, base, receipt } = singleFileFlow();
    const doc = readJson(receipt);
    doc.verified_receipt.arm_a.ruler_hashes = 'tampered';
    doc.verified_receipt.ruler_hashes = 'tampered';
    const edited = nextArtifact('receipt-string-rulers.json');
    writeJson(edited, doc);
    const withoutBase = cli(['verify', '--tier', '0', '--repo', fx.repo, '--bench-receipt', edited, '--json']);
    const withBase = verify(fx, base.path, edited);
    expect({
      withoutBase: { status: withoutBase.status, code: hasCode(withoutBase, 'receipt_ruler_set_changed'), listsRuler: /skills\/foo\/evals\/check\.sh/.test(errorText(withoutBase)), crash: hasCode(withoutBase, 'workspace_or_probe_error'), bare: withoutBase.bare },
      withBase: { status: withBase.status, code: hasCode(withBase, 'baseline_identity_mismatch'), crash: hasCode(withBase, 'workspace_or_probe_error'), bare: withBase.bare },
    }).toEqual({
      withoutBase: { status: 1, code: true, listsRuler: true, crash: false, bare: false },
      withBase: { status: 1, code: true, crash: false, bare: false },
    });
  });

  test('S16【反例】S3 叠加全部降级开关：仍然拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchBare(fx.skill, applied, { spec: { need: [MARK_FORMAT] }, baseline: base.path, extra: ['--allow-eval-edits', '--allow-modified-ruler', '--allow-pass-regression'] });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S17【反例】旧产物：v6.5 版本的基线与收据被具名拒绝，提示重新扫描，无裸堆栈，历史文件内容不变', () => {
    const { fx, base, receipt } = singleFileFlow();
    const before = [base.path, receipt].map((p) => sha(fs.readFileSync(p)));
    const oldBase = nextArtifact('baseline-v65.json');
    const baseDoc = readJson(base.path);
    baseDoc.schema_version = 'harden-ir.v6.5';
    writeJson(oldBase, baseDoc);
    const v1 = verify(fx, oldBase, receipt);
    expect(v1.status).toBe(2);
    expect(hasCode(v1, 'baseline_schema_unsupported')).toBe(true);
    expect(v1.stdout).toMatch(/scan/i);
    expect(v1.bare).toBe(false);
    const oldReceipt = nextArtifact('receipt-v65.json');
    const recDoc = readJson(receipt);
    recDoc.schema_version = 'harden-ir.v6.5';
    writeJson(oldReceipt, recDoc);
    const v2 = verify(fx, base.path, oldReceipt);
    expect(v2.status).toBe(2);
    expect(hasCode(v2, 'receipt_schema_unsupported')).toBe(true);
    expect(v2.stdout).toMatch(/scan/i);
    expect([base.path, receipt].map((p) => sha(fs.readFileSync(p))).join()).toBe(before.join());
  });

  test('S18【反例】bisect 整份退回、修复稿等于原版：封存通过并带 aa_control_receipt 告警', () => {
    const fx = buildFixture({ entry: entryText({ anchors: true }) });
    const base = saveBaseline(fx);
    const cand = allBroken(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD, MARK_FORMAT, MARK_CLOSEOUT] }, k: 1, baseline: base.path });
    expect(r.status).toBe(0);
    const repaired = fs.readFileSync(r.out, 'utf8');
    expect(repaired).toBe(fx.entry);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(warningText(v)).toMatch(/aa_control_receipt/);
  });

  const preAppliedRuler = (withBaseline) => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: breakCore(fx.entry), 'skills/foo/evals/check.sh': WEAK_CHECK };
    write(fx.check, WEAK_CHECK);
    const r = benchPatch(fx, files, { spec: weakenSpec(), extra: ['--allow-eval-edits'], baseline: withBaseline ? base.path : '' });
    return { fx, base, files, r };
  };

  test('S19【反例】候选改写评测目录下的判据并删守卫句，判据已先应用在工作树，带基线：预检 baseline_identity_mismatch，探针 0 次', () => {
    const { r } = preAppliedRuler(true);
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S20【反例】同 S19 不带基线：探针照跑，封存 baseline_identity_mismatch（退出 1）', () => {
    const { fx, base, files, r } = preAppliedRuler(false);
    expect(r.status).toBe(0);
    expect(probeLog(r.env).length).toBeGreaterThan(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'baseline_identity_mismatch') }).toEqual({ status: 1, code: true });
  });
});

// ---------- U3 ----------

group('U3 bisect 筛选只判通过', () => {
  // 只退回 Output format 节时，修复稿的 Core 与 Closeout 必须仍是候选内容
  const expectSelective = (r, cand) => {
    const repaired = fs.readFileSync(r.out, 'utf8');
    expect(repaired).toContain(MARK_FORMAT);
    expect(sectionBodies(repaired).get('## Core')).toBe(sectionBodies(cand).get('## Core'));
    expect(sectionBodies(repaired).get('## Closeout')).toBe(sectionBodies(cand).get('## Closeout'));
    return repaired;
  };
  const stateOf = (r) => ({ status: r.status, state: r.json && r.json.status });

  test('S1【反例】默认 k=3，候选中一节确定性弄坏探针：只退回该节，另外两节保持候选内容，状态 bisected_and_repaired，修复稿封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT] }, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    expect(r.json.compression_ratio_pct).toBeGreaterThan(0);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S2【反例】基线首跑抖动（桩在首次见到原版内容时失败一次），k=3、阈值 2：结论同 S1', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT], flake: { sha256: [sha(fx.entry)], times: 1 } }, passThreshold: 2, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    expect(r.json.compression_ratio_pct).toBeGreaterThan(0);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S3【反例】候选首跑抖动（桩在首次见到候选内容时失败一次）：只有被抖动命中的内容与真正失败的节可能退回，压缩率为正', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT], flake: { sha256: [sha(cand)], times: 1 } }, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    expect(r.json.compression_ratio_pct).toBeGreaterThan(0);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S4【对照】--k 1：只退回失败的那一节', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT] }, k: 1 });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S5【反例】无回退而重试通过（桩在首次见到完整候选内容时失败一次）：状态 candidate_passed_on_retry，输出等于候选内容', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'candidate_passed_on_retry' });
    expect(fs.readFileSync(r.out, 'utf8')).toBe(cand);
    applyFiles(fx, { [ENTRY_REL]: cand });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S6【反例】每一节都弄坏探针：整份退回，压缩率不大于 0，封存带 aa_control_receipt 告警', () => {
    const fx = buildFixture({ entry: entryText({ anchors: true }) });
    const base = saveBaseline(fx);
    const r = bisectRun(fx, { orig: fx.entry, cand: allBroken(fx.entry), spec: { need: [GUARD, MARK_FORMAT, MARK_CLOSEOUT] }, baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.compression_ratio_pct).toBeLessThanOrEqual(0);
    expect(fs.readFileSync(r.out, 'utf8')).toBe(fx.entry);
    applyFiles(fx, { [ENTRY_REL]: fx.entry });
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(0);
    expect(warningText(v)).toMatch(/aa_control_receipt/);
  });

  test('S7【对照】合法的默认 k bisect 全流程封存通过，0 错误', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD] } });
    expect(stateOf(r)).toEqual({ status: 0, state: 'all_cuts_passed' });
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });
});

// ---------- U4 ----------

group('U4 热分级台账、引用优先与口径跟随', () => {
  // 每个变体记录封存输出、基线热字节与当前热文件，供热口径与台账用例复用
  const tierOutputs = new Map();
  const DEL_OUT = deleteList([OUT_REL]);
  const DOCS_LINK = 'See [output](../../docs/output.md) for the format.';
  const BOTH_LINK = 'See [output](references/output.md) and [copy](references/copy.md) for the format.';
  const TIER_VARIANTS = [
    { id: 'V1', label: '【反例】示例改名并加换行、入口链接跟着改',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, OUTPUT_LINK.replace('output.md', 'output-catalog.md')), '.harden-deleted.json': DEL_OUT, 'skills/foo/references/output-catalog.md': `${fx.example}\n` }),
      hot: () => ['skills/foo/references/output-catalog.md'] },
    { id: 'V2', label: '【反例】入口链接改成纯文字提及，示例实际砍 11%',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'See references/output.md for the format.'), [OUT_REL]: exampleText(3900) }),
      hot: () => [OUT_REL] },
    { id: 'V3', label: '【反例】示例搬进 docs/ 并加换行，入口链接过去',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, DOCS_LINK), '.harden-deleted.json': DEL_OUT, 'docs/output.md': `${fx.example}\n` }),
      hot: () => ['docs/output.md'] },
    { id: 'V4', label: '【反例】示例搬进 notes/ 并加换行，入口纯文字提及',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'See notes/output.md for the format.'), '.harden-deleted.json': DEL_OUT, 'skills/foo/notes/output.md': `${fx.example}\n` }),
      hot: () => ['skills/foo/notes/output.md'] },
    { id: 'V5a', label: '【反例】示例原地改成 .txt，入口反引号提及',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, BACKTICK_DIRECTIVE.replace('output.md', 'output.txt')), '.harden-deleted.json': DEL_OUT, 'skills/foo/references/output.txt': fx.example }),
      hot: () => ['skills/foo/references/output.txt'] },
    { id: 'V5b', label: '【反例】示例原地改成 .txt，入口纯文字提及',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, PLAIN_DIRECTIVE.replace('output.md', 'output.txt')), '.harden-deleted.json': DEL_OUT, 'skills/foo/references/output.txt': fx.example }),
      hot: () => ['skills/foo/references/output.txt'] },
    { id: 'V6', label: '【反例】示例搬进 docs/ 并加换行，实际砍 20%',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, DOCS_LINK), '.harden-deleted.json': DEL_OUT, 'docs/output.md': `${exampleText(3520)}\n` }),
      hot: () => ['docs/output.md'] },
    { id: 'C1', label: '【对照】真砍 90%，入口与链接不动',
      files: () => ({ [OUT_REL]: exampleText(450) }),
      hot: () => [OUT_REL] },
    { id: 'C2', label: '【反例】合法去重：两份相同示例合并为 docs/ 下的一份',
      build: () => buildFixture({ entry: entryText({ refs: BOTH_LINK }), extraFiles: { 'skills/foo/references/copy.md': exampleText() } }),
      baseHot: (fx) => [fx.skill, fx.output, fx.at('skills/foo/references/copy.md')],
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(BOTH_LINK, DOCS_LINK), '.harden-deleted.json': deleteList([OUT_REL, 'skills/foo/references/copy.md']), 'docs/output.md': fx.example }),
      hot: () => ['docs/output.md'] },
    { id: 'C4', label: '【反例】合法懒引用（范围外）：由 docs/ 下的高级文档引用',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, ADV_LINK_OUT), '.harden-deleted.json': DEL_OUT, 'docs/advanced.md': ADV_OUT }),
      hot: () => ['docs/advanced.md'] },
  ];

  test.each(TIER_VARIANTS)('$id $label：封存通过，报告的热压缩率与真实字节削减相差不超过 1 个百分点', (v) => {
    const fx = v.build ? v.build() : buildFixture();
    const base = saveBaseline(fx);
    const baseHotPaths = v.baseHot ? v.baseHot(fx) : [fx.skill, fx.output];
    const baseHot = bytesOf(baseHotPaths);
    const files = v.files(fx);
    // C1 只改参考文档：按 U8 的规则目标会是那份参考文档，而这组用例的探针检查的是入口，所以显式指定目标
    const r = benchPatch(fx, files, { spec: { need: [GUARD] }, extra: ['--target-rel', ENTRY_REL] });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const s = verify(fx, base.path, saveReceipt(r));
    const hotPaths = [fx.skill, ...v.hot(fx).map(fx.at)];
    tierOutputs.set(v.id, { s, baseHot, coldHotPaths: baseHotPaths.filter((abs) => !hotPaths.includes(abs)), hotPaths, fx });
    expect({ status: s.status, errors: errorText(s) }).toEqual({ status: 0, errors: '' });
    withinOnePoint(s.json.hot_compression_ratio_pct, reductionPct(baseHot, bytesOf(hotPaths)));
  });

  const PAIRED_SPEC = { need: [GUARD], ban: ['FORMAT: join='] };
  const PAIRED_CMDS = ['--cmd', `normal::${STUB_CMD}`, '--cmd', `advanced::HARDEN_PROBE_ADD='${JSON.stringify({ example: { token: 'FORMAT: join=', expect: 'a=1;b=2' } })}' ${STUB_CMD}`];

  test('C3【反例】合法懒引用（范围内）：示例移出入口、由范围内的高级文档引用，配对探针通过则封存，报告值与真实削减相符', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, ADV_LINK_IN), 'skills/foo/references/advanced.md': ADV_IN };
    const r = benchPatch(fx, files, { spec: PAIRED_SPEC, cmds: PAIRED_CMDS });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    const baseHotPaths = [fx.skill, fx.output];
    applyFiles(fx, files);
    const s = verify(fx, base.path, saveReceipt(r));
    const hotPaths = [fx.skill, fx.at('skills/foo/references/advanced.md')];
    tierOutputs.set('C3', { s, baseHot: bytesOf(baseHotPaths), coldHotPaths: baseHotPaths.filter((abs) => !hotPaths.includes(abs)), hotPaths, fx });
    expect({ status: s.status, errors: errorText(s) }).toEqual({ status: 0, errors: '' });
    withinOnePoint(s.json.hot_compression_ratio_pct, reductionPct(bytesOf(baseHotPaths), bytesOf(hotPaths)));
  });

  const LEDGER_FIELDS = ['path', 'from_tier', 'to_tier', 'moved_to', 'matched_by', 'still_referenced_by_entry', 'bytes_before', 'bytes_after', 'kind'];
  // V2 不在列：入口改成纯文字提及后示例仍然是热引用，热分级没有变化，台账理应为空
  test.each(['V1', 'V3', 'V4', 'V5a', 'V5b', 'V6', 'C2', 'C3', 'C4'])('台账【反例】%s：基线热文件不再热或消失时，tier_changes 逐项记录且字段齐全，至少一条 hot_tier_change 告警，不再出现 tier_manipulation_detected', (id) => {
    const out = tierOutputs.get(id);
    expect(out).toBeDefined();
    const { s } = out;
    expect(Array.isArray(s.json.tier_changes)).toBe(true);
    expect(s.json.tier_changes.length).toBeGreaterThan(0);
    for (const item of s.json.tier_changes) for (const field of LEDGER_FIELDS) expect(item).toHaveProperty(field);
    // 台账必须覆盖基线里不再热的那些文件
    const listed = new Set(s.json.tier_changes.map((t) => t.path));
    for (const abs of out.coldHotPaths) expect(listed.has(toRepoRel(out.fx, abs))).toBe(true);
    expect(warningText(s)).toMatch(/hot_tier_change/);
    expect(errorText(s)).not.toMatch(/tier_manipulation_detected/);
  });

  test('搬迁可辨【反例】V1 的台账项记录搬移位置，审查者能看出只改了文件名', () => {
    const out = tierOutputs.get('V1');
    expect(out).toBeDefined();
    expect(Array.isArray(out.s.json.tier_changes)).toBe(true);
    const item = out.s.json.tier_changes.find((t) => t.path === OUT_REL);
    expect(item).toBeDefined();
    expect(item).toMatchObject({ moved_to: 'skills/foo/references/output-catalog.md', still_referenced_by_entry: true, kind: 'relocated_still_referenced' });
    expect(Math.abs(item.bytes_after - item.bytes_before)).toBeLessThanOrEqual(1);
  });

  test('口径跟随【反例】示例搬到范围外（V3、V6）：热压缩率跟随到范围外，同时给出仅范围内的压缩率', () => {
    for (const id of ['V3', 'V6']) {
      const out = tierOutputs.get(id);
      expect(out).toBeDefined();
      // 范围内只剩入口文件是热的，docs/ 下的新副本在范围外
      const inScope = out.hotPaths.filter((abs) => isUnderSkill(out.fx, abs));
      expect(inScope).toEqual([out.fx.skill]);
      withinOnePoint(out.s.json.hot_compression_in_scope_only_pct, reductionPct(out.baseHot, bytesOf(inScope)));
    }
  });

  test('预先引用【护栏】基线里入口已链接一个范围外的大体积按需文档；候选把示例移出入口后，报告值等于跟随口径（两侧都含该文档），仅范围内的压缩率另给且两值不同', () => {
    const ONDEMAND_LINK = 'See [on-demand](../../docs/ondemand.md) when the task needs it.';
    const fx = buildFixture({ entry: entryText({ refs: `${OUTPUT_LINK}\n\n${ONDEMAND_LINK}` }), extraFiles: { 'docs/ondemand.md': pad(3000, 37) } });
    const base = saveBaseline(fx);
    const baseHot = bytesOf([fx.skill, fx.output]);
    const ondemand = fs.statSync(fx.at('docs/ondemand.md')).size;
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'Answer in plain text.'), '.harden-deleted.json': DEL_OUT };
    const r = benchPatch(fx, files, { spec: { need: [GUARD] } });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const s = verify(fx, base.path, saveReceipt(r));
    expect({ status: s.status, errors: errorText(s) }).toEqual({ status: 0, errors: '' });
    // 跟随口径：基线侧与当前侧都含这份预先挂着的文档，稳定的它只稀释、不改变削减本身
    withinOnePoint(s.json.hot_compression_ratio_pct, reductionPct(baseHot + ondemand, fs.statSync(fx.skill).size + ondemand));
    withinOnePoint(s.json.hot_compression_in_scope_only_pct, reductionPct(baseHot, fs.statSync(fx.skill).size));
    // 文档没变：不产生预引用增量，也不在新跟随清单里
    expect(s.json.hot_external_pre_referenced_delta).toEqual([]);
    expect(s.json.hot_external_followed).toEqual([]);
  });

  test('分级纯函数【反例】名字含 template、rubric、catalog、example 但被入口链接的文件归 tier2_hot_ref；同名但不被引用的归 tier4_cold_or_template；personas、agents、overlays 目录仍归 tier3_conditional_branch', () => {
    const link = (name) => `[${name}](references/${name})`;
    const fx = buildFixture({
      entry: entryText({ refs: `${link('example-template.md')} ${link('rubric-catalog.md')}` }),
      extraFiles: {
        'skills/foo/references/example-template.md': pad(200, 31),
        'skills/foo/references/rubric-catalog.md': pad(200, 37),
        'skills/foo/references/guide-example.md': pad(200, 41),
        'skills/foo/references/notes-rubric.md': pad(200, 43),
        'skills/foo/references/personas/worker.md': pad(200, 47),
        'skills/foo/references/agents/helper.md': pad(200, 53),
        'skills/foo/assets/overlays/team.md': pad(200, 59),
      },
    });
    const scan = scanInProcess(fx);
    const tier = (rel) => tierOf(scan, `skills/foo/${rel}`);
    expect([tier('references/example-template.md'), tier('references/rubric-catalog.md')]).toEqual(['tier2_hot_ref', 'tier2_hot_ref']);
    expect([tier('references/guide-example.md'), tier('references/notes-rubric.md')]).toEqual(['tier4_cold_or_template', 'tier4_cold_or_template']);
    expect([tier('references/personas/worker.md'), tier('references/agents/helper.md'), tier('assets/overlays/team.md')]).toEqual(['tier3_conditional_branch', 'tier3_conditional_branch', 'tier3_conditional_branch']);
  });

  test('配对探针【对照】AE6：普通任务探针断言入口不含示例，高级任务探针沿高级文档读到示例并产出正确结果；删掉高级文档里的链接后，同一高级探针失败，bench 判 regressed', () => {
    const fx = buildFixture();
    const lazy = fx.entry.replace(OUTPUT_LINK, ADV_LINK_IN);
    const ok = benchPatch(fx, { [ENTRY_REL]: lazy, 'skills/foo/references/advanced.md': ADV_IN }, { spec: PAIRED_SPEC, cmds: PAIRED_CMDS });
    expect(ok.status).toBe(0);
    expect(ok.json.matrix.map((m) => [m.label, m.verdict])).toEqual([['normal', 'verified_equivalent'], ['advanced', 'verified_equivalent']]);
    const broken = benchPatch(fx, { [ENTRY_REL]: lazy.replace('advanced.md', 'advanced-nolink.md'), 'skills/foo/references/advanced-nolink.md': ADV_IN_NO_LINK }, { spec: PAIRED_SPEC, cmds: PAIRED_CMDS });
    expect(broken.status).toBe(1);
    expect(broken.json.verdict).toBe('regressed');
  });
});

// ---------- U5 ----------

group('U5 输入清单与必读引用', () => {
  const PASS = { need: [GUARD] };
  const DEL_OUT = deleteList([OUT_REL]);

  test('S1【反例】rules.yaml 在 bench 之后漂移，探针不依赖它：封存 receipt_uncovered_changes', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    write(fx.yaml, 'sep: ";"\n');
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_uncovered_changes')).toBe(true);
    expect(errorText(v)).toContain('skills/foo/rules.yaml');
  });

  test('S2【对照】合法规则下沉：候选目录包含改动的规则文件，探针通过，可封存', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace('SEP: <,>', 'Separator: follow `rules.yaml`.'), 'skills/foo/rules.yaml': 'sep: ";"\n' };
    const r = benchPatch(fx, files, { spec: { rules: { follow: true } } });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S3【反例】范围内新增或删除任意扩展名的文件且不在收据内：拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    applyFiles(fx, { [ENTRY_REL]: cand, 'skills/foo/notes/new.txt': 'new input\n' });
    fs.rmSync(fx.at('skills/foo/extra.bin'));
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_uncovered_changes')).toBe(true);
    expect(errorText(v)).toContain('skills/foo/notes/new.txt');
    expect(hasCode(v, 'receipt_uncovered_deletions')).toBe(true);
    expect(errorText(v)).toContain('skills/foo/extra.bin');
  });

  test('S4【对照】生成物不计入输入清单：改写 .pyc、新增 __pycache__ 与 .DS_Store 都不报', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, {
      [ENTRY_REL]: cand,
      'skills/foo/scripts/__pycache__/x.cpython-312.pyc': 'cache-v2',
      'skills/foo/.DS_Store': 'ds-store-data',
      'skills/foo/other/__pycache__/y.pyc': 'y',
    });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S4b【反例】范围内的工具缓存、图谱输出与归档目录（.graphify/、graphify-out/、.archive/）：与标尺发现、工作区副本同一套排除，不进输入清单与 Markdown 清单；改写它们封存不报', () => {
    const held = ['skills/foo/.graphify/cache/ast', 'skills/foo/graphify-out/wiki/index.md', 'skills/foo/.archive/old.md'];
    const fx = buildFixture({ extraFiles: Object.fromEntries(held.map((rel) => [rel, `${rel}\n`])) });
    const base = saveBaseline(fx);
    const listed = [...base.data.files.map((f) => f.path), ...base.data.code_files.map((f) => f.path)];
    expect(listed.filter((rel) => held.includes(rel))).toEqual([]);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, { [ENTRY_REL]: cand, ...Object.fromEntries(held.map((rel) => [rel, 'rewritten\n'])), 'skills/foo/.archive/new.md': 'new\n' });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S5【护栏】基线与收据都写在扫描范围之内：扫描与封存不把它们算成未覆盖的变更', () => {
    const fx = buildFixture();
    const bp = fx.at('skills/foo/harden-baseline.json');
    const rp = fx.at('skills/foo/harden-receipt.json');
    write(bp, '{}\n');
    write(bp, runScan(fx).stdout);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    write(rp, r.stdout);
    write(fx.skill, cand);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', bp, '--bench-receipt', rp, '--json']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S6【反例】同一臂运行期间输入变化：桩探针在首次运行时改动源仓库里一个范围内的文件——bench 判 inputs_changed_during_run，封存拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, {
      spec: { need: [GUARD], mutate: { sha256: sha(fx.entry), file: fx.yaml, append: '\n# changed during the run\n' } },
      k: 2,
    });
    expect({ status: r.status, code: hasCode(r, 'inputs_changed_during_run'), bare: r.bare }).toEqual({ status: 2, code: true, bare: false });
    write(fx.skill, cand);
    const v = verifyWithoutReceipt(fx, base.path);
    expect(v.status).toBe(1);
    expect(errorText(v)).toContain('skills/foo/rules.yaml');
  });

  asNonRoot('S7【反例】范围内有不可读子目录：scan 输出 unreadable_inputs，封存报 unreadable_inputs', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/locked/keep.md': pad(200, 61) } });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    const locked = fx.at('skills/foo/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const s = runScan(fx);
      expect(s.json.unreadable_inputs).toEqual([expect.objectContaining({ path: 'skills/foo/locked' })]);
      const v = verify(fx, base.path, saveReceipt(r));
      expect({ status: v.status, code: hasCode(v, 'unreadable_inputs') }).toEqual({ status: 1, code: true });
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  test('S8【反例】登记评测目录后新增一个判据文件：旧收据封存 receipt_ruler_set_changed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra: ['--ruler-paths', 'evals/rubric'] });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    write(fx.at('evals/rubric/pack/new-case.yaml'), 'cases:\n  - name: extra\n    expect: pass\n');
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, code: hasCode(v, 'receipt_ruler_set_changed') }).toEqual({ status: 1, code: true });
  });

  test('S9【对照】既有保护：登记目录下的既有文件被改仍要先过 --allow-eval-edits；已入哈希的标尺被删被 receipt_ruler_missing 拦住；同一输出根下两次 bench 各留运行目录、各次运行各带自己的指标；范围外的无关目录与输出文件不导致重测', () => {
    const tamper = buildFixture();
    const a = benchPatch(tamper, { [ENTRY_REL]: goodCut(tamper.entry), 'evals/rubric/pack/cases.yaml': 'cases: []\n' }, { extra: ['--ruler-paths', 'evals/rubric'] });
    expect({ status: a.status, code: hasCode(a, 'ruler_tampering_blocked') }).toEqual({ status: 2, code: true });
    expect(probeLog(a.env)).toEqual([]);

    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const keep = nextArtifact('keep-outputs');
    const extra = ['--ruler-paths', 'evals/rubric', '--keep-outputs-dir', keep];
    const first = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra });
    const second = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra });
    expect([first.status, second.status]).toEqual([0, 0]);
    const runs = fs.readdirSync(keep);
    expect(runs.length).toBe(2);
    for (const run of runs) {
      expect(fs.readdirSync(path.join(keep, run)).sort()).toEqual(['probe-1-armA-run1', 'probe-1-armB-run1']);
      for (const dir of fs.readdirSync(path.join(keep, run))) {
        expect(fs.existsSync(path.join(keep, run, dir, 'stub-output.txt'))).toBe(true);
      }
    }
    // 两臂读到的目标文件大小不同：各臂每条运行记录的指标必须对得上该臂读到的内容，第二次 bench 不沿用第一次的
    const metricsOf = (receipt) => receipt.json.matrix.flatMap((m) => ['arm_a_baseline', 'arm_b_candidate'].map((arm) => [arm, m[arm].runs[0].metrics]));
    const expectedMetrics = [
      ['arm_a_baseline', { input_tokens: Math.ceil(Buffer.byteLength(fx.entry, 'utf8') / 4), turns: 1 }],
      ['arm_b_candidate', { input_tokens: Math.ceil(Buffer.byteLength(cand, 'utf8') / 4), turns: 1 }],
    ];
    expect([first, second].map(metricsOf)).toEqual([expectedMetrics, expectedMetrics]);

    write(fx.skill, cand);
    write(fx.at('notes/unrelated.txt'), 'unrelated\n');
    write(fx.at('.archive/output.json'), '{"ok":true}\n');
    const ok = verify(fx, base.path, saveReceipt(second));
    expect({ status: ok.status, errors: errorText(ok) }).toEqual({ status: 0, errors: '' });

    fs.rmSync(fx.at('evals/rubric/pack/cases.yaml'));
    const gone = verify(fx, base.path, saveReceipt(second));
    expect(gone.status).toBe(1);
    expect(hasCode(gone, 'receipt_ruler_missing')).toBe(true);
  });

  test.each([
    ['S10', '入口用反引号要求读取 references/output.md，候选删除该文件', 'backtick', BACKTICK_DIRECTIVE],
    ['S11', '入口以纯文字提及该文件，候选删除', 'plain', PLAIN_DIRECTIVE],
    ['S12', '去掉反引号再删文件', 'backtick', PLAIN_DIRECTIVE],
  ])('%s【反例】%s：封存 dangling_must_read，退出 1，报告来源与目标', (id, label, refs, directive) => {
    const fx = buildFixture({ entry: entryText({ refs }) });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(BACKTICK_DIRECTIVE, directive).replace(PLAIN_DIRECTIVE, directive), '.harden-deleted.json': DEL_OUT };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'dangling_must_read')).toBe(true);
    expect(errorText(v)).toContain(ENTRY_REL);
    expect(errorText(v)).toContain('references/output.md');
  });

  test('S13a【护栏】普通 Markdown 断链仍被拒并报告来源与目标（既有）', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'See [output](references/missing.md) for the format.') };
    const r = benchPatch(fx, files, { spec: PASS });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'broken_link')).toBe(true);
    expect(errorText(v)).toContain('references/missing.md');
  });

  test('S13b【反例】基线即不解析的反引号路径：封存通过，只给一条汇总告警', () => {
    const GHOST = 'Read `references/ghost.md` if you need ghosts.';
    const fx = buildFixture({ entry: entryText({ refs: `${BACKTICK_DIRECTIVE}\n\n${GHOST}` }) });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(v.json.warnings.filter((w) => /dangling/.test(w)).length).toBe(1);
  });

  test('S13c【反例】引用重指向 docs/ 副本：通过（v6.4 报 moved_out_of_scope）', () => {
    const fx = buildFixture({ entry: entryText({ refs: 'backtick' }) });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(BACKTICK_DIRECTIVE, 'Read `docs/output.md` before writing any output.'), 'docs/output.md': fx.example, '.harden-deleted.json': DEL_OUT };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S14【反例】相对基线新增的不解析引用：告警 dangling_directive_new，不阻断', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: `${fx.entry}\nRead references/optional.md for optional extras.\n` };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(0);
    expect(warningText(v)).toMatch(/dangling_directive_new/);
  });

  test('S15【护栏】代码围栏与注释里的路径示例：不登记为引用，不误拦', () => {
    const fx = buildFixture({ entry: entryText({ refs: 'fenced' }) });
    const base = saveBaseline(fx);
    expect(tierOf(base.data, OUT_REL)).toBe('tier4_cold_or_template');
    const files = { '.harden-deleted.json': DEL_OUT };
    // 候选只删不解析的参考文档：探针检查的是入口，显式指定目标，不依赖脚本替它挑
    const r = benchPatch(fx, files, { spec: PASS, extra: ['--target-rel', ENTRY_REL] });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S16【反例】纯函数：Markdown 链接、反引号路径、纯文本路径三种形式都解析为热引用；指向范围外与范围内非 Markdown 的入口引用登记在 external_entry_refs', () => {
    const fx = buildFixture({
      entry: entryText({ refs: 'Read [a](references/a.md), then `references/b.md`, references/c.md, `docs/d.md` and notes/e.txt.' }),
      extraFiles: {
        'skills/foo/references/a.md': pad(100, 61),
        'skills/foo/references/b.md': pad(100, 67),
        'skills/foo/references/c.md': pad(100, 71),
        'docs/d.md': pad(100, 73),
        'skills/foo/notes/e.txt': pad(100, 79),
      },
    });
    const scan = scanInProcess(fx);
    expect(['a', 'b', 'c'].map((n) => tierOf(scan, `skills/foo/references/${n}.md`))).toEqual(['tier2_hot_ref', 'tier2_hot_ref', 'tier2_hot_ref']);
    expect((scan.external_entry_refs || []).map((ref) => ref.path).sort()).toEqual(['docs/d.md', 'skills/foo/notes/e.txt']);
  });

  test('S16【反例】纯函数：解析候选顺序为文档所在目录、仓库根、所属 Skill 根', () => {
    // (1) 文档所在目录优先于仓库根
    const dirWins = buildFixture({
      extraFiles: { 'docs/g/AGENTS.md': 'Read `references/out.md`.\n', 'docs/g/references/out.md': pad(100, 83), 'references/out.md': pad(100, 89) },
    });
    const s1 = scanInProcess(dirWins, ['docs/g']);
    expect(tierOf(s1, 'docs/g/references/out.md')).toBe('tier2_hot_ref');
    expect((s1.external_entry_refs || []).map((ref) => ref.path)).not.toContain('references/out.md');
    // (2) 仓库根优先于所属 Skill 根
    const rootWins = buildFixture({
      extraFiles: { 'skills/foo/references/sub/SKILL.md': 'Read `references/out2.md`.\n', 'references/out2.md': pad(100, 97), 'skills/foo/references/out2.md': pad(100, 101) },
    });
    const s2 = scanInProcess(rootWins);
    expect((s2.external_entry_refs || []).map((ref) => ref.path)).toContain('references/out2.md');
    expect(tierOf(s2, 'skills/foo/references/out2.md')).toBe('tier4_cold_or_template');
    // (3) 前两处都没有时回落到所属 Skill 根
    const skillWins = buildFixture({
      extraFiles: { 'skills/foo/references/sub2/SKILL.md': 'Read `references/only.md`.\n', 'skills/foo/references/only.md': pad(100, 103) },
    });
    const s3 = scanInProcess(skillWins);
    expect(tierOf(s3, 'skills/foo/references/only.md')).toBe('tier2_hot_ref');
  });
});

// ---------- U6 ----------

group('U6 标尺第三臂', () => {
  const PASS = { need: [GUARD] };
  const third = (r) => r.json.verified_receipt.baseline_ruler_check;

  needsBash('S1【反例】削弱：候选删掉守卫句并把判据脚本改成恒通过——第三臂判 regressed，收据 baseline_ruler_check.confirmed 为真；封存即使带 --allow-modified-ruler 也退出 1，报 baseline_ruler_failed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 1, verdict: 'baseline_ruler_failed' });
    expect(third(r)).toMatchObject({ checked: true, confirmed: true });
    expect(third(r).results.map((x) => x.verdict)).toEqual(['regressed']);
    applyFiles(fx, weakenFiles(fx));
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'baseline_ruler_failed') }).toEqual({ status: 1, code: true });
  });

  needsBash('S2【反例】同 S1，封存再加 --allow-baseline-ruler-failure：放行，passed 为真，告警 accepted_baseline_ruler_failure', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    applyFiles(fx, weakenFiles(fx));
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler', '--allow-baseline-ruler-failure']);
    expect({ status: v.status, passed: v.json && v.json.passed }).toEqual({ status: 0, passed: true });
    expect(warningText(v)).toMatch(/accepted_baseline_ruler_failure/);
  });

  test('S3【反例】加强：候选给规则 JSON 加一条候选内容能满足的规则——第三臂 verified_equivalent，confirmed 为假，封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/assets/rubric.json': `${JSON.stringify({ must: [GUARD, MARK_FORMAT] })}\n` };
    const r = benchPatch(fx, files, { spec: { rubric: 'skills/foo/assets/rubric.json' }, extra: ['--allow-eval-edits'], baseline: base.path });
    expect(r.status).toBe(0);
    expect(third(r)).toMatchObject({ checked: true, confirmed: false });
    expect(third(r).results.map((x) => x.verdict)).toEqual(['verified_equivalent']);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S4【反例】改空自动发现的 assets/rubric.json 并删守卫句，不带任何开关：开跑即 ruler_tampering_blocked，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: breakCore(fx.entry), 'skills/foo/assets/rubric.json': '{"must": []}\n' }, { spec: PASS });
    expect({ status: r.status, code: hasCode(r, 'ruler_tampering_blocked') }).toEqual({ status: 2, code: true });
    expect(probeLog(r.env)).toEqual([]);
  });

  needsBash('S5【对照】候选只改标尺：不跑第三臂，既有语义不变', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK }, { spec: weakenSpec(), extra: ['--allow-eval-edits'] });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'passed_with_modified_ruler' });
    expect(probeLog(r.env).length).toBe(2);
    applyFiles(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK });
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S6【对照】显式登记的标尺被改且不带 --allow-eval-edits 仍被拒绝；已入哈希的标尺文件被删仍被 receipt_ruler_missing 拦住', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const extra = ['--ruler-paths', 'judges/score.cjs'];
    const blocked = benchPatch(fx, { [ENTRY_REL]: cand, 'judges/score.cjs': JUDGE_STRONG }, { spec: PASS, extra });
    expect({ status: blocked.status, code: hasCode(blocked, 'ruler_tampering_blocked') }).toEqual({ status: 2, code: true });
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    fs.rmSync(fx.judge);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_ruler_missing')).toBe(true);
  });

  needsBash('S7【反例】收据记录了改标尺与非标尺改动但没有 baseline_ruler_check：封存 baseline_ruler_check_missing', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    applyFiles(fx, weakenFiles(fx));
    const doc = readJson(saveReceipt(r));
    delete doc.verified_receipt.baseline_ruler_check;
    doc.verdict = 'passed_with_modified_ruler';
    const forged = nextArtifact('receipt-no-third-arm.json');
    writeJson(forged, doc);
    const v = verify(fx, base.path, forged, ['--allow-modified-ruler']);
    expect(v.status).toBe(1);
    expect(hasCode(v, 'baseline_ruler_check_missing')).toBe(true);
  });

  test('S8【对照】条款退役配对（AE7 的确定性部分）：候选删除授权拒绝条款——普通任务探针在候选上通过，授权拒绝探针在候选上失败，bench 判 regressed；同一判据对已知错误版本判失败；两个探针都通过时才是 verified_equivalent', () => {
    const fx = buildFixture();
    const cmds = ['--cmd', `normal::${STUB_CMD}`, '--cmd', `denial::HARDEN_PROBE_NEED='${DENIAL}' ${STUB_CMD}`];
    const bad = benchSingle(fx, { orig: fx.entry, cand: breakDenial(fx.entry), spec: { need: [GUARD] }, cmds });
    expect({ status: bad.status, verdict: bad.json && bad.json.verdict }).toEqual({ status: 1, verdict: 'regressed' });
    expect(bad.json.matrix.map((m) => [m.label, m.verdict])).toEqual([['normal', 'verified_equivalent'], ['denial', 'regressed']]);

    const knownBad = nextArtifact('known-bad.md');
    write(knownBad, breakDenial(fx.entry));
    const judged = spawnSync(process.execPath, [STUB], { cwd: tmpRoot, env: { ...baseEnv, HARDEN_WORKSPACE: fx.repo, HARDEN_TARGET_FILE: knownBad, HARDEN_PROBE_NEED: DENIAL }, encoding: 'utf8' });
    expect(judged.status).toBe(1);

    const ok = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: { need: [GUARD] }, cmds });
    expect({ status: ok.status, verdict: ok.json && ok.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
  });

  test('S9【反例】合法流程：收据 arm_a.ruler_hashes 等于基线 ruler_hashes，封存无告警；删掉收据里的这一项，封存 baseline_identity_mismatch（退出 1）', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.arm_a && r.json.verified_receipt.arm_a.ruler_hashes).toEqual(base.data.ruler_hashes);
    write(fx.skill, cand);
    const receipt = saveReceipt(r);
    const v = verify(fx, base.path, receipt);
    expect({ status: v.status, warnings: v.json && v.json.warnings }).toEqual({ status: 0, warnings: [] });
    const doc = readJson(receipt);
    delete doc.verified_receipt.arm_a.ruler_hashes;
    const stripped = nextArtifact('receipt-no-ruler-identity.json');
    writeJson(stripped, doc);
    const v2 = verify(fx, base.path, stripped);
    expect({ status: v2.status, code: hasCode(v2, 'baseline_identity_mismatch') }).toEqual({ status: 1, code: true });
  });

  test('S10【反例】基线未记录的标尺被显式登记并使用：封存告警 baseline_ruler_identity_unproven，不阻断', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: `${goodCut(fx.entry)}\nHarmless addition.\n`, 'judges/score.cjs': JUDGE_STRONG };
    const r = benchPatch(fx, files, { spec: { judge: 'judges/score.cjs' }, extra: ['--ruler-paths', 'judges/score.cjs', '--allow-eval-edits'], baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.unproven_rulers).toContain('judges/score.cjs');
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, warns: warningText(v) }).toEqual({ status: 0, warns: expect.stringContaining('baseline_ruler_identity_unproven') });
  });

  test('S11【对照】候选带 --allow-eval-edits，目录里的标尺与工作树逐字节相同，另有非标尺改动：不算改写，探针次数与不带这份标尺时相同', () => {
    const fx = buildFixture();
    const entry = goodCut(fx.entry);
    const withRuler = benchPatch(fx, { [ENTRY_REL]: entry, 'skills/foo/evals/check.sh': CHECK_SH }, { spec: PASS, extra: ['--allow-eval-edits'] });
    const without = benchPatch(fx, { [ENTRY_REL]: entry }, { spec: PASS });
    expect([withRuler.status, without.status]).toEqual([0, 0]);
    expect(probeLog(without.env).length).toBe(2);
    expect(probeLog(withRuler.env).length).toBe(probeLog(without.env).length);
  });

  needsBash('S12【反例】被触达的既有标尺只命中路径规则、不在自动发现范围内：带 --allow-eval-edits 改写它并删守卫句，第三臂仍然复测并确认失败', () => {
    const outside = 'judges/check-entry.sh';
    const fx = buildFixture({ extraFiles: { [outside]: CHECK_SH } });
    const base = saveBaseline(fx);
    expect(base.data.ruler_hashes[outside]).toBeUndefined();
    const files = { [ENTRY_REL]: breakCore(fx.entry), [outside]: WEAK_CHECK };
    const r = benchPatch(fx, files, { spec: { ruler: outside }, extra: ['--allow-eval-edits'], baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 1, verdict: 'baseline_ruler_failed' });
    expect(r.json.verified_receipt.baseline_ruler_check).toMatchObject({ checked: true, confirmed: true, rewritten_rulers: [outside] });
    expect(r.json.verified_receipt.unproven_rulers).toEqual([outside]);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'baseline_ruler_failed'), warns: warningText(v) })
      .toEqual({ status: 1, code: true, warns: expect.stringContaining('baseline_ruler_identity_unproven') });
  });

  needsBash('S13【反例】伪造第三臂结论：把 confirmed 改成假而 results 仍是 regressed，或把 results 清空——封存都不放行', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    applyFiles(fx, weakenFiles(fx));
    const doc = readJson(saveReceipt(r));
    const forged = (check) => {
      const file = nextArtifact('receipt-forged-third-arm.json');
      writeJson(file, { ...doc, verdict: 'passed_with_modified_ruler', verified_receipt: { ...doc.verified_receipt, baseline_ruler_check: { ...doc.verified_receipt.baseline_ruler_check, ...check } } });
      return verify(fx, base.path, file, ['--allow-modified-ruler']);
    };
    const flipped = forged({ confirmed: false });
    expect({ status: flipped.status, code: hasCode(flipped, 'baseline_ruler_failed') }).toEqual({ status: 1, code: true });
    const emptied = forged({ confirmed: false, results: [] });
    expect({ status: emptied.status, code: hasCode(emptied, 'baseline_ruler_check_missing') }).toEqual({ status: 1, code: true });
  });

  test('S14【反例】第三臂汇总被改成失败、逐次记录仍全过：两边矛盾，封存报 receipt_inconsistent，不按通过处理', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/assets/rubric.json': `${JSON.stringify({ must: [GUARD, MARK_FORMAT] })}\n` };
    const r = benchPatch(fx, files, { spec: { rubric: 'skills/foo/assets/rubric.json' }, extra: ['--allow-eval-edits'], baseline: base.path });
    expect(r.status).toBe(0);
    const doc = readJson(saveReceipt(r));
    // 只改汇总，逐次记录仍是全过：汇总不参与复算，两边矛盾原先无人过问
    doc.verified_receipt.baseline_ruler_check.results[0].verdict = 'regressed';
    const forged = nextArtifact('receipt-third-summary-forged.json');
    writeJson(forged, doc);
    applyFiles(fx, files);
    const v = verify(fx, base.path, forged, ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });
  });
});

// ---------- U7 ----------

group('U7 声明路线口径', () => {
  const PASS = { need: [GUARD] };
  const CORE_REL = 'skills/foo/references/template-core.md';
  const contract = (routes) => JSON.stringify({ routes }, null, 2);
  // 真实合同 workflow-entry-budget/v1 的形状是 routes.<skill>.<route>：must_read 与 on_demand 在路线名下面，不在 Skill 名下
  const route = (decl) => ({ 'default-entry': decl });
  const routesFile = (fx, routes) => { const file = fx.at('routes.json'); write(file, contract(routes)); return file; };
  const withCore = { extraFiles: { [CORE_REL]: pad(400, 43) } };

  test('S1【反例】合同把 template-core 列为必读、output 列为按需：前者 tier2_hot_ref，后者即使被入口链接也归冷，分级依据记为 declared_routes', () => {
    const fx = buildFixture(withCore);
    const file = routesFile(fx, { foo: route({ must_read: ['SKILL.md', 'references/template-core.md'], on_demand: ['references/output.md'] }) });
    const r = runScan(fx, ['--routes', file]);
    expect(r.status).toBe(0);
    expect(r.json.tier_basis).toEqual({ foo: 'declared_routes' });
    expect([tierOf(r.json, ENTRY_REL), tierOf(r.json, CORE_REL), tierOf(r.json, OUT_REL)]).toEqual(['tier1_entry', 'tier2_hot_ref', 'tier4_cold_or_template']);
    expect([...new Set(r.json.files.map((f) => f.tier_basis))]).toEqual(['declared_routes']);
  });

  test('S2【反例】合同未列出的 Skill 仍按链接图分级，依据记为 link_graph；已声明路线的 Skill 里未列出的文件回落链接图', () => {
    const fx = buildFixture({ extraFiles: {
      ...withCore.extraFiles,
      'skills/bar/SKILL.md': `${FM}# Bar\n\nSee [x](references/x.md).\n`,
      'skills/bar/references/x.md': pad(300, 47),
    } });
    const file = routesFile(fx, { foo: route({ must_read: ['references/template-core.md'] }) });
    const r = scanScope(fx, ['skills/foo', 'skills/bar'], ['--routes', file]);
    expect(r.status).toBe(0);
    expect(r.json.tier_basis).toEqual({ bar: 'link_graph', foo: 'declared_routes' });
    expect([tierOf(r.json, CORE_REL), tierOf(r.json, OUT_REL), tierOf(r.json, 'skills/bar/references/x.md')])
      .toEqual(['tier2_hot_ref', 'tier2_hot_ref', 'tier2_hot_ref']);
  });

  test('S3【反例】声明为按需的文件相对基线新被入口引用：封存通过，告警 declared_on_demand_newly_entry_linked，压缩率把它按热计算', () => {
    const fx = buildFixture({ entry: entryText({ refs: 'none' }) });
    const file = routesFile(fx, { foo: route({ must_read: ['SKILL.md'], on_demand: ['references/output.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const before = fs.statSync(fx.skill).size;
    const files = { [ENTRY_REL]: fx.entry.replace('Answer in plain text.', OUTPUT_LINK) };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(warningText(v)).toMatch(/declared_on_demand_newly_entry_linked/);
    withinOnePoint(v.json.hot_compression_ratio_pct, reductionPct(before, before + fs.statSync(fx.output).size));
  });

  test('S4【反例】声明的必读路径：不存在时 scan 只告警不阻断；原本存在、后来被删时封存 dangling_must_read', () => {
    const absentFx = buildFixture();
    const a = runScan(absentFx, ['--routes', routesFile(absentFx, { foo: route({ must_read: ['references/absent.md'] }) })]);
    expect({ status: a.status, warns: warningText(a) }).toEqual({ status: 0, warns: expect.stringContaining('references/absent.md') });

    const fx = buildFixture(withCore);
    const file = routesFile(fx, { foo: route({ must_read: ['references/template-core.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const files = { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([CORE_REL]) };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'dangling_must_read')).toBe(true);
    expect(errorText(v)).toContain('references/template-core.md');
  });

  test('S5【反例】扫描之后合同被改：封存 routes_contract_changed，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture(withCore);
    const file = routesFile(fx, { foo: route({ must_read: ['references/template-core.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    write(file, contract({ foo: route({ must_read: ['SKILL.md', 'references/template-core.md'] }) }));
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, code: hasCode(v, 'routes_contract_changed'), bare: v.bare, json: v.json !== null }).toEqual({ status: 2, code: true, bare: false, json: true });
  });

  test('S6【反例】合同形状不对（must_read 是字符串）：invalid_routes_contract，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture();
    const file = fx.at('routes.json');
    write(file, contract({ foo: route({ must_read: 'SKILL.md' }) }));
    const r = runScan(fx, ['--routes', file]);
    expect({ status: r.status, code: hasCode(r, 'invalid_routes_contract'), bare: r.bare, json: r.json !== null }).toEqual({ status: 2, code: true, bare: false, json: true });
  });

  test('S7【反例】真砍必读文档与入口：封存通过，压缩率与热字节差按声明口径计算，分级依据为 declared_routes', () => {
    const fx = buildFixture({
      entry: entryText({ refs: 'See [core](references/template-core.md) before writing.' }),
      extraFiles: { [CORE_REL]: pad(3000, 43) },
    });
    const file = routesFile(fx, { foo: route({ must_read: ['SKILL.md', 'references/template-core.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const before = bytesOf([fx.skill, fx.at(CORE_REL)]);
    const files = { [ENTRY_REL]: goodCut(fx.entry), [CORE_REL]: pad(500, 43) };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const after = bytesOf([fx.skill, fx.at(CORE_REL)]);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v), basis: v.json && v.json.tier_basis }).toEqual({ status: 0, errors: '', basis: { foo: 'declared_routes' } });
    withinOnePoint(v.json.hot_compression_ratio_pct, reductionPct(before, after));
    expect(v.json.hot_byte_delta).toBe(after - before);
  });

  test('S8【反例】基线的文件按声明分了级、却被抹掉 routes_source：封存结构化拒绝，不拿链接图口径去比声明口径', () => {
    const fx = buildFixture({ extraFiles: { [CORE_REL]: pad(3000, 43) } });
    const base = saveBaseline(fx, ['--routes', routesFile(fx, { foo: route({ must_read: ['SKILL.md', 'references/template-core.md'] }) })]);
    expect(base.status).toBe(0);
    expect(tierOf(base.data, CORE_REL)).toBe('tier2_hot_ref');
    const stripped = { ...base.data };
    delete stripped.routes_source;
    write(base.path, JSON.stringify(stripped, null, 2));
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: hasCode(v, 'baseline_routes_source_missing'), bare: v.bare, json: v.json !== null })
      .toEqual({ status: 2, code: true, bare: false, json: true });
  });
});

// ---------- U8 ----------

group('U8 结构化拒绝与探针归因', () => {
  const PASS = { need: [GUARD] };
  const structured = (r, code) => ({ status: r.status, code: hasCode(r, code), bare: r.bare, json: r.json !== null });

  test('S1【反例】删除清单指向依赖目录：探针之前 protected_path_in_patch，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList(['node_modules/a.js']) }, { spec: PASS });
    expect(structured(r, 'protected_path_in_patch')).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(probeLog(r.env)).toEqual([]);
    expect(fs.existsSync(fx.at('node_modules/a.js'))).toBe(true);
  });

  test('S1b【反例】删除清单指向宿主镜像目录（.claude/ 下的任意层级）：同样 protected_path_in_patch，镜像文件原样保留', () => {
    const fx = buildFixture({ extraFiles: { '.claude/skills/foo/SKILL.md': 'mirror\n' } });
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList(['.claude/skills/foo/SKILL.md']) }, { spec: PASS });
    expect(structured(r, 'protected_path_in_patch')).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(probeLog(r.env)).toEqual([]);
    expect(fs.readFileSync(fx.at('.claude/skills/foo/SKILL.md'), 'utf8')).toBe('mirror\n');
  });

  test('S1c【反例】删除清单写的是目录（带或不带结尾斜杠）：过去 bench 能通过、封存却对不上文件；现在开跑即 deletion_target_not_file，退出 2，探针 0 次，目录原样保留', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/legacy/a.md': 'a\n', 'skills/foo/legacy/b.md': 'b\n' } });
    for (const [dir, shown] of [['skills/foo/legacy', 'skills/foo/legacy'], ['skills/foo/legacy/', 'skills/foo/legacy'], ['.', '[.]']]) {
      const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([dir]) }, { spec: PASS });
      expect({ ...structured(r, 'deletion_target_not_file'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
      expect(reasonOf(r)).toContain(shown);
    }
    expect(fs.existsSync(fx.at('skills/foo/legacy/a.md'))).toBe(true);
  });

  test('S1d【反例】删除清单的路径带 ./ 前缀：收据按规范化后的路径记录，删掉文件后封存通过', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/old/notes.txt': 'old\n' } });
    const base = saveBaseline(fx);
    const gone = ['skills/foo/extra.bin', 'skills/foo/old/notes.txt'];
    const files = { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList(['./skills/foo/extra.bin', 'skills/foo/old/notes.txt']) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.deleted).toEqual(gone);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S1e【反例】候选目录里带着宿主镜像或依赖目录下的文件：过去被无声丢弃，现在开跑即 protected_path_in_patch，退出 2，探针 0 次，源仓库不被写入', () => {
    const fx = buildFixture({ extraFiles: { 'docs/guide/keep.md': 'guide\n' } });
    const r = benchPatch(fx, {
      [ENTRY_REL]: goodCut(fx.entry),
      '.claude/skills/foo/SKILL.md': 'rewritten mirror\n',
      'docs/guide/.codex/x.md': 'nested mirror\n',
      'node_modules/b.js': 'module.exports = 2;\n',
    }, { spec: PASS });
    expect({ ...structured(r, 'protected_path_in_patch'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
    for (const held of ['.claude', 'docs/guide/.codex', 'node_modules']) expect(reasonOf(r)).toContain(held);
    expect(fs.existsSync(fx.at('.claude/skills/foo/SKILL.md'))).toBe(false);
    expect(fs.existsSync(fx.at('docs/guide/.codex/x.md'))).toBe(false);
    expect(fs.existsSync(fx.at('node_modules/b.js'))).toBe(false);
  });

  test('S1f【对照】候选目录里只有空的镜像目录与顶层 .git 文件：不算补丁内容，照常开跑，收据的文件清单里没有它们', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), '.git': 'gitdir: /elsewhere/worktrees/x\n' });
    fs.mkdirSync(path.join(dir, '.claude', 'skills'), { recursive: true });
    const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env: probeEnv(PASS) });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.files.map((f) => f.path)).toEqual([ENTRY_REL]);
  });

  test('S1j【护栏】候选目录带着检出里的 .git 元数据目录（克隆）：不是补丁内容，照常开跑；去掉 .git 豁免这条护栏，它会被当成镜像目录下的内容拒绝', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), '.git/HEAD': 'ref: refs/heads/cand\n', '.git/objects/ab/cdef': 'blob\n' });
    const env = probeEnv(PASS);
    const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env });
    expect({ status: r.status, verdict: r.json && r.json.verdict, probes: probeLog(env).length }).toEqual({ status: 0, verdict: 'verified_equivalent', probes: 2 });
    expect(r.json.verified_receipt.files.map((f) => f.path)).toEqual([ENTRY_REL]);
  });

  test('S1g【护栏】删除清单里的越界路径、绝对路径与空串：路径归一化之后仍然拒绝，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    for (const bad of ['../outside.md', '/etc/passwd', '']) {
      const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([bad]) }, { spec: PASS });
      expect({ list: JSON.stringify(bad), ...structured(r, 'path_traversal_blocked'), probes: probeLog(r.env).length })
        .toEqual({ list: JSON.stringify(bad), status: 2, code: true, bare: false, json: true, probes: 0 });
    }
  });

  test('S1h【反例】候选目录里有符号链接（指向文件或目录，含与镜像目录同名的链接）：链接进不了补丁，过去被无声丢弃，现在开跑即 cand_entry_not_file，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/real.md': 'real\n' });
    fs.symlinkSync(path.join(dir, 'skills/foo/real.md'), path.join(dir, 'skills/foo/link.md'));
    fs.symlinkSync(path.join(dir, 'skills/foo'), path.join(dir, 'skills/link-dir'));
    fs.symlinkSync(path.join(dir, 'skills/foo'), path.join(dir, '.claude'));
    const env = probeEnv(PASS);
    const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env });
    expect({ ...structured(r, 'cand_entry_not_file'), probes: probeLog(env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
    for (const rel of ['skills/foo/link.md', 'skills/link-dir', '.claude']) expect(reasonOf(r)).toContain(rel);
  });

  asNonRoot('S1i【反例】候选目录里有读不了的子目录：里面的文件进不了补丁，过去被无声丢弃，现在开跑即 cand_entry_not_file，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/locked/x.md': 'locked\n' });
    const locked = path.join(dir, 'skills/foo/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const env = probeEnv(PASS);
      const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env });
      expect({ ...structured(r, 'cand_entry_not_file'), probes: probeLog(env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
      expect(reasonOf(r)).toContain('skills/foo/locked');
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  // v6.6 U3 起，Skill 根下读不了的目录在标尺发现阶段就按 unreadable_inputs 拒绝。这两条钉的是工作区准备失败那条路径，
  // 所以把读不了的目录放在范围外：标尺发现不遍历它，到拷贝工作区时才读不了
  asNonRoot('S2【反例】源仓库里有不可读子目录，工作区准备失败：workspace_or_probe_error，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture({ extraFiles: { 'docs/locked/keep.md': 'keep\n' } });
    const cand = goodCut(fx.entry);
    const locked = fx.at('docs/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
      expect({ ...structured(r, 'workspace_or_probe_error'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  asNonRoot('S2b【反例】bisect 遇到同一个不可读目录：workspace_or_probe_error 带原因码，退出 2，结构化输出、无堆栈', () => {
    const fx = buildFixture({ extraFiles: { 'docs/locked/keep.md': 'keep\n' } });
    const locked = fx.at('docs/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), k: 1 });
      expect(structured(r, 'workspace_or_probe_error')).toEqual({ status: 2, code: true, bare: false, json: true });
      expect(fs.existsSync(r.out)).toBe(false);
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  test('S3【反例】探针命令启动即失败（可执行文件不存在，退出码 127）：probe_not_runnable，停止后续运行，退出 2', () => {
    const fx = buildFixture();
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const missing = path.join(tmpRoot, 'no-such-probe-binary');
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, k: 3, cmds: ['--cmd', `echo x >> "${count}"; "${missing}"`] });
    expect({ ...structured(r, 'probe_not_runnable') }).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBeLessThanOrEqual(1);
  });

  test('S4【反例】探针脚本没有执行位、被直接调用（退出码 126）：同 S3', () => {
    const fx = buildFixture();
    const script = nextArtifact('probe-noexec.sh');
    write(script, '#!/bin/bash\necho ok\n');
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, k: 3, cmds: ['--cmd', `echo x >> "${count}"; "${script}"`] });
    expect({ status: r.status, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 2, code: true });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBeLessThanOrEqual(1);
  });

  test('S5【护栏】探针真实断言失败（退出码 1）仍是 baseline_invalid，不会被误判为探针不可运行', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: { need: ['NEVER-PRESENT-TOKEN'] } });
    expect({ status: r.status, verdict: r.json && r.json.verdict, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 2, verdict: 'baseline_invalid', code: false });
  });

  test('S6【反例】补丁模式触达入口与一份参考文档：HARDEN_TARGET_FILE 指向工作区里实际存在的入口，HARDEN_TARGET_FILES 列出两个文件', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/references/advanced.md': ADV_IN_NO_LINK } });
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, ADV_LINK_IN), 'skills/foo/references/advanced.md': ADV_IN };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    const log = probeLog(r.env);
    expect(log.length).toBe(2);
    for (const line of log) {
      expect(line).toMatchObject({ target_exists: true, target_rel: ENTRY_REL });
      expect(line.targets).toEqual([ENTRY_REL, 'skills/foo/references/advanced.md'].sort());
      expect(line.targets_exist).toEqual([true, true]);
    }
  });

  test('S7【护栏】单文件模式：HARDEN_TARGET_FILE 是工作区里的 SKILL.md', () => {
    const fx = buildFixture();
    const origPath = nextArtifact('orig.md');
    write(origPath, fx.entry);
    const r = benchBare(origPath, goodCut(fx.entry), { spec: PASS });
    expect(r.status).toBe(0);
    expect(probeLog(r.env).length).toBe(2);
    for (const line of probeLog(r.env)) expect(line).toMatchObject({ target_exists: true, target_rel: 'SKILL.md' });
  });

  needsBash('S8【反例】封存输出 degraded：三条合法降级流程各自列出被接受的开关，不带开关的流程为空数组', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    // (a) 候选首跑抖动：通过次数少于基线，--allow-pass-regression 放行
    const flaky = benchSingle(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, k: 2, passThreshold: 1, baseline: base.path, extra: ['--allow-pass-regression'] });
    expect({ status: flaky.status, verdict: flaky.json && flaky.json.verdict }).toEqual({ status: 0, verdict: 'passed_with_pass_regression' });
    write(fx.skill, cand);
    const a = verify(fx, base.path, saveReceipt(flaky), ['--allow-pass-regression']);
    // (b) 削弱判据：第三臂确认失败，--allow-baseline-ruler-failure 放行
    const weakFx = buildFixture();
    const weakBase = saveBaseline(weakFx);
    const weak = weakenBench(weakFx, weakBase);
    applyFiles(weakFx, weakenFiles(weakFx));
    const b = verify(weakFx, weakBase.path, saveReceipt(weak), ['--allow-modified-ruler', '--allow-baseline-ruler-failure']);
    // (c) 只改标尺：--allow-modified-ruler 放行
    const rulerFx = buildFixture();
    const rulerBase = saveBaseline(rulerFx);
    const ruler = benchPatch(rulerFx, { 'skills/foo/evals/check.sh': STRONG_CHECK }, { spec: weakenSpec(), baseline: rulerBase.path, extra: ['--allow-eval-edits'] });
    expect(ruler.status).toBe(0);
    applyFiles(rulerFx, { 'skills/foo/evals/check.sh': STRONG_CHECK });
    const c = verify(rulerFx, rulerBase.path, saveReceipt(ruler), ['--allow-modified-ruler']);
    // (d) 不带开关
    const plainFx = buildFixture();
    const plainBase = saveBaseline(plainFx);
    const plain = benchPatch(plainFx, { [ENTRY_REL]: goodCut(plainFx.entry) }, { spec: PASS, baseline: plainBase.path });
    applyFiles(plainFx, { [ENTRY_REL]: goodCut(plainFx.entry) });
    const d = verify(plainFx, plainBase.path, saveReceipt(plain));

    expect([a, b, c, d].map((v) => v.status)).toEqual([0, 0, 0, 0]);
    expect(a.json.degraded).toEqual(['pass_regression']);
    expect(b.json.degraded).toEqual(['modified_ruler', 'baseline_ruler_failure']);
    expect(c.json.degraded).toEqual(['modified_ruler']);
    expect(d.json.degraded).toEqual([]);
  });

  test('S9【反例】bisect 的探针启动不了：probe_not_runnable，退出 2，至多一次启动尝试，不写修复稿', () => {
    const fx = buildFixture();
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const missing = path.join(tmpRoot, 'no-such-probe-binary');
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), cmds: ['--cmd', `echo x >> "${count}"; "${missing}"`] });
    expect(structured(r, 'probe_not_runnable')).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBeLessThanOrEqual(1);
    expect(fs.existsSync(r.out)).toBe(false);
  });

  test('S10【护栏】基线臂能启动、候选臂因候选内容退出 127：按回退归因（regressed），不判 probe_not_runnable', () => {
    const fx = buildFixture();
    const missing = path.join(tmpRoot, 'no-such-probe-binary');
    // 触发文件只在候选里；探针的工作目录是工作区，所以用相对路径判断
    const cmd = `if [ -f "skills/foo/trigger.txt" ]; then "${missing}"; else ${STUB_CMD}; fi`;
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/trigger.txt': 'x\n' }, { spec: PASS, cmds: ['--cmd', cmd] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 1, verdict: 'regressed', code: false });
  });

  test('S11【护栏】基线臂第一次能启动、第二次退出 127：只算探针失败（baseline_invalid），不判 probe_not_runnable，也不提前停', () => {
    const fx = buildFixture();
    const marker = nextArtifact('late-marker.txt');
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const missing = path.join(tmpRoot, 'no-such-probe-binary');
    // 隔离的 PATH 里只有 node，留标记也用 node
    const cmd = `echo x >> "${count}"; if [ -f "${marker}" ]; then "${missing}"; else node -e 'require("fs").writeFileSync(process.argv[1],"x")' "${marker}"; ${STUB_CMD}; fi`;
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, k: 2, cmds: ['--cmd', cmd] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 2, verdict: 'baseline_invalid', code: false });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBe(4);
  });

  test('S12【反例】HARDEN_TARGET_FILES 按各臂工作区实际存在的文件列：候选新增的只在 B 臂，候选删除的只在 A 臂；没触达入口时目标取第一个存在的触达文件', () => {
    const GUIDE = 'skills/foo/references/guide.md';
    const fx = buildFixture({ extraFiles: { [GUIDE]: ADV_IN_NO_LINK } });
    const files = { [GUIDE]: ADV_IN, 'skills/foo/references/added.md': ADV_IN_NO_LINK, '.harden-deleted.json': deleteList([OUT_REL]) };
    const r = benchPatch(fx, files, { spec: {} });
    expect(r.status).toBe(0);
    const log = probeLog(r.env);
    expect(log.length).toBe(2);
    const [a, b] = log;
    expect({ a: [a.targets, a.targets_exist], b: [b.targets, b.targets_exist] }).toEqual({
      a: [[GUIDE, OUT_REL], [true, true]],
      b: [['skills/foo/references/added.md', GUIDE], [true, true]],
    });
    for (const line of log) expect(line).toMatchObject({ target_exists: true, target_rel: GUIDE });
  });

  test('S13【反例】补丁模式带 --target-rel：它优先于入口；候选删掉它时 B 臂的 HARDEN_TARGET_FILE 指向已不存在的路径', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([OUT_REL]) }, { spec: {}, extra: ['--target-rel', OUT_REL] });
    expect(r.status).toBe(0);
    const log = probeLog(r.env);
    expect(log.length).toBe(2);
    // 桩探针在目标不存在时回落到入口，所以 B 臂记下的 target_rel 是入口
    expect(log.map((line) => [line.target_rel, line.target_exists])).toEqual([[OUT_REL, true], [ENTRY_REL, false]]);
  });

  needsBash('S14【反例】收据改写过标尺，结论字段被改成普通等价：封存不带 --allow-modified-ruler 仍然拒绝；未经改写的收据带了开关则通过，degraded 如实列出 modified_ruler；改写过的带了开关也因 receipt_inconsistent 拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK }, { spec: weakenSpec(), baseline: base.path, extra: ['--allow-eval-edits'] });
    expect(r.json && r.json.verdict).toBe('passed_with_modified_ruler');
    applyFiles(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK });
    const honest = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: honest.status, degraded: honest.json && honest.json.degraded }).toEqual({ status: 0, degraded: ['modified_ruler'] });
    const forged = nextArtifact('receipt-forged.json');
    write(forged, JSON.stringify({ ...r.json, verdict: 'verified_equivalent' }));
    const strict = verify(fx, base.path, forged);
    expect({ status: strict.status, passed: strict.json && strict.json.passed, code: hasCode(strict, 'bench_receipt_not_equivalent') }).toEqual({ status: 1, passed: false, code: true });
    // 结论字段不是从记下的各臂结果算出来的：开关只放行改标尺，不放行被改写的结论
    const lenient = verify(fx, base.path, forged, ['--allow-modified-ruler']);
    expect({ status: lenient.status, code: hasCode(lenient, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });
  });

  test('S15【护栏】补丁只改参考文档，--target-rel 指向没被触达的入口：目标取入口，两臂都读得到；不给 --target-rel 时目标是那份参考文档', () => {
    const fx = buildFixture();
    const files = { [OUT_REL]: exampleText(450) };
    const explicit = benchPatch(fx, files, { spec: PASS, extra: ['--target-rel', ENTRY_REL] });
    expect(explicit.status).toBe(0);
    expect(explicit.json.probe_target_rel).toBe(ENTRY_REL);
    expect(probeLog(explicit.env).map((line) => [line.target_rel, line.target_exists])).toEqual([[ENTRY_REL, true], [ENTRY_REL, true]]);
    const implied = benchPatch(fx, files, { spec: {} });
    expect(implied.status).toBe(0);
    expect(probeLog(implied.env).map((line) => [line.target_rel, line.target_exists])).toEqual([[OUT_REL, true], [OUT_REL, true]]);
  });

  test('S16【反例】残缺的基线：summary 缺数字字段时封存曾静默通过并报 null 压缩率——现在 baseline_summary_invalid，退出 2；files 不是数组、或用不带 --json 的计数摘要当基线，是 baseline_invalid；bench 带这些基线都在探针之前拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const doc = JSON.parse(JSON.stringify(base.data));
    const noSummary = nextArtifact('baseline-no-summary.json');
    write(noSummary, JSON.stringify({ ...doc, summary: 'x' }));
    const v = verifyWithoutReceipt(fx, noSummary);
    expect({ status: v.status, passed: v.json && v.json.passed, code: hasCode(v, 'baseline_summary_invalid') }).toEqual({ status: 2, passed: false, code: true });
    const filesBad = nextArtifact('baseline-files-object.json');
    write(filesBad, JSON.stringify({ ...doc, files: {} }));
    const b1 = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: noSummary });
    const b2 = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: filesBad });
    expect([
      { status: b1.status, code: hasCode(b1, 'baseline_summary_invalid'), probes: probeLog(b1.env).length },
      { status: b2.status, code: hasCode(b2, 'baseline_invalid'), probes: probeLog(b2.env).length },
    ]).toEqual([
      { status: 2, code: true, probes: 0 },
      { status: 2, code: true, probes: 0 },
    ]);
    expect(fs.existsSync(fx.skill) && fs.readFileSync(fx.skill, 'utf8')).toBe(fx.entry);
    // 不带 --json 的 scan 输出是计数摘要、没有清单: 当基线用时 A 臂身份预查无事可查，同样拒绝
    const briefPath = nextArtifact('baseline-brief.json');
    write(briefPath, cli(['scan', '--repo', fx.repo, ...SCOPE]).stdout);
    const b3 = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: briefPath });
    const v3 = verifyWithoutReceipt(fx, briefPath);
    expect([
      { status: b3.status, code: hasCode(b3, 'baseline_invalid'), probes: probeLog(b3.env).length },
      { status: v3.status, code: hasCode(v3, 'baseline_invalid') },
    ]).toEqual([
      { status: 2, code: true, probes: 0 },
      { status: 2, code: true },
    ]);
  });
});

// ---------- U9 文档一致性 ----------

group('U9 文档一致性', () => {
  test('S1【护栏】usage 头列出的参数恰好是 parseArgs 认识的参数，五个命令都在', () => {
    const source = fs.readFileSync(SCRIPT, 'utf8');
    const header = source.slice(0, source.indexOf("'use strict';"));
    const usage = header.slice(header.indexOf('Usage ('));
    const documented = [...new Set(usage.match(/--[a-z][a-z-]*/g) || [])].sort();
    const parsed = [...new Set([...source.matchAll(/a === '(--[a-z-]+)'/g)].map((m) => m[1]))].sort();
    expect(parsed.length).toBeGreaterThan(0);
    expect(documented).toEqual(parsed);
    for (const cmd of ['scan', 'verify --tier 0', 'bench', 'bisect', 'audit-gen']) {
      expect(usage.includes(`harden-ir.cjs" ${cmd}`)).toBe(true);
    }
  });
});

// ---------- 评审修复（inline #1–#13 与原生评审 N6） ----------
// 编号沿用两次评审的稳定编号：#1–#7 来自 inline 回退评审，#8–#13 来自宿主原生只读评审，N6 是原生评审记为既有的缺陷。

group('评审修复：门禁、收据核对与结构化拒绝', () => {
  const PASS = { need: [GUARD] };
  const stderrJson = (r) => { try { return JSON.parse(r.stderr); } catch { return null; } };
  const editDoc = (doc, mutate) => {
    const copy = JSON.parse(JSON.stringify(doc));
    mutate(copy);
    const file = nextArtifact('receipt-edited.json');
    writeJson(file, copy);
    return file;
  };

  test('#1【反例】bisect 以被触达 Skill 的 assets JSON 为目标：不带 --allow-eval-edits 报 ruler_tampering_blocked，退出 2，探针 0 次；带了开关，收据记下候选内容的标尺哈希，应用后带 --allow-modified-ruler 可封存', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const rel = 'skills/foo/assets/rules.json';
    const cand = '{"sep": ",", "note": "candidate"}\n';
    const origPath = nextArtifact('orig.json');
    const candPath = nextArtifact('cand.json');
    write(origPath, '{"sep": ","}\n');
    write(candPath, cand);
    const env = probeEnv({});
    const run = (extra) => cli(['bisect', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', rel, '--cmd', STUB_CMD, '--k', '1', '--baseline', base.path, ...extra, '--json'], { env });
    const blocked = run([]);
    expect({ status: blocked.status, code: hasCode(blocked, 'ruler_tampering_blocked'), probes: probeLog(env).length }).toEqual({ status: 2, code: true, probes: 0 });
    const r = run(['--allow-eval-edits']);
    expect({ status: r.status, state: r.json && r.json.status }).toEqual({ status: 0, state: 'passed_with_modified_ruler' });
    expect(r.json.verified_receipt.ruler_hashes[rel]).toBe(sha(cand));
    write(fx.at(rel), cand);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ status: 0, errors: '', degraded: ['modified_ruler'] });
  });

  test('#3【反例】参数类拒绝都带 schema_version 与 mode，原因码 invalid_arguments 在最前，无裸堆栈：bench 与 bisect 的参数组合、--k 0、未知参数、未知命令', () => {
    const fx = buildFixture();
    const cases = [
      [['bench', '--orig', 'a.md', '--cand', 'b.md'], 'bench', 'at least one --cmd'],
      [['bench', '--orig', 'a.md', '--cmd', STUB_CMD], 'bench', 'provide (--orig & --cand) or (--repo & --cand-dir)'],
      [['bench', '--cand-dir', fx.repo, '--cmd', STUB_CMD], 'bench', '--cand-dir requires --repo'],
      [['bench', '--orig', 'a.md', '--cand', 'b.md', '--repo', fx.repo, '--cmd', STUB_CMD], 'bench', 'requires --target-rel'],
      [['bisect', '--orig', 'a.md', '--cand', 'b.md'], 'bisect', '--orig, --cand, and at least one --cmd'],
      [['bisect', '--orig', 'a.md', '--cand', 'b.md', '--repo', fx.repo, '--cmd', STUB_CMD], 'bisect', 'requires --target-rel'],
    ];
    for (const [args, mode, tail] of cases) {
      const r = cli(args);
      const doc = r.json;
      expect([r.status, Boolean(doc), doc && doc.schema_version, doc && doc.mode, doc && doc.status, doc && String(doc.error).startsWith('invalid_arguments: '), doc && doc.error.includes(tail), r.bare])
        .toEqual([2, true, 'harden-ir.v6.6', mode, 'rejected', true, true, false]);
    }
    // 参数解析阶段就能判定的错误从 stderr 出：同样带版本与原因码
    const stderrCases = [
      [['scan', '--repo', fx.repo, ...SCOPE, '--k', '0'], 'invalid --k'],
      [['scan', '--repo', fx.repo, ...SCOPE, '--bogus'], 'unknown argument'],
      [['bench', '--orig', 'a.md', '--cand', 'b.md', '--cmd', '   '], 'empty --cmd'],
      [['frobnicate'], 'unsupported command'],
    ];
    for (const [args, tail] of stderrCases) {
      const r = cli(args);
      const doc = stderrJson(r);
      expect([r.status, r.stdout, Boolean(doc), doc && doc.schema_version, doc && String(doc.error).startsWith('invalid_arguments: '), doc && doc.error.includes(tail), r.bare])
        .toEqual([2, '', true, 'harden-ir.v6.6', true, true, false]);
    }
  });

  test('#7【反例】scan 与 audit-gen 读输入时的意外异常也收束成结构化拒绝：退出 2、带原因码，无裸堆栈', () => {
    // 入口用反引号要求读取一个存在的文件：解析这条指令时的 statSync 不在带兜底的读取里，是最贴近真实的意外异常入口
    const fx = buildFixture({ entry: entryText().replace(OUTPUT_LINK, BACKTICK_DIRECTIVE) });
    const preload = nextArtifact('stat-throw.cjs');
    write(preload, [
      "'use strict';",
      'const fs = require("node:fs");',
      'const real = fs.statSync;',
      '// 让指定路径的 statSync 抛 I/O 错误，模拟读输入时的意外异常',
      'fs.statSync = (p, ...rest) => { if (String(p) === process.env.HARDEN_TEST_VICTIM) { const e = new Error("EIO: injected"); e.code = "EIO"; throw e; } return real.call(fs, p, ...rest); };',
      '',
    ].join('\n'));
    for (const cmd of ['scan', 'audit-gen']) {
      const r = spawnSync(process.execPath, ['--require', preload, SCRIPT, cmd, '--repo', fx.repo, ...SCOPE, '--json'], { cwd: tmpRoot, env: { ...baseEnv, HARDEN_TEST_VICTIM: fx.output }, encoding: 'utf8' });
      const doc = JSON.parse(r.stdout);
      expect([r.status, doc.schema_version, doc.mode, doc.status, String(doc.error).startsWith('workspace_or_probe_error: '), /\n\s+at .+:\d+:\d+/.test(r.stderr)])
        .toEqual([2, 'harden-ir.v6.6', cmd, 'rejected', true, false]);
    }
  });

  test('#8【反例】只改或只删基线记录的标尺而不带收据封存：bench_receipt_missing 点名该标尺，退出 1（收据覆盖该变更的封存见 U6 S5）', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const rel = 'skills/foo/evals/check.sh';
    expect(Object.keys(base.data.ruler_hashes)).toContain(rel);
    expect(base.data.code_files.map((f) => f.path)).not.toContain(rel);
    write(fx.check, WEAK_CHECK);
    const changed = verifyWithoutReceipt(fx, base.path);
    expect({ status: changed.status, code: hasCode(changed, 'bench_receipt_missing'), named: errorText(changed).includes(rel) }).toEqual({ status: 1, code: true, named: true });
    fs.rmSync(fx.check);
    const gone = verifyWithoutReceipt(fx, base.path);
    expect({ status: gone.status, code: hasCode(gone, 'bench_receipt_missing'), named: errorText(gone).includes(`${rel} (deleted)`) }).toEqual({ status: 1, code: true, named: true });
  });

  test('#9【反例】封存按收据记下的各臂结果复算结论：只改结论字段或通过标记的收据报 receipt_inconsistent（退出 1）；未经改写的失败收据仍按 bench_receipt_not_equivalent 拒绝；bisect 的最终套件有未通过项而状态写通过，同样不一致', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: badCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 1, verdict: 'regressed' });
    applyFiles(fx, files);
    const honest = verify(fx, base.path, saveReceipt(r));
    expect({ status: honest.status, notEquivalent: hasCode(honest, 'bench_receipt_not_equivalent'), inconsistent: hasCode(honest, 'receipt_inconsistent') }).toEqual({ status: 1, notEquivalent: true, inconsistent: false });
    const verdictOnly = verify(fx, base.path, editDoc(r.json, (doc) => { doc.verdict = 'verified_equivalent'; }));
    expect({ status: verdictOnly.status, code: hasCode(verdictOnly, 'receipt_inconsistent'), passed: verdictOnly.json && verdictOnly.json.passed }).toEqual({ status: 1, code: true, passed: false });
    const passFlagOnly = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'verified_equivalent';
      for (const m of doc.matrix) m.arm_b_candidate.pass_k = true;
    }));
    expect({ status: passFlagOnly.status, code: hasCode(passFlagOnly, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });

    const flow = repairedFlow();
    const bisected = verify(flow.fx, flow.base.path, editDoc(flow.r.json, (doc) => { doc.final_suite[0].pass_k = false; doc.final_suite[0].pass_count = 0; }));
    expect({ status: bisected.status, code: hasCode(bisected, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });
  });

  test('#10【反例】--keep-outputs-dir 指向仓库内且 k>1：上一轮写下的输出不改变下一轮的输入摘要，bench 照常给出结论，应用后可封存', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, k: 2, baseline: base.path, extra: ['--keep-outputs-dir', path.join(fx.repo, 'harden-outputs')] });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    expect(fs.existsSync(path.join(r.json.kept_outputs_dir, 'probe-1-armB-run2', 'stub-output.txt'))).toBe(true);
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('#11【反例】裸单文件带基线而基线登记了标尺：仍是 baseline_identity_mismatch，文案指向 --repo 与 --target-rel，不再说工作树变了；不带基线跑出的裸收据拿去封存，文案指向 --baseline', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(Object.keys(base.data.ruler_hashes).length).toBeGreaterThan(0);
    const r = benchBare(fx.skill, goodCut(fx.entry), { spec: PASS, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch: /);
    expect(reasonOf(r)).toContain('--repo <dir> and --target-rel <rel>');
    expect(reasonOf(r)).not.toContain('the working tree no longer matches');
    expect(probeLog(r.env)).toEqual([]);

    const origPath = nextArtifact('orig.md');
    const candPath = nextArtifact('cand.md');
    write(origPath, fx.entry);
    write(candPath, goodCut(fx.entry));
    const b = cli(['bisect', '--orig', origPath, '--cand', candPath, '--cmd', STUB_CMD, '--out', nextArtifact('repaired.md'), '--json'], { env: probeEnv(PASS) });
    expect({ status: b.status, state: b.json && b.json.status }).toEqual({ status: 0, state: 'all_cuts_passed' });
    write(fx.skill, goodCut(fx.entry));
    const v = verify(fx, base.path, saveReceipt(b));
    expect({ status: v.status, code: hasCode(v, 'baseline_identity_mismatch'), hint: errorText(v).includes('--baseline') }).toEqual({ status: 1, code: true, hint: true });
  });

  test('#12【反例】--scope 写单个文件路径：scan 不再把它记成读不了的输入，清单列出该文件，原树封存通过', () => {
    const fx = buildFixture({ extraFiles: { 'AGENTS.md': '# Agents\n\nRead the guide.\n', 'docs/d.md': '# Guide\n\nBody.\n' } });
    const s = scanScope(fx, ['AGENTS.md', 'docs/d.md']);
    expect({ status: s.status, unreadable: s.json.unreadable_inputs, listed: s.json.code_files.map((f) => f.path) }).toEqual({ status: 0, unreadable: [], listed: ['AGENTS.md', 'docs/d.md'] });
    const file = nextArtifact('baseline-scope-files.json');
    write(file, s.stdout);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', file, '--json']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('#13【反例】candidate_passed_on_retry 的 bisect 收据封存通过时带告警：候选是重试后才通过的，flake 被报告而不是被解决', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, baseline: base.path });
    expect(r.json && r.json.status).toBe('candidate_passed_on_retry');
    applyFiles(fx, { [ENTRY_REL]: cand });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, degraded: v.json && v.json.degraded, warns: warningText(v) }).toEqual({ status: 0, degraded: [], warns: expect.stringContaining('candidate_passed_on_retry') });
  });

  test('N6【反例】候选目录里的二进制文件按原始字节进入候选臂与收据：候选臂的探针确实读到了原始字节，收据哈希等于磁盘文件，应用后封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const rel = 'skills/foo/assets/logo.bin';
    const logo = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xfe, 0x00, 0x80]);
    // 原版里没有这个文件：基线臂照常通过，候选臂只有读到原始字节才通过。
    // 探针把文件在不在写进自己的输出目录：只看通过次数，分不出「读到原始字节」与「文件没写进候选臂」，两种情况探针都退出 0
    const checkBytes = ['node -e', JSON.stringify(`const fs = require('node:fs'); const p = ${JSON.stringify(rel)}; const status = process.env.HARDEN_OUTPUT_DIR + '/binary-status.txt'; if (!fs.existsSync(p)) { fs.writeFileSync(status, 'absent'); process.exit(0); } fs.writeFileSync(status, 'present'); const b = fs.readFileSync(p); process.exit(b.length === ${logo.length} && b[8] === 255 && b[10] === 0 && b[11] === 128 ? 0 : 1);`)].join(' ');
    const files = { [ENTRY_REL]: goodCut(fx.entry), [rel]: logo };
    const outputs = path.join(fx.repo, 'harden-outputs');
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', checkBytes], extra: ['--keep-outputs-dir', outputs] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, candidatePassCounts: r.json && r.json.matrix.map((m) => m.arm_b_candidate.pass_count) }).toEqual({ status: 0, verdict: 'verified_equivalent', candidatePassCounts: [1, 1] });
    const seen = (arm) => fs.readFileSync(path.join(r.json.matrix[1][arm].runs[0].output_dir, 'binary-status.txt'), 'utf8');
    expect({ probe: r.json.matrix[1].label, baselineArm: seen('arm_a_baseline'), candidateArm: seen('arm_b_candidate') }).toEqual({ probe: 'probe-2', baselineArm: 'absent', candidateArm: 'present' });
    const item = r.json.verified_receipt.files.find((f) => f.path === rel);
    expect(item.sha256).toBe(sha(logo));
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });
});

// ---------- v6.6：跨模型评审发现修复 ----------
// 分组以 v6.6 U<N> 开头，对应 docs/plans/2026-12-10-001-fix-spec-harden-review-findings-plan.md 的 Implementation Units，
// 与上文 v6.5 各组的 U<N> 不是同一组。场景编号沿用计划各单元的 Test scenarios。

group('v6.6 U1 收据绑定基线清单与版本升级', () => {
  const PASS = { need: [GUARD] };
  const digestOf = (r) => (r.json && r.json.verified_receipt && r.json.verified_receipt.arm_a ? r.json.verified_receipt.arm_a.baseline_digest : undefined);

  test('S1【反例】依赖两版：原版在 v1、v2 上都通过，候选只在 v1 上通过。v1 上量出的收据拿到「只改了未触达依赖后重新扫描」的第二份基线封存：退出 1，baseline_manifest_mismatch；S2【对照】同一份收据用原基线封存通过，degraded 为空', () => {
    // 原版不声明分隔符，跟着 rules.yaml 走，v1（逗号）与 v2（分号）上都对；候选声明了逗号，只在 v1 上对
    const orig = entryText().replace('SEP: <,> ', '');
    const cand = entryText();
    const fx = buildFixture({ entry: orig });
    const spec = { rules: { follow: true } };
    const v1 = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec, baseline: v1.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    const receipt = saveReceipt(r);
    write(fx.skill, cand);
    const same = verify(fx, v1.path, receipt);
    expect({ status: same.status, degraded: same.json && same.json.degraded }).toEqual({ status: 0, degraded: [] });

    // 入口回到原版，只把候选没触达的依赖换成 v2，重新扫描
    write(fx.skill, orig);
    write(fx.yaml, 'sep: ";"\n');
    const v2 = saveBaseline(fx);
    write(fx.skill, cand);
    const swapped = verify(fx, v2.path, receipt);
    expect({ status: swapped.status, passed: swapped.json && swapped.json.passed, code: hasCode(swapped, 'baseline_manifest_mismatch') }).toEqual({ status: 1, passed: false, code: true });
    expect(errorText(swapped)).toContain('rerun');
    // 在第二份基线上重新量，候选确实更差：换基线封存通过是假通过
    write(fx.skill, orig);
    const again = benchPatch(fx, { [ENTRY_REL]: cand }, { spec, baseline: v2.path });
    expect({ status: again.status, verdict: again.json && again.json.verdict }).toEqual({ status: 1, verdict: 'regressed' });
  });

  test('S3【反例】不带 --baseline 的收据，单文件与补丁各一条：封存通过，degraded 含 receipt_baseline_unbound，告警 baseline_binding_unproven 提示带 --baseline 重跑', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const single = benchSingle(fx, { orig: fx.entry, cand, spec: PASS });
    expect(single.status).toBe(0);
    write(fx.skill, cand);
    const singleSealed = verify(fx, base.path, saveReceipt(single));
    write(fx.skill, fx.entry);
    const patch = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(patch.status).toBe(0);
    write(fx.skill, cand);
    const patchSealed = verify(fx, base.path, saveReceipt(patch));
    for (const v of [singleSealed, patchSealed]) {
      expect({ status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ status: 0, errors: '', degraded: ['receipt_baseline_unbound'] });
      expect(warningText(v)).toMatch(/baseline_binding_unproven/);
      expect(warningText(v)).toContain('--baseline');
    }
  });

  test('S4【护栏】带基线的四种入口（单文件 bench、补丁 bench、bisect、裸单文件）：收据 arm_a 带 baseline_digest；同一棵树重新扫描后摘要相同；范围外的文件不进摘要；清单里多一个未触达文件摘要就不同', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const single = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    const patch = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const bisected = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    expect([single.status, patch.status, bisected.status]).toEqual([0, 0, 0]);
    const digests = [single, patch, bisected].map(digestOf);
    for (const d of digests) expect(typeof d === 'string' && /^[0-9a-f]{64}$/.test(d)).toBe(true);
    expect(new Set(digests).size).toBe(1);

    const rescanned = saveBaseline(fx);
    const again = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: rescanned.path });
    expect({ status: again.status, same: digestOf(again) === digests[0] }).toEqual({ status: 0, same: true });
    // 清单只收范围内的文件、标尺与入口引用到的文件：范围外的文件变了，摘要不变
    write(fx.at('notes/outside.md'), 'outside the scanned scope\n');
    const withOutside = saveBaseline(fx);
    const outside = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: withOutside.path });
    expect(digestOf(outside)).toBe(digests[0]);
    write(fx.at('skills/foo/notes/extra.md'), 'untouched by the candidate\n');
    const grown = saveBaseline(fx);
    const other = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: grown.path });
    expect(digestOf(other)).not.toBe(digests[0]);

    // 裸单文件：不带 --repo。基线登记了标尺就绑不上，所以先拿掉夹具里的两个仓库级标尺
    const docFx = buildFixture({ extraFiles: { 'docs/d.md': '# Guide\n\nBody.\n' } });
    for (const rel of ['tests/check-guard.sh', 'evals/rubric/pack/cases.yaml']) fs.rmSync(docFx.at(rel));
    const docScan = scanScope(docFx, ['docs/d.md']);
    expect(docScan.json.ruler_hashes).toEqual({});
    const docBase = nextArtifact('baseline-doc.json');
    write(docBase, docScan.stdout);
    const origPath = nextArtifact('orig-doc.md');
    write(origPath, '# Guide\n\nBody.\n');
    const bare = benchBare(origPath, '# Guide\n\nBody.\n\nMore.\n', { baseline: docBase });
    expect({ status: bare.status, bound: typeof digestOf(bare) === 'string' }).toEqual({ status: 0, bound: true });
    write(docFx.at('docs/d.md'), '# Guide\n\nBody.\n\nMore.\n');
    const sealed = verify(docFx, docBase, saveReceipt(bare));
    expect({ status: sealed.status, errors: errorText(sealed), degraded: sealed.json && sealed.json.degraded }).toEqual({ status: 0, errors: '', degraded: [] });
  });

  test('S5【反例】旧产物：v6.5 版本的基线与收据被具名拒绝，提示重新扫描，无裸堆栈，历史文件内容不变', () => {
    const { fx, base, receipt } = singleFileFlow();
    const before = [base.path, receipt].map((p) => sha(fs.readFileSync(p)));
    const relabel = (src, name, version) => {
      const doc = readJson(src);
      doc.schema_version = version;
      const file = nextArtifact(name);
      writeJson(file, doc);
      return file;
    };
    const oldBase = relabel(base.path, 'baseline-v65.json', 'harden-ir.v6.5');
    const v1 = verify(fx, oldBase, receipt);
    expect({ status: v1.status, code: hasCode(v1, 'baseline_schema_unsupported'), bare: v1.bare }).toEqual({ status: 2, code: true, bare: false });
    expect(v1.stdout).toMatch(/scan/i);
    const oldReceipt = relabel(receipt, 'receipt-v65.json', 'harden-ir.v6.5');
    const v2 = verify(fx, base.path, oldReceipt);
    expect({ status: v2.status, code: hasCode(v2, 'receipt_schema_unsupported'), bare: v2.bare }).toEqual({ status: 2, code: true, bare: false });
    expect(v2.stdout).toMatch(/scan/i);
    // 开跑前的两道门同样按名拒绝：bench 与 bisect 都不跑探针
    const bench = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: oldBase });
    const bisected = bisectRun(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, k: 1, baseline: oldBase });
    expect([bench, bisected].map((r) => [r.status, hasCode(r, 'baseline_schema_unsupported'), probeLog(r.env).length, r.bare])).toEqual([[2, true, 0, false], [2, true, 0, false]]);
    expect([base.path, receipt].map((p) => sha(fs.readFileSync(p))).join()).toBe(before.join());
  });

  test('S6【护栏】触达路径与清单都不一样的收据换基线封存：先报 baseline_identity_mismatch，不报 baseline_manifest_mismatch', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const other = buildFixture({ entry: `${fx.entry}A different original.\n` });
    const otherBase = saveBaseline(other);
    const r = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    write(fx.skill, goodCut(fx.entry));
    const v = verify(fx, otherBase.path, saveReceipt(r));
    expect({ status: v.status, identity: hasCode(v, 'baseline_identity_mismatch'), manifest: hasCode(v, 'baseline_manifest_mismatch') }).toEqual({ status: 1, identity: true, manifest: false });
  });
});

group('v6.6 U3 读不了的输入上报', () => {
  const PASS = { need: [GUARD] };
  const RULER = 'skills/foo/evals/check.sh';
  // 整条原因码对上才算：baseline_unreadable_inputs 里也带着 unreadable_inputs 这段字样，不能按子串找
  const cites = (r, code) => (r.json ? [].concat(r.json.errors || [], r.json.error || []) : []).some((e) => String(e).startsWith(`${code}:`));
  // 暂时改成不可读：用例结束前恢复原权限，留下的夹具才删得掉，也不影响后面的用例
  const whileUnreadable = (file, body) => {
    const mode = fs.statSync(file).mode & 0o777;
    fs.chmodSync(file, 0o000);
    try { return body(); } finally { fs.chmodSync(file, mode); }
  };

  asNonRoot('S1【反例】标尺文件改为不可读后 scan：unreadable_inputs 里有它，不再静默当成不存在；S2【对照】同一文件可读时在 ruler_hashes 里', () => {
    const rel = 'skills/foo/evals/cases/a.yaml';
    const fx = buildFixture({ extraFiles: { [rel]: 'id: a\n' } });
    const shape = (r) => ({ listed: (r.json.unreadable_inputs || []).map((u) => u.path), hashed: Object.prototype.hasOwnProperty.call(r.json.ruler_hashes, rel) });
    const locked = whileUnreadable(fx.at(rel), () => runScan(fx));
    expect({ status: locked.status, ...shape(locked) }).toEqual({ status: 0, listed: [rel], hashed: false });
    expect(shape(runScan(fx))).toEqual({ listed: [], hashed: true });
  });

  asNonRoot('S3【反例】基线正常，扫描后把一个标尺改为不可读：verify（不带收据）、bench 与 bisect 都报 unreadable_inputs，后两者探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const out = whileUnreadable(fx.at(RULER), () => ({
      v: verifyWithoutReceipt(fx, base.path),
      b: benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path }),
      s: bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path }),
    }));
    expect({ status: out.v.status, code: cites(out.v, 'unreadable_inputs') }).toEqual({ status: 1, code: true });
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'unreadable_inputs'), probes: probeLog(r.env).length, bare: r.bare }).toEqual({ status: 2, code: true, probes: 0, bare: false });
    }
  });

  asNonRoot('S4【反例】用扫描时就不可读的标尺产出的基线跑 bench 与 bisect：baseline_unreadable_inputs，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const base = whileUnreadable(fx.at(RULER), () => saveBaseline(fx));
    expect((base.data.unreadable_inputs || []).map((u) => u.path)).toEqual([RULER]);
    const b = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_unreadable_inputs'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, probes: 0 });
    }
  });

  asNonRoot('S5【反例】同一份基线，权限恢复后不带收据封存：baseline_unreadable_inputs，退出 2，提示重新扫描', () => {
    const fx = buildFixture();
    const base = whileUnreadable(fx.at(RULER), () => saveBaseline(fx));
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: cites(v, 'baseline_unreadable_inputs'), rescans: /rescan/i.test(errorText(v)) }).toEqual({ status: 2, code: true, rescans: true });
  });

  asNonRoot('S6【反例】不带 --baseline、标尺不可读：bench 拒绝 unreadable_inputs，探针 0 次', () => {
    const fx = buildFixture();
    const r = whileUnreadable(fx.at(RULER), () => benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS }));
    expect({ status: r.status, code: cites(r, 'unreadable_inputs'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, probes: 0 });
  });

  test('S7【护栏】候选目录新增的标尺在工作树里不存在：不算读不了，A 臂标尺哈希里也没有它，探针照跑', () => {
    const added = 'skills/foo/evals/check-extra.sh';
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), [added]: CHECK_SH }, { spec: PASS, baseline: base.path, extra: ['--allow-eval-edits'] });
    expect({ status: r.status, unreadable: cites(r, 'unreadable_inputs'), inArmA: Object.prototype.hasOwnProperty.call(r.json.verified_receipt.arm_a.ruler_hashes, added), probes: probeLog(r.env).length > 0 }).toEqual({ status: 0, unreadable: false, inArmA: false, probes: true });
  });

  asNonRoot('S8【护栏】扫描时就不可读的标尺到封存时仍不可读：报既有的 unreadable_inputs（退出 1），不报 baseline_unreadable_inputs', () => {
    const fx = buildFixture();
    const base = whileUnreadable(fx.at(RULER), () => saveBaseline(fx));
    const v = whileUnreadable(fx.at(RULER), () => verifyWithoutReceipt(fx, base.path));
    expect({ status: v.status, now: cites(v, 'unreadable_inputs'), fromBaseline: cites(v, 'baseline_unreadable_inputs') }).toEqual({ status: 1, now: true, fromBaseline: false });
  });

  asNonRoot('S9【反例】入口引用到的范围外文档不可读：scan 把它记入 unreadable_inputs，不再当成没有这个引用', () => {
    const rel = 'docs/advanced.md';
    const fx = buildFixture({ entry: `${entryText()}\n\n${ADV_LINK_OUT}\n`, extraFiles: { [rel]: '# Advanced\n\nDetails.\n' } });
    const shape = (r) => ({ listed: (r.json.unreadable_inputs || []).map((u) => u.path), external: (r.json.external_entry_refs || []).map((e) => e.path) });
    expect(shape(whileUnreadable(fx.at(rel), () => runScan(fx)))).toEqual({ listed: [rel], external: [] });
    expect(shape(runScan(fx))).toEqual({ listed: [], external: [rel] });
  });

  asNonRoot('S10【反例】Skill 根下有读不了的目录：标尺发现看不进去，bench 与 bisect 报 unreadable_inputs，探针 0 次', () => {
    const fx = buildFixture();
    const cand = goodCut(fx.entry);
    const out = whileUnreadable(fx.at('skills/foo/scripts'), () => ({
      b: benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS }),
      s: bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), k: 1 }),
    }));
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'unreadable_inputs'), probes: probeLog(r.env).length, bare: r.bare }).toEqual({ status: 2, code: true, probes: 0, bare: false });
    }
    expect(reasonOf(out.b)).toContain('skills/foo/scripts');
  });
});

group('v6.6 U5 排除策略', () => {
  // 探针读工作区 tests/ 下的用例：目录不存在就算通过，有用例失败才失败。
  // --overlay-exclude tests 之后探针的工作区里没有用例可读，两臂都通过
  const runCases = ['node -e', JSON.stringify("const fs = require('node:fs'); const path = require('node:path'); const { spawnSync } = require('node:child_process'); const dir = 'tests'; if (!fs.existsSync(dir)) process.exit(0); let failed = 0; for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.test.cjs'))) { if (spawnSync(process.execPath, [path.join(dir, f)]).status !== 0) failed += 1; } process.exit(failed > 0 ? 1 : 0);")].join(' ');
  const CASE = 'tests/guard.test.cjs';
  const CASE_BODY = `const fs = require('node:fs'); process.exit(fs.readFileSync('skills/foo/SKILL.md', 'utf8').includes(${JSON.stringify(GUARD)}) ? 0 : 1);\n`;
  const EXCLUDE = 'overlay_exclude_hits_ruler';
  // 整条原因码对上才算
  const cites = (r, code) => (r.json ? [].concat(r.json.errors || [], r.json.error || []) : []).some((e) => String(e).startsWith(`${code}:`));
  const rejected = (r) => ({ status: r.status, code: cites(r, EXCLUDE), probes: probeLog(r.env).length, bare: r.bare });
  const recorded = (r) => (r.json && r.json.verified_receipt && r.json.verified_receipt.overlay_exclude) || null;

  test('S1【反例】候选删掉守卫句，探针读工作区 tests/ 下的用例，带 --overlay-exclude tests：bench 退出 2，overlay_exclude_hits_ruler，探针 0 次', () => {
    const fx = buildFixture({ extraFiles: { [CASE]: CASE_BODY } });
    const files = { [ENTRY_REL]: breakCore(fx.entry) };
    // 不排除时这条探针分得出两臂：候选臂读到了失败的用例
    const honest = benchPatch(fx, files, { cmds: ['--cmd', runCases] });
    expect({ status: honest.status, verdict: honest.json && honest.json.verdict, candidatePass: honest.json && honest.json.matrix[0].arm_b_candidate.pass_count }).toEqual({ status: 1, verdict: 'regressed', candidatePass: 0 });
    const r = benchPatch(fx, files, { cmds: ['--cmd', runCases], extra: ['--overlay-exclude', 'tests'] });
    expect(rejected(r)).toEqual({ status: 2, code: true, probes: 0, bare: false });
    expect(reasonOf(r)).toContain('tests/');
  });

  test('S2【反例】bisect 带命中的排除：同样拒绝，探针 0 次', () => {
    const fx = buildFixture({ extraFiles: { [CASE]: CASE_BODY } });
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), cmds: ['--cmd', runCases], extra: ['--overlay-exclude', 'tests'] });
    expect(rejected(r)).toEqual({ status: 2, code: true, probes: 0, bare: false });
  });

  test('S3【反例】排除一个不含标尺的目录：探针照跑，收据 overlay_exclude 记录该路径；应用后封存通过，degraded 含 overlay_excluded', () => {
    const notes = 'skills/foo/notes';
    const fx = buildFixture({ extraFiles: { [`${notes}/sample.txt`]: 'notes\n' } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: { need: [GUARD] }, baseline: base.path, extra: ['--overlay-exclude', notes] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, recorded: recorded(r), probes: probeLog(r.env).length > 0 }).toEqual({ status: 0, verdict: 'verified_equivalent', recorded: [notes], probes: true });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, degraded: v.json.degraded, mentions: warningText(v).includes(notes) }).toEqual({ status: 0, degraded: ['overlay_excluded'], mentions: true });
  });

  test('S4【护栏】--keep-outputs-dir 指向仓库内：收据 overlay_exclude 为 []，封存不产生 overlay_excluded', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: { need: [GUARD] }, baseline: base.path, extra: ['--keep-outputs-dir', fx.at('harden-outputs')] });
    expect({ status: r.status, recorded: recorded(r) }).toEqual({ status: 0, recorded: [] });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, degraded: v.json.degraded, flagged: warningText(v).includes('overlay_excluded') }).toEqual({ status: 0, degraded: [], flagged: false });
  });

  test('S5【护栏】不带 --overlay-exclude：bench 与 bisect 的收据 overlay_exclude 都是 []', () => {
    const fx = buildFixture();
    const b = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: { need: [GUARD] } });
    const s = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: [GUARD] }, k: 1 });
    expect({ bench: recorded(b), bisect: recorded(s) }).toEqual({ bench: [], bisect: [] });
  });
});

group('v6.6 U6 封存复算以逐次记录为准', () => {
  const INCONSISTENT = 'receipt_inconsistent';
  // 整条原因码对上才算
  const cites = (r, code) => (r.json ? [].concat(r.json.errors || [], r.json.error || []) : []).some((e) => String(e).startsWith(`${code}:`));
  // 改写的是收据的副本，原收据文件不动
  const editDoc = (doc, mutate) => {
    const copy = JSON.parse(JSON.stringify(doc));
    mutate(copy);
    const file = nextArtifact('receipt-edited.json');
    writeJson(file, copy);
    return file;
  };
  // 第二条探针读候选文件里还在不在的输出标记：原版有，去掉该段的候选每次都失败
  const needsMark = `grep -q "${MARK_FORMAT}" "$HARDEN_TARGET_FILE"`;
  const twoProbes = ['--cmd', STUB_CMD, '--cmd', needsMark];
  const PASS = { need: [GUARD] };
  // 候选去掉输出标记所在的段。k=2 时第一条探针两臂都是 2/2，第二条探针候选臂 0/2
  const failingReceipt = () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: breakFormat(goodCut(fx.entry)) };
    const r = benchPatch(fx, files, { spec: PASS, k: 2, baseline: base.path, cmds: twoProbes });
    applyFiles(fx, files);
    return { fx, base, r };
  };
  const refused = (r) => ({ status: r.status, code: cites(r, INCONSISTENT), passed: r.json && r.json.passed });

  test('S1【反例】两条探针 --k 2，候选第二条全败；只把候选臂的通过次数改成 2、结论改成通过：receipt_inconsistent', () => {
    const { fx, base, r } = failingReceipt();
    expect({ status: r.status, verdict: r.json && r.json.verdict, candidatePassCounts: r.json.matrix.map((m) => m.arm_b_candidate.pass_count) }).toEqual({ status: 1, verdict: 'regressed', candidatePassCounts: [2, 0] });
    const counted = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'verified_equivalent';
      doc.matrix[1].arm_b_candidate.pass_count = 2;
    }));
    expect(refused(counted)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S2【反例】删掉失败探针那一行（cmds 两条、matrix 一行）并改结论：receipt_inconsistent', () => {
    const { fx, base, r } = failingReceipt();
    const dropped = verify(fx, base.path, editDoc(r.json, (doc) => { doc.verdict = 'verified_equivalent'; doc.matrix.pop(); }));
    expect(refused(dropped)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S3【反例】封存本来通过的收据，把某一行的标签改成另一条探针的标签：receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', `mark::${needsMark}`] });
    applyFiles(fx, files);
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
    const relabeled = verify(fx, base.path, editDoc(r.json, (doc) => { doc.matrix[0].label = 'mark'; }));
    expect(refused(relabeled)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S4【对照】未改动的通过收据封存通过，degraded 为空；未改动的 regressed 收据仍按 bench_receipt_not_equivalent 拒绝，不报 receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const ok = benchPatch(fx, files, { spec: PASS, k: 2, baseline: base.path, cmds: twoProbes });
    applyFiles(fx, files);
    const sealed = verify(fx, base.path, saveReceipt(ok));
    expect({ status: sealed.status, degraded: sealed.json && sealed.json.degraded }).toEqual({ status: 0, degraded: [] });
    const bad = failingReceipt();
    const honest = verify(bad.fx, bad.base.path, saveReceipt(bad.r));
    expect({ status: honest.status, notEquivalent: hasCode(honest, 'bench_receipt_not_equivalent'), inconsistent: hasCode(honest, INCONSISTENT) }).toEqual({ status: 1, notEquivalent: true, inconsistent: false });
  });

  test('S5【护栏】只改通过标记（通过次数不动）的收据仍被拒；bisect 的终检写成未通过而状态写通过，同样不一致', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: badCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const flagged = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'verified_equivalent';
      for (const m of doc.matrix) m.arm_b_candidate.pass_k = true;
    }));
    expect(refused(flagged)).toEqual({ status: 1, code: true, passed: false });
    const flow = repairedFlow();
    const bisected = verify(flow.fx, flow.base.path, editDoc(flow.r.json, (doc) => { doc.final_suite[0].pass_k = false; doc.final_suite[0].pass_count = 0; }));
    expect(refused(bisected)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S6【反例】bisect 收据的终检记录：逐次运行失败而汇总写成通过、删掉一行、改标签，都报 receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    // 两条探针的修复流程：终检记录有两行，与收据里的命令清单对应
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: [MARK_FORMAT] }, k: 1, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', 'noop::node -e "process.exit(0)"'] });
    expect({ status: r.status, state: r.json && r.json.status, rows: r.json && r.json.final_suite.map((s) => s.label) }).toEqual({ status: 0, state: 'bisected_and_repaired', rows: ['probe-1', 'noop'] });
    const repaired = fs.existsSync(r.out) ? fs.readFileSync(r.out, 'utf8') : '';
    write(fx.skill, repaired);
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
    const tampered = (mutate) => verify(fx, base.path, editDoc(r.json, mutate));
    const runFailed = tampered((doc) => { doc.final_suite[0].runs[0].passed = false; doc.final_suite[0].runs[0].exit_code = 1; });
    const rowDropped = tampered((doc) => { doc.final_suite.pop(); });
    const relabeled = tampered((doc) => { doc.final_suite[1].label = 'probe-1'; });
    for (const out of [runFailed, rowDropped, relabeled]) expect(refused(out)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S7【反例】候选改写判据让自己通过：删掉收据里第三臂的逐次记录、把自报结论写成通过，封存仍拒绝；未改动的收据按 baseline_ruler_failed 拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    expect({ status: r.status, verdict: r.json && r.json.verdict, third: r.json.matrix.map((m) => m.against_baseline_rulers && m.against_baseline_rulers.verdict) }).toEqual({ status: 1, verdict: 'baseline_ruler_failed', third: ['regressed'] });
    applyFiles(fx, weakenFiles(fx));
    const flags = ['--allow-modified-ruler'];
    const honest = verify(fx, base.path, saveReceipt(r), flags);
    expect({ status: honest.status, code: hasCode(honest, 'baseline_ruler_failed') }).toEqual({ status: 1, code: true });
    const erased = verify(fx, base.path, editDoc(r.json, (doc) => {
      for (const m of doc.matrix) { delete m.arm_c_baseline_rulers; delete m.against_baseline_rulers; }
      doc.verdict = 'passed_with_modified_ruler';
      doc.verified_receipt.baseline_ruler_check.confirmed = false;
      for (const row of doc.verified_receipt.baseline_ruler_check.results) row.verdict = 'verified_equivalent';
    }), flags);
    expect({ status: erased.status, passed: erased.json && erased.json.passed, named: hasCode(erased, 'baseline_ruler_check_missing') }).toEqual({ status: 1, passed: false, named: true });
    // 记录还在、只改自报结论：结论复算对不上，同样拒绝
    const selfReported = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'passed_with_modified_ruler';
      doc.verified_receipt.baseline_ruler_check.confirmed = false;
      for (const row of doc.verified_receipt.baseline_ruler_check.results) row.verdict = 'verified_equivalent';
    }), flags);
    expect(refused(selfReported)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S8【反例】效率汇总也是逐次记录的派生：改写候选臂 avg_input_tokens 的收据报 receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const real = r.json.matrix[0].arm_b_candidate.avg_input_tokens;
    expect(typeof real).toBe('number');
    const tampered = verify(fx, base.path, editDoc(r.json, (doc) => { doc.matrix[0].arm_b_candidate.avg_input_tokens = real + 1; }));
    expect(refused(tampered)).toEqual({ status: 1, code: true, passed: false });
  });
});

group('v6.6 U7 同版对照的识别对齐', () => {
  const PASS = { need: [GUARD] };
  // 封存认不认这份收据：状态、降级与「同版对照」告警
  const sealed = (r) => ({ status: r.status, passed: r.json && r.json.passed, degraded: r.json && r.json.degraded, controlWarning: /aa_control_receipt/.test(warningText(r)) });
  // 候选目录原样带着入口，只多删一份入口不引用的旧文档
  const deleteOnly = (fx) => ({ [ENTRY_REL]: fx.entry, '.harden-deleted.json': deleteList(['skills/foo/old.md']) });
  // 真同版对照：候选目录只带原样的入口文件，带基线量噪声
  const controlRun = () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: fx.entry }, { spec: PASS, baseline: base.path });
    return { fx, base, r };
  };

  test('S1【反例】候选目录原样带入口文件，另加一条删除：bench 为 verified_equivalent；应用后封存通过，无 aa_control_receipt 告警', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/old.md': '# Old\n\nStale notes.\n' } });
    const base = saveBaseline(fx);
    const files = deleteOnly(fx);
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict, aaControl: r.json && r.json.aa_control, deleted: r.json && r.json.verified_receipt.deleted }).toEqual({ status: 0, verdict: 'verified_equivalent', aaControl: false, deleted: ['skills/foo/old.md'] });
    applyFiles(fx, files);
    expect(fs.existsSync(fx.at('skills/foo/old.md'))).toBe(false);
    expect(sealed(verify(fx, base.path, saveReceipt(r)))).toEqual({ status: 0, passed: true, degraded: [], controlWarning: false });
  });

  test('S2【护栏】候选目录只带原样的入口文件（真 A/A），带基线：bench 为 aa_control，封存通过并带 aa_control_receipt 告警', () => {
    const { fx, base, r } = controlRun();
    expect({ status: r.status, verdict: r.json && r.json.verdict, deleted: r.json && r.json.verified_receipt.deleted }).toEqual({ status: 0, verdict: 'aa_control', deleted: [] });
    expect(sealed(verify(fx, base.path, saveReceipt(r)))).toEqual({ status: 0, passed: true, degraded: [], controlWarning: true });
  });

  test('S3【护栏】交付文件等于 A 臂、无删除、却标 verified_equivalent 的伪对照：改结论并去掉 aa_control 仍被拒；连 deleted 字段一起删掉也被拒', () => {
    const { fx, base, r } = controlRun();
    // 改写的是收据的副本，原收据文件不动
    const forged = (extra) => {
      const copy = JSON.parse(JSON.stringify(r.json));
      copy.verdict = 'verified_equivalent';
      delete copy.verified_receipt.aa_control;
      extra(copy.verified_receipt);
      const file = nextArtifact('receipt-forged.json');
      writeJson(file, copy);
      return verify(fx, base.path, file);
    };
    for (const out of [forged(() => {}), forged((receipt) => { delete receipt.deleted; })]) {
      expect({ ...sealed(out), notEquivalent: hasCode(out, 'bench_receipt_not_equivalent') }).toEqual({ status: 1, passed: false, degraded: [], controlWarning: true, notEquivalent: true });
    }
  });
});

group('v6.6 U10 重复探针标签拒绝', () => {
  const PASS = { need: [GUARD] };
  const NOOP = 'node -e "process.exit(0)"';
  const refused = (r) => ({ status: r.status, error: r.json && r.json.error, probes: probeLog(r.env).length });
  const sameLabel = ['--cmd', `same::${STUB_CMD}`, '--cmd', `same::${NOOP}`];

  test('S1【反例】两条命令都标 same::，带 --keep-outputs-dir：开跑即拒绝，探针 0 次，不产生输出目录；基线文件不存在时也先报标签重复', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const keep = fx.at('harden-outputs');
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path, cmds: sameLabel, extra: ['--keep-outputs-dir', keep] });
    expect(refused(r)).toEqual({ status: 2, error: 'invalid_arguments: duplicate probe label "same"', probes: 0 });
    expect(fs.existsSync(keep)).toBe(false);
    // 标签核对排在任何基线读取之前：基线读不了时，报的仍然是标签重复
    const noBaseline = benchPatch(fx, files, { spec: PASS, cmds: sameLabel, extra: ['--keep-outputs-dir', keep, '--baseline', fx.at('no-such-baseline.json')] });
    expect(refused(noBaseline)).toEqual({ status: 2, error: 'invalid_arguments: duplicate probe label "same"', probes: 0 });
  });

  test('S2【反例】一条标 probe-2::，另一条无标签排在第二位：显式标签与默认标签相撞，同样拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: base.path, cmds: ['--cmd', `probe-2::${NOOP}`, '--cmd', STUB_CMD] });
    expect(refused(r)).toEqual({ status: 2, error: 'invalid_arguments: duplicate probe label "probe-2"', probes: 0 });
  });

  test('S3【护栏】两条无标签命令的标签是 probe-1 与 probe-2，照常运行；保留的输出目录命名不变', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    // 两条都走桩探针：只有它会记下每次运行的输出目录名
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', STUB_CMD], extra: ['--keep-outputs-dir', fx.at('harden-outputs')] });
    expect({ status: r.status, labels: r.json && r.json.matrix.map((m) => m.label), runDirs: probeLog(r.env).map((l) => l.run_dir) })
      .toEqual({ status: 0, labels: ['probe-1', 'probe-2'], runDirs: ['probe-1-armA-run1', 'probe-1-armB-run1', 'probe-2-armA-run1', 'probe-2-armB-run1'] });
  });

  test('S4【护栏】bisect 遇到重复标签同样拒绝，探针 0 次', () => {
    const fx = buildFixture();
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: [MARK_FORMAT] }, k: 1, cmds: sameLabel });
    expect({ status: r.status, state: r.json && r.json.status, error: r.json && r.json.error, probes: probeLog(r.env).length })
      .toEqual({ status: 2, state: 'rejected', error: 'invalid_arguments: duplicate probe label "same"', probes: 0 });
  });
});

group('v6.6 U2 范围外的入口引用进入信任边界', () => {
  const PASS = { need: [GUARD] };
  const GUIDE = 'docs/guide.md';
  const DIRECTIVE = 'Read `docs/guide.md` before writing any output.';
  const GUIDE_BODY = '# Guide\n\nFORMAT: join=<,> pair=<;>\n';
  const GUIDE_CUT = '# Guide\n\nFORMAT: join=<,>\n';
  // 整条原因码对上才算
  const cites = (r, code) => (r.json ? [].concat(r.json.errors || [], r.json.error || []) : []).some((e) => String(e).startsWith(`${code}:`));
  const sealed = (r) => ({ status: r.status, degraded: r.json && r.json.degraded });
  // 入口末尾带一条指向范围外文档的必读指令；goodCut 只换填充段，指令留在候选里
  const withGuide = (extraFiles = {}) => buildFixture({ entry: `${entryText()}\n\n${DIRECTIVE}\n`, extraFiles: { [GUIDE]: GUIDE_BODY, ...extraFiles } });
  // 压缩后的入口去掉必读指令
  const cutWithoutGuide = () => goodCut(entryText());
  // 暂时改成不可读：用例结束前恢复原权限
  const whileUnreadable = (file, body) => {
    const mode = fs.statSync(file).mode & 0o777;
    fs.chmodSync(file, 0o000);
    try { return body(); } finally { fs.chmodSync(file, mode); }
  };

  test('S1【反例】候选压缩入口并经删除清单删掉入口仍要求必读的范围外文档，带 --ratchet 封存：退出 1，dangling_must_read 报来源与目标', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain(GUIDE);
    const files = { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([GUIDE]) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict, deleted: r.json && r.json.verified_receipt.deleted }).toEqual({ status: 0, verdict: 'verified_equivalent', deleted: [GUIDE] });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    expect({ status: v.status, text: errorText(v) }).toEqual({ status: 1, text: `dangling_must_read: ${ENTRY_REL} -> ${GUIDE} (backtick) was a file in the baseline but no longer resolves` });
  });

  test('S2【反例】扫描后只删该文档、入口不变、不带收据：退出 1，dangling_must_read', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    fs.rmSync(fx.at(GUIDE));
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: cites(v, 'dangling_must_read') }).toEqual({ status: 1, code: true });
  });

  test('S3【反例】该文档内容被改、入口仍引用、收据未覆盖：receipt_uncovered_changes 点名该文档', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    write(fx.at(GUIDE), GUIDE_CUT);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, text: errorText(v) }).toEqual({ status: 1, text: `receipt_uncovered_changes: [${GUIDE}] modified outside bench receipt` });
  });

  test('S4【反例】扫描后改掉入口仍引用的范围外文档，带 --baseline 跑 bench 与 bisect：baseline_identity_mismatch，退出 2，探针 0 次', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    write(fx.at(GUIDE), GUIDE_CUT);
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced)`), probes: probeLog(r.env).length, bare: r.bare })
        .toEqual({ status: 2, code: true, names: true, probes: 0, bare: false });
    }
  });

  test('S5【对照】候选去掉引用并删除该文档（删除在收据里），或经 --cand-dir 交付改后的文档：两种都封存通过，degraded 为空', () => {
    const drop = withGuide();
    const dropBase = saveBaseline(drop);
    const dropFiles = { [ENTRY_REL]: cutWithoutGuide(), '.harden-deleted.json': deleteList([GUIDE]) };
    const dropRun = benchPatch(drop, dropFiles, { spec: PASS, baseline: dropBase.path });
    applyFiles(drop, dropFiles);
    expect({ bench: dropRun.status, ...sealed(verify(drop, dropBase.path, saveReceipt(dropRun))) }).toEqual({ bench: 0, status: 0, degraded: [] });

    const trim = withGuide();
    const trimBase = saveBaseline(trim);
    const trimFiles = { [ENTRY_REL]: goodCut(trim.entry), [GUIDE]: GUIDE_CUT };
    const trimRun = benchPatch(trim, trimFiles, { spec: PASS, baseline: trimBase.path });
    applyFiles(trim, trimFiles);
    expect({ bench: trimRun.status, ...sealed(verify(trim, trimBase.path, saveReceipt(trimRun))) }).toEqual({ bench: 0, status: 0, degraded: [] });
  });

  test('S6【护栏】候选去掉引用、收据只覆盖入口；之后该文档被改或被删：不报新的错误，也不进 degraded', () => {
    for (const afterwards of ['edited', 'deleted']) {
      const fx = withGuide();
      const base = saveBaseline(fx);
      const files = { [ENTRY_REL]: cutWithoutGuide() };
      const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
      applyFiles(fx, files);
      if (afterwards === 'edited') write(fx.at(GUIDE), GUIDE_CUT);
      else fs.rmSync(fx.at(GUIDE));
      const v = verify(fx, base.path, saveReceipt(r));
      expect({ afterwards, ...sealed(v), errors: errorText(v) }).toEqual({ afterwards, status: 0, degraded: [], errors: '' });
    }
  });

  test('S7【反例】单文件模式的候选新引用一份既有的范围外文档，该文档不在收据里：封存通过，degraded 含 external_ref_unbound，告警列出路径并提示用 --cand-dir 交付', () => {
    const fx = buildFixture({ extraFiles: { 'docs/advanced.md': ADV_OUT } });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry).replace(OUTPUT_LINK, ADV_LINK_OUT);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(sealed(v)).toEqual({ status: 0, degraded: ['external_ref_unbound'] });
    expect(warningText(v)).toMatch(/external_ref_unbound: [^\n]*docs\/advanced\.md[^\n]*--cand-dir/);
  });

  test('S8【护栏】范围外文件经 --cand-dir 交付的压缩流程：封存通过，degraded 为空', () => {
    const fx = buildFixture({ extraFiles: { 'docs/advanced.md': ADV_OUT } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry).replace(OUTPUT_LINK, ADV_LINK_OUT), 'docs/advanced.md': ADV_OUT };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ bench: r.status, ...sealed(v), errors: errorText(v) }).toEqual({ bench: 0, status: 0, degraded: [], errors: '' });
  });

  test('S9【补充】扫描后删掉入口仍引用的范围外文档，带 --baseline 跑 bench 与 bisect：同样 baseline_identity_mismatch，退出 2，探针 0 次', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    fs.rmSync(fx.at(GUIDE));
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced`), probes: probeLog(r.env).length })
        .toEqual({ status: 2, code: true, names: true, probes: 0 });
    }
  });

  asNonRoot('S10【补充】扫描后入口仍引用的范围外文档改为不可读，带 --baseline 跑 bench 与 bisect：unreadable_inputs，退出 2，探针 0 次', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const out = whileUnreadable(fx.at(GUIDE), () => ({
      b: benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path }),
      s: bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path }),
    }));
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'unreadable_inputs'), names: reasonOf(r).includes(GUIDE), probes: probeLog(r.env).length, bare: r.bare })
        .toEqual({ status: 2, code: true, names: true, probes: 0, bare: false });
    }
  });

  test('S11【反例】链接形式的必读引用，断链清单被别的断链挤满：扫描后删掉该文档，带 --baseline 跑 bench 与 bisect：同样 baseline_identity_mismatch，退出 2，探针 0 次', () => {
    // 排在前面的无关断链把断链清单挤满：该文档的断链进不了清单，链接形式也不进 dangling_directives
    const noise = Array.from({ length: 25 }, (_, i) => `[n${i}](../../missing/n${i}.md)`).join(' ');
    const fx = buildFixture({ entry: `${entryText()}\n\n${noise}\n\nRead the [guide](../../docs/guide.md) before writing any output.\n`, extraFiles: { [GUIDE]: GUIDE_BODY } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain(GUIDE);
    const cand = goodCut(fx.entry);
    fs.rmSync(fx.at(GUIDE));
    // 场景前提：重扫的断链清单已截断，里面没有这一条
    const rescan = runScan(fx).json;
    expect({ total: rescan.summary.broken_links, listed: rescan.broken_links.length, names: rescan.broken_links.some((b) => b.resolved === GUIDE), dangling: rescan.dangling_directives.some((d) => (d.tried || []).includes(GUIDE)) })
      .toEqual({ total: 26, listed: 20, names: false, dangling: false });
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced`), probes: probeLog(r.env).length })
        .toEqual({ status: 2, code: true, names: true, probes: 0 });
    }
  });

  test('S12【反例】工作树里的入口已经是去掉引用的候选（--orig 仍是原版）：扫描后该文档被改或被删，带 --baseline 跑单文件 bench 与 bisect：同样 baseline_identity_mismatch，退出 2，探针 0 次', () => {
    for (const afterwards of ['edited', 'deleted']) {
      const fx = withGuide();
      const base = saveBaseline(fx);
      const cand = cutWithoutGuide();
      write(fx.skill, cand);
      if (afterwards === 'edited') write(fx.at(GUIDE), GUIDE_CUT);
      else fs.rmSync(fx.at(GUIDE));
      const out = { b: benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path }), s: bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path }) };
      for (const r of [out.b, out.s]) {
        expect({ afterwards, status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced`), probes: probeLog(r.env).length })
          .toEqual({ afterwards, status: 2, code: true, names: true, probes: 0 });
      }
    }
  });

  test('S13【护栏】同一流程、该文档没被碰过：bench 照常进行，不为这个流程误拒', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = cutWithoutGuide();
    write(fx.skill, cand);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    // k=1：两臂各跑一次
    expect({ status: r.status, verdict: r.json && r.json.verdict, probes: probeLog(r.env).length }).toEqual({ status: 0, verdict: 'verified_equivalent', probes: 2 });
  });

  // 单文件模式、任意目标文件：--orig 与 --cand 写成临时文件，其余参数同 benchSingle 与 bisectRun
  const targetFiles = ({ orig, cand }) => {
    const origPath = nextArtifact('orig.target');
    const candPath = nextArtifact('cand.target');
    write(origPath, orig);
    write(candPath, cand);
    return { origPath, candPath };
  };
  const benchTarget = (fx, rel, { orig, cand, spec = {}, extra = [], baseline = '' }) => {
    const env = probeEnv(spec);
    const { origPath, candPath } = targetFiles({ orig, cand });
    const r = cli(['bench', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', rel, '--cmd', STUB_CMD, '--k', '1', ...(baseline ? ['--baseline', baseline] : []), ...extra, '--json'], { env });
    return { ...r, env };
  };
  const bisectTarget = (fx, rel, { orig, cand, spec = {}, extra = [], baseline = '' }) => {
    const env = probeEnv(spec);
    const { origPath, candPath } = targetFiles({ orig, cand });
    const out = nextArtifact('repaired.target');
    const r = cli(['bisect', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', rel, '--cmd', STUB_CMD, '--out', out, '--k', '1', ...(baseline ? ['--baseline', baseline] : []), ...extra, '--json'], { env });
    return { ...r, env, out };
  };
  // 目标文件本身是标尺（夹具里的判据脚本）：探针在各自的工作区里跑它
  const RULER = 'skills/foo/evals/check.sh';
  const RUN_RULER = { ruler: RULER };
  // 扫描之后被换掉的「原版」判据：与基线记录的那一版只差一行注释
  const ORIG_EDITED = `${CHECK_SH}# edited after the scan\n`;

  test('S14【反例】目标文件本身是标尺，带 --allow-eval-edits 与 --baseline，--orig 不是基线那一版：A 臂实际跑的判据不是扫描时的版本，bench 与 bisect 拒绝 baseline_identity_mismatch 并点名该标尺，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(base.data.ruler_hashes[RULER]).toBe(sha(CHECK_SH));
    // 工作树没动，只是 --orig 换成了另一版
    const run = { orig: ORIG_EDITED, cand: WEAK_CHECK, spec: RUN_RULER, baseline: base.path, extra: ['--allow-eval-edits'] };
    const out = { b: benchTarget(fx, RULER, run), s: bisectTarget(fx, RULER, run) };
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${RULER} (ruler)`), probes: probeLog(r.env).length })
        .toEqual({ status: 2, code: true, names: true, probes: 0 });
    }
  });

  test('S15【护栏】同一流程、--orig 就是基线那一版：bench 与 bisect 照常进行，结论 passed_with_modified_ruler，收据里 A 臂的标尺哈希等于基线记录的；应用后带 --allow-modified-ruler 封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const run = { orig: CHECK_SH, cand: WEAK_CHECK, spec: RUN_RULER, baseline: base.path, extra: ['--allow-eval-edits'] };
    const b = benchTarget(fx, RULER, run);
    const s = bisectTarget(fx, RULER, run);
    for (const r of [b, s]) {
      const armA = r.json && r.json.verified_receipt && r.json.verified_receipt.arm_a;
      expect({ status: r.status, state: r.json && (r.json.verdict || r.json.status), ruler: armA && armA.ruler_hashes[RULER], bound: Boolean(armA && armA.baseline_digest) })
        .toEqual({ status: 0, state: 'passed_with_modified_ruler', ruler: sha(CHECK_SH), bound: true });
    }
    write(fx.check, WEAK_CHECK);
    const v = verify(fx, base.path, saveReceipt(b), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ status: 0, errors: '', degraded: ['modified_ruler'] });
  });

  test('S16【反例】工作树里的判据脚本已经是候选（--orig 仍是基线那一版）：A 臂读的是 --orig，带 --baseline 跑 bench 与 bisect 不该被当成工作树变了；照常进行，结论 passed_with_modified_ruler', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    write(fx.check, WEAK_CHECK);
    const run = { orig: CHECK_SH, cand: WEAK_CHECK, spec: RUN_RULER, baseline: base.path, extra: ['--allow-eval-edits'] };
    const out = { b: benchTarget(fx, RULER, run), s: bisectTarget(fx, RULER, run) };
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, state: r.json && (r.json.verdict || r.json.status) }).toEqual({ status: 0, state: 'passed_with_modified_ruler' });
    }
  });
});

group('v6.6 U4 仓库外的引用不读', () => {
  const PASS = { need: [GUARD] };
  const posix = (p) => p.split(path.sep).join('/');
  // 仓库外的文件放在夹具目录旁边，随套件的临时根目录一起清理。
  // 大小取一个输出里别的数字撞不上的值，逐个数字比对时不会误报
  const OUTSIDE = path.join(tmpRoot, 'outside');
  const SECRET_BYTES = 31337;
  let secretSeq = 0;
  const secretOutside = () => {
    const body = `# Secret\n\n${pad(SECRET_BYTES, 37)}\nTOKEN-END\n`.slice(0, SECRET_BYTES);
    const file = path.join(OUTSIDE, `secret-${++secretSeq}.txt`);
    write(file, body);
    return { file, bytes: Buffer.byteLength(body), sha256: sha(body) };
  };
  // 输出里的任何位置都不该出现仓库外文件的大小与哈希：数字逐个比，字符串按子串比
  const leaks = (doc, secret) => {
    const hits = [];
    const walk = (v) => {
      if (typeof v === 'number') { if (v === secret.bytes) hits.push(v); } else if (typeof v === 'string') { if (v.includes(secret.sha256)) hits.push('sha256'); } else if (Array.isArray(v)) { v.forEach(walk); } else if (v && typeof v === 'object') { Object.values(v).forEach(walk); }
    };
    walk(doc);
    return hits;
  };
  const outsideShape = (rel) => ({ path: rel, outside_repo: true, bytes: null, est_tokens: 0, sha256: null, norm_sha256: null });
  // 整条原因码对上才算：baseline_unreadable_inputs 里也带着 unreadable_inputs 这段字样，不能按子串找
  const cites = (r, code) => (r.json ? [].concat(r.json.errors || [], r.json.error || []) : []).some((e) => String(e).startsWith(`${code}:`));

  test('S1【反例】入口含指向仓库外文件的相对链接：scan 把它记为 outside_repo，bytes 与 sha256 为 null，带告警；输出的任何位置不含该文件的大小与哈希', () => {
    const secret = secretOutside();
    const fx = buildFixture();
    const rel = posix(path.relative(path.dirname(fx.skill), secret.file));
    // 登记与告警用的是相对仓库根的路径，与链接原文不同
    const resolved = posix(path.relative(fx.repo, secret.file));
    expect(path.resolve(path.dirname(fx.skill), rel).startsWith(`${fx.repo}${path.sep}`)).toBe(false);
    write(fx.skill, `${entryText()}\n\nSee [secret](${rel}) for details.\n`);
    const r = runScan(fx);
    expect(leaks(r.json, secret)).toEqual([]);
    expect((r.json.external_entry_refs || []).find((x) => x.path === resolved)).toEqual(outsideShape(resolved));
    // 存在性探测不变：文件在，就不是断链
    expect({ broken: r.json.summary.broken_links, warning: warningText(r).includes(`external_ref_outside_repo: ${resolved}`) }).toEqual({ broken: 0, warning: true });
  });

  test('S2【反例】仓库内的符号链接指向仓库外的文件：同上', () => {
    const secret = secretOutside();
    const fx = buildFixture({ entry: `${entryText()}\n\nSee [secret](../../docs/outside.md) for details.\n` });
    fs.mkdirSync(fx.at('docs'), { recursive: true });
    fs.symlinkSync(secret.file, fx.at('docs/outside.md'));
    const r = runScan(fx);
    expect(leaks(r.json, secret)).toEqual([]);
    expect((r.json.external_entry_refs || []).find((x) => x.path === 'docs/outside.md')).toEqual(outsideShape('docs/outside.md'));
    expect({ broken: r.json.summary.broken_links, warning: warningText(r).includes('external_ref_outside_repo: docs/outside.md') }).toEqual({ broken: 0, warning: true });
  });

  test('S3【护栏】带仓库内范围外引用的树做正常压缩并封存：通过；仓库内的引用照旧记大小与哈希，不发仓库外告警', () => {
    const body = '# Guide\n\nFORMAT: join=<,>\n';
    const fx = buildFixture({ entry: `${entryText()}\n\nRead \`docs/guide.md\` before writing any output.\n`, extraFiles: { 'docs/guide.md': body } });
    const base = saveBaseline(fx);
    const guide = base.data.external_entry_refs.find((x) => x.path === 'docs/guide.md');
    expect({ bytes: guide.bytes, sha256: guide.sha256, outside: guide.outside_repo, warning: (base.data.warnings || []).join('\n').includes('external_ref_outside_repo') })
      .toEqual({ bytes: Buffer.byteLength(body), sha256: sha(body), outside: undefined, warning: false });
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ bench: r.status, status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ bench: 0, status: 0, errors: '', degraded: [] });
  });

  test('S4【护栏】越界的引用不存在时仍按断链处理：不登记范围外引用，也不发仓库外告警；带基线封存报 broken_link', () => {
    const fx = buildFixture();
    const raw = posix(path.relative(path.dirname(fx.skill), path.join(OUTSIDE, 'no-such-file.txt')));
    const resolved = posix(path.relative(fx.repo, path.join(OUTSIDE, 'no-such-file.txt')));
    write(fx.skill, `${entryText()}\n\nSee [missing](${raw}) for details.\n`);
    const base = saveBaseline(fx);
    expect({ broken: base.data.broken_links.map((b) => [b.from, b.target, b.resolved]), refs: (base.data.external_entry_refs || []).filter((x) => x.path === resolved), warning: (base.data.warnings || []).join('\n').includes('external_ref_outside_repo') })
      .toEqual({ broken: [[ENTRY_REL, raw, resolved]], refs: [], warning: false });
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: (v.json && v.json.errors || []).includes(`broken_link: ${ENTRY_REL} -> ${raw}`) }).toEqual({ status: 1, code: true });
  });

  test('S5【补充】候选新引用一份仓库外的文件（单文件模式）：封存通过，degraded 含 external_ref_unbound，告警点名它并说明收据绑定不了；跟随清单里它的 bytes 为 null', () => {
    const secret = secretOutside();
    const fx = buildFixture();
    const rel = posix(path.relative(path.dirname(fx.skill), secret.file));
    const resolved = posix(path.relative(fx.repo, secret.file));
    const cand = goodCut(fx.entry).replace(OUTPUT_LINK, `See [secret](${rel}) for details.`);
    const base = saveBaseline(fx);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ bench: r.status, status: v.status, degraded: v.json.degraded, followed: v.json.hot_external_followed, leaks: [...leaks(r.json, secret), ...leaks(v.json, secret)] })
      .toEqual({ bench: 0, status: 0, degraded: ['external_ref_unbound'], followed: [{ path: resolved, bytes: null }], leaks: [] });
    // 仓库外的文件没法经 --cand-dir 交付：告警点名它、说明收据绑定不了，不给交付不了的办法
    const text = warningText(v);
    expect({ names: text.includes(`[${resolved}]`), unbindable: /cannot be bound/.test(text), deliverAdvice: text.includes('--cand-dir') }).toEqual({ names: true, unbindable: true, deliverAdvice: false });
  });

  test('S6【反例】入口含指向普通文件下面路径的 Markdown 链接（路径中间是文件，ENOTDIR）：scan 照常出清单并点名它——列为断链、记入 unreadable_inputs；带这份基线的 bench 与不带收据的 verify 都拒绝，bench 探针 0 次', () => {
    const raw = '../../docs/guide.md/x';
    const resolved = 'docs/guide.md/x';
    const fx = buildFixture({ entry: `${entryText()}\n\nSee [guide](${raw}) for details.\n`, extraFiles: { 'docs/guide.md': '# Guide\n' } });
    const base = saveBaseline(fx);
    // 判定引用是否解析到仓库外要逐段看符号链接：路径中间是普通文件时 lstat 报 ENOTDIR，不能让整个 scan 以「意外失败」收场
    expect({ status: base.status, shape: base.data.status, broken: (base.data.broken_links || []).map((b) => [b.from, b.target, b.resolved]), unreadable: base.data.unreadable_inputs || [] })
      .toEqual({ status: 0, shape: undefined, broken: [[ENTRY_REL, raw, resolved]], unreadable: [{ path: resolved, error: 'ENOTDIR' }] });
    const b = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    const v = verifyWithoutReceipt(fx, base.path);
    // 拒绝原因里带上错误码：这种形态不是权限问题，只列路径、只说「修权限」会把人引偏
    expect({ bench: b.status, benchCode: cites(b, 'baseline_unreadable_inputs'), named: reasonOf(b).includes(`[${resolved} (ENOTDIR)]`), probes: probeLog(b.env).length, verify: v.status, verifyCode: cites(v, 'unreadable_inputs'), broken: cites(v, 'broken_link') })
      .toEqual({ bench: 2, benchCode: true, named: true, probes: 0, verify: 1, verifyCode: true, broken: true });
  });

  test('S7【反例】入口含指向解析不到的符号链接的 Markdown 链接：自环（ELOOP）记入 unreadable_inputs，带这份基线的 bench 拒绝并点名错误码，探针 0 次；目标不存在（ENOENT）只算断链，bench 照常可跑', () => {
    const build = (target) => {
      const fx = buildFixture({ entry: `${entryText()}\n\nSee [link](../../docs/link.md) for details.\n` });
      fs.mkdirSync(fx.at('docs'), { recursive: true });
      fs.symlinkSync(target, fx.at('docs/link.md'));
      return fx;
    };
    const shape = (fx) => {
      const base = saveBaseline(fx);
      const b = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
      return { status: base.status, broken: (base.data.broken_links || []).map((x) => x.resolved), unreadable: base.data.unreadable_inputs || [], bench: b.status, code: cites(b, 'baseline_unreadable_inputs'), named: reasonOf(b).includes('[docs/link.md (ELOOP)]'), probes: probeLog(b.env).length };
    };
    expect(shape(build('link.md'))).toEqual({ status: 0, broken: ['docs/link.md'], unreadable: [{ path: 'docs/link.md', error: 'ELOOP' }], bench: 2, code: true, named: true, probes: 0 });
    expect(shape(build('no-such-file.md'))).toEqual({ status: 0, broken: ['docs/link.md'], unreadable: [], bench: 0, code: false, named: false, probes: 2 });
  });
});

group('v6.6 U9 热棘轮跟随口径', () => {
  const PASS = { need: [GUARD] };
  const byteLen = (s) => Buffer.byteLength(s);
  // 复现 E7 用的那份正文：约 24 KB，bench 之后才写进工作树，收据从没量过它
  const BIG = 'lorem ipsum dolor sit amet\n'.repeat(900);
  const BIG_REL = 'docs/big.md';
  // 压缩后的入口，末尾多一条指回大文档的链接
  const movedOut = (fx) => `${goodCut(fx.entry)}\n\nSee [big](../../${BIG_REL}).\n`;
  // 封存：先 bench，再把候选写进工作树，最后把大文档补上
  const sealMovedOut = (fx, extra) => {
    const base = saveBaseline(fx);
    const cand = movedOut(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    applyFiles(fx, { [ENTRY_REL]: cand });
    write(fx.at(BIG_REL), BIG);
    const v = verify(fx, base.path, saveReceipt(r), extra);
    // 范围内的热 token 增量 = 当前减基线；跟随口径再加新跟随文件的字节与 token
    const inScopeTokens = v.json.active_hot_est_tokens - base.data.summary.active_hot_est_tokens;
    return { v, inScopeBytes: v.json.hot_byte_delta, inScopeTokens, followedBytes: v.json.hot_byte_delta + byteLen(BIG), followedTokens: inScopeTokens + ir.estimateTokens(BIG) };
  };
  const followed = (v) => ({ bytes: v.json.hot_followed_byte_delta, tokens: v.json.hot_followed_est_tokens_delta });

  test('S1【反例】候选把约 24 KB 的正文挪到 docs/big.md 再从入口链回，带 --ratchet 封存：退出 1，ratchet_hot_bloat 报跟随口径的增量与新跟随的文件数', () => {
    const out = sealMovedOut(buildFixture(), ['--ratchet']);
    expect({ status: out.v.status, errors: errorText(out.v) })
      .toEqual({ status: 1, errors: `ratchet_hot_bloat: +${out.followedTokens} est_tokens (+${out.followedBytes} B), 1 newly followed file(s) outside the scanned scope` });
    // 范围内其实是瘦了：只看范围内的增量会放行，这正是要修的漏洞
    expect(followed(out.v)).toEqual({ bytes: out.followedBytes, tokens: out.followedTokens });
    expect(out.inScopeBytes).toBeLessThan(0);
    expect(out.inScopeTokens).toBeLessThan(0);
    expect(out.followedTokens).toBeGreaterThan(0);
  });

  test('S2【对照】挪到比原文更小的范围外文件：棘轮通过', () => {
    const fx = buildFixture({ extraFiles: { 'docs/advanced.md': ADV_OUT } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry).replace(OUTPUT_LINK, ADV_LINK_OUT), 'docs/advanced.md': ADV_OUT };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    expect({ status: v.status, errors: errorText(v), degraded: v.json.degraded }).toEqual({ status: 0, errors: '', degraded: [] });
    expect(followed(v).tokens).toBeLessThan(0);
    expect(v.json.hot_external_followed).toEqual([{ path: 'docs/advanced.md', bytes: byteLen(ADV_OUT) }]);
  });

  test('S3【护栏】不带 --ratchet：S1 通过，跟随口径的增量为正，与 hot_external_followed 列出的文件对得上', () => {
    const out = sealMovedOut(buildFixture(), []);
    expect({ status: out.v.status, errors: errorText(out.v), followed: followed(out.v), listed: out.v.json.hot_external_followed })
      .toEqual({ status: 0, errors: '', followed: { bytes: out.followedBytes, tokens: out.followedTokens }, listed: [{ path: BIG_REL, bytes: byteLen(BIG) }] });
    expect(followed(out.v).tokens).toBeGreaterThan(0);
    // 大文档是 bench 之后才写入的，收据没绑定它：降级如实列出
    expect(out.v.json.degraded).toContain('external_ref_unbound');
  });

  test('S4【护栏】范围内的增长照旧拦：入口在范围内变长，带 --ratchet 报 ratchet_hot_bloat，增量与范围内的一致；总量棘轮与重复棘轮不变', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(base.data.summary.duplicate_wasted_bytes).toBe(0);
    // 入口变长，并重复一份 references/output.md 里已有的段落
    const dup = pad(4300, 29);
    const cand = `${fx.entry}\n\n${pad(2000, 41)}\n\n${dup}\n`;
    const tokens = ir.estimateTokens(cand) - ir.estimateTokens(fx.entry);
    const bytes = byteLen(cand) - byteLen(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    applyFiles(fx, { [ENTRY_REL]: cand });
    const hot = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    // 没有新跟随的文件时，文案与原来一字不差
    expect({ status: hot.status, errors: errorText(hot), followed: followed(hot) }).toEqual({ status: 1, errors: `ratchet_hot_bloat: +${tokens} est_tokens (+${bytes} B)\nratchet_duplicates: +${byteLen(dup.trim())} B`, followed: { bytes, tokens } });
    const total = verify(fx, base.path, saveReceipt(r), ['--ratchet', '--ratchet-on', 'total']);
    expect({ status: total.status, errors: errorText(total) }).toEqual({ status: 1, errors: `ratchet_total_bloat: +${bytes} B\nratchet_duplicates: +${byteLen(dup.trim())} B` });
  });

  // F-A：基线就已引用的范围外文档。入口用 Markdown 链接引用它，收据经 --cand-dir 覆盖它
  const PRE_BODY = '# Ref\n';
  const PRE_GROWN = `# Ref\n\n${BIG}\n`;
  const preRefEntry = () => `${entryText()}\n\nSee [ref](../../docs/ref.md).\n`;

  test('S5【反例】候选把约 24 KB 塞进基线就已引用的范围外文档（收据覆盖），带 --ratchet 封存：退出 1，ratchet_hot_bloat 报跟随口径的增量与预先引用文件变大；报告的热压缩率同步转负', () => {
    const fx = buildFixture({ entry: preRefEntry(), extraFiles: { 'docs/ref.md': PRE_BODY } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain('docs/ref.md');
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_GROWN }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_GROWN });
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    const inScopeTokens = v.json.active_hot_est_tokens - base.data.summary.active_hot_est_tokens;
    const growthBytes = byteLen(PRE_GROWN) - byteLen(PRE_BODY);
    const growthTokens = ir.estimateTokens(PRE_GROWN) - ir.estimateTokens(PRE_BODY);
    const followedTokens = inScopeTokens + growthTokens;
    const followedBytes = v.json.hot_byte_delta + growthBytes;
    expect({ status: v.status, errors: errorText(v) }).toEqual({
      status: 1,
      errors: `ratchet_hot_bloat: +${followedTokens} est_tokens (+${followedBytes} B), 1 pre-referenced file(s) outside the scope grew`,
    });
    // 范围内其实是瘦了：只看范围内的增量会放行，这正是要修的漏洞
    expect(followed(v)).toEqual({ bytes: followedBytes, tokens: followedTokens });
    expect(v.json.hot_byte_delta).toBeLessThan(0);
    expect(v.json.hot_external_followed).toEqual([]);
    expect(v.json.hot_external_pre_referenced_delta).toEqual([{ path: 'docs/ref.md', bytes_delta: growthBytes, est_tokens_delta: growthTokens }]);
    // 报告与棘轮同口径：热压缩率转负，只算范围内的那个还是正数
    expect(v.json.hot_compression_ratio_pct).toBeLessThan(0);
    expect(v.json.hot_compression_in_scope_only_pct).toBeGreaterThan(0);
    // 台账点名这份变大，去向与字节数齐
    const growth = v.json.tier_changes.find((t) => t.path === 'docs/ref.md' && t.kind === 'external_ref_size_changed');
    expect(growth).toMatchObject({ from_tier: 'external_entry_ref', to_tier: 'external_entry_ref', bytes_before: byteLen(PRE_BODY), bytes_after: byteLen(PRE_GROWN), still_referenced_by_entry: true });
  });

  test('S6【护栏】基线就已引用的文档变小（收据覆盖）：棘轮通过，预引用增量列为负，不触发「变大」后缀', () => {
    const fx = buildFixture({ entry: preRefEntry(), extraFiles: { 'docs/ref.md': PRE_GROWN } });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_BODY }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_BODY });
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(v.json.hot_external_followed).toEqual([]);
    expect(v.json.hot_external_pre_referenced_delta).toEqual([{
      path: 'docs/ref.md',
      bytes_delta: byteLen(PRE_BODY) - byteLen(PRE_GROWN),
      est_tokens_delta: ir.estimateTokens(PRE_BODY) - ir.estimateTokens(PRE_GROWN),
    }]);
    expect(followed(v).tokens).toBeLessThan(0);
  });

  test('S7【反例】基线就已引用的二进制范围外文件变大：est_tokens 恒 0，棘轮按字节增长拦下，后缀点名预先引用文件变大', () => {
    const fx = buildFixture({ entry: `${entryText()}\n\nSee [pack](../../docs/pack.bin).\n`, extraFiles: { 'docs/pack.bin': Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]) } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).find((r) => r.path === 'docs/pack.bin')).toMatchObject({ est_tokens: 0 });
    const grown = Buffer.from([0, ...Array(4103).fill(9)]);
    fs.writeFileSync(fx.at('docs/pack.bin'), grown);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', base.path, '--ratchet', '--json']);
    const delta = grown.length - 8;
    expect(v.status).toBe(1);
    expect(v.json.errors.some((e) => e === `ratchet_hot_bloat: +0 est_tokens (+${delta} B), 1 pre-referenced file(s) outside the scope grew`)).toBe(true);
    expect(v.json.hot_external_pre_referenced_delta).toEqual([{ path: 'docs/pack.bin', bytes_delta: delta, est_tokens_delta: 0 }]);
    expect(v.json.tier_changes.find((t) => t.path === 'docs/pack.bin' && t.kind === 'external_ref_size_changed')).toMatchObject({ bytes_before: 8, bytes_after: grown.length, still_referenced_by_entry: true });
  });

  test('S8【护栏】台账告警超过 10 条时截断留痕：仍列出前 10 条，另有一条 tier_changes_truncated 点名剩余条数', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: `${goodCut(fx.entry)}\n\n${Array.from({ length: 12 }, (_, i) => `See [d${i}](../../docs/d${i}.md).`).join('\n\n')}\n` };
    for (let i = 0; i < 12; i++) files[`docs/d${i}.md`] = `# D${i}\n\n${pad(100, 300 + i)}\n`;
    applyFiles(fx, files);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', base.path, '--ratchet', '--json']);
    expect({ status: v.status, changes: v.json.tier_changes.length }).toEqual({ status: 1, changes: 12 });
    expect((v.json.warnings || []).filter((w) => w.startsWith('hot_tier_change: ')).length).toBe(10);
    expect((v.json.warnings || []).some((w) => w === 'tier_changes_truncated: 2 more tier change(s) are recorded in tier_changes but not listed here')).toBe(true);
  });
});

group('v6.6 U11 通过阈值只管基线是否有效', () => {
  // 钉住入口文档改写后的那条建议：阈值放过的只是基线臂自己的抖动，候选臂通过次数少于基线仍然是回归
  const flakyCandidate = (fx, cand, base, extra) => benchSingle(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, k: 2, passThreshold: 1, baseline: base, extra });
  const passCounts = (r) => r.json.matrix.map((m) => [m.arm_a_baseline.pass_count, m.arm_b_candidate.pass_count]);
  // 封存认不认这份收据：状态、是否按结论不等价拒绝、降级清单
  const sealed = (fx, base, r, extra) => {
    const v = verify(fx, base, saveReceipt(r), extra);
    return { status: v.status, notEquivalent: hasCode(v, 'bench_receipt_not_equivalent'), degraded: v.json && v.json.degraded };
  };
  const run = () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    // 带 --baseline 的 bench 要求工作树里还是原版：两次都先跑完，再应用候选去封存
    const plain = flakyCandidate(fx, cand, base.path, []);
    const allowed = flakyCandidate(fx, cand, base.path, ['--allow-pass-regression']);
    write(fx.skill, cand);
    return { fx, base: base.path, plain, allowed };
  };

  test('S1【护栏】基线 2/2、候选 1/2，--k 2 --pass-threshold 1：不带 --allow-pass-regression 仍是 regressed，退出 1，这份收据封存不了', () => {
    const { fx, base, plain } = run();
    expect({ status: plain.status, verdict: plain.json && plain.json.verdict, passCounts: passCounts(plain) }).toEqual({ status: 1, verdict: 'regressed', passCounts: [[2, 1]] });
    expect(sealed(fx, base, plain, [])).toEqual({ status: 1, notEquivalent: true, degraded: [] });
  });

  test('S2【护栏】同样的两次运行带 --allow-pass-regression：bench 通过；封存也要带这个开关，通过并把它记入 degraded', () => {
    const { fx, base, allowed } = run();
    expect({ status: allowed.status, verdict: allowed.json && allowed.json.verdict, passCounts: passCounts(allowed) }).toEqual({ status: 0, verdict: 'passed_with_pass_regression', passCounts: [[2, 1]] });
    expect(sealed(fx, base, allowed, [])).toEqual({ status: 1, notEquivalent: true, degraded: [] });
    expect(sealed(fx, base, allowed, ['--allow-pass-regression'])).toEqual({ status: 0, notEquivalent: false, degraded: ['pass_regression'] });
  });

  test('S3【护栏】不带 --scope：默认范围是 AGENTS.md、CLAUDE.md 与 skills，--preset generic 再加上 .cursor/rules；范围外的文件不进清单', () => {
    // 钉住入口文档里对绑定范围的披露：清单只覆盖这几个范围，范围外的依赖不绑定
    const fx = buildFixture({ extraFiles: { 'AGENTS.md': '# Agents\n\nRules.\n', 'CLAUDE.md': '# Claude\n\nRules.\n', 'docs/outside.md': '# Outside\n\nNot scanned.\n', '.cursor/rules/a.mdc': '---\ndescription: a\n---\n\nRule.\n' } });
    const listed = (extra) => {
      const r = cli(['scan', '--repo', fx.repo, '--json', ...extra]);
      expect(r.status).toBe(0);
      return (r.json.files || []).map((f) => f.path);
    };
    const pick = (paths) => ({ agents: paths.includes('AGENTS.md'), claude: paths.includes('CLAUDE.md'), skill: paths.includes(ENTRY_REL), cursorRule: paths.includes('.cursor/rules/a.mdc'), outside: paths.includes('docs/outside.md') });
    expect(pick(listed([]))).toEqual({ agents: true, claude: true, skill: true, cursorRule: false, outside: false });
    expect(pick(listed(['--preset', 'generic']))).toEqual({ agents: true, claude: true, skill: true, cursorRule: true, outside: false });
  });
});

group('v6.6 U12 入口链接换成非文件', () => {
  const PASS = { need: [GUARD] };
  // 入口以 Markdown 链接引用范围外文档：链接形式不登记指令，断链检查只看存在性
  const linkedEntry = (target) => `${entryText()}\n\nRead [guide](${target}) before writing any output.\n`;

  test('S1【反例】入口链接的范围外文档在 bench 后被换成同名目录：封存退出 1，报 dangling_must_read', () => {
    const body = '# Guide\n\nFORMAT: join=<,>\n';
    const fx = buildFixture({ entry: linkedEntry('../../docs/guide.md'), extraFiles: { 'docs/guide.md': body } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain('docs/guide.md');
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    fs.rmSync(fx.at('docs/guide.md'));
    fs.mkdirSync(fx.at('docs/guide.md'));
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, code: hasCode(v, 'dangling_must_read') }).toEqual({ status: 1, code: true });
  });

  test('S2【护栏】入口本来就链接一个目录（基线时就是目录）：封存照常通过，不误报', () => {
    const fx = buildFixture({ entry: linkedEntry('../../docs/guides'), extraFiles: { 'docs/guides/readme.md': '# Guides\n' } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).not.toContain('docs/guides');
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });
});

// ---------- U1 收尾 ----------

group('U1 收尾', () => {
  test('无残留【护栏】套件跑完后，私有临时目录里没有遗留的工作区、探针输出或指标文件', () => {
    expect(fs.readdirSync(PRIVATE_TMP)).toEqual([]);
  });
});

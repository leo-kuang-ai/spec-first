'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.resolve(__dirname, '../../../skills/spec-harden/scripts/harden-ir.cjs');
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

const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');
function write(file, body) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
}
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file, value) => write(file, JSON.stringify(value, null, 2));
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

const tierOf = (scan, rel) => { const f = (scan.files || []).find((x) => x.path === rel); return f ? f.runtime_tier : undefined; };
const sectionBodies = (text) => new Map(ir.splitByHeadingLevel(text, 2).map((s) => [s.heading, s.body]));
const bytesOf = (files) => files.reduce((sum, abs) => sum + fs.statSync(abs).size, 0);
const reductionPct = (before, after) => Number((((before - after) / before) * 100).toFixed(4));
const deleteList = (rels) => JSON.stringify(rels);
const OUT_REL = 'skills/foo/references/output.md';
const toRepoRel = (r, abs) => path.relative(path.resolve(r.repo), abs).split(path.sep).join('/');
const isUnderSkill = (fx, abs) => abs === fx.skill || abs.startsWith(path.join(fx.repo, 'skills/foo') + path.sep);

const STUB = path.join(__dirname, 'stub-probe.cjs');
const STUB_CMD = `node "${STUB}"`;
const HAS_BASH = fs.existsSync('/bin/bash');
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
const asNonRoot = isRoot ? test.skip : test;
const needsBash = HAS_BASH ? test : test.skip;
const group = process.platform === 'win32' ? describe.skip : describe;

// 只认完整原因码，避免把 baseline_unreadable_inputs 当成 unreadable_inputs。
const cites = (r, code) => (r.json ? [].concat(r.json.errors || [], r.json.error || []) : []).some((e) => String(e).startsWith(`${code}:`));
function whileUnreadable(file, body) {
  const mode = fs.statSync(file).mode & 0o777;
  fs.chmodSync(file, 0o000);
  try { return body(); } finally { fs.chmodSync(file, mode); }
}

function useHardenFixture() {
  let tmpRoot;
  let baseEnv;
  const scratchPath = (...parts) => path.join(tmpRoot, ...parts);
  const expectCleanProbeWorkspaces = () => expect(fs.readdirSync(baseEnv.TMPDIR)).toEqual([]);

  // Jest 零匹配时不跑钩子，因此不能在注册用例时创建目录。
  beforeAll(() => {
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-ir-verify-'));
    const bin = scratchPath('bin');
    const privateTmp = scratchPath('tmp');
    fs.mkdirSync(bin);
    fs.mkdirSync(privateTmp);
    fs.mkdirSync(scratchPath('artifacts'));
    fs.symlinkSync(process.execPath, path.join(bin, 'node'));
    if (HAS_BASH) fs.symlinkSync('/bin/bash', path.join(bin, 'bash'));
    const grep = spawnSync('/bin/sh', ['-c', 'command -v grep'], { encoding: 'utf8' }).stdout.trim();
    if (grep) fs.symlinkSync(grep, path.join(bin, 'grep'));
    // 不探测宿主的 spec-first 或 skill-up；用私有 TMPDIR 核查探针清理。
    baseEnv = { PATH: bin, HOME: process.env.HOME, TMPDIR: privateTmp };
  });
  afterAll(() => {
    if (!tmpRoot) return;
    try { if (baseEnv) expectCleanProbeWorkspaces(); }
    finally { fs.rmSync(tmpRoot, { recursive: true, force: true }); }
  });

  let artSeq = 0;
  const nextArtifact = (name) => scratchPath('artifacts', `${String(++artSeq).padStart(3, '0')}-${name}`);
  const saveReceipt = (r) => { const file = nextArtifact('receipt.json'); write(file, r.stdout); return file; };

  function runNode(args, env = {}, maxBuffer) {
    return spawnSync(process.execPath, args, {
      cwd: tmpRoot,
      env: { ...baseEnv, ...env },
      encoding: 'utf8',
      maxBuffer,
    });
  }

  function cli(args, { env = {} } = {}) {
    const r = runNode([SCRIPT, ...args], env, 64 * 1024 * 1024);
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
    process.env.PATH = baseEnv.PATH;
    try { return ir.runScan({ repoRoot: fx.repo, scopePaths, preset: 'spec-first' }); } finally { process.env.PATH = prev; }
  }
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

  return {
    scratchPath, expectCleanProbeWorkspaces, runNode, nextArtifact, saveReceipt, cli, probeEnv,
    buildFixture, runScan, scanScope, saveBaseline, makeCandDir, benchPatch, benchSingle, benchBare,
    bisectRun, applyFiles, verify, verifyWithoutReceipt, scanInProcess, singleFileFlow, repairedFlow, weakenFiles, weakenSpec, weakenBench,
  };
}

module.exports = {
  SCRIPT, ir, ENTRY_REL, SCOPE, FM, GUARD, DENIAL, MARK_FORMAT, MARK_CLOSEOUT, OUTPUT_LINK,
  BACKTICK_DIRECTIVE, PLAIN_DIRECTIVE, ADV_LINK_IN, ADV_LINK_OUT, CHECK_SH, WEAK_CHECK, STRONG_CHECK, JUDGE_STRONG,
  STUB, STUB_CMD, asNonRoot, needsBash, group, sha, write, readJson, writeJson, probeLog, errorText, reasonOf,
  hasCode, withinOnePoint, warningText, pad, entryText, exampleText, ADV_IN, ADV_IN_NO_LINK, ADV_OUT, goodCut,
  breakCore, breakFormat, breakDenial, badCut, oneBadSection, allBroken, tierOf, sectionBodies, bytesOf,
  reductionPct, deleteList, OUT_REL, toRepoRel, isUnderSkill, cites, whileUnreadable, useHardenFixture,
};

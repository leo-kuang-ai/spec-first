#!/usr/bin/env node
/**
 * harden-ir.cjs (v6.7) — 3D Skill Radar, Hardened Verify, Multi-File Bench & Order-Preserving Section Bisect
 *
 * Zero external dependencies (Node.js >= 20 CommonJS).
 *
 * Output and exit codes (every command):
 *   JSON on stdout with schema_version "harden-ir.v6.7". Exit 0 = passed, 1 = verification failed,
 *   2 = rejected; a rejection names its reason code first (the `error` string, or the first entry of `errors`).
 *   Argument mistakes print JSON on stderr and exit 2. Run with no arguments for the command list.
 *   A baseline is the `--json` output of scan: without `--json` the inventories are counts only, and
 *   such a file is rejected as a baseline. For baseline_schema_unsupported or receipt_schema_unsupported,
 *   rescan the original with --json and rerun bench/bisect; do not rewrite old artifacts.
 *   A measured input that cannot be read is reported as unreadable_inputs. The receipt is unsigned:
 *   sealing checks the per-run records against the derived summaries and verdict, not their provenance.
 *   Inventory v3 and the probe workspace exclude repo-root dist/, build/, .next/, coverage/, .cache/
 *   and out/, as well as .pyc files, __pycache__/ and .DS_Store. Explicit generated entry
 *   references, rulers and probe targets are rejected (generated_input_excluded); so are generated
 *   paths in candidate files or the deletion list (generated_path_in_patch).
 *   Probe commands run with cwd = a sanitized workspace copy and receive HARDEN_TARGET_FILE (the file
 *   under compression), HARDEN_TARGET_FILES (every touched file present in that arm, joined by the
 *   platform path delimiter), HARDEN_WORKSPACE, HARDEN_OUTPUT_DIR and HARDEN_METRICS_FILE (write
 *   {"input_tokens": <n>, "turns": <n>}). Probe exit 0 means pass.
 *
 * Usage (each command lists only the options it reads; defaults in brackets):
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" scan [--repo <dir>] [--scope <p1,p2> | --prompt <file>] [--preset spec-first|generic] [--routes <contract.json>] [--goal slimming|quality_repair|combined] [--profile <model-profile.json>] [--json]
 *     --prompt 指定本次直接加载的仓库相对路径（.md、.mdc、.txt），独立于整包路线，基线会记录该口径。
 *     Radar over the scope (including discovery-layer activation_index & route-collision checks).
 *     --json keeps the full inventories (files, code_files, ruler_hashes).
 *     external_entry_refs, entry_non_file_links and unreadable_inputs are listed in full. Directory
 *     links are not expanded. Outside-repository references are path-only (outside_repo); they
 *     contribute no content, bytes or tokens to the inventory or the followed hot measure.
 *     --routes applies a routes contract (routes.<skill>.<route>: must_read / on_demand); scan & audit-gen.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" preflight --repo <candidate-copy> --baseline <scan.json> [--goal slimming|quality_repair|combined] [--profile <model-profile.json>] [--target <pct>] [--enforce-target] [--ratchet-on hot|total|both] [--allow-anchor-retirement] [--check-projections] [--json]
 *     Check the full staged tree with the hot/total ratchet (and optional multi-host projection check) before probes. static_ok covers structural checks only.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" workspace-init --repo <dir> [--slug <name>] [--scope <p1,p2>] [--json]
 *     Create an isolated git worktree under .worktrees/<slug> (branch harden/<slug>) + .harden/ artifacts dir (falls back to tmp_fallback on non-git repos).
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" workspace-clean --repo <dir> --staged <worktree-or-tmp-dir> [--force] [--json]
 *     Safely remove a managed .worktrees/ harden workspace (refuses dirty worktrees unless --force) or tmp_fallback workspace.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" stage-patch --repo <dir> --staged <candidate-copy> --baseline <scan.json> --out-dir <patch-dir> [--json]
 *     Deterministically extract a diff-only --cand-dir patch (+ .harden-deleted.json) from a staged full copy.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" apply --repo <dir> --baseline <scan.json> --cand-dir <patch-dir> --journal <file> [--allow-eval-edits] [--ruler-paths <p1,p2>] [--json]
 *     Three-way SHA-256 concurrency check + atomic write with a recovery journal; aborts cleanly on conflicts.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" rollback --repo <dir> --journal <file> [--json]
 *     Restore only files still matching their applied candidate hashes; preserve concurrent edits loudly.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" review-record --repo <dir> --baseline <scan.json> --status passed|concerns|not_run --reviewer <name> [--fresh-source-eval passed|concerns|not_run|N/A] [--findings <p0,p1,p2,p3>] [--summary <text>] [--not-run-reason <text>] [--out <review.json>] [--json]
 *     Snapshot SHA-256 hashes of all changed/deleted files relative to --baseline into a verifiable post-optimization code-review receipt.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" verify --tier 0 [--repo <dir>] [--baseline <scan.json>] [--bench-receipt <bench.json>] [--audit-ledger <audit-gen.json>] [--review-receipt <review.json>] [--require-review] [--scope <p1,p2>] [--preset spec-first|generic] [--goal slimming|quality_repair|combined] [--target <70>] [--enforce-target] [--ratchet] [--ratchet-on hot|total|both] [--allow-modified-ruler] [--allow-baseline-ruler-failure] [--allow-pass-regression] [--allow-anchor-retirement] [--json]
 *     Without --baseline: static checks only. With it: the working tree is compared against the
 *     baseline, and every change must be covered by the bench or bisect receipt in --bench-receipt,
 *     entry-referenced files outside the scope included. Failures enumerating a ruler root recorded
 *     in the receipt, including explicit roots, are reported as unreadable_inputs. Third-arm summary
 *     labels, verdicts and A/C pass counts must match the recomputed per-probe results
 *     (receipt_inconsistent). Sealing does not rerun probes.
 *     degraded lists accepted escape hatches and unbound inputs (receipt_baseline_unbound,
 *     external_ref_unbound, overlay_excluded, anchor_retirement_approved). hot_followed_byte_delta / hot_followed_est_tokens_delta
 *     carry the followed hot measure that --ratchet judges; hot_byte_delta counts the scanned scope only.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" bench (--orig <f> --cand <f> [--repo <dir> --target-rel <rel>] | --repo <dir> --cand-dir <dir>) [--cmd "[label::]<cmd>"] [--defect-cmd "[label::]<cmd>"] [--baseline <scan.json>] [--aa-receipt <aa.json>] [--goal slimming|quality_repair|combined] [--profile <model-profile.json>] [--ruler-paths <p1,p2>] [--allow-eval-edits] [--allow-pass-regression] [--k <3>] [--pass-threshold <k>] [--strict-pareto] [--pareto-tolerance <5>] [--timeout-ms <1800000>] [--keep-outputs-dir <dir>] [--overlay-exclude <p1,p2>] [--json]
 *     Arm A = the original, arm B = the candidate. --baseline binds arm A to the baseline version
 *     before any probe runs and rejects a working tree that differs from the scan. The receipt
 *     records the baseline manifest digest (arm_a.baseline_digest).
 *     --cmd verifies preserved behavior (A pass -> B pass); --defect-cmd verifies Red-to-Green defect fixes (A fail -> B pass).
 *     --aa-receipt feeds measured A/A noise floor into context_efficiency (within_noise when delta is inside noise).
 *     --cmd / --defect-cmd may repeat; each runs k times per arm. --pass-threshold (default: --k) only decides
 *     whether a flaky baseline arm stays valid: a candidate passing fewer times than the baseline is
 *     regressed unless --allow-pass-regression is given. Explicit and default probe labels must be
 *     unique ignoring case (invalid_arguments); no probes run if they collide.
 *     --overlay-exclude treats dir/ as dir. An exclusion covering a ruler is rejected
 *     (overlay_exclude_hits_ruler); other exclusions are recorded in the receipt.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" bisect --orig <f> --cand <f> --cmd "[label::]<cmd>" [--cmd ...] [--out <f>] [--repo <dir> --target-rel <rel>] [--baseline <scan.json>] [--goal slimming|quality_repair|combined] [--ruler-paths <p1,p2>] [--allow-eval-edits] [--k <3>] [--pass-threshold <k>] [--strict-pareto] [--pareto-tolerance <5>] [--timeout-ms <1800000>] [--overlay-exclude <p1,p2>] [--drill-threshold <1024>] [--max-drill-level <3>] [--json]
 *     Section filtering uses single runs; the first full-candidate check and the final check use --k.
 *     The same label, exclusion and unreadable-input checks as bench apply.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" audit-gen [--repo <dir>] [--scope <p1,p2>] [--preset spec-first|generic] [--routes <contract.json>] [--goal slimming|quality_repair|combined] [--target-model <model>] [--carry-over <prior-audit.json>] [--json]
 *     Static coverage ledger with per-file strong-model signals, optimization waves, package summary, rule-decay ablation queue, and optional incremental --carry-over; no probes.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" audit-seal --repo <dir> --audit <audit-gen.json> [--json]
 *     Refresh the package inventory and seal a complete evidence/disposition ledger; rejects missing hashes, unreviewed [CODE]/[EVAL] claims, unresolved rows, and unprobed blind deletions.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" blind-eval --orig <arm-a-file> --cand <arm-b-file> --cases <cases.json> [--profile <model-profile.json>] [--runner-cmd <cmd>] [--out-dir <dir>] [--seed <str>] [--swap-order] [--json]
 *     Fresh-source anonymized A/B evaluation with sealed blind key, optional position-swap bias detection, and automatic HARDEN_METRICS_FILE bridging.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" mine-traces [--repo <dir>] [--scope <p1,p2>] [--out-dir <dir>] [--max-cases <10>] [--json]
 *     Extract advisory_draft minimal regression cases from git fix history and docs/solutions/.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" catalog-audit [--repo <dir>] [--scope <p1,p2>] [--max-catalog-tokens <n>] [--json]
 *     Global Discovery Layer token budget, N x N routing confusion matrix, and cross-skill boilerplate deduplication audit.
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" evolve --repo <dir> --baseline <scan.json> --candidates-dir <dir> --cmd "[label::]<cmd>" [--defect-cmd "[label::]<cmd>"] [--aa-receipt <aa.json>] [--goal slimming|quality_repair|combined] [--max-rounds <5>] [--evaluation-split development|holdout] [--strict-pareto] [--out-dir <dir>] [--json]
 *     Bounded Pareto evolution loop: evaluates atomic candidate patches via preflight + bench and keeps only Pareto-dominating incumbents.
 */

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const {
  DEFAULT_PARETO_TOLERANCE_PCT,
  benchTopVerdict,
  benchVerdictFromReceipt,
  evaluateProbePair,
  extractNoiseFloor,
  parseLabeledCmd,
  probeRunShape,
  recountArm,
  rowLabelProblem,
  sanitizeMetrics,
  summarizeProbe,
  thirdArmResult,
} = require('./probe-results.cjs');
const {
  scanActivationIndex,
  checkMultiHostProjections,
  runStagePatch,
  runApply,
  runRollback,
  runWorkspaceInit,
  runWorkspaceClean,
  runReviewRecord,
  validateReviewReceipt,
} = require('./harden-ops.cjs');
const {
  parseRuleDecayAnnotations,
  runBlindEval,
  runMineTraces,
  runCatalogAudit,
  runEvolve,
  scanPromptHygiene,
  scanBrittleTestCoupling,
} = require('./harden-evolve.cjs');
const {
  classifyPackageSurface,
  classifyOptimizationWave,
  summarizePackageSurfaces,
  diffPackageSurfaces,
  runAuditGen: runAuditGenImpl,
  runAuditSeal: runAuditSealImpl,
} = require('./harden-audit.cjs');

const SCHEMA_VERSION = 'harden-ir.v6.7';
const OPTIMIZATION_GOALS = new Set(['slimming', 'quality_repair', 'combined']);
const DEFAULT_OPTIMIZATION_GOAL = 'slimming';
const DEFAULT_DRILL_THRESHOLD = 1024;
const DEFAULT_TIMEOUT_MS = 1800000;
const SPAWN_MAX_BUFFER = 20 * 1024 * 1024;
const MODEL_PROFILE_KEYS = [
  'provider',
  'model',
  'model_snapshot',
  'reasoning_effort',
  'host_runtime',
  'tool_manifest_sha256',
  'context_policy',
  'prompt_revision',
];
const ANCHOR_MARKER = '<!-- HIGH_LEVERAGE_ANCHOR -->';
const ANCHOR_LINE_RE = /^\s*<!--\s*HIGH_LEVERAGE_ANCHOR\s*-->\s*$/;
const FRONTMATTER_RE = /^(---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$))/;
const EXCEPTION_RE = /harden-exception\s*:\s*([^\n]+)/gi;
const METRICS_RE_G = /HARDEN_METRICS:\s*(\{[^\n]+\})/g;
const RULER_PATH_RE = /(?:^|\/)(?:evals|tests?|__tests__|spec)(?:\/|$)|(?:^|\/)(?:check-[^/]+|check)\.(?:sh|js|cjs|mjs|py)$/i;
const MIRROR_DIRS = new Set(['.claude', '.codex', '.cursor', '.agents', '.kiro', '.qoder', '.zcode', '.pi', '.opencode', '.git', 'node_modules']);
const ALWAYS_EXCLUDE_DIRS = new Set([
  ...MIRROR_DIRS,
  '.codegraph', 'graphify-out', '.graphify', '.spec-first', '.skill-up-workspaces', '.archive', '.worktrees', '.harden',
]);
const TOP_LEVEL_BUILD_DIRS = new Set(['dist', 'build', '.next', 'coverage', '.cache', 'out']);
const MANIFEST_RULE = 'regular-files-minus-generated/v3: every regular file in scope except host mirror, dependency and tool-output directories, repo-root dist/, build/, .next/, coverage/, .cache/, out/, and .pyc, __pycache__/ and .DS_Store; sha256 over raw bytes';

// 构建目录名只在仓库顶层保留；同名的嵌套源码仍是输入。缓存按自身名字或祖先目录判断。
function isGeneratedPath(rel, isDir = null) {
  if (path.isAbsolute(rel) || rel === '..' || rel.startsWith('../')) return false;
  const parts = rel.split('/');
  const name = parts.pop();
  return TOP_LEVEL_BUILD_DIRS.has(parts[0] || name) || parts.includes('__pycache__')
    || (isDir !== false && name === '__pycache__')
    || (isDir !== true && (name === '.DS_Store' || name.endsWith('.pyc')));
}

// 显式路径既看声明的路径，也看现有链接在仓库内解析到的路径；文件读失败仍由各调用方上报。
function isGeneratedInput(repoRoot, full, expectedDir = null, excludeDirs = null) {
  const rel = toPosix(path.relative(repoRoot, full));
  const excluded = (name, isDir) => isGeneratedPath(name, isDir)
    || (excludeDirs !== null && name.split('/').some(part => excludeDirs.has(part)));
  try {
    const real = fs.realpathSync(full);
    const isDir = fs.statSync(real).isDirectory();
    return excluded(rel, expectedDir ?? isDir) || excluded(toPosix(path.relative(fs.realpathSync(repoRoot), real)), isDir);
  } catch {
    return excluded(rel, expectedDir);
  }
}

function assertNotGeneratedInput(repoRoot, full, source) {
  if (isGeneratedInput(repoRoot, full, null, ALWAYS_EXCLUDE_DIRS)) {
    const rel = toPosix(path.relative(repoRoot, full));
    throw new RejectedError(`generated_input_excluded: ${source} names "${rel}", which is excluded from the probe workspace; use a source path instead`);
  }
}
const CODE_STOPWORDS = new Set([
  'return', 'import', 'export', 'default', 'function', 'string', 'number', 'boolean',
  'object', 'length', 'format', 'output', 'result', 'results', 'status', 'errors',
  'options', 'config', 'values', 'source', 'target', 'filter', 'module', 'script',
  'stdout', 'stderr', 'system', 'python', 'exists', 'isfile', 'append', 'extend',
]);

const sha256 = (s) => Buffer.isBuffer(s) ? crypto.createHash('sha256').update(s).digest('hex') : crypto.createHash('sha256').update(String(s || ''), 'utf8').digest('hex');

// Model behavior is only comparable when the provider, model, host, and
// reasoning configuration are explicit. Keep this profile small and stable so
// it can be hashed into the baseline and receipt without storing a transcript.
function normalizeModelProfile(raw, source = '--profile') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new RejectedError('invalid_model_profile: ' + source + ' must contain a JSON object');
  }
  const unknown = Object.keys(raw).filter((key) => !MODEL_PROFILE_KEYS.includes(key));
  if (unknown.length > 0) {
    throw new RejectedError('invalid_model_profile: ' + source + ' contains unsupported field(s) [' + unknown.join(', ') + ']');
  }
  const out = {};
  for (const key of MODEL_PROFILE_KEYS) {
    if (raw[key] === undefined || raw[key] === null || raw[key] === '') continue;
    if (typeof raw[key] !== 'string' || raw[key].trim() === '') {
      throw new RejectedError('invalid_model_profile: ' + source + '.' + key + ' must be a non-empty string');
    }
    out[key] = raw[key].trim();
  }
  for (const required of ['provider', 'model']) {
    if (!out[required]) throw new RejectedError('invalid_model_profile: ' + source + '.' + required + ' is required');
  }
  return out;
}

function modelProfileDigest(profile) {
  if (profile === undefined || profile === null) return null;
  return sha256(JSON.stringify(normalizeModelProfile(profile)));
}

function modelProfileRecordError(record, source) {
  const profile = record.model_profile;
  const digest = record.model_profile_sha256;
  if (profile === undefined || profile === null) {
    return digest === undefined || digest === null ? '' : source + '_model_profile_invalid: digest requires profile content';
  }
  let computed;
  try { computed = modelProfileDigest(profile); }
  catch (err) { return source + '_model_profile_invalid: ' + err.message; }
  if (digest !== undefined && digest !== null && digest !== computed) {
    return source + '_model_profile_inconsistent: profile content does not match its recorded digest';
  }
  return '';
}

function receiptModelProfileError(receipt, source = 'receipt') {
  const topError = modelProfileRecordError(receipt, source);
  if (topError) return topError;
  const nested = receipt.verified_receipt;
  if (!nested) return '';
  const nestedError = modelProfileRecordError(nested, source + '_verified');
  if (nestedError) return nestedError;
  if (modelProfileDigest(receipt.model_profile) !== modelProfileDigest(nested.model_profile)) {
    return source + '_model_profile_mismatch: top-level and verified receipt profiles differ';
  }
  return '';
}

function modelProfileCompleteness(profile) {
  if (!profile) return 'unmeasured';
  const missing = ['model_snapshot', 'reasoning_effort', 'host_runtime'].filter((key) => !profile[key]);
  return missing.length === 0 ? 'complete' : 'partial';
}

function loadModelProfile(profilePath, repoRoot) {
  if (!profilePath) return { ok: true, profile: null, source: null };
  const abs = path.isAbsolute(profilePath) ? profilePath : path.resolve(profilePath);
  const parsed = readJsonSafe(abs, 'model_profile');
  if (!parsed.ok) return { ok: false, error: parsed.error };
  try {
    const profile = normalizeModelProfile(parsed.data, profilePath);
    return {
      ok: true,
      profile,
      source: toPosix(path.relative(path.resolve(repoRoot), abs)) || abs,
    };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
}
const toPosix = (p) => p.split(path.sep).join('/');
const normalizeRelPath = (p) => toPosix(path.posix.normalize(toPosix(String(p || '').trim()))).replace(/^\.\//, '');
const byteLen = (s) => Buffer.byteLength(s || '', 'utf8');
const todayIso = () => new Date().toISOString().slice(0, 10);

// 仓外引用只登记路径；同一路径跨越仓库边界是变化，两份空哈希不代表内容等价。
const externalRefChanged = (before, after) => (before.outside_repo === true) !== (after.outside_repo === true)
  || before.sha256 !== after.sha256;

function readBufferSafe(filePath) {
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile()) return { ok: false, code: 'NOT_A_FILE', error: `not_a_file: ${filePath}` };
    return { ok: true, buffer: fs.readFileSync(filePath) };
  } catch (err) {
    return { ok: false, code: (err && err.code) || 'READ_FAILED', error: `read_failed: ${filePath} (${String(err.message || err)})` };
  }
}

// 读不了的输入才需要上报。ENOENT 证明文件不存在（候选目录新增的标尺在工作树里本就不存在）；
// NOT_A_FILE 是目录一类的非常规文件，没有内容可读，也不是读失败
const isUnreadableRead = (rf) => !rf.ok && rf.code !== 'ENOENT' && rf.code !== 'NOT_A_FILE';

// 只问是不是普通文件，不读内容
const isRegularFile = (filePath) => {
  try { return fs.statSync(filePath).isFile(); } catch { return false; }
};

function readTextSafe(filePath) {
  const rb = readBufferSafe(filePath);
  if (!rb.ok) return rb;
  return { ok: true, content: rb.buffer.toString('utf8'), buffer: rb.buffer };
}

function readJsonSafe(filePath, label = 'json') {
  const rf = readTextSafe(filePath);
  if (!rf.ok) return { ok: false, error: `invalid_${label}: ${rf.error}` };
  try {
    return { ok: true, data: JSON.parse(rf.content) };
  } catch (err) {
    return { ok: false, error: `invalid_${label}: ${String(err.message || err)}` };
  }
}

function safeResolveInside(rootDir, relPath) {
  if (!relPath || typeof relPath !== 'string' || relPath.includes('\0') || path.isAbsolute(relPath)) {
    throw new RejectedError(`path_traversal_blocked: invalid relative path "${relPath}"`);
  }
  const absRoot = path.resolve(rootDir);
  const absDest = path.resolve(absRoot, relPath);
  if (absDest !== absRoot && !absDest.startsWith(`${absRoot}${path.sep}`)) {
    throw new RejectedError(`path_traversal_blocked: "${relPath}" escapes workspace root`);
  }
  return absDest;
}

function estimateTokens(str) {
  if (!str) return 0;
  let ascii = 0;
  let nonAscii = 0;
  for (let i = 0; i < str.length; i += 1) {
    if (str.charCodeAt(i) < 128) ascii += 1;
    else nonAscii += 1;
  }
  return Math.ceil(ascii / 4 + nonAscii * 1.2);
}

// 沿仓库内的相对路径逐段检查符号链接，返回第一处问题的种类与文案：悬空的链接，或解析到仓库之外的链接。
// 没有问题返回 null。路径本身是否落在仓库内由调用方先判断
function symlinkEscapeProblem(rootDir, rel) {
  const absRoot = fs.realpathSync(path.resolve(rootDir));
  let cur = path.resolve(rootDir);
  for (const part of String(rel || '').split(/[\\/]+/).filter(Boolean)) {
    cur = path.join(cur, part);
    if (!fs.existsSync(cur)) {
      try {
        if (fs.lstatSync(cur).isSymbolicLink()) return { kind: 'dangling', message: `dangling symlink "${rel}"` };
      } catch (err) {
        // ENOTDIR：路径中间的某一段是普通文件，这个路径不可能存在。与不存在同样放过，交给后面读它的那一步处理
        if (err && err.code !== 'ENOENT' && err.code !== 'ENOTDIR') throw err;
      }
      return null;
    }
    const lst = fs.lstatSync(cur);
    if (lst.isSymbolicLink()) {
      const real = fs.realpathSync(cur);
      if (real !== absRoot && !real.startsWith(`${absRoot}${path.sep}`)) return { kind: 'outside', message: `symlink "${rel}" resolves outside workspace` };
    }
  }
  return null;
}

// 解析结果落在仓库之外：路径的第一个片段就是 ..（或是绝对路径），
// 或者仓库内的某一段符号链接解析到了仓库之外。悬空的链接不算：它读不到内容，由断链规则处理
function resolvesOutsideRepo(repoRoot, targetPath) {
  const rel = path.relative(path.resolve(repoRoot), path.resolve(targetPath));
  if (!rel || rel.split(path.sep)[0] === '..' || path.isAbsolute(rel)) return true;
  const problem = symlinkEscapeProblem(repoRoot, rel);
  return Boolean(problem) && problem.kind === 'outside';
}

function assertNoSymlinkEscape(rootDir, targetPath) {
  const rel = path.relative(path.resolve(rootDir), path.resolve(targetPath));
  if (!rel || rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new Error(`symlink_escape_blocked: "${targetPath}" outside workspace`);
  }
  const problem = symlinkEscapeProblem(rootDir, rel);
  if (problem) throw new Error(`symlink_escape_blocked: ${problem.message}`);
}

function findSymlinkInPath(rootDir, rel) {
  let cur = path.resolve(rootDir);
  for (const part of String(rel || '').split(/[\\/]+/).filter(Boolean)) {
    cur = path.join(cur, part);
    let lst;
    try { lst = fs.lstatSync(cur); }
    catch (err) {
      if (err && (err.code === 'ENOENT' || err.code === 'ENOTDIR')) return null;
      throw err;
    }
    if (lst.isSymbolicLink()) return cur;
  }
  return null;
}

function resolveTargetThroughSymlink(repoRoot, relPath) {
  const absRepo = path.resolve(repoRoot);
  const full = safeResolveInside(absRepo, relPath);
  const rel = path.relative(absRepo, full);
  const linkAbs = findSymlinkInPath(absRepo, rel);
  if (!linkAbs) return { isSymlink: false, resolvedRel: null };
  const realRepo = fs.realpathSync(absRepo);
  try {
    let realTarget;
    if (fs.existsSync(full)) {
      realTarget = fs.realpathSync(full);
    } else {
      const tail = path.relative(linkAbs, full);
      realTarget = path.resolve(fs.realpathSync(linkAbs), tail);
    }
    if (realTarget === realRepo || realTarget.startsWith(`${realRepo}${path.sep}`)) {
      return { isSymlink: true, resolvedRel: toPosix(path.relative(realRepo, realTarget)) };
    }
  } catch { /* dangling or unreadable symlink */ }
  return { isSymlink: true, resolvedRel: null };
}

function assertNoSymlinkTargetInPatch(repoRoot, rels, { rulerPaths = [], skillRoots = [], allowEvalEdits = false } = {}) {
  const absRepo = path.resolve(repoRoot);
  const normRulerPaths = normalizeScopePaths(absRepo, rulerPaths);
  const rulerSymlinks = [];
  const plainSymlinks = [];
  for (const rel of rels) {
    const { isSymlink, resolvedRel } = resolveTargetThroughSymlink(absRepo, rel);
    if (!isSymlink) continue;
    const effectiveSkillRoots = [...new Set([...skillRoots, ...skillRootsOfPaths(resolvedRel ? [resolvedRel] : [])])];
    if (resolvedRel && inRulerSet(resolvedRel, { rulerPaths: normRulerPaths, skillRoots: effectiveSkillRoots })) {
      rulerSymlinks.push(`${rel} -> ${resolvedRel}`);
    } else {
      plainSymlinks.push(resolvedRel ? `${rel} -> ${resolvedRel}` : rel);
    }
  }
  if (rulerSymlinks.length > 0 && !allowEvalEdits) {
    throw new RejectedError(`ruler_tampering_blocked: candidate targets symlink(s) resolving to protected ruler file(s) [${rulerSymlinks.join(', ')}]`);
  }
  const allSymlinks = [...rulerSymlinks, ...plainSymlinks];
  if (allSymlinks.length > 0) {
    throw new RejectedError(`symlink_target_in_patch: candidate writes or deletes through symlink path(s) [${allSymlinks.join(', ')}]; edit the canonical target path directly instead`);
  }
}

function assertNoSymlinkInWritePath(rootDir, targetPath) {
  assertNoSymlinkEscape(rootDir, targetPath);
  const rel = path.relative(path.resolve(rootDir), path.resolve(targetPath));
  if (findSymlinkInPath(rootDir, rel)) {
    throw new RejectedError(`symlink_target_in_patch: refusing to write through symlink path "${toPosix(rel)}"`);
  }
}

function writeFileAtomic(targetPath, content, mode = null) {
  const abs = path.resolve(targetPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = path.join(path.dirname(abs), `.${path.basename(abs)}.harden-tmp-${process.pid}-${Date.now()}`);
  try {
    fs.writeFileSync(tmp, content, 'utf8');
    if (typeof mode === 'number' && Number.isInteger(mode) && mode > 0) {
      try { fs.chmodSync(tmp, mode & 0o777); } catch { /* ignore on platforms without POSIX mode bits */ }
    }
    fs.renameSync(tmp, abs);
  } catch (err) {
    try { fs.rmSync(tmp, { force: true }); } catch { /* ignore */ }
    throw err;
  }
}

function updateFenceState(line, state) {
  const m = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
  if (!m) return { toggled: false, state };
  const marker = m[1];
  const ch = marker[0];
  const len = marker.length;
  const info = m[2] || '';
  if (!state) {
    if (ch === '`' && info.includes('`')) return { toggled: false, state };
    return { toggled: true, state: { ch, len } };
  }
  if (ch === state.ch && len >= state.len && info.trim() === '') {
    return { toggled: true, state: null };
  }
  return { toggled: false, state };
}

/**
 * Strips fenced code blocks (``` and ~~~) and inline backtick spans so examples never trigger links or exception lints.
 */
function stripFencesAndInlineCode(content, { keepInline = false, stripHtmlComments = false } = {}) {
  let fence = null;
  const out = [];
  for (const line of (content || '').split(/\r?\n/)) {
    const upd = updateFenceState(line, fence);
    fence = upd.state;
    if (upd.toggled || fence) continue;
    out.push(keepInline ? line : line.replace(/`[^`\n]+`/g, ''));
  }
  let res = out.join('\n');
  if (stripHtmlComments) res = res.replace(/<!--[\s\S]*?-->/g, '');
  return res;
}

function hasRealAnchor(content) {
  let fence = null;
  for (const line of (content || '').split(/\r?\n/)) {
    const upd = updateFenceState(line, fence);
    fence = upd.state;
    if (upd.toggled) continue;
    if (!fence && ANCHOR_LINE_RE.test(line)) return true;
  }
  return false;
}

function stampAnchor(body) {
  if (hasRealAnchor(body)) return body;
  const fm = body.match(FRONTMATTER_RE);
  if (fm) {
    const head = fm[1];
    return `${head}${head.endsWith('\n') ? '' : '\n'}${ANCHOR_MARKER}\n${body.slice(head.length)}`;
  }
  const lines = body.split(/\r?\n/);
  if (lines.length > 1 && /^#{1,6}\s/.test(lines[0])) {
    lines.splice(1, 0, ANCHOR_MARKER);
    return lines.join('\n');
  }
  return `${ANCHOR_MARKER}\n${body}`;
}

function normalizeScopePaths(repoRoot, scopePaths) {
  if (!Array.isArray(scopePaths) || scopePaths.length === 0) return [];
  const absRepo = path.resolve(repoRoot);
  return [...new Set(scopePaths.map((s) => {
    const c = String(s || '').trim();
    return c ? (toPosix(path.relative(absRepo, path.resolve(absRepo, c))) || '.') : '';
  }).filter(Boolean))].sort();
}

// 什么算输入只有一条规则：宿主镜像、依赖目录与工具输出目录在所有清单里一并排除（候选目录除外，它按补丁规则另行处理）。
// onError(absPath, err)：目录读不了或条目 stat 不了时上报，不静默跳过。
// onExcludedDir(absPath)：按名字被排除的是一个目录时上报，调用方据此说明跳过的是空壳还是真有内容；
// 同名的普通文件（如工作树根上的 .git 文件）没有内容可丢，不上报。
// onSkipped(absPath)：既不是目录也不是普通文件的条目（链接等，含被排除的名字下的）上报；不传时照旧不收
function walkFiles(dir, { excludeDirs = ALWAYS_EXCLUDE_DIRS, excludeEvals = true, exts = null, generatedRoot = null, onError = null, onExcludedDir = null, onSkipped = null } = {}) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  (function rec(cur) {
    let entries;
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); }
    catch (err) { if (onError) onError(cur, err); return; }
    for (const e of entries) {
      const full = path.join(cur, e.name);
      if (excludeDirs.has(e.name) || (excludeEvals && e.name === 'evals')) {
        if (onExcludedDir && e.isDirectory()) onExcludedDir(full);
        else if (onSkipped && !e.isFile()) onSkipped(full);
        continue;
      }
      if (generatedRoot && isGeneratedPath(toPosix(path.relative(generatedRoot, full)), e.isDirectory())) continue;
      if (e.isDirectory()) rec(full);
      else if (e.isFile()) { if (!exts || exts.some((ext) => e.name.endsWith(ext))) out.push(full); }
      else if (onSkipped) onSkipped(full);
    }
  }(dir));
  return out.sort();
}

function collectCanonicalMarkdown(repoRoot, scopePaths, preset, onError = null) {
  const files = new Set();
  const defaults = preset === 'generic' ? ['AGENTS.md', 'CLAUDE.md', 'skills', '.cursor/rules'] : ['AGENTS.md', 'CLAUDE.md', 'skills'];
  for (const target of (scopePaths.length > 0 ? scopePaths : defaults).map((s) => path.resolve(repoRoot, s))) {
    if (isGeneratedInput(repoRoot, target)) continue;
    try {
      const st = fs.statSync(target);
      if (st.isFile() && (target.endsWith('.md') || target.endsWith('.mdc'))) files.add(target);
      else if (st.isDirectory()) walkFiles(target, { excludeEvals: true, exts: ['.md', '.mdc'], generatedRoot: repoRoot, onError }).forEach((f) => files.add(f));
    } catch (err) { if (onError && err.code !== 'ENOENT') onError(target, err); }
  }
  return [...files].sort();
}

function splitByHeadingLevel(content, level = 2) {
  const prefix = `${'#'.repeat(level)} `;
  const chunks = [];
  let cur = [];
  let fence = null;
  for (const line of content.split(/\r?\n/)) {
    fence = updateFenceState(line, fence).state;
    if (!fence && line.startsWith(prefix) && cur.length > 0) {
      chunks.push(`${cur.join('\n')}\n`);
      cur = [line];
    } else cur.push(line);
  }
  if (cur.length > 0) chunks.push(cur.join('\n'));
  return chunks.map((body, idx) => {
    const first = (body.split(/\r?\n/)[0] || '').trim();
    const heading = idx === 0 && !first.startsWith(prefix) ? (level === 2 ? '<frontmatter-and-intro>' : '<section-preamble>') : first;
    return {
      index: idx,
      uid: `${idx}::${heading}`,
      level,
      heading,
      bytes: byteLen(body),
      lines: body.split(/\r?\n/).length,
      has_anchor: hasRealAnchor(body),
      body,
    };
  });
}

// 入口要求读取的三种形式里，后两种没有链接语法：反引号内以这些目录开头的路径，以及纯文本里带目录段的 .md/.mdc/.txt 路径
const BACKTICK_DIRECTIVE_RE = /`((?:references|assets|docs|evals|scripts)\/[A-Za-z0-9._/-]+\.[A-Za-z0-9]+)`/g;
const PLAIN_PATH_RE = /(?<![A-Za-z0-9._/:-])((?:[A-Za-z0-9._-]+\/)+[A-Za-z0-9._-]+\.(?:md|mdc|txt|text|json|ya?ml|sh|js|cjs|mjs|py))(?![A-Za-z0-9_-])/g;

function extractMarkdownRefs(content, filePath, repoRoot) {
  const hotLinks = new Set();
  const refs = new Set();
  const broken = [];
  // 反引号与纯文本路径的登记：原文、形式、是否解析成功。Markdown 链接不在此列，沿用断链规则
  const directives = [];
  const dir = path.dirname(filePath);
  const relSelf = toPosix(path.relative(repoRoot, filePath));
  const skillMatch = relSelf.match(/^(skills\/[^/]+)\//);
  const skillRoot = skillMatch ? path.join(repoRoot, skillMatch[1]) : null;
  const candidatesFor = (raw) => {
    const candidates = [path.resolve(dir, raw), path.resolve(repoRoot, raw)];
    if (skillRoot) candidates.push(path.resolve(skillRoot, raw));
    return candidates;
  };

  // Strip fences, inline backticks, AND HTML comments before checking markdown [text](target) links
  const cleanForLinks = stripFencesAndInlineCode(content, { keepInline: false, stripHtmlComments: true });
  const linkTargets = new Set();
  for (const m of cleanForLinks.matchAll(/\[[^\]]*\]\(([^)#?\s]+)(?:\?[^)#\s]*)?(?:#[^)\s]*)?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\)/g)) {
    const raw = m[1];
    if (/^(https?:|mailto:|data:|#)/i.test(raw)) continue;
    linkTargets.add(raw);
    const resolved = path.resolve(dir, raw);
    const rel = toPosix(path.relative(repoRoot, resolved));
    hotLinks.add(rel);
    refs.add(rel);
    if (!fs.existsSync(resolved)) broken.push({ from: relSelf, target: raw, resolved: rel });
  }
  // Reference-style Markdown links are real input edges too. Definitions are
  // local to this document, so resolution stays bounded and deterministic.
  const definitions = new Map();
  for (const m of cleanForLinks.matchAll(/^\s{0,3}\[([^\]]+)\]:\s*(\S+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*$/gm)) {
    definitions.set(m[1].trim().toLowerCase().replace(/\s+/g, ' '), m[2]);
  }
  for (const m of cleanForLinks.matchAll(/\[([^\]]+)\]\[([^\]]*)\]/g)) {
    const key = (m[2] || m[1]).trim().toLowerCase().replace(/\s+/g, ' ');
    const raw = definitions.get(key);
    if (!raw || /^(https?:|mailto:|data:|#)/i.test(raw)) continue;
    linkTargets.add(raw);
    const resolved = path.resolve(dir, raw);
    const rel = toPosix(path.relative(repoRoot, resolved));
    hotLinks.add(rel);
    refs.add(rel);
    if (!fs.existsSync(resolved)) broken.push({ from: relSelf, target: raw, resolved: rel });
  }
  // 代码围栏与 HTML 注释里的路径只是示例，不是指令
  const prose = stripFencesAndInlineCode(content, { keepInline: true, stripHtmlComments: true });
  const plainText = prose;
  // 同一路径常以反引号与纯文本两种形式各出现一次（反引号里的也会被纯文本规则命中），只登记第一次
  const seenDirectives = new Set();
  const registerDirective = (raw, form) => {
    if (linkTargets.has(raw) || seenDirectives.has(raw)) return;
    seenDirectives.add(raw);
    const candidates = candidatesFor(raw);
    const hit = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    const resolved = hit ? toPosix(path.relative(repoRoot, hit)) : null;
    // 解析不了时留下试过的候选路径：封存据此区分「基线存在、现在缺失」与本来就不存在的文件
    const tried = resolved ? [] : [...new Set(candidates.map((c) => toPosix(path.relative(repoRoot, c))))];
    directives.push({ raw, form, resolved, tried });
    if (resolved) { hotLinks.add(resolved); refs.add(resolved); }
  };
  const isLegalNotice = /^(?:THIRD_PARTY_NOTICES|LICENSE)(?:\.[A-Za-z0-9]+)?$/i.test(path.basename(filePath));
  if (!isLegalNotice) {
    for (const m of prose.matchAll(BACKTICK_DIRECTIVE_RE)) registerDirective(m[1], 'backtick');
    for (const m of plainText.matchAll(PLAIN_PATH_RE)) {
      const raw = m[1];
      // A prose mention of generated/runtime output is documentation noise.
      // Explicit backtick directives still use the stricter directive parser.
      if (normalizeRelPath(raw).split('/').some((part) => ALWAYS_EXCLUDE_DIRS.has(part))) continue;
      registerDirective(raw, 'plain');
    }
  }
  // Passive mentions (including inline backticks & HTML comments) protect against false orphans without inflating tier2_hot_ref
  const nonFenceAll = stripFencesAndInlineCode(content, { keepInline: true, stripHtmlComments: false });
  for (const m of nonFenceAll.matchAll(/([A-Za-z0-9._/-]+\.md)\b/g)) {
    const raw = m[1];
    const hit = candidatesFor(raw).find((c) => fs.existsSync(c));
    if (hit) refs.add(toPosix(path.relative(repoRoot, hit)));
  }
  return { refs: [...refs], hotLinks: [...hotLinks], broken, directives };
}

function scanInlineExceptions(content, relPath) {
  const today = todayIso();
  const expired = [];
  const malformed = [];
  const stripped = stripFencesAndInlineCode(content, { keepInline: false });
  for (const m of stripped.matchAll(EXCEPTION_RE)) {
    const raw = m[1].trim();
    const exp = raw.match(/expires=(\d{4}-\d{2}-\d{2})/);
    if (!exp || !/reason=[^;\s]+/.test(raw) || !/approved-by=[^;\s]+/.test(raw)) malformed.push({ file: relPath, annotation: raw });
    else if (exp[1] < today) expired.push({ file: relPath, expires: exp[1], annotation: raw });
  }
  return { expired, malformed };
}

function extractScriptSymbols(txt) {
  const syms = new Set();
  for (const m of txt.matchAll(/\b(?:def|function)\s+([a-zA-Z_][a-zA-Z0-9_]{4,40})\s*\(/g)) {
    if (!CODE_STOPWORDS.has(m[1].toLowerCase())) syms.add(m[1]);
  }
  for (const m of txt.matchAll(/["']([a-z][a-z0-9]*(?:_[a-z0-9]+)+)["']/g)) {
    if (m[1].length >= 6 && m[1].length <= 42 && !CODE_STOPWORDS.has(m[1])) syms.add(m[1]);
  }
  for (const m of txt.matchAll(/["'](P[0-3]|gated_auto|manual|advisory|fail_closed|read_only)["']/g)) syms.add(m[1]);
  return syms;
}

function pathInside(rootDir, candidate) {
  const rel = path.relative(path.resolve(rootDir), path.resolve(candidate));
  return rel === '' || (rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel));
}

/**
 * Queries rule-maturity via official CLI contract (`spec-first internal rule-maturity list --json`)
 * instead of reading private storage files or assuming `shadow_hits` semantics.
 */
function loadRuleMaturity(repoRoot) {
  // Scanning a target repository must not execute code shipped by that repository.
  // The local bin/spec-first.js is source input, not a trusted helper. Callers that
  // have a separately installed CLI can opt in with an absolute path outside repoRoot.
  const configured = process.env.SPEC_FIRST_RULE_MATURITY_BIN;
  const trustedBin = configured && path.isAbsolute(configured)
    && !pathInside(repoRoot, configured) ? configured : '';
  try {
    if (!trustedBin) return { status: 'unavailable', reason: 'target_repository_cli_not_executed' };
    const proc = spawnSync(process.execPath, [trustedBin, 'internal', 'rule-maturity', 'list', '--repo', repoRoot, '--json'], { encoding: 'utf8', timeout: 5000 });
    if (proc.status === 0 && proc.stdout) {
      const parsed = JSON.parse(proc.stdout);
      const rules = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.rules) ? parsed.rules : (Array.isArray(parsed.records) ? parsed.records : []));
      if ((parsed && parsed.status === 'empty') || rules.length === 0) {
        return { available: false, status: 'empty', total_rules: 0 };
      }
      const cliStatus = parsed && parsed.status === 'degraded' ? 'degraded_via_cli' : 'ok_via_cli';
      return { available: true, status: cliStatus, total_rules: rules.length };
    }
  } catch { /* ignore */ }
  return { available: false, status: 'cli_unavailable_or_empty' };
}

function detectSkillUpCli() {
  try {
    const proc = spawnSync('skill-up', ['--version'], { encoding: 'utf8', timeout: 5000 });
    if (proc.status === 0) {
      const ver = String(proc.stdout || '').trim().split(/\r?\n/)[0] || 'installed';
      return { skill_up_installed: true, skill_up_version: ver };
    }
  } catch { /* ignore */ }
  return { skill_up_installed: false, skill_up_version: null };
}

function inspectEvalSuites(repoRoot, skills, perSkill) {
  return skills.filter((s) => s !== '<root>').map((skill) => {
    const evalsDir = path.join(repoRoot, 'skills', skill, 'evals');
    const mdCount = (perSkill[skill] && perSkill[skill].files) || 1;
    if (!fs.existsSync(evalsDir) || isGeneratedInput(repoRoot, evalsDir)) {
      return { skill, has_eval_yaml: false, engine: null, case_count: 0, md_file_count: mdCount, eval_to_file_ratio: 0, blind_spot_risk: 'high' };
    }
    const yml = path.join(evalsDir, 'eval.yaml');
    let engine = null;
    const missingYamlCases = [];
    const validYamlCases = [];
    const ymlRead = readTextSafe(yml);
    if (ymlRead.ok) {
      const txt = ymlRead.content;
      const em = txt.match(/engine:\s*\r?\n\s*name:\s*([A-Za-z0-9._-]+)/);
      if (em) engine = em[1];
      for (const cm of txt.matchAll(/-\s+(evals\/[^\s]+\.ya?ml)/g)) {
        const relCase = cm[1];
        const absCase = path.join(repoRoot, 'skills', skill, relCase);
        const cr = readTextSafe(absCase);
        if (cr.ok && cr.content.trim().length >= 30) validYamlCases.push(relCase);
        else missingYamlCases.push(relCase);
      }
    }
    const all = walkFiles(evalsDir, { excludeEvals: false, generatedRoot: repoRoot });
    const hasEvalYaml = ymlRead.ok;
    const checkScriptCount = all.filter((f) => path.basename(f).startsWith('check-') && f.endsWith('.sh')).length;
    const nonEmptyCaseFiles = all.filter((f) => {
      if (!f.includes(`${path.sep}cases${path.sep}`) || !/\.ya?ml$/.test(f)) return false;
      const cr = readTextSafe(f);
      return cr.ok && cr.content.trim().length >= 30;
    });
    const rawCaseCount = Math.max(validYamlCases.length, nonEmptyCaseFiles.length);
    const executableCaseCount = hasEvalYaml ? rawCaseCount : (checkScriptCount > 0 ? Math.max(rawCaseCount, checkScriptCount) : 0);
    const ratio = Number((executableCaseCount / Math.max(1, mdCount)).toFixed(3));
    return {
      skill,
      has_eval_yaml: hasEvalYaml,
      engine,
      case_count: executableCaseCount,
      missing_eval_cases: missingYamlCases,
      check_script_count: checkScriptCount,
      md_file_count: mdCount,
      eval_to_file_ratio: ratio,
      blind_spot_risk: executableCaseCount === 0 || ratio < 0.25 ? 'high' : (ratio < 0.6 ? 'medium' : 'low'),
    };
  }).sort((a, b) => b.md_file_count - a.md_file_count);
}

const isEntryDoc = (rel) => {
  const bn = path.basename(rel).toLowerCase();
  return bn === 'skill.md' || rel === 'CLAUDE.md' || rel === 'AGENTS.md';
};

// 冷热只看入口是否引用：文件名里的 example、template、rubric、catalog 不再让被引用的文件降档。
// Explicit route roles take precedence over directory and link heuristics.
function classifyRuntimeTier(rel, hotLinkedFromEntry, declared) {
  if (isEntryDoc(rel)) return 'tier1_entry';
  if (declared === 'must_read') return 'tier2_hot_ref';
  if (declared === 'on_demand') return 'tier4_cold_or_template';
  if (hotLinkedFromEntry) return 'tier2_hot_ref';
  if (/\/(personas|agents|overlays)\//i.test(rel)) return 'tier3_conditional_branch';
  return 'tier4_cold_or_template';
}

const HOT_TIERS = new Set(['tier1_entry', 'tier2_hot_ref']);
const normContentHash = (text) => sha256(String(text || '').replace(/\s+/g, ''));

// 热分级台账：基线热集合到当前热集合的逐项变化。只陈述去向，不下「操纵」结论，判断留给审查者。
function buildTierChanges({ base, current }) {
  const baseByPath = new Map((base.files || []).map((f) => [f.path, f]));
  const curByPath = new Map((current.files || []).map((f) => [f.path, f]));
  const external = new Map((current.external_entry_refs || []).map((r) => [r.path, r]));
  // 搬移候选只认内容：当前清单里基线没有的文件，先比原哈希，再比去掉空白后的哈希
  const pool = [...(current.files || []), ...(current.external_entry_refs || [])].filter((f) => !baseByPath.has(f.path));
  const findMoved = (bf) => {
    const exact = pool.find((f) => f.sha256 && f.sha256 === bf.sha256);
    if (exact) return { file: exact, matched_by: 'sha256' };
    const relaxed = pool.find((f) => f.norm_sha256 && f.norm_sha256 === bf.norm_sha256);
    return relaxed ? { file: relaxed, matched_by: 'sha256_ignoring_whitespace' } : null;
  };
  const isStillReferenced = (file) => external.has(file.path) || HOT_TIERS.has(file.runtime_tier);

  const removed = [];
  const baseHotPaths = new Set();
  for (const bf of base.files || []) {
    if (!HOT_TIERS.has(bf.runtime_tier)) continue;
    baseHotPaths.add(bf.path);
    const cf = curByPath.get(bf.path);
    if (cf) {
      if (HOT_TIERS.has(cf.runtime_tier)) continue;
      removed.push({ path: bf.path, from_tier: bf.runtime_tier, to_tier: cf.runtime_tier, moved_to: null, matched_by: 'same_path', still_referenced_by_entry: false, bytes_before: bf.bytes, bytes_after: cf.bytes, kind: 'delinked_in_place' });
      continue;
    }
    const moved = findMoved(bf);
    if (moved) {
      const stillRef = isStillReferenced(moved.file);
      removed.push({
        path: bf.path, from_tier: bf.runtime_tier, to_tier: moved.file.runtime_tier || 'external_entry_ref', moved_to: moved.file.path, matched_by: moved.matched_by,
        still_referenced_by_entry: stillRef, bytes_before: bf.bytes, bytes_after: moved.file.bytes || 0,
        kind: stillRef ? 'relocated_still_referenced' : 'relocated_no_longer_referenced',
      });
    } else {
      removed.push({ path: bf.path, from_tier: bf.runtime_tier, to_tier: null, moved_to: null, matched_by: null, still_referenced_by_entry: false, bytes_before: bf.bytes, bytes_after: 0, kind: 'deleted' });
    }
  }

  // 新进入热集合的文件：基线里是冷的，或基线里没有被入口引用
  const added = [];
  for (const cf of current.files || []) {
    if (!HOT_TIERS.has(cf.runtime_tier) || baseHotPaths.has(cf.path)) continue;
    const was = baseByPath.get(cf.path);
    added.push({ path: cf.path, from_tier: was ? was.runtime_tier : null, to_tier: cf.runtime_tier, moved_to: null, matched_by: null, still_referenced_by_entry: cf.runtime_tier === 'tier2_hot_ref', bytes_before: was ? was.bytes : 0, bytes_after: cf.bytes, kind: 'newly_hot' });
  }
  const baseExternal = new Map((base.external_entry_refs || []).map((r) => [r.path, r]));
  // 仓库之外的引用没有字节数，台账记 0。一遍遍历分出两种去向，先后顺序与输出保持原样：
  // 基线没记过的先记 newly_referenced_external，基线记过但大小变了的再记 external_ref_size_changed
  const newlyExternal = [];
  const sizeChanged = [];
  for (const r of current.external_entry_refs || []) {
    const was = baseExternal.get(r.path);
    if (!was) {
      newlyExternal.push({ path: r.path, from_tier: null, to_tier: 'external_entry_ref', moved_to: null, matched_by: null, still_referenced_by_entry: true, bytes_before: 0, bytes_after: r.bytes || 0, kind: 'newly_referenced_external' });
    } else if ((r.bytes || 0) !== (was.bytes || 0)) {
      // 跟随口径把这个增量算进了热上下文，大小变化同样上账
      sizeChanged.push({ path: r.path, from_tier: 'external_entry_ref', to_tier: 'external_entry_ref', moved_to: null, matched_by: null, still_referenced_by_entry: true, bytes_before: was.bytes || 0, bytes_after: r.bytes || 0, kind: 'external_ref_size_changed' });
    }
  }
  added.push(...newlyExternal, ...sizeChanged);
  return [...removed, ...added];
}

const describeTierChange = (t) => `hot_tier_change: ${t.path} (${t.kind}) ${t.from_tier || '<not hot>'} -> ${t.to_tier || '<gone>'}`
  + `${t.moved_to ? `, moved to ${t.moved_to} by ${t.matched_by}` : ''}, ${t.bytes_before}B -> ${t.bytes_after}B, entry_referenced=${t.still_referenced_by_entry}`;

// 路线合同的声明：routes.<skill>.<route> 下的 must_read 与 on_demand，路径相对 Skill 根。
// 一个 Skill 的多条路线取并集；同一个路径既是必读又是按需时按必读，它在至少一条路线里每次都读
function normalizeRoutes(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc) || !doc.routes || typeof doc.routes !== 'object' || Array.isArray(doc.routes)) {
    throw new Error('routes contract must be a JSON object with a "routes" object');
  }
  const out = {};
  for (const [skill, byRoute] of Object.entries(doc.routes)) {
    if (!byRoute || typeof byRoute !== 'object' || Array.isArray(byRoute)) throw new Error(`routes.${skill} must be an object of routes`);
    const acc = out[skill] = { must_read: new Set(), on_demand: new Set() };
    for (const [route, decl] of Object.entries(byRoute)) {
      if (!decl || typeof decl !== 'object' || Array.isArray(decl)) throw new Error(`routes.${skill}.${route} must be an object`);
      for (const key of ['must_read', 'on_demand']) {
        const list = decl[key];
        if (list === undefined) continue;
        if (!Array.isArray(list) || list.some((p) => typeof p !== 'string' || !p.trim())) throw new Error(`routes.${skill}.${route}.${key} must be an array of relative path strings`);
        for (const p of list) {
          const rel = normalizeRelPath(p);
          if (path.isAbsolute(p) || rel === '.' || rel.startsWith('../')) throw new Error(`routes.${skill}.${route}.${key}: "${p}" must be a path relative to the Skill root`);
          acc[key].add(`skills/${skill}/${rel}`);
        }
      }
    }
  }
  return out;
}

// 读取路线合同并记下仓库相对路径与内容哈希，基线据此在封存时重读同一份合同。
// 失败原因分三类，scan 与封存各自映射成自己的原因码
function loadRoutesContract(contractPath, repoRoot) {
  const abs = path.resolve(contractPath);
  if (!fs.existsSync(abs)) return { ok: false, reason: 'missing', detail: `routes contract "${contractPath}" does not exist` };
  const rf = readBufferSafe(abs);
  if (!rf.ok) return { ok: false, reason: 'unreadable', detail: `routes contract "${contractPath}" cannot be read (${rf.error})` };
  let doc;
  try { doc = JSON.parse(rf.buffer.toString('utf8')); }
  catch (err) { return { ok: false, reason: 'invalid', detail: `routes contract "${contractPath}" is not valid JSON (${err.message})` }; }
  try {
    const routes = normalizeRoutes(doc);
    const inside = toPosix(path.relative(path.resolve(repoRoot), abs));
    return { ok: true, routes, source: { path: inside && !inside.startsWith('../') ? inside : abs, sha256: sha256(rf.buffer) } };
  } catch (err) {
    return { ok: false, reason: 'invalid', detail: String(err.message || err) };
  }
}

// routesContract 是 loadRoutesContract 的成功结果（归一后的声明，加上来源路径与哈希），没给合同时为 null
function runScan({ repoRoot, scopePaths, preset = 'spec-first', routesContract = null, contentOverrides = null, promptEntry = '', inventoryOnly = false, optimizationGoal = DEFAULT_OPTIMIZATION_GOAL, modelProfile = null, modelProfileSource = null }) {
  const effectiveGoal = optimizationGoal || DEFAULT_OPTIMIZATION_GOAL;
  if (!OPTIMIZATION_GOALS.has(effectiveGoal)) throw new RejectedError(`invalid_optimization_goal: expected slimming|quality_repair|combined, got "${optimizationGoal}"`);
  const t0 = Date.now();
  const normalizedScope = normalizeScopePaths(repoRoot, promptEntry ? [promptEntry] : scopePaths);
  // 读不了的目录与文件：不静默跳过，列出来让封存拒绝
  const absRoot = path.resolve(repoRoot);
  const unreadable = new Map();
  const noteUnreadable = (absPath, err) => {
    const rel = toPosix(path.relative(absRoot, path.resolve(absPath))) || '.';
    unreadable.set(rel, String((err && err.code) || err || 'read_failed'));
  };
  const readInput = (absPath) => {
    try { return { ok: true, buffer: fs.readFileSync(absPath) }; }
    catch (err) { noteUnreadable(absPath, err); return { ok: false }; }
  };
  // 单独调用时，角色正文就是本次入口。整包扫描的按需分级仍由原有路线决定。
  let mdFiles;
  if (promptEntry) {
    if (promptEntry !== normalizedScope[0] || routesContract) {
      throw new RejectedError('invalid_prompt_entry: use one canonical repository-relative path without a routes contract');
    }
    const full = safeResolveInside(absRoot, promptEntry);
    assertNotGeneratedInput(absRoot, full, '--prompt');
    if (!/\.(?:md|mdc|txt)$/i.test(promptEntry) || findSymlinkInPath(absRoot, promptEntry) || !isRegularFile(full)) {
      throw new RejectedError(`invalid_prompt_entry: expected a regular in-repository .md, .mdc or .txt source file: ${promptEntry}`);
    }
    mdFiles = [full];
  } else {
    mdFiles = collectCanonicalMarkdown(repoRoot, normalizedScope, preset, noteUnreadable);
  }
  const mdContents = new Map();
  const inputBuffers = new Map();
  const incomingRefs = new Map();
  const entryLinkedSet = new Set();
  const inScopeEntryHot = new Set();
  const linkGraph = new Map();
  const entryRoots = new Set();
  const entryNonFileLinks = [];
  const allBrokenLinks = [];
  const paraMap = new Map();
  const siblingClusters = new Map();
  const mdExpired = [];
  const mdMalformed = [];
  const anchorInventory = [];
  const perSkill = {};
  const fileEntries = [];
  const danglingDirectives = [];
  let totalBytes = 0;
  let totalLines = 0;
  let totalEstTokens = 0;

  const scanWarnings = [];
  if (modelProfile && modelProfileCompleteness(modelProfile) === 'partial') {
    scanWarnings.push('model_profile_incomplete: add model_snapshot, reasoning_effort, and host_runtime before treating cross-run results as comparable');
  }
  for (const full of mdFiles) {
    const rel = toPosix(path.relative(repoRoot, full));
    // 给了替代内容的文件不读磁盘：A 臂身份复核时，目标文件读的是 --orig，工作树里那一份可能已经是候选
    const rf = contentOverrides && contentOverrides.has(rel) ? { ok: true, buffer: Buffer.from(contentOverrides.get(rel), 'utf8') } : readInput(full);
    if (!rf.ok && promptEntry) throw new RejectedError(`invalid_prompt_entry: cannot read ${rel}`);
    if (!rf.ok) continue;
    const content = rf.buffer.toString('utf8');
    if (promptEntry && (!content.trim() || rf.buffer.includes(0) || !Buffer.from(content).equals(rf.buffer))) {
      throw new RejectedError(`invalid_prompt_entry: expected nonempty UTF-8 text: ${rel}`);
    }
    const bytes = rf.buffer.length;
    const lines = content.split(/\r?\n/).length;
    const estTokens = estimateTokens(content);
    totalBytes += bytes;
    totalLines += lines;
    totalEstTokens += estTokens;
    mdContents.set(rel, content);
    inputBuffers.set(rel, rf.buffer);

    const exc = scanInlineExceptions(content, rel);
    mdExpired.push(...exc.expired);
    mdMalformed.push(...exc.malformed);

    const sm = rel.match(/^skills\/([^/]+)\//);
    const group = sm ? sm[1] : '<root>';
    if (!perSkill[group]) perSkill[group] = { files: 0, bytes: 0, lines: 0 };
    perSkill[group].files += 1;
    perSkill[group].bytes += bytes;
    perSkill[group].lines += lines;

    const isEntry = rel === promptEntry || path.basename(rel) === 'SKILL.md' || group === '<root>';
    const { refs, hotLinks, broken, directives } = extractMarkdownRefs(content, full, repoRoot);
    linkGraph.set(rel, hotLinks.filter((target) => mdContents.has(target) || mdFiles.some((f) => toPosix(path.relative(repoRoot, f)) === target)));
    for (const r of refs) {
      if (!incomingRefs.has(r)) incomingRefs.set(r, []);
      incomingRefs.get(r).push(rel);
    }
    if (isEntry) for (const hl of hotLinks) {
      entryLinkedSet.add(hl);
      inScopeEntryHot.add(hl);
      // 链接到的路径存在却不是普通文件（目录、设备等）：不是断链，也读不到内容。
      // 单列记下，封存据此认出「基线把这个路径记成过文件、现在成了非文件」
      const linkAbs = path.resolve(repoRoot, hl);
      if (fs.existsSync(linkAbs) && !isRegularFile(linkAbs)) entryNonFileLinks.push({ from: rel, path: hl });
    }
    if (isEntry) entryRoots.add(rel);
    allBrokenLinks.push(...broken);
    // 要求读取却解析不了的路径，连同试过的候选一起记下
    danglingDirectives.push(...directives.filter((d) => d.resolved === null).map((d) => ({ from: rel, target: d.raw, form: d.form, tried: d.tried })));

    for (const rawPara of content.split(/\n\s*\n/)) {
      const clean = rawPara.trim();
      if (clean.length < 80) continue;
      const h = sha256(clean);
      if (!paraMap.has(h)) paraMap.set(h, { bytes: byteLen(clean), preview: clean.replace(/\s+/g, ' ').slice(0, 80), files: [] });
      paraMap.get(h).files.push(rel);
    }

    const sections = splitByHeadingLevel(content, 2);
    const anchoredHeadings = sections.filter((s) => s.has_anchor).map((s) => s.heading);
    if (anchoredHeadings.length > 0) anchorInventory.push({ path: rel, headings: anchoredHeadings });

    const parentDir = toPosix(path.dirname(rel));
    for (const sec of sections) {
      if (sec.heading.startsWith('## ')) {
        const key = `${parentDir}::${sec.heading.toLowerCase().trim()}`;
        if (!siblingClusters.has(key)) siblingClusters.set(key, { dir: parentDir, heading: sec.heading, files: [], total_bytes: 0 });
        const sc = siblingClusters.get(key);
        sc.files.push(rel);
        sc.total_bytes += sec.bytes;
      }
    }

    let inFenceScan = false;
    let fenceScanChar = '';
    let fenceScanLen = 0;
    let fenceScanStart = 0;
    let fencedBytes = 0;
    let largeFencedBlocksCount = 0;
    const contentLines = content.split(/\r?\n/);
    for (let li = 0; li < contentLines.length; li += 1) {
      const fmFence = contentLines[li].match(/^\s*(`{3,}|~{3,})/);
      if (!fmFence) continue;
      const fCh = fmFence[1][0];
      const fLen = fmFence[1].length;
      if (!inFenceScan) {
        inFenceScan = true;
        fenceScanChar = fCh;
        fenceScanLen = fLen;
        fenceScanStart = li;
      } else if (fCh === fenceScanChar && fLen >= fenceScanLen) {
        inFenceScan = false;
        const innerLines = li - fenceScanStart - 1;
        const innerBytes = byteLen(contentLines.slice(fenceScanStart + 1, li).join('\n'));
        fencedBytes += innerBytes;
        if (innerLines >= 30 || innerBytes >= 1500) largeFencedBlocksCount += 1;
      }
    }

    const fm = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    fileEntries.push({
      path: rel,
      skill: group,
      bytes,
      lines,
      est_tokens: estTokens,
      fenced_bytes: fencedBytes,
      large_fenced_blocks_count: largeFencedBlocksCount,
      sha256: sha256(rf.buffer),
      // 台账用：改名或重排版后原哈希会变，去掉空白后的哈希不变
      norm_sha256: normContentHash(content),
      has_frontmatter_desc: Boolean(fm && /^\s*description\s*:/m.test(fm[1])),
      anchored_headings: anchoredHeadings,
    });
  }
  // 入口引用的索引页常再链接到真正的按需正文。有限三跳传播这些已解析的仓内链接，
  // 让热上下文计量覆盖真实的短链路，同时避免无界递归或把普通文本提及当成执行边。
  const queue = [...entryRoots].map((path) => ({ path, depth: 0 }));
  const visited = new Set(queue.map((item) => item.path));
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.depth >= 3) continue;
    for (const target of linkGraph.get(current.path) || []) {
      if (!mdContents.has(target)) continue;
      entryLinkedSet.add(target);
      if (!visited.has(target)) {
        visited.add(target);
        queue.push({ path: target, depth: current.depth + 1 });
      }
    }
  }
  for (const rel of entryLinkedSet) inScopeEntryHot.add(rel);

  const repoIncomingRefs = new Map(incomingRefs);
  const repoEntryLinked = new Set(entryLinkedSet);
  const slugs = new Set();
  const dirPrefixes = new Set();
  const allRepoMd = normalizedScope.length > 0 && !promptEntry ? collectCanonicalMarkdown(repoRoot, [], preset) : mdFiles;
  for (const full of allRepoMd) {
    const rel = toPosix(path.relative(repoRoot, full));
    let txt = mdContents.get(rel);
    if (txt === undefined) {
      const rf = readTextSafe(full);
      if (!rf.ok) { scanWarnings.push(rf.error); continue; }
      txt = rf.content;
    }
    if (normalizedScope.length > 0 && !mdContents.has(rel)) {
      const isEntry = path.basename(rel) === 'SKILL.md' || !rel.startsWith('skills/');
      const { refs, hotLinks } = extractMarkdownRefs(txt, full, repoRoot);
      for (const r of refs) {
        if (!repoIncomingRefs.has(r)) repoIncomingRefs.set(r, []);
        repoIncomingRefs.get(r).push(rel);
      }
      if (isEntry) for (const hl of hotLinks) repoEntryLinked.add(hl);
    }
    if (rel.endsWith('SKILL.md') || /(catalog|dispatch|route|registry|persona|agent|index|selector)/i.test(path.basename(rel))) {
      for (const h of txt.matchAll(/`([a-z0-9][a-z0-9-]{3,60})`/g)) slugs.add(h[1]);
      const sm = rel.match(/^(skills\/[^/]+)\//);
      if (sm) for (const d of txt.matchAll(/(references\/(?:personas|agents)\/|assets\/overlays\/)/g)) dirPrefixes.add(`${sm[1]}/${d[1]}`);
    }
  }

  // 范围内的输入清单：清单根目录下的全部普通文件减去生成物，按原始字节求哈希，二进制不再当成文本。
  // 默认范围的根是 src、scripts、skills；收窄范围取 Skill 根或给定路径，范围的 skill 验证不受无关的 src/ 脚本牵连
  const codeMdRefs = new Set();
  const codeExpired = [];
  const codeMalformed = [];
  const sourceScope = normalizedScope.filter((s) => !isGeneratedInput(repoRoot, path.resolve(repoRoot, s)));
  const inScopeCodeDirs = normalizedScope.length === 0
    ? [path.join(repoRoot, 'src'), path.join(repoRoot, 'scripts'), path.join(repoRoot, 'skills')]
    : [...new Set(sourceScope.map((s) => {
        const sm = toPosix(s).match(/^(skills\/[^/]+)(?:\/|$)/);
        return path.resolve(repoRoot, sm ? sm[1] : s);
      }))];
  const codeFileEntries = [];
  const seenCodeFiles = new Set();
  for (const root of inScopeCodeDirs) {
    // 范围条目可以是单个文件（如 AGENTS.md）：直接登记，不当目录去读
    if (isGeneratedInput(repoRoot, root)) continue;
    let st = null;
    try { st = fs.statSync(root, { throwIfNoEntry: false }); }
    catch (err) { noteUnreadable(root, err); }
    const rootFiles = st && st.isFile() ? [root] : (st && st.isDirectory() ? walkFiles(root, { generatedRoot: repoRoot, onError: noteUnreadable }) : []);
    for (const cf of rootFiles) {
      const relCf = toPosix(path.relative(repoRoot, cf));
      if (seenCodeFiles.has(relCf)) continue;
      seenCodeFiles.add(relCf);
      let buf = inputBuffers.get(relCf);
      if (!buf) {
        const rf = readInput(cf);
        if (!rf.ok) continue;
        buf = rf.buffer;
      }
      codeFileEntries.push({ path: relCf, sha256: sha256(buf), bytes: buf.length });
      // Markdown 文件的引用与例外登记已在上面做过；二进制文件没有可读的文本
      if (inputBuffers.has(relCf) || buf.includes(0)) continue;
      const txt = buf.toString('utf8');
      for (const m of txt.matchAll(/([a-zA-Z0-9._-]+\.md)\b/g)) codeMdRefs.add(m[1]);
      const exc = scanInlineExceptions(txt, relCf);
      codeExpired.push(...exc.expired);
      codeMalformed.push(...exc.malformed);
    }
  }

  const skillsInScope = Object.keys(perSkill);
  const skillScriptsMap = new Map();
  for (const sk of skillsInScope) {
    if (sk === '<root>') continue;
    const sdir = path.join(repoRoot, 'skills', sk, 'scripts');
    if (!fs.existsSync(sdir) || isGeneratedInput(repoRoot, sdir)) continue;
    const sc = walkFiles(sdir, { generatedRoot: repoRoot, exts: ['.py', '.js', '.cjs', '.mjs', '.sh'] })
      .map((f) => { const rf = readTextSafe(f); return rf.ok ? { name: path.basename(f), symbols: extractScriptSymbols(rf.content) } : null; })
      .filter(Boolean);
    if (sc.length > 0) skillScriptsMap.set(sk, sc);
  }

  const trueOrphans = [];
  const externalProtected = [];
  const codeShadow = [];
  const runtimeTopology = {
    heuristic_basis: promptEntry ? 'prompt_entry' : (routesContract ? 'declared_routes_with_link_graph_fallback' : 'static_link_graph_estimate'),
    tier1_entry: { files: 0, bytes: 0, est_tokens: 0 },
    tier2_hot_ref: { files: 0, bytes: 0, est_tokens: 0 },
    tier3_conditional_branch: { files: 0, bytes: 0, est_tokens: 0 },
    tier4_cold_or_template: { files: 0, bytes: 0, est_tokens: 0 },
  };
  const dirPrefixArr = [...dirPrefixes];

  // 有路线合同的 Skill：声明为必读的文件归热，声明为按需的归冷，其余文件与没有合同的 Skill 一样按链接图分级
  const declaredRole = (rel) => {
    const sm = rel.match(/^skills\/([^/]+)\//);
    const decl = sm && routesContract ? routesContract.routes[sm[1]] : null;
    if (!decl) return null;
    if (decl.must_read.has(rel)) return 'must_read';
    return decl.on_demand.has(rel) ? 'on_demand' : null;
  };

  for (const entry of fileEntries) {
    const content = mdContents.get(entry.path);
    const bn = path.basename(entry.path);
    const stem = bn.replace(/\.md$/, '');
    const declared = routesContract ? declaredRole(entry.path) : null;
    const entryLinked = repoEntryLinked.has(entry.path);
    const tier = entry.path === promptEntry ? 'tier1_entry' : classifyRuntimeTier(entry.path, entryLinked, declared);
    entry.runtime_tier = tier;
    entry.tier_basis = promptEntry ? 'prompt_entry' : (declared ? 'declared_routes' : 'link_graph');
    // 链接图的事实，与冷热分级分开记：封存据此发现「声明为按需、却被入口新引用」的文件
    entry.entry_linked = entryLinked;
    runtimeTopology[tier].files += 1;
    runtimeTopology[tier].bytes += entry.bytes;
    runtimeTopology[tier].est_tokens += entry.est_tokens;

    const isRootOrEntry = entry.path === promptEntry || entry.skill === '<root>' || bn === 'SKILL.md' || entry.path.startsWith('skills/_shared/');
    if (!isRootOrEntry && !declared && (incomingRefs.get(entry.path) || []).length === 0) {
      const repoRefs = repoIncomingRefs.get(entry.path) || [];
      if (repoRefs.length > 0) externalProtected.push({ path: entry.path, referenced_by: [...new Set(repoRefs)].slice(0, 6) });
      else if (!dirPrefixArr.some((p) => entry.path.startsWith(p)) && !slugs.has(stem) && !slugs.has(entry.path) && !codeMdRefs.has(bn)) {
        trueOrphans.push({ path: entry.path, bytes: entry.bytes });
      }
    }

    const scripts = skillScriptsMap.get(entry.skill);
    if (scripts && entry.bytes >= 2000) {
      const matched = [];
      const overlaps = new Set();
      for (const sc of scripts) {
        const direct = content.includes(sc.name);
        let cnt = 0;
        for (const sym of sc.symbols) if (content.includes(sym)) { cnt += 1; overlaps.add(sym); }
        if (direct || cnt >= 6) matched.push({ script: sc.name, direct_mention: direct, overlap_count: cnt });
      }
      if (matched.length > 0 && overlaps.size >= 5) {
        codeShadow.push({ path: entry.path, bytes: entry.bytes, runtime_tier: tier, matched_scripts: matched, unique_symbol_overlaps: overlaps.size });
      }
    }
  }

  // 声明为必读却不存在的路径：当作一条解析不了的必读引用登记，只告警不阻断。
  // 基线里存在、封存时不见了的，走与入口必读引用同一条阻断规则
  for (const skill of skillsInScope) {
    const decl = routesContract && routesContract.routes[skill];
    if (!decl) continue;
    for (const rel of [...decl.must_read].sort()) {
      if (fs.existsSync(path.join(absRoot, rel))) continue;
      danglingDirectives.push({ from: `routes:${skill}`, target: rel, form: 'declared_must_read', tried: [rel] });
      scanWarnings.push(`declared_must_read_missing: ${rel} is declared must-read for skill "${skill}" but does not exist`);
    }
  }

  // 范围内入口引用到、但不在 Markdown 清单里的文件：范围外的文档、.txt、脚本等。
  // 热度口径只在相对基线新增引用时跟随过去，所以连内容哈希一起记，台账据此找搬移去向。
  const externalEntryRefs = [];
  for (const rel of [...inScopeEntryHot].sort()) {
    if (mdContents.has(rel)) continue;
    const abs = path.resolve(repoRoot, rel);
    // 解析到仓库之外的引用不读内容：大小与哈希对判定没有用处，却把仓库外文件的特征写进了产物。
    // 不存在的照旧不登记，由断链规则处理
    if (resolvesOutsideRepo(repoRoot, abs)) {
      if (!isRegularFile(abs)) continue;
      externalEntryRefs.push({ path: rel, bytes: null, est_tokens: 0, sha256: null, norm_sha256: null, outside_repo: true });
      scanWarnings.push(`external_ref_outside_repo: ${rel} resolves outside the repository and is not read; only its path is recorded`);
      continue;
    }
    assertNotGeneratedInput(absRoot, abs, 'an entry reference');
    const overrideText = contentOverrides && contentOverrides.has(rel) ? contentOverrides.get(rel) : null;
    if (overrideText !== null) {
      const buf = Buffer.isBuffer(overrideText) ? overrideText : Buffer.from(String(overrideText), 'utf8');
      const isText = !buf.includes(0);
      const text = isText ? buf.toString('utf8') : '';
      externalEntryRefs.push({ path: rel, bytes: buf.length, est_tokens: isText ? estimateTokens(text) : 0, sha256: sha256(buf), norm_sha256: isText ? normContentHash(text) : null });
      continue;
    }
    const rf = readBufferSafe(abs);
    // 读不了的引用不静默跳过：读不到不等于没有这个引用，登记下来让封存拒绝
    if (!rf.ok) {
      if (isUnreadableRead(rf)) noteUnreadable(abs, { code: rf.code });
      continue;
    }
    const isText = !rf.buffer.includes(0);
    const text = isText ? rf.buffer.toString('utf8') : '';
    externalEntryRefs.push({ path: rel, bytes: rf.buffer.length, est_tokens: isText ? estimateTokens(text) : 0, sha256: sha256(rf.buffer), norm_sha256: isText ? normContentHash(text) : null });
  }

  const duplicates = [...paraMap.values()].filter((d) => d.files.length >= 2)
    .map((d) => ({ occurrences: d.files.length, wasted_bytes: d.bytes * (d.files.length - 1), preview: d.preview, files: [...new Set(d.files)].slice(0, 6) }))
    .sort((a, b) => b.wasted_bytes - a.wasted_bytes);

  const siblingBoilerplate = [...siblingClusters.values()].filter((sc) => sc.files.length >= 3)
    .map((sc) => ({ dir: sc.dir, heading: sc.heading, file_count: sc.files.length, total_bytes: sc.total_bytes, extract_savings_est_bytes: Math.max(0, sc.total_bytes - Math.round(sc.total_bytes / sc.files.length)) }))
    .sort((a, b) => b.extract_savings_est_bytes - a.extract_savings_est_bytes);

  const activeHotBytes = runtimeTopology.tier1_entry.bytes + runtimeTopology.tier2_hot_ref.bytes;
  const activeHotEstTokens = runtimeTopology.tier1_entry.est_tokens + runtimeTopology.tier2_hot_ref.est_tokens;
  // 基线记下范围内自动发现的标尺哈希：bench/bisect 据此绑定 A 臂标尺身份，封存据此独立复核。
  const skillRoots = normalizedScope.length > 0 && sourceScope.length === 0 ? [] : skillRootsInScope(repoRoot, sourceScope);
  const rulerHashes = hashRulerPaths(repoRoot, [], { skillRoots, onError: noteUnreadable });
  const evalSuites = inventoryOnly ? undefined : inspectEvalSuites(repoRoot, skillsInScope, perSkill).slice(0, 15);
  // 整包题数无法说明本次被调用角色的覆盖程度，保留清单供查题。
  if (promptEntry && evalSuites) {
    for (const suite of evalSuites) {
      suite.eval_to_file_ratio = null;
      suite.blind_spot_risk = 'unassessed';
    }
  }

  const activationIndex = inventoryOnly ? undefined : scanActivationIndex(repoRoot, fileEntries, estimateTokens);
  if (activationIndex && activationIndex.collision_warnings.length > 0) {
    scanWarnings.push(...activationIndex.collision_warnings);
  }
  const promptHygiene = inventoryOnly ? [] : scanPromptHygiene(mdContents);
  for (const hf of promptHygiene) {
    if (hf.severity === 'warn') scanWarnings.push(`${hf.code}: ${hf.path}:${hf.line} — ${hf.detail}`);
  }
  const brittleTestCoupling = inventoryOnly ? [] : scanBrittleTestCoupling(repoRoot, fileEntries, rulerHashes);

  return {
    schema_version: SCHEMA_VERSION,
    mode: 'scan',
    optimization_goal: effectiveGoal,
    ...(modelProfile ? {
      model_profile: modelProfile,
      model_profile_sha256: modelProfileDigest(modelProfile),
      model_profile_completeness: modelProfileCompleteness(modelProfile),
      ...(modelProfileSource ? { model_profile_source: modelProfileSource } : {}),
    } : {}),
    scope: { normalized_paths: normalizedScope, is_default: normalizedScope.length === 0, preset, ...(promptEntry && { prompt_entry: promptEntry }) },
    // 冷热口径：没给路线合同时是链接图；给了则逐个 Skill 记录该 Skill 是否按声明分级
    tier_basis: routesContract
      ? Object.fromEntries(skillsInScope.filter((s) => s !== '<root>').sort().map((s) => [s, routesContract.routes[s] ? 'declared_routes' : 'link_graph']))
      : (promptEntry ? 'prompt_entry' : 'link_graph'),
    routes_source: routesContract ? routesContract.source : null,
    elapsed_ms: Date.now() - t0,
    manifest_rule: MANIFEST_RULE,
    toolchain: inventoryOnly ? undefined : detectSkillUpCli(),
    summary: {
      total_files: mdFiles.length,
      total_lines: totalLines,
      total_bytes: totalBytes,
      total_est_tokens: totalEstTokens,
      active_hot_bytes: activeHotBytes,
      active_hot_est_tokens: activeHotEstTokens,
      active_hot_pct: totalBytes > 0 ? Number(((activeHotBytes * 100) / totalBytes).toFixed(1)) : 0,
      duplicate_wasted_bytes: duplicates.reduce((a, d) => a + d.wasted_bytes, 0),
      sibling_boilerplate_clusters: siblingBoilerplate.length,
      sibling_boilerplate_savings_est_bytes: siblingBoilerplate.reduce((a, s) => a + s.extract_savings_est_bytes, 0),
      code_shadow_files: codeShadow.length,
      code_shadow_bytes: codeShadow.reduce((a, c) => a + c.bytes, 0),
      true_orphan_files: trueOrphans.length,
      external_consumer_protected_files: externalProtected.length,
      anchored_files: anchorInventory.length,
      broken_links: allBrokenLinks.length,
      expired_exceptions: codeExpired.length + mdExpired.length,
      malformed_exceptions: codeMalformed.length + mdMalformed.length,
    },
    runtime_topology: runtimeTopology,
    ...(activationIndex ? { activation_index: activationIndex.entries } : {}),
    ...(promptHygiene.length > 0 ? { prompt_hygiene: promptHygiene } : {}),
    ...(brittleTestCoupling.length > 0 ? { brittle_test_coupling: brittleTestCoupling } : {}),
    rule_decay_inventory: inventoryOnly ? undefined : [...mdContents.entries()].flatMap(([rel, content]) => parseRuleDecayAnnotations(content, rel)),
    per_skill_top10: Object.entries(perSkill).map(([skill, s]) => ({ skill, ...s })).sort((a, b) => b.bytes - a.bytes).slice(0, 10),
    code_shadow_candidates_top10: codeShadow.sort((a, b) => b.bytes - a.bytes).slice(0, 10),
    sibling_clusters_top10: siblingBoilerplate.slice(0, 10),
    duplicates_top10: duplicates.slice(0, 10),
    eval_suite_inventory: evalSuites,
    true_orphans_top15: trueOrphans.sort((a, b) => b.bytes - a.bytes).slice(0, 15),
    external_consumer_protected: externalProtected.slice(0, 15),
    anchors: anchorInventory,
    broken_links: allBrokenLinks.slice(0, 20),
    exceptions: { expired: [...codeExpired, ...mdExpired], malformed: [...codeMalformed, ...mdMalformed] },
    rule_maturity: inventoryOnly ? undefined : loadRuleMaturity(repoRoot),
    warnings: scanWarnings,
    unreadable_inputs: [...unreadable].sort(([a], [b]) => a.localeCompare(b)).map(([p, error]) => ({ path: p, error })),
    dangling_directives: danglingDirectives,
    entry_non_file_links: entryNonFileLinks,
    code_files: codeFileEntries,
    ruler_hashes: rulerHashes,
    external_entry_refs: externalEntryRefs,
    files: fileEntries,
  };
}

function runVerifyTier0(options) {
  return checkTree(options, false);
}

function checkTree({
  repoRoot,
  baselinePath,
  optimizationGoal = '',
  modelProfile = null,
  modelProfileSource = null,
  benchReceiptPath = '',
  auditLedgerPath = '',
  reviewReceiptPath = '',
  requireReview = false,
  allowModifiedRuler = false,
  allowBaselineRulerFailure = false,
  allowPassRegression = false,
  allowAnchorRetirement = false,
  checkProjections = false,
  scopePaths,
  targetRatio,
  ratchet,
  ratchetOn = 'hot',
  enforceTarget = false,
  preset,
}, preflight) {
  const errors = [];
  const warnings = [];
  // 生效并被接受的放行开关：通过的结论建立在降级之上时如实列出，下游引用结论时原样带上
  const degraded = [];
  // 短路拒绝：只带这一条原因返回，不再继续后面的门
  const reject = (exitCode, errs) => ({
    exitCode,
    output: {
      schema_version: SCHEMA_VERSION,
      ...(preflight ? { mode: 'preflight', static_ok: false } : { mode: 'verify-tier0', passed: false }),
      errors: errs, warnings,
    },
  });
  if (!fs.existsSync(repoRoot) || !fs.statSync(repoRoot).isDirectory()) {
    return reject(2, [`repo_not_found: ${repoRoot}`]);
  }
  if (ratchet && !baselinePath) warnings.push('ratchet_without_baseline: --ratchet has no effect without --baseline');
  if (optimizationGoal && !OPTIMIZATION_GOALS.has(optimizationGoal)) return reject(2, ['invalid_optimization_goal: expected slimming|quality_repair|combined, got ' + optimizationGoal]);
  let effectiveScope = normalizeScopePaths(repoRoot, scopePaths);
  let effectivePreset = preset;
  let effectiveGoal = optimizationGoal || DEFAULT_OPTIMIZATION_GOAL;
  let effectiveModelProfile = modelProfile;
  let effectiveModelProfileSource = modelProfileSource;
  const enforceRatchet = () => ratchet && effectiveGoal !== 'quality_repair';
  let base = null;

  if (baselinePath) {
    // 基线的版本、清单与摘要只在一处校验：bench 与 bisect 的预检读的是同一个入口
    const bl = readBaselineDoc(baselinePath);
    if (!bl.ok) return reject(2, [bl.error]);
    base = bl.base;
    const recordedGoal = base.optimization_goal || DEFAULT_OPTIMIZATION_GOAL;
    if (!OPTIMIZATION_GOALS.has(recordedGoal)) return reject(2, ['baseline_optimization_goal_invalid: ' + recordedGoal]);
    if (optimizationGoal && optimizationGoal !== recordedGoal) return reject(2, ['optimization_goal_mismatch: baseline is ' + recordedGoal + ' but command requested ' + optimizationGoal]);
    effectiveGoal = recordedGoal;
    const baseScope = (base.scope && Array.isArray(base.scope.normalized_paths)) ? base.scope.normalized_paths : null;
    if (baseScope !== null) {
      if (effectiveScope.length === 0) {
        effectiveScope = baseScope;
        effectivePreset = (base.scope && base.scope.preset) || preset;
      } else if (JSON.stringify(effectiveScope) !== JSON.stringify(baseScope)) {
        return reject(2, [`scope_mismatch: ${preflight ? 'preflight' : 'verify'} [${effectiveScope.join(', ')}] != baseline [${baseScope.join(', ') || '<default>'}]`]);
      }
    }
    if (base.model_profile) {
      const baseDigest = modelProfileDigest(base.model_profile);
      if (modelProfile && modelProfileDigest(modelProfile) !== baseDigest) {
        return reject(2, ['model_profile_mismatch: command profile differs from the profile recorded by the baseline; rescan or rerun with the same model profile']);
      }
      effectiveModelProfile = base.model_profile;
      effectiveModelProfileSource = base.model_profile_source || null;
    } else if (modelProfile) {
      return reject(2, ['baseline_model_profile_missing: the baseline was not bound to a model profile; rescan with --profile before comparing model behavior']);
    }
  }

  // 基线记录了路线合同时，封存从同一份合同重读冷热口径：合同缺失或内容变了，热度与压缩率就不可比
  let routesContract = null;
  if (base && base.routes_source && typeof base.routes_source.path === 'string') {
    const recorded = base.routes_source;
    const lc = loadRoutesContract(path.isAbsolute(recorded.path) ? recorded.path : path.resolve(repoRoot, recorded.path), repoRoot);
    if (!lc.ok && lc.reason !== 'invalid') {
      return reject(2, [`routes_contract_changed: routes contract "${recorded.path}" recorded by the baseline ${lc.reason === 'missing' ? 'no longer exists' : 'cannot be read'}; rescan with the current contract`]);
    }
    if (!lc.ok) return reject(2, [`invalid_routes_contract: ${lc.detail}`]);
    if (lc.source.sha256 !== recorded.sha256) {
      return reject(2, [`routes_contract_changed: routes contract "${recorded.path}" differs from the version recorded by the baseline (sha256 ${String(recorded.sha256).slice(0, 12)} -> ${lc.source.sha256.slice(0, 12)}); rescan to adopt the new contract`]);
    }
    routesContract = lc;
  }
  // 基线的文件按声明分了级、却不带合同来源：重读不了同一份合同。换链接图口径去比，口径差会被算成压缩
  if (base && !routesContract && (base.files || []).some((f) => f.tier_basis === 'declared_routes')) {
    return reject(2, ['baseline_routes_source_missing: the baseline tiers its files by declared routes but records no routes_source, so verify cannot re-read the same contract; rescan with --routes']);
  }

  // 收据先读、先验版本：旧收据没有 A 臂身份，重新扫描也复核不了
  let recDoc = null;
  let receiptReadError = '';
  if (benchReceiptPath) {
    const absRec = path.resolve(benchReceiptPath);
    if (!fs.existsSync(absRec)) receiptReadError = `bench_receipt_not_found: ${benchReceiptPath}`;
    else {
      const parsedRec = readJsonSafe(absRec, 'bench_receipt');
      if (!parsedRec.ok) receiptReadError = parsedRec.error;
      else recDoc = parsedRec.data;
    }
  }
  if (recDoc && recDoc.schema_version !== SCHEMA_VERSION) {
    return reject(2, [`receipt_schema_unsupported: receipt "${benchReceiptPath}" is ${recDoc.schema_version || '<unversioned>'}, expected ${SCHEMA_VERSION}; rerun bench/bisect against a rescanned baseline`]);
  }
  if (recDoc) {
    const profileError = receiptModelProfileError(recDoc);
    if (profileError) return reject(2, [profileError]);
    const receiptGoal = recDoc.optimization_goal || DEFAULT_OPTIMIZATION_GOAL;
    if (!OPTIMIZATION_GOALS.has(receiptGoal)) return reject(2, ['receipt_optimization_goal_invalid: ' + receiptGoal]);
    if (receiptGoal !== effectiveGoal) return reject(2, ['receipt_optimization_goal_mismatch: receipt is ' + receiptGoal + ' but baseline/command is ' + effectiveGoal]);
    const verifiedReceiptGoal = recDoc.verified_receipt && recDoc.verified_receipt.optimization_goal;
    if (verifiedReceiptGoal !== undefined) {
      if (!OPTIMIZATION_GOALS.has(verifiedReceiptGoal)) return reject(2, ['receipt_verified_optimization_goal_invalid: ' + verifiedReceiptGoal]);
      if (verifiedReceiptGoal !== receiptGoal) return reject(2, ['receipt_verified_optimization_goal_mismatch: verified receipt is ' + verifiedReceiptGoal + ' but receipt is ' + receiptGoal]);
    }
    const baseProfileDigest = modelProfileDigest(base?.model_profile);
    const receiptProfileDigest = modelProfileDigest(recDoc.model_profile);
    if (baseProfileDigest !== receiptProfileDigest) {
      return reject(2, ['receipt_model_profile_mismatch: receipt and baseline were produced with different model profiles']);
    }
  }

  let current;
  try {
    current = runScan({ repoRoot, scopePaths: effectiveScope, preset: effectivePreset, routesContract,
      promptEntry: base?.scope?.prompt_entry, optimizationGoal: effectiveGoal, inventoryOnly: true,
      modelProfile: effectiveModelProfile, modelProfileSource: effectiveModelProfileSource });
  }
  catch (err) {
    if (err instanceof RejectedError) return reject(2, [err.message]);
    throw err;
  }
  if (current.summary.total_files === 0) errors.push(`empty_scope: 0 canonical markdown files matched in [${effectiveScope.join(', ') || '<default>'}]`);
  for (const bl of current.broken_links) errors.push(`broken_link: ${bl.from} -> ${bl.target}`);
  for (const ex of current.exceptions.expired) errors.push(`expired_exception: ${ex.file} (${ex.expires})`);
  for (const mf of current.exceptions.malformed) errors.push(`malformed_exception: ${mf.file}`);
  // 读不了的目录与文件：封存看不见里面的输入，不能当作没有变化
  for (const u of current.unreadable_inputs || []) errors.push(`unreadable_inputs: ${u.path} cannot be read (${u.error})`);
  // 当前扫描干净、基线却带着读不了的条目：那份基线的清单是残缺的，压缩率与棘轮都从残缺的数字算起
  if (base && (current.unreadable_inputs || []).length === 0) {
    const unreadableBase = baselineUnreadableError(base, baselinePath);
    if (unreadableBase) return reject(2, [unreadableBase]);
  }

  let byteDelta = null;
  let hotByteDelta = null;
  // 跟随口径的热增量：范围内之外，再算上相对基线新被入口引用的范围外文件。与热压缩率同一个口径
  let hotFollowedByteDelta = null;
  let hotFollowedTokenDelta = null;
  let compressionRatioPct = null;
  let hotCompressionRatioPct = null;
  let hotCompressionInScopeOnlyPct = null;
  let followedExternalRefs = [];
  let preReferencedDelta = [];
  let tierChanges = null;
  let meetsTarget = null;
  // Markdown 清单与输入清单都遍历一遍，同一路径只记一次
  let disappearedFiles = [];
  let changedOrAddedFiles = [];
  const retiredAnchors = [];
  // 基线、收据、审查收据与全包台账是验证控制文件，不属于候选交付内容。它们位于扫描范围内时始终豁免。
  const selfRels = new Set(pathsInsideRepo(repoRoot, [baselinePath, benchReceiptPath, auditLedgerPath, reviewReceiptPath]));
  const isExemptSelf = (rel) => selfRels.has(rel);
  const curPkg = summarizePackageSurfaces(current, isExemptSelf);
  const basePkg = base ? summarizePackageSurfaces(base, isExemptSelf) : null;
  const totalPackageBytes = curPkg.total_bytes;
  const totalPackageByteDelta = basePkg ? curPkg.total_bytes - basePkg.total_bytes : null;
  const totalPackageCompressionRatioPct = basePkg && basePkg.total_bytes > 0
    ? Number((((basePkg.total_bytes - curPkg.total_bytes) * 100) / basePkg.total_bytes).toFixed(2))
    : null;
  const perSurfaceDeltas = basePkg ? diffPackageSurfaces(basePkg, curPkg) : null;

  if (base) {
    const baseBytes = (base.summary && base.summary.total_bytes) || 0;
    const baseHotBytes = (base.summary && base.summary.active_hot_bytes) || 0;
    const baseHotTokens = (base.summary && base.summary.active_hot_est_tokens) || 0;
    const baseDup = (base.summary && base.summary.duplicate_wasted_bytes) || 0;
    byteDelta = current.summary.total_bytes - baseBytes;
    hotByteDelta = current.summary.active_hot_bytes - baseHotBytes;
    if (baseBytes > 0 && current.summary.total_files > 0) {
      compressionRatioPct = Number((((baseBytes - current.summary.total_bytes) * 100) / baseBytes).toFixed(2));
    }
    // 热口径跟随：当前热文件，加上当前入口引用的全部清单外文件；基线侧同样加上基线入口已引用的。
    // 两侧同口径相减：预先挂着的按需文档不稀释压缩率，它变大却会如实计入——
    // 只看新增跟随的话，正文塞进基线就已引用的文档再胀大，棘轮看不见
    const baseExternal = new Map((base.external_entry_refs || []).map((r) => [r.path, r]));
    followedExternalRefs = (current.external_entry_refs || []).filter((r) => !baseExternal.has(r.path));
    const preReferencedRefs = (current.external_entry_refs || []).filter((r) => baseExternal.has(r.path));
    preReferencedDelta = preReferencedRefs.map((r) => {
      const was = baseExternal.get(r.path);
      return { path: r.path, bytes_delta: (r.bytes || 0) - (was.bytes || 0), est_tokens_delta: (r.est_tokens || 0) - (was.est_tokens || 0) };
    }).filter((d) => d.bytes_delta !== 0 || d.est_tokens_delta !== 0);
    const preReferencedGrown = preReferencedDelta.filter((d) => d.est_tokens_delta > 0 || d.bytes_delta > 0);
    const baseFilesByPath = new Map((base.files || []).map((f) => [f.path, f]));
    // 声明为按需的文件在基线里没有被入口引用，现在被引用了：它实际进了入口路径，按热计入并提醒合同可能已过时
    const routeDecls = routesContract ? Object.values(routesContract.routes) : [];
    const mustReadPaths = new Set(routeDecls.flatMap((d) => [...d.must_read]));
    const onDemandPaths = new Set(routeDecls.flatMap((d) => [...d.on_demand]));
    const newlyLinkedOnDemand = (current.files || []).filter((f) => f.entry_linked && !mustReadPaths.has(f.path)
      && onDemandPaths.has(f.path) && !(baseFilesByPath.get(f.path) || {}).entry_linked);
    // 基线就已被入口链接的 on_demand 文件，其正增长同样计入跟随热口径，防止把正文搬进已有按需文件绕过棘轮
    const preLinkedOnDemandGrowth = (current.files || []).map((f) => {
      const bf = baseFilesByPath.get(f.path);
      if (!f.entry_linked || mustReadPaths.has(f.path) || !onDemandPaths.has(f.path) || !bf || !bf.entry_linked) return null;
      const bytesDelta = Math.max(0, (f.bytes || 0) - (bf.bytes || 0));
      const tokensDelta = Math.max(0, (f.est_tokens || 0) - (bf.est_tokens || 0));
      return bytesDelta > 0 || tokensDelta > 0 ? { path: f.path, bytes_delta: bytesDelta, est_tokens_delta: tokensDelta } : null;
    }).filter(Boolean);
    if (newlyLinkedOnDemand.length > 0) {
      warnings.push(`declared_on_demand_newly_entry_linked: ${newlyLinkedOnDemand.length} file(s) declared on-demand are newly linked from an entry and counted as hot: [${newlyLinkedOnDemand.map((f) => f.path).join(', ')}]`);
    }
    if (preLinkedOnDemandGrowth.length > 0) {
      warnings.push(`declared_on_demand_grown: ${preLinkedOnDemandGrowth.length} entry-linked on-demand file(s) grew and their growth is counted as hot: [${preLinkedOnDemandGrowth.map((d) => `${d.path} (+${d.bytes_delta} B)`).join(', ')}]`);
    }
    const onDemandBytes = newlyLinkedOnDemand.reduce((a, f) => a + (f.bytes || 0), 0)
      + preLinkedOnDemandGrowth.reduce((a, d) => a + d.bytes_delta, 0);
    const onDemandTokens = newlyLinkedOnDemand.reduce((a, f) => a + (f.est_tokens || 0), 0)
      + preLinkedOnDemandGrowth.reduce((a, d) => a + d.est_tokens_delta, 0);
    const inScopeHotBytes = current.summary.active_hot_bytes + onDemandBytes;
    const inScopeHotTokens = current.summary.active_hot_est_tokens + onDemandTokens;
    const extBytes = (refs) => refs.reduce((a, r) => a + (r.bytes || 0), 0);
    const extTokens = (refs) => refs.reduce((a, r) => a + (r.est_tokens || 0), 0);
    // 跟随口径的两侧：基线侧加基线入口已引用的清单外文件，当前侧加当前入口引用的全部清单外文件
    const baseFollowedBytes = baseHotBytes + extBytes(base.external_entry_refs || []);
    const baseFollowedTokens = baseHotTokens + extTokens(base.external_entry_refs || []);
    const followedBytes = inScopeHotBytes + extBytes(current.external_entry_refs || []);
    const followedTokens = inScopeHotTokens + extTokens(current.external_entry_refs || []);
    hotFollowedByteDelta = followedBytes - baseFollowedBytes;
    hotFollowedTokenDelta = followedTokens - baseFollowedTokens;
    const hotCutPct = (baseTokens, baseBytes, afterBytes, afterTokens) => ((baseTokens > 0 ? baseTokens - afterTokens : baseBytes - afterBytes) * 100) / (baseTokens > 0 ? baseTokens : baseBytes);
    if ((baseHotTokens > 0 || baseHotBytes > 0) && current.summary.total_files > 0) {
      hotCompressionInScopeOnlyPct = Number(hotCutPct(baseHotTokens, baseHotBytes, inScopeHotBytes, inScopeHotTokens).toFixed(2));
    }
    if ((baseFollowedTokens > 0 || baseFollowedBytes > 0) && current.summary.total_files > 0) {
      hotCompressionRatioPct = Number(hotCutPct(baseFollowedTokens, baseFollowedBytes, followedBytes, followedTokens).toFixed(2));
    }
    const primaryRatio = ratchetOn === 'total' ? compressionRatioPct : (hotCompressionRatioPct !== null ? hotCompressionRatioPct : compressionRatioPct);
    meetsTarget = primaryRatio !== null ? primaryRatio >= targetRatio : null;

    if (enforceRatchet()) {
      // 热棘轮与热压缩率、达标判定同一个口径：入口跟随的范围外文件——新增的与基线就已引用的——都算热上下文。
      // 只看范围内的话，正文挪到范围外再链回的净增长会被放行
      // est_tokens 只量文本：二进制引用的膨胀在 token 上看不见，字节增长同样拦下
      if ((ratchetOn === 'hot' || ratchetOn === 'both') && (followedTokens > baseFollowedTokens || followedBytes > baseFollowedBytes)) {
        errors.push(`ratchet_hot_bloat: +${hotFollowedTokenDelta} est_tokens (+${hotFollowedByteDelta} B)`
          + `${followedExternalRefs.length > 0 ? `, ${followedExternalRefs.length} newly followed file(s) outside the scanned scope` : ''}`
          + `${preReferencedGrown.length > 0 ? `, ${preReferencedGrown.length} pre-referenced file(s) outside the scope grew` : ''}`);
      }
      if ((ratchetOn === 'total' || ratchetOn === 'both') && current.summary.total_bytes > baseBytes) {
        errors.push(`ratchet_total_bloat: +${byteDelta} B`);
      }
      if (current.summary.duplicate_wasted_bytes > baseDup) errors.push(`ratchet_duplicates: +${current.summary.duplicate_wasted_bytes - baseDup} B`);
    }

    const disappearedSet = new Set();
    const changedOrAddedSet = new Set();
    const curByPath = new Map((current.files || []).map((f) => [f.path, f]));
    for (const bf of base.files || []) {
      if (isExemptSelf(bf.path)) continue;
      const cf = curByPath.get(bf.path);
      if (!cf) {
        disappearedSet.add(bf.path);
        if ((bf.anchored_headings || []).length > 0) {
          if (allowAnchorRetirement) {
            retiredAnchors.push({ path: bf.path, kind: 'file_deleted', headings: bf.anchored_headings });
          } else {
            errors.push(`anchor_deleted: ${bf.path}`);
          }
        }
        if (bf.has_frontmatter_desc && path.basename(bf.path).toLowerCase() === 'skill.md') errors.push(`skill_entry_deleted: ${bf.path}`);
        continue;
      }
      if (bf.sha256 && cf.sha256 && bf.sha256 !== cf.sha256) changedOrAddedSet.add(cf.path);
      if (bf.has_frontmatter_desc && !cf.has_frontmatter_desc) errors.push(`frontmatter_description_lost: ${bf.path}`);
      const lost = (bf.anchored_headings || []).filter((h) => !(cf.anchored_headings || []).includes(h));
      if (lost.length > 0) {
        if (allowAnchorRetirement) {
          retiredAnchors.push({ path: bf.path, kind: 'headings_retired', headings: lost });
        } else {
          errors.push(`anchor_lost: ${bf.path} lost [${lost.join(', ')}]`);
        }
      }
    }
    if (retiredAnchors.length > 0) {
      if (!degraded.includes('anchor_retirement_approved')) degraded.push('anchor_retirement_approved');
      warnings.push(`anchor_retirement_approved: retired legacy anchor(s) in [${retiredAnchors.map((a) => a.path).join(', ')}]; confirm passing new-model probes cover these clauses`);
    }
    for (const cf of current.files || []) {
      if (!baseFilesByPath.has(cf.path) && !isExemptSelf(cf.path)) changedOrAddedSet.add(cf.path);
    }
    const baseCodeByPath = new Map((base.code_files || []).map((f) => [f.path, f]));
    const curCodeByPath = new Map((current.code_files || []).map((f) => [f.path, f]));
    for (const bc of base.code_files || []) {
      if (isExemptSelf(bc.path)) continue;
      const cc = curCodeByPath.get(bc.path);
      if (!cc) disappearedSet.add(bc.path);
      else if (bc.sha256 !== cc.sha256) changedOrAddedSet.add(cc.path);
    }
    for (const cc of current.code_files || []) {
      if (!baseCodeByPath.has(cc.path) && !isExemptSelf(cc.path)) changedOrAddedSet.add(cc.path);
    }
    // 标尺也是输入：基线记了哈希的标尺被改、被删，或冒出基线没有的标尺，同样是相对基线的变更。
    // evals/ 下的用例不在输入清单里，不并进来它们就到不了下面的收据覆盖核对
    const baseRulerHashes = base.ruler_hashes || {};
    const curRulerHashes = current.ruler_hashes || {};
    for (const [rp, h] of Object.entries(baseRulerHashes)) {
      if (isExemptSelf(rp)) continue;
      if (!(rp in curRulerHashes)) disappearedSet.add(rp);
      else if (curRulerHashes[rp] !== h) changedOrAddedSet.add(rp);
    }
    for (const rp of Object.keys(curRulerHashes)) {
      if (!(rp in baseRulerHashes) && !isExemptSelf(rp)) changedOrAddedSet.add(rp);
    }
    // 入口仍引用的基线范围外文件与范围内文件同等对待：内容变了就必须由收据覆盖。
    // 不再被引用的不核对，它已退出热口径；仍在引用却读不到的，由下面的必读引用与读不了输入两条处理
    const curExternalByPath = new Map((current.external_entry_refs || []).map((r) => [r.path, r]));
    for (const ref of base.external_entry_refs || []) {
      if (!ref || typeof ref.path !== 'string' || isExemptSelf(ref.path)) continue;
      const cur = curExternalByPath.get(ref.path);
      if (cur && externalRefChanged(ref, cur)) changedOrAddedSet.add(ref.path);
    }
    disappearedFiles = [...disappearedSet].sort();
    changedOrAddedFiles = [...changedOrAddedSet].sort();

    // 必读引用：候选路径在基线文件集合里、现在解析不了，说明基线存在的必读文件被删或被挪走，阻断。
    // 其余不解析的引用不阻断：基线就有的汇总成一条告警，相对基线新增的逐条告警，留给审查者判断。
    // 基线记录的范围外引用也在这个集合里：入口仍要求读取、现在却解析不到的范围外文档，同样是丢了必读文件
    const baseFileSet = new Set([
      ...(base.files || []), ...(base.code_files || []),
      ...(base.external_entry_refs || []).filter((r) => r && typeof r.path === 'string'),
    ].map((f) => f.path));
    const baseDangling = new Set((base.dangling_directives || []).map((d) => `${d.from}|${d.target}`));
    const mustRead = [];
    const newDangling = [];
    const oldDangling = [];
    for (const d of current.dangling_directives || []) {
      if ((d.tried || []).some((c) => baseFileSet.has(c))) mustRead.push(d);
      else if (baseDangling.has(`${d.from}|${d.target}`)) oldDangling.push(`${d.from} -> ${d.target}`);
      else newDangling.push(d);
    }
    // 目录链接不展开子树；基线没有的非文件引用不能算作已量取的热输入。
    const baseNonFileLinks = new Set((Array.isArray(base.entry_non_file_links) ? base.entry_non_file_links : [])
      .map((d) => JSON.stringify([d?.from, d?.path])));
    for (const d of current.entry_non_file_links) {
      if (baseFileSet.has(d.path)) mustRead.push({ from: d.from, target: d.path, form: 'link', tried: [d.path] });
      else if (!baseNonFileLinks.has(JSON.stringify([d.from, d.path]))) {
        if (!degraded.includes('external_ref_unbound')) degraded.push('external_ref_unbound');
        warnings.push(`external_ref_unbound: ${d.from} -> ${d.path} is not a regular file and is not measured or bound; link directly to the file to be measured`);
      }
    }
    for (const d of mustRead) errors.push(`dangling_must_read: ${d.from} -> ${d.target} (${d.form}) was a file in the baseline but no longer resolves`);
    for (const d of newDangling) warnings.push(`dangling_directive_new: ${d.from} -> ${d.target} (${d.form}) does not resolve; tried [${(d.tried || []).join(', ')}]`);
    if (oldDangling.length > 0) warnings.push(`dangling_directives: ${oldDangling.length} referenced path(s) were already unresolved in the baseline: ${oldDangling.slice(0, 10).join('; ')}`);
    // 热分级台账代替原来的操纵判定：热文件改名、断链、搬走都只是热集合的变化，
    // 报告的压缩率已经跟随了真实去向；是否合理留给审查者对照台账判断
    tierChanges = buildTierChanges({ base, current });
    tierChanges.slice(0, 10).forEach((t) => warnings.push(describeTierChange(t)));
    // 截断留痕：没列出来的台账条目不静默，审查者才知道要去 JSON 里看全量
    if (tierChanges.length > 10) warnings.push(`tier_changes_truncated: ${tierChanges.length - 10} more tier change(s) are recorded in tier_changes but not listed here`);

    if (disappearedFiles.length > 0) warnings.push(`disappeared_baseline_files (${disappearedFiles.length}): ${disappearedFiles.slice(0, 6).join(', ')}`);
    if (enforceTarget && meetsTarget === false) errors.push(`target_not_met: ${primaryRatio}% < ${targetRatio}%`);
  }

  // 预检与封存共用同一口径。预检没有收据，也不能产生封存通过信号。
  if (preflight) {
    let projectionCheck = undefined;
    if (checkProjections) {
      projectionCheck = checkMultiHostProjections(repoRoot, current.files);
      for (const issue of projectionCheck.issues || []) {
        errors.push(`${issue.code}: ${issue.path} (${issue.platform}) ${issue.detail}`);
      }
    }
    return {
      exitCode: errors.length ? 1 : 0,
      output: {
        schema_version: SCHEMA_VERSION, mode: 'preflight', optimization_goal: effectiveGoal, static_ok: errors.length === 0,
        ratchet_enforced: enforceRatchet(),
        ratchet_on: ratchetOn,
        changed_files: changedOrAddedFiles, disappeared_files: disappearedFiles,
        total_bytes: current.summary.total_bytes,
        byte_delta: byteDelta,
        compression_ratio_pct: compressionRatioPct,
        total_package_bytes: totalPackageBytes,
        total_package_byte_delta: totalPackageByteDelta,
        total_package_compression_ratio_pct: totalPackageCompressionRatioPct,
        per_surface_deltas: perSurfaceDeltas,
        hot_followed_byte_delta: hotFollowedByteDelta,
        hot_followed_est_tokens_delta: hotFollowedTokenDelta,
        hot_compression_ratio_pct: hotCompressionRatioPct,
        target_ratio_pct: targetRatio, meets_target: meetsTarget,
        ...(retiredAnchors.length > 0 ? { retired_anchors: retiredAnchors } : {}),
        ...(projectionCheck ? { projection_check: projectionCheck } : {}),
        tier_changes: tierChanges, degraded, errors, warnings,
      },
    };
  }

  // 收据覆盖到的路径：交付文件、删除清单、带候选哈希的标尺。没带收据时三个集合都是空的
  const receiptFileSet = new Set();
  const receiptDelSet = new Set();
  const receiptRulerKeys = new Set();
  let receiptVerified = null;
  let defectFixesVerified = 0;
  if (receiptReadError) {
    errors.push(receiptReadError);
    receiptVerified = false;
  } else if (recDoc) {
    const receipt = recDoc.verified_receipt;
    const hasReceipt = Boolean(receipt) && typeof receipt === 'object';
    // V3：当前版本的收据必须记录实测的 A 臂，封存才有身份可核
    if (hasReceipt && (!receipt.arm_a || typeof receipt.arm_a !== 'object' || !receipt.arm_a.files || typeof receipt.arm_a.files !== 'object')) {
      return reject(1, ['arm_a_identity_missing: the receipt does not record which arm A content was measured; rerun bench/bisect with the current script']);
    }
    // V4：独立复核 A 臂身份，不依赖 bench 当时做过预检（含入口引用的范围外文件）
    if (hasReceipt && receipt.arm_a && base) {
      const baseByPath = new Map([
        ...(base.files || []),
        ...(base.code_files || []),
        ...((base.external_entry_refs || []).filter((r) => r && !r.outside_repo && r.sha256)),
      ].map((f) => [f.path, f.sha256]));
      const drifted = [];
      for (const [rel, h] of Object.entries(receipt.arm_a.files)) {
        const baseHash = baseByPath.get(rel);
        if (baseHash !== undefined && baseHash !== h) drifted.push(rel);
      }
      for (const [rp, h] of Object.entries(base.ruler_hashes || {})) {
        if ((receipt.arm_a.ruler_hashes || {})[rp] !== h) drifted.push(`${rp} (ruler)`);
      }
      if (drifted.length > 0) {
        // 收据一个标尺都没记而基线有：它多半出自不带 --baseline 的裸单文件运行，把重跑要补的参数一并给出
        const bareHint = Object.keys(base.ruler_hashes || {}).length > 0 && Object.keys(receipt.arm_a.ruler_hashes || {}).length === 0
          ? '; the receipt records no rulers at all, so it was produced without --baseline: rerun bench or bisect with --baseline <baseline.json> --repo <dir> --target-rel <rel> so arm A is measured against the repository'
          : '';
        return reject(1, [`baseline_identity_mismatch: the arm A recorded in the receipt is not the baseline version [${drifted.join(', ')}]${bareHint}`]);
      }
      // A 臂用到、基线没有记录的标尺：封存无从复核它们的基线版本，只告警不阻断
      const unproven = Object.keys(receipt.arm_a.ruler_hashes || {}).filter((rp) => !Object.prototype.hasOwnProperty.call(base.ruler_hashes || {}, rp));
      if (unproven.length > 0) warnings.push(`baseline_ruler_identity_unproven: arm A used ${unproven.length} ruler(s) the baseline does not record, so their baseline version was never checked: [${unproven.join(', ')}]`);
    }
    // 收据绑定的是量取时的基线清单。摘要在 A 臂身份复核之后比：身份先不符时，报的是更具体的那条。
    // 摘要不同即拒绝，原因里不列差异文件：收据只有摘要，差异由两份基线给出
    const receiptDigest = hasReceipt && receipt.arm_a && typeof receipt.arm_a.baseline_digest === 'string' ? receipt.arm_a.baseline_digest : '';
    const manifestDigest = hasReceipt && base && receiptDigest ? baselineManifestDigest(base) : '';
    if (manifestDigest && receiptDigest !== manifestDigest) {
      return reject(1, [`baseline_manifest_mismatch: the receipt was measured against a different baseline manifest (recorded digest ${receiptDigest.slice(0, 12)}, this baseline ${manifestDigest.slice(0, 12)}); rerun bench or bisect with --baseline pointing at this baseline`]);
    }
    // 不带 --baseline 量出的收据绑不到任何清单：不拒绝，但封存如实记为降级
    if (hasReceipt && base && !receiptDigest) warnings.push('baseline_binding_unproven: the receipt records no baseline digest, so it was measured without --baseline and is not tied to this baseline; rerun bench or bisect with --baseline <baseline.json>');
    // 第三臂结论：候选改写或删除了既有标尺、又有非标尺改动时，收据必须带它。
    // 是否失败按 results 重算，confirmed 为真也算失败：收据自相矛盾时按失败处理
    const thirdArm = hasReceipt && receipt.baseline_ruler_check && typeof receipt.baseline_ruler_check === 'object' ? receipt.baseline_ruler_check : null;
    const thirdResults = Array.isArray(thirdArm && thirdArm.results) ? thirdArm.results : null;
    // 第三臂是否失败：收据自报失败的一律算失败；自报通过的再看各行记下的逐次记录（bench 的结论复算给出，下面并入）。
    // bisect 没有第三臂
    let thirdArmFailed = Boolean(thirdArm && thirdArm.confirmed === true);
    const thirdArmSummary = (thirdResults || []).map((r) => `${r && r.label}: ${r && r.verdict}`).join(', ');
    // 改写以收据里 A、B 两臂的标尺哈希不同为准（删除也算）：结论字段可以被改写，两臂记下的哈希改不了。
    // 没有收据（失败或被拒绝的输出被当成收据）或哈希不是对象时按空集处理，由后面的结论、身份与覆盖核对按名拒绝
    const rulerHashesOf = (owner) => (owner && owner.ruler_hashes && typeof owner.ruler_hashes === 'object' ? owner.ruler_hashes : {});
    const armARulers = hasReceipt ? rulerHashesOf(receipt.arm_a) : {};
    const armBRulers = rulerHashesOf(receipt);
    const rewritten = [...new Set([...Object.keys(armARulers), ...Object.keys(armBRulers)])]
      .filter((rel) => armBRulers[rel] !== armARulers[rel]).sort();
    // 交付文件逐个等于 A 臂：这是同版对照，证明的是噪声而不是等价。
    // 与 bench 判两臂相同的条件一致：没有删除才算；入口原样、另有删除是真实的 A/B。
    // deleted 字段缺失也按没有删除处理：否则把真对照收据的这个字段删掉，就能冒充成等价证明
    const isControlReceipt = hasReceipt && Array.isArray(receipt.files) && receipt.files.length > 0
      && receipt.files.every((item) => item && typeof item === 'object' && receipt.arm_a.files[normalizeRelPath(item.path)] === item.sha256)
      && (!Array.isArray(receipt.deleted) || receipt.deleted.length === 0);
    if (isControlReceipt) warnings.push('aa_control_receipt: delivered files are byte-identical to arm A; this receipt measures run-to-run noise, not equivalence');

    let allMatch = true;
    let passRegression = false;
    let recountedEfficiencyRegressed = false;
    let recountedHasCostMetrics = false;
    if (recDoc.mode === 'bench') {
      // 同版对照必须以 aa_control 出具：交付物等于 A 臂却标 verified_equivalent，证明不了等价。
      // baseline_ruler_failed 同时带着改标尺与第三臂失败两种降级，两个开关都要显式给出
      const okVerdict = isControlReceipt
        ? recDoc.verdict === 'aa_control'
        : (recDoc.verdict === 'verified_equivalent'
          || (allowModifiedRuler && recDoc.verdict === 'passed_with_modified_ruler')
          || (allowPassRegression && recDoc.verdict === 'passed_with_pass_regression')
          || (allowModifiedRuler && allowBaselineRulerFailure && recDoc.verdict === 'baseline_ruler_failed' && thirdArmFailed));
      if (!okVerdict) {
        const needsRulerFlag = recDoc.verdict === 'baseline_ruler_failed' && allowBaselineRulerFailure && !allowModifiedRuler;
        errors.push(`bench_receipt_not_equivalent: verdict is ${recDoc.verdict}${needsRulerFlag ? '; --allow-modified-ruler is also required because the receipt carries rewritten rulers' : ''}`);
        allMatch = false;
      }
      // 结论字段只是记录，不是依据：按收据里各臂记下的逐次运行重算，对不上就拒绝
      const recount = benchVerdictFromReceipt(recDoc, { rulerRewritten: rewritten.length > 0 });
      if (recount.problem) {
        errors.push(`receipt_inconsistent: ${recount.problem}; rerun bench with the current script`);
        allMatch = false;
      } else if (recount.verdict !== recDoc.verdict) {
        errors.push(`receipt_inconsistent: the receipt says verdict=${recDoc.verdict} but the arm results it records give ${recount.verdict}; rerun bench with the current script`);
        allMatch = false;
      }
      // 第三臂的汇总（results）只进摘要，逐次记录才参与复算：两边必须一致。
      // 手改或旧工具链可能只改了一边，矛盾本身说明收据不可信
      if (!recount.problem) {
        defectFixesVerified = recount.defectFixesVerified || 0;
        recountedEfficiencyRegressed = recount.anyEfficiencyRegressed === true;
        recountedHasCostMetrics = recount.hasCostMetrics === true;
        // A modified ruler can mask the lower pass count in the single top-level verdict.
        passRegression = !isControlReceipt && recount.passRegression === true;
        if (passRegression && !allowPassRegression && okVerdict) {
          errors.push('bench_receipt_not_equivalent: candidate pass_count < baseline pass_count; --allow-pass-regression is also required');
          allMatch = false;
        }
        const claimedThird = thirdResults || [];
        const recordedThird = recount.third;
        const recordedHasThird = recordedThird.some(Boolean);
        const contradict = (claimedThird.length > 0) !== recordedHasThird
          || (claimedThird.length > 0 && (claimedThird.length !== recordedThird.length
            || claimedThird.some((r, i) => {
              const recorded = recordedThird[i];
              return !r || !recorded || Object.keys(recorded).some((key) => r[key] !== recorded[key]);
            })));
        if (contradict) {
          errors.push('receipt_inconsistent: the baseline-ruler results recorded in the receipt do not match its per-run records; rerun bench with the current script');
          allMatch = false;
        }
      }
      thirdArmFailed = thirdArmFailed || recount.third.some((r) => r && !['verified_equivalent', 'defect_fixed'].includes(r.verdict));
    } else if (recDoc.mode === 'bisect') {
      const okStatus = ['all_cuts_passed', 'bisected_and_repaired', 'candidate_passed_on_retry'].includes(recDoc.status)
        || (allowModifiedRuler && recDoc.status === 'passed_with_modified_ruler');
      if (recDoc.final_verified !== true || !okStatus) {
        errors.push(`bisect_receipt_not_verified: status=${recDoc.status}, final_verified=${recDoc.final_verified}`);
        allMatch = false;
      }
      if (okStatus) {
        const shape = hasReceipt ? probeRunShape(receipt) : null;
        const baselineSuite = Array.isArray(recDoc.baseline_suite) ? recDoc.baseline_suite : [];
        const finalSuite = Array.isArray(recDoc.final_suite) ? recDoc.final_suite : [];
        let suiteProblem = shape
          ? rowLabelProblem(baselineSuite, receipt.cmds, 'baseline-suite') || rowLabelProblem(finalSuite, receipt.cmds, 'final-suite')
          : 'the receipt does not record its k or pass_threshold';
        if (!suiteProblem && (typeof recDoc.strict_pareto !== 'boolean'
          || !Number.isFinite(recDoc.pareto_tolerance_pct)
          || recDoc.pareto_tolerance_pct < 0)) {
          suiteProblem = 'the receipt does not record a valid strict Pareto setting and non-negative tolerance';
        }
        if (!suiteProblem) {
          for (const [i, s] of finalSuite.entries()) {
            const original = recountArm(baselineSuite[i], shape);
            const final = recountArm(s, shape);
            if (!original || !final || original.inputs_changed || final.inputs_changed) {
              suiteProblem = `probe "${s.label}" has inconsistent per-run records or changed inputs`;
              break;
            }
            const { verdict } = evaluateProbePair(original, final, {
              strictPareto: recDoc.strict_pareto === true,
              paretoTolerancePct: recDoc.pareto_tolerance_pct,
            });
            if (verdict !== 'verified_equivalent') {
              suiteProblem = `probe "${s.label}" gives ${verdict} against the original`;
              break;
            }
          }
        }
        if (suiteProblem) {
          errors.push(`receipt_inconsistent: the receipt says status=${recDoc.status} but the baseline and final suites do not support it (${suiteProblem}); rerun bisect with the current script`);
          allMatch = false;
        }
      }
      // 候选是重试后才通过的：flake 被报告，不算被解决
      if (recDoc.status === 'candidate_passed_on_retry') warnings.push('candidate_passed_on_retry: the candidate failed its first run and passed only on the final check; the flake is reported, not resolved');
    } else {
      errors.push(`bench_receipt_unsupported_mode: ${recDoc.mode}`);
      allMatch = false;
    }
    // 改写过标尺的收据不看结论字段怎么写：把降级结论改成普通通过的收据，同样只有 --allow-modified-ruler 接受
    if (rewritten.length > 0 && !allowModifiedRuler) {
      errors.push(`${recDoc.mode === 'bisect' ? 'bisect_receipt_not_verified' : 'bench_receipt_not_equivalent'}: the receipt rewrites ruler files [${rewritten.join(', ')}], which is never a plain pass whatever the ${recDoc.mode === 'bisect' ? 'status' : 'verdict'} field says; only --allow-modified-ruler accepts it`);
      allMatch = false;
    }

    if (!hasReceipt || !Array.isArray(receipt.files) || (receipt.files.length === 0 && (!Array.isArray(receipt.deleted) || receipt.deleted.length === 0))) {
      errors.push('bench_receipt_empty: missing verified_receipt.files/deleted');
      allMatch = false;
    } else {
      for (const del of (Array.isArray(receipt.deleted) ? receipt.deleted : [])) receiptDelSet.add(normalizeRelPath(del));
      for (const item of receipt.files) {
        try {
          if (!item || typeof item.path !== 'string' || typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(item.sha256)) {
            errors.push(`receipt_entry_malformed: ${JSON.stringify(item)}`);
            allMatch = false;
            continue;
          }
          const full = safeResolveInside(repoRoot, item.path);
          receiptFileSet.add(normalizeRelPath(item.path));
          if (!fs.existsSync(full)) {
            errors.push(`receipt_file_missing: ${item.path}`);
            allMatch = false;
          } else {
            const rf = readBufferSafe(full);
            if (!rf.ok) {
              errors.push(`receipt_file_unreadable: ${item.path}`);
              allMatch = false;
            } else if (sha256(rf.buffer) !== item.sha256) {
              errors.push(`receipt_hash_mismatch: ${item.path}`);
              allMatch = false;
            }
          }
        } catch (err) {
          errors.push(`receipt_path_invalid: ${String(err.message || err)}`);
          allMatch = false;
        }
      }
      for (const delRel of receiptDelSet) {
        try {
          const full = safeResolveInside(repoRoot, delRel);
          if (fs.existsSync(full)) {
            errors.push(`receipt_deleted_file_still_present: ${delRel}`);
            allMatch = false;
          }
        } catch (err) {
          errors.push(`receipt_deleted_path_invalid: ${String(err.message || err)}`);
          allMatch = false;
        }
      }
      // 收据登记的每个标尺都必须还在磁盘上且哈希未变
      for (const [rp, expectedHash] of Object.entries(armBRulers)) {
        receiptRulerKeys.add(normalizeRelPath(rp));
        try {
          const full = safeResolveInside(repoRoot, normalizeRelPath(rp));
          if (!fs.existsSync(full)) {
            errors.push(`receipt_ruler_missing: ${rp}`);
            allMatch = false;
          } else {
            const rf = readBufferSafe(full);
            if (!rf.ok) {
              errors.push(`receipt_ruler_unreadable: ${rp}`);
              allMatch = false;
            } else if (sha256(rf.buffer) !== expectedHash) {
              errors.push(`receipt_ruler_mismatch: ${rp} modified after bench`);
              allMatch = false;
            }
          }
        } catch (err) {
          errors.push(`receipt_ruler_invalid: ${String(err.message || err)}`);
          allMatch = false;
        }
      }
      // 收据记下的标尺根下，现有标尺必须都在收据的标尺哈希里：bench 之后才出现的标尺没有被量过。
      // 一个文件可以同时在显式登记的根与自动发现的根之下，只报一次
      const lateRulers = new Set();
      const rulerWatch = unreadableRulerWatch();
      for (const root of Array.isArray(receipt.ruler_roots) ? receipt.ruler_roots : []) {
        try {
          for (const rel of rulersUnderRulerRoot(repoRoot, root, rulerWatch.onError)) if (!receiptRulerKeys.has(rel)) lateRulers.add(rel);
        } catch (err) {
          errors.push(`receipt_ruler_root_invalid: ${root && root.path} (${String(err.message || err)})`);
          allMatch = false;
        }
      }
      const rulerReadError = rulerWatch.error(repoRoot);
      if (rulerReadError) {
        errors.push(rulerReadError);
        allMatch = false;
      }
      if (lateRulers.size > 0) {
        errors.push(`receipt_ruler_set_changed: [${[...lateRulers].sort().join(', ')}] appeared under a ruler root after bench and was never measured; rerun bench`);
        allMatch = false;
      }
      // 只带着改标尺与非标尺改动的收据，封存自己判断该不该有第三臂，不信收据有没有自报。
      // 缺结论与确认失败分开报，修复路径不同
      const nonRuler = [...receiptFileSet, ...receiptDelSet].filter((p) => !(p in armARulers) && !(p in armBRulers)).sort();
      // 需要第三臂的收据，每一行结果都必须带着第三臂的逐次记录：删掉失败那一臂的记录，比改汇总数字更直接
      const rowsWithoutThird = recDoc.mode === 'bench' && Array.isArray(recDoc.matrix) ? recDoc.matrix.filter((m) => !m || !m.arm_c_baseline_rulers) : [];
      if (rewritten.length > 0 && nonRuler.length > 0 && (rowsWithoutThird.length > 0 || !(thirdArm && thirdArm.checked === true && typeof thirdArm.confirmed === 'boolean' && thirdResults && thirdResults.length > 0))) {
        errors.push(`baseline_ruler_check_missing: the receipt records rewritten rulers [${rewritten.join(', ')}] and non-ruler changes [${nonRuler.join(', ')}] but no third-arm conclusion, so nothing shows the candidate preserves behavior under the baseline rulers; rerun bench with the current script`);
        allMatch = false;
      }
      if (thirdArmFailed) {
        if (allowBaselineRulerFailure) warnings.push(`accepted_baseline_ruler_failure: the candidate fails the baseline rulers with only its non-ruler changes applied [${thirdArmSummary}]; behavior is not proven preserved`);
        else {
          errors.push(`baseline_ruler_failed: the candidate fails the baseline rulers with only its non-ruler changes applied [${thirdArmSummary}]; it passes only under rulers it rewrote itself, so nothing proves behavior is preserved. Only --allow-baseline-ruler-failure accepts this`);
          allMatch = false;
        }
      }
    }
    receiptVerified = allMatch;
    // 收据被接受且结论建立在降级之上：列出被接受的开关。改写标尺以两臂的标尺哈希为准，不看结论字段的字面
    if (allMatch) {
      if (allowPassRegression && passRegression) {
        warnings.push('accepted_pass_regression: candidate pass_count < baseline pass_count');
        degraded.push('pass_regression');
      }
      if (allowModifiedRuler && (rewritten.length > 0 || recDoc.verdict === 'passed_with_modified_ruler' || recDoc.verdict === 'baseline_ruler_failed' || recDoc.status === 'passed_with_modified_ruler')) degraded.push('modified_ruler');
      if (allowBaselineRulerFailure && thirdArmFailed) degraded.push('baseline_ruler_failure');
      // 收据没有被基线清单绑住：结论只证明交付文件等于收据记下的内容，没证明是在这份基线上量的
      if (base && !receiptDigest) degraded.push('receipt_baseline_unbound');
      // 当前入口跟随的范围外文件里，基线没记录过、收据也没交付的那些：探针读得到，这份收据却没有绑定它。
      // 文件可能在 bench 之后才写进工作树，收据从没量过它
      const unboundFollowed = followedExternalRefs.filter((r) => !receiptFileSet.has(r.path));
      if (unboundFollowed.length > 0) {
        if (!degraded.includes('external_ref_unbound')) degraded.push('external_ref_unbound');
        // 仓库外的文件没法经 --cand-dir 交付，哪份收据都绑定不了它：不给交付不了的办法
        const unbindable = unboundFollowed.filter((r) => r.outside_repo).map((r) => r.path);
        const deliverable = unboundFollowed.length > unbindable.length;
        warnings.push(`external_ref_unbound: ${unboundFollowed.length} entry-referenced file(s) outside the scanned scope are newly followed but were neither in the baseline nor delivered by the receipt [${unboundFollowed.map((r) => r.path).join(', ')}]`
          + `${deliverable ? '; deliver them with --cand-dir and rerun bench' : ''}`
          + `${unbindable.length > 0 ? `; file(s) outside the repository cannot be bound by any receipt [${unbindable.join(', ')}]` : ''}`);
      }
      // 收据记着被排除在探针工作区之外的路径：结论没有覆盖它们
      const excluded = hasReceipt && Array.isArray(receipt.overlay_exclude) ? receipt.overlay_exclude.filter((p) => typeof p === 'string' && p) : [];
      if (excluded.length > 0) {
        degraded.push('overlay_excluded');
        warnings.push(`overlay_excluded: ${excluded.length} path(s) were kept out of the probe workspace and are not covered by this receipt: [${excluded.join(', ')}]`);
      }
      const suiteHasCostMetrics = (suites) => Array.isArray(suites)
        && suites.some((arm) => Array.isArray(arm && arm.runs) && arm.runs.some((run) => run && run.metrics
          && (Number.isFinite(run.metrics.input_tokens) || Number.isFinite(run.metrics.turns) || Number.isFinite(run.metrics.cost_usd))));
      const receiptHasCostMetrics = recDoc.mode === 'bench'
        ? recountedHasCostMetrics
        : (hasReceipt && (suiteHasCostMetrics(recDoc.baseline_suite) || suiteHasCostMetrics(recDoc.final_suite)));
      if (hasReceipt && receipt.k === 1 && receiptHasCostMetrics) {
        warnings.push('single_run_k1: receipt was measured with k=1; adequate for deterministic checks, insufficient statistical power for stochastic LLM evals');
      }
      if (recDoc.mode === 'bench' && recountedEfficiencyRegressed && !recDoc.strict_pareto) {
        warnings.push('efficiency_regressed_unblocked: candidate regressed runtime cost metrics, but bench ran without --strict-pareto');
      }
      if ((effectiveGoal === 'quality_repair' || effectiveGoal === 'combined') && defectFixesVerified === 0) {
        warnings.push(`no_machine_defect_probe: optimization_goal="${effectiveGoal}" sealed without a Red-to-Green --defect-cmd probe; verify defect fix evidence separately`);
      }
    }
  }

  // 相对基线的每个变更与删除都必须由收据覆盖；没带收据时没有任何东西覆盖它们，
  // 封存看得见差异但证明不了等价，同样拒绝
  if (!base && recDoc) warnings.push('bench_receipt_without_baseline: verified listed hashes only; pass --baseline to verify no uncovered changes');
  if (base) {
    // Ruler keys are an integrity inventory, not proof that the changed path
    // was delivered and exercised by this receipt.
    const covered = new Set(receiptFileSet);
    const uncoveredChanged = changedOrAddedFiles.filter((p) => !covered.has(p));
    const uncoveredDeleted = disappearedFiles.filter((p) => !receiptDelSet.has(p));
    if (benchReceiptPath) {
      if (uncoveredChanged.length > 0) errors.push(`receipt_uncovered_changes: [${uncoveredChanged.join(', ')}] modified outside bench receipt`);
      if (uncoveredDeleted.length > 0) errors.push(`receipt_uncovered_deletions: [${uncoveredDeleted.join(', ')}] deleted outside bench receipt`);
      if (recDoc && (uncoveredChanged.length > 0 || uncoveredDeleted.length > 0)) receiptVerified = false;
    } else if (uncoveredChanged.length > 0 || uncoveredDeleted.length > 0) {
      const listed = [...uncoveredChanged, ...uncoveredDeleted.map((p) => `${p} (deleted)`)];
      errors.push(`bench_receipt_missing: [${listed.join(', ')}] differ from the baseline but no --bench-receipt covers them; run bench to prove equivalence`);
    }
  }

  // 可选联动全包台账封存：确保交付树既通过行为/棘轮核验，也完成整包每一文件的证据与处置裁决
  let auditLedgerSummary = undefined;
  if (auditLedgerPath) {
    const parsedAudit = readJsonSafe(auditLedgerPath, 'audit_ledger');
    if (!parsedAudit.ok) return reject(2, [parsedAudit.error]);
    const ledgerPreset = parsedAudit.data?.scope?.preset || 'spec-first';
    if (ledgerPreset !== effectivePreset) {
      return reject(2, [`audit_ledger_preset_mismatch: ledger preset "${ledgerPreset}" != verify preset "${effectivePreset}"`]);
    }
    const ledgerPaths = new Set(
      (Array.isArray(parsedAudit.data?.coverage_ledger) ? parsedAudit.data.coverage_ledger : [])
        .filter((r) => r && typeof r.path === 'string')
        .map((r) => r.path),
    );
    const missingFromLedger = [...new Set([
      ...(current.files || []).map((f) => f.path),
      ...(current.code_files || []).map((f) => f.path),
    ])].filter((p) => !isExemptSelf(p) && !ledgerPaths.has(p)).sort();
    if (missingFromLedger.length > 0) {
      return reject(2, [`audit_ledger_scope_mismatch: ledger does not cover ${missingFromLedger.length} verify-scope file(s) [${missingFromLedger.slice(0, 6).join(', ')}]`]);
    }
    const sealRes = runAuditSeal({ repoRoot, auditPath: auditLedgerPath, exemptPaths: [...selfRels] });
    if (sealRes.exitCode === 2) return reject(2, [sealRes.output.error || 'audit_ledger_rejected']);
    auditLedgerSummary = {
      status: sealRes.output.status,
      total_files: sealRes.output.total_files,
      disposition_counts: sealRes.output.disposition_counts,
      evidence_tier_counts: sealRes.output.evidence_tier_counts,
      source_inventory_digest: sealRes.output.source_inventory_digest,
      ledger_sha256: sealRes.output.ledger_sha256,
      unresolved_count: (sealRes.output.unresolved || []).length,
    };
    if (sealRes.exitCode !== 0) {
      errors.push(`audit_ledger_incomplete: ${(sealRes.output.unresolved || []).length} unresolved full-package ledger item(s)`);
      for (const item of (sealRes.output.unresolved || []).slice(0, 10)) {
        errors.push(`audit_ledger: ${item}`);
      }
    }
  }

  // 可选联动独立代码审查收据：确保优化后的交付树与审查快照哈希一致且无未解 P0/P1/P2
  let postOptimizationReviewSummary = undefined;
  if (!base && (reviewReceiptPath || requireReview)) {
    return reject(2, ['review_receipt_requires_baseline: --review-receipt and --require-review require --baseline <scan.json>']);
  }
  if (requireReview && !reviewReceiptPath) {
    errors.push('review_receipt_required: verify --require-review requires --review-receipt <review.json>');
  } else if (reviewReceiptPath) {
    const parsedReview = readJsonSafe(reviewReceiptPath, 'review_receipt');
    if (!parsedReview.ok) return reject(2, [parsedReview.error]);
    const currentShaByPath = new Map();
    for (const item of [...(current.files || []), ...(current.code_files || [])]) {
      if (item && typeof item.path === 'string' && !isExemptSelf(item.path)) currentShaByPath.set(item.path, item.sha256);
    }
    for (const ref of (current.external_entry_refs || [])) {
      if (ref && typeof ref.path === 'string' && !ref.outside_repo && ref.sha256 && !isExemptSelf(ref.path)) currentShaByPath.set(ref.path, ref.sha256);
    }
    for (const [rp, h] of Object.entries(current.ruler_hashes || {})) {
      if (typeof rp === 'string' && typeof h === 'string' && !isExemptSelf(rp)) currentShaByPath.set(rp, h);
    }
    const revCheck = validateReviewReceipt({
      receipt: parsedReview.data,
      schemaVersion: SCHEMA_VERSION,
      sha256,
      changedOrAddedFiles,
      disappearedFiles,
      currentShaByPath,
      requireReview,
      errors,
      warnings,
      degraded,
    });
    if (revCheck.rejected) return reject(2, [revCheck.rejected]);
    postOptimizationReviewSummary = revCheck.summary;
  }

  const passed = errors.length === 0;
  if (effectiveModelProfile && modelProfileCompleteness(effectiveModelProfile) === 'partial') {
    warnings.push('model_profile_incomplete: cross-model or cross-host generalization is unmeasured until model_snapshot, reasoning_effort, and host_runtime are recorded');
  }
  return {
    exitCode: passed ? 0 : 1,
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'verify-tier0',
      optimization_goal: effectiveGoal,
      ...(effectiveModelProfile ? {
        model_profile_sha256: modelProfileDigest(effectiveModelProfile),
        model_profile_completeness: modelProfileCompleteness(effectiveModelProfile),
      } : {}),
      passed,
      ratchet,
      ratchet_enforced: enforceRatchet(),
      ratchet_on: ratchetOn,
      scope: current.scope,
      elapsed_ms: current.elapsed_ms,
      total_files: current.summary.total_files,
      total_bytes: current.summary.total_bytes,
      total_est_tokens: current.summary.total_est_tokens,
      total_package_bytes: totalPackageBytes,
      total_package_byte_delta: totalPackageByteDelta,
      total_package_compression_ratio_pct: totalPackageCompressionRatioPct,
      per_surface_deltas: perSurfaceDeltas,
      active_hot_bytes: current.summary.active_hot_bytes,
      active_hot_est_tokens: current.summary.active_hot_est_tokens,
      byte_delta: byteDelta,
      hot_byte_delta: hotByteDelta,
      hot_followed_byte_delta: hotFollowedByteDelta,
      hot_followed_est_tokens_delta: hotFollowedTokenDelta,
      compression_ratio_pct: compressionRatioPct,
      hot_compression_ratio_pct: hotCompressionRatioPct,
      hot_compression_in_scope_only_pct: hotCompressionInScopeOnlyPct,
      hot_external_followed: followedExternalRefs.map((r) => ({ path: r.path, bytes: r.bytes })),
      hot_external_pre_referenced_delta: preReferencedDelta,
      tier_changes: tierChanges,
      tier_basis: current.tier_basis,
      degraded,
      target_ratio_pct: targetRatio,
      meets_target: meetsTarget,
      disappeared_files: disappearedFiles,
      ...(retiredAnchors.length > 0 ? { retired_anchors: retiredAnchors } : {}),
      ...(auditLedgerSummary ? { audit_ledger: auditLedgerSummary } : {}),
      ...(postOptimizationReviewSummary ? { post_optimization_review: postOptimizationReviewSummary } : {}),
      defect_fixes_verified: defectFixesVerified,
      receipt_verified: receiptVerified,
      broken_links_count: current.summary.broken_links,
      errors,
      warnings,
    },
  };
}

function prepareSanitizedWorkspace({ content = null, overlayRepo = '', targetRel = '', fileOverrides = null, fileModes = null, deletedRels = null, overlayExclude = [], touchedRels = [] } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-run-'));
  let targetPath = path.join(tmpDir, 'SKILL.md');
  try {
    if (overlayRepo) {
      const srcRepo = path.resolve(overlayRepo);
      const realSrcRepo = fs.realpathSync(srcRepo);
      fs.cpSync(srcRepo, tmpDir, {
        recursive: true,
        verbatimSymlinks: true,
        filter: (src) => {
          const abs = path.resolve(src);
          if (abs === srcRepo) return true;
          if (ALWAYS_EXCLUDE_DIRS.has(path.basename(abs))) return false;
          const rel = toPosix(path.relative(srcRepo, abs));
          if (overlayExclude.some((ex) => rel === ex || rel.startsWith(`${ex}/`))) return false;
          try {
            const st = fs.lstatSync(src);
            if (st.isSymbolicLink()) {
              const targetReal = fs.realpathSync(src);
              if (targetReal !== realSrcRepo && !targetReal.startsWith(`${realSrcRepo}${path.sep}`)) return false;
              const isDir = fs.statSync(targetReal).isDirectory();
              return !isGeneratedPath(rel, isDir) && !isGeneratedPath(toPosix(path.relative(realSrcRepo, targetReal)), isDir);
            }
            // 套接字、管道、设备不进入探针副本。
            return (st.isDirectory() || st.isFile()) && !isGeneratedPath(rel, st.isDirectory());
          } catch {
            return false;
          }
        },
      });
      const realTmpDir = fs.realpathSync(tmpDir);
      const srcNm = path.join(srcRepo, 'node_modules');
      const realSrcNm = fs.existsSync(srcNm) ? fs.realpathSync(srcNm) : null;
      if (realSrcNm) { try { fs.symlinkSync(realSrcNm, path.join(realTmpDir, 'node_modules'), 'dir'); } catch { /* ignore */ } }
      // Rewrite any absolute internal symlinks using canonical realTmpDir so macOS /var vs /private/var never skews path.relative
      (function sanitizeSymlinks(dir) {
        let entries;
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
        for (const e of entries) {
          if (e.name === 'node_modules') continue;
          const full = path.join(dir, e.name);
          if (e.isSymbolicLink()) {
            let rawTarget = '';
            try { rawTarget = fs.readlinkSync(full); } catch { continue; }
            let resolved = null;
            try { resolved = fs.realpathSync(full); } catch {
              // Dangling symlink (e.g. pointing into excluded .archive) -> unlink safely instead of throwing ENOENT
              try { fs.unlinkSync(full); } catch { /* ignore */ }
              continue;
            }
            const isInsideTmp = resolved === realTmpDir || resolved.startsWith(`${realTmpDir}${path.sep}`);
            const isInsideNm = realSrcNm && (resolved === realSrcNm || resolved.startsWith(`${realSrcNm}${path.sep}`));
            if (path.isAbsolute(rawTarget)) {
              if (resolved === realSrcRepo || resolved.startsWith(`${realSrcRepo}${path.sep}`)) {
                const relInside = path.relative(realSrcRepo, resolved);
                const newTarget = path.join(realTmpDir, relInside);
                const relLink = path.relative(path.dirname(full), newTarget) || '.';
                fs.unlinkSync(full);
                fs.symlinkSync(relLink, full);
              } else if (!isInsideTmp && !isInsideNm) {
                fs.unlinkSync(full);
              }
            } else if (!isInsideTmp && !isInsideNm) {
              fs.unlinkSync(full);
            }
          } else if (e.isDirectory()) {
            sanitizeSymlinks(full);
          }
        }
      }(realTmpDir));
      if (targetRel) {
        targetPath = safeResolveInside(tmpDir, targetRel);
        assertNoSymlinkEscape(tmpDir, targetPath);
        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      }
    }
    if (content !== null) {
      if (overlayRepo && targetRel) assertNoSymlinkInWritePath(tmpDir, targetPath);
      fs.writeFileSync(targetPath, content, 'utf8');
    }
    if (fileOverrides) {
      for (const [rel, body] of fileOverrides.entries()) {
        const dest = safeResolveInside(tmpDir, rel);
        assertNoSymlinkInWritePath(tmpDir, dest);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        if (Buffer.isBuffer(body)) fs.writeFileSync(dest, body);
        else fs.writeFileSync(dest, body, 'utf8');
        if (process.platform !== 'win32' && fileModes && fileModes.has(rel)) {
          const m = fileModes.get(rel);
          if (typeof m === 'number' && Number.isInteger(m)) fs.chmodSync(dest, m & 0o777);
        }
      }
    }
    if (deletedRels) {
      for (const rel of deletedRels) {
        const dest = safeResolveInside(tmpDir, rel);
        assertNoSymlinkInWritePath(tmpDir, dest);
        if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
      }
    }
    // 这一臂的工作区里实际存在的目标文件，探针据此逐个核对：单文件模式就是目标本身；
    // 补丁模式是触达文件里此刻还在的，加上目标文件本身，所以候选新增的只在候选臂、候选删除的只在基线臂
    const targetPathSet = new Set(content !== null ? [targetPath] : []);
    for (const rel of [...new Set([...touchedRels, targetRel].filter(Boolean))].sort()) {
      const abs = safeResolveInside(tmpDir, rel);
      if (fs.existsSync(abs)) targetPathSet.add(abs);
    }
    return { tmpDir, targetPath, targetPaths: [...targetPathSet] };
  } catch (err) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw err;
  }
}

/**
 * Extracts aggregate input_tokens & turns from a skill-up result.json if written into outputDir.
 */
function extractMetricsFromSkillUpOutDir(outDir) {
  if (!outDir || !fs.existsSync(outDir)) return null;
  const candidates = [];
  const direct = path.join(outDir, 'result.json');
  if (fs.existsSync(direct)) candidates.push(direct);
  const extra = walkFiles(outDir, { excludeDirs: new Set(), excludeEvals: false, exts: ['.json'] })
    .filter((f) => path.basename(f) === 'result.json' && f !== direct)
    .sort((a, b) => {
      try { return fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs; } catch { return 0; }
    });
  candidates.push(...extra);
  for (const rf of candidates) {
    const parsed = readJsonSafe(rf, 'result_json');
    if (!parsed.ok || !Array.isArray(parsed.data?.case_results) || parsed.data.case_results.length === 0) continue;
    const totalCases = parsed.data.case_results.length;
    let tokSum = 0; let tokCnt = 0; let turnSum = 0; let turnCnt = 0;
    let outSum = 0; let outCnt = 0; let reasSum = 0; let reasCnt = 0;
    let cacheSum = 0; let cacheCnt = 0; let costSum = 0; let costCnt = 0;
    for (const c of parsed.data.case_results) {
      if (!c || typeof c !== 'object') continue;
      const rawTok = typeof c.input_tokens === 'number' ? c.input_tokens : (typeof c.tokens === 'number' ? c.tokens : (c.usage && typeof c.usage.input_tokens === 'number' ? c.usage.input_tokens : null));
      const rawTrn = c.grading && typeof c.grading.turns_executed === 'number' ? c.grading.turns_executed : (typeof c.turns_executed === 'number' ? c.turns_executed : (typeof c.turns === 'number' ? c.turns : null));
      const rawOut = typeof c.output_tokens === 'number' ? c.output_tokens : (c.usage && typeof c.usage.output_tokens === 'number' ? c.usage.output_tokens : null);
      const rawReas = typeof c.reasoning_tokens === 'number' ? c.reasoning_tokens : (c.usage && typeof c.usage.reasoning_tokens === 'number' ? c.usage.reasoning_tokens : null);
      const rawCache = typeof c.cached_input_tokens === 'number' ? c.cached_input_tokens : (c.usage && typeof c.usage.cached_input_tokens === 'number' ? c.usage.cached_input_tokens : null);
      const rawCost = typeof c.cost_usd === 'number' ? c.cost_usd : (c.usage && typeof c.usage.cost_usd === 'number' ? c.usage.cost_usd : null);
      if (rawTok !== null && Number.isFinite(rawTok) && rawTok >= 0) { tokSum += rawTok; tokCnt += 1; }
      if (rawTrn !== null && Number.isFinite(rawTrn) && rawTrn >= 0) { turnSum += rawTrn; turnCnt += 1; }
      if (rawOut !== null && Number.isFinite(rawOut) && rawOut >= 0) { outSum += rawOut; outCnt += 1; }
      if (rawReas !== null && Number.isFinite(rawReas) && rawReas >= 0) { reasSum += rawReas; reasCnt += 1; }
      if (rawCache !== null && Number.isFinite(rawCache) && rawCache >= 0) { cacheSum += rawCache; cacheCnt += 1; }
      if (rawCost !== null && Number.isFinite(rawCost) && rawCost >= 0) { costSum += rawCost; costCnt += 1; }
    }
    const completeTok = tokCnt === totalCases;
    const completeTurn = turnCnt === totalCases;
    if (completeTok || completeTurn) {
      // 排序消除返回顺序差异，保留重复次数。旧输出缺 ID 时空位只证明行数。
      const caseIds = parsed.data.case_results.map(row => typeof row.case_id === 'string' ? row.case_id : '');
      const metricsObj = {
        skill_up_case_ids_sha256: sha256(JSON.stringify(caseIds.sort())),
        input_tokens: completeTok ? tokSum / totalCases : null,
        turns: completeTurn ? turnSum / totalCases : null,
      };
      if (outCnt === totalCases) metricsObj.output_tokens = outSum / totalCases;
      if (reasCnt === totalCases) metricsObj.reasoning_tokens = reasSum / totalCases;
      if (cacheCnt === totalCases) metricsObj.cached_input_tokens = cacheSum / totalCases;
      if (costCnt === totalCases) metricsObj.cost_usd = costSum / totalCases;
      return metricsObj;
    }
  }
  return null;
}

let probeSeq = 0;

// 工作区输入摘要：探针开跑前对工作区里的普通文件逐个求哈希，去掉生成物。
// 只用来比较同一臂各次运行是否读到同一批输入，不当作内容清单；k=1 的运行不求摘要
function workspaceInputDigest(tmpDir) {
  const h = crypto.createHash('sha256');
  let count = 0;
  for (const full of walkFiles(tmpDir, { excludeEvals: false, generatedRoot: tmpDir })) {
    try {
      h.update(`${toPosix(path.relative(tmpDir, full))}\0${sha256(fs.readFileSync(full))}\n`);
      count += 1;
    } catch { /* 开跑前就读不了的文件不计入摘要 */ }
  }
  return { digest: h.digest('hex'), count };
}

// 同一臂的输入摘要前后不一致时的拒绝理由：没有量到同一批输入，不出具任何等价结论
const inputsChangedMessage = (label, res, k) => `inputs_changed_during_run: ${label} read different workspace inputs across ${k} run(s) of one arm [${res.runs.map((r) => `run${r.run}=${String(r.input_digest).slice(0, 12)}`).join(', ')}]; the repository changed while probes were running, so nothing was verified. Rerun on a quiet tree`;

// 带原因码的拒绝一路冒泡到命令入口并原样输出；其余意外异常归入 workspace_or_probe_error。两者都不出裸堆栈
class RejectedError extends Error {}

const unexpectedMessage = (mode, err) => `workspace_or_probe_error: ${mode} failed unexpectedly while reading inputs, preparing a workspace or running probes: ${String((err && err.message) || err)}`;

// 探针没跑起来的两种形态：进程没能启动，或 shell 报找不到命令、没有执行权限（127、126）。
// 超时与输出超限是探针跑过之后的事，退出码 1 是探针自己的结论，都不算
function whyNotRunnable(proc) {
  if (proc.error && !['ETIMEDOUT', 'ENOBUFS'].includes(proc.error.code)) return `spawn failed (${proc.error.code || proc.error.message})`;
  if (proc.status === 127) return 'exit code 127, the probe command was not found';
  if (proc.status === 126) return 'exit code 126, the probe command was found but is not executable';
  return null;
}

// 多臂按运行序号交替执行：时间相关的波动均摊到各臂，同版对照量到的才是噪声。
// startupCheck：基线臂的第一次运行就没跑起来时直接拒绝。之后再出现 126、127 只可能是候选造成的，按探针失败归因
function runProbeGroup(arms, cmd, k, { passThreshold = k, timeoutMs = DEFAULT_TIMEOUT_MS, keepOutputsDir = '', probeLabel = 'probe', startupCheck = false } = {}) {
  const runsByArm = new Map(arms.map((a) => [a.armLabel, []]));
  for (let i = 0; i < k; i += 1) {
    for (const arm of arms) {
      const { tmpDir, targetPath, targetPaths } = prepareSanitizedWorkspace(arm.spec);
      probeSeq += 1;
      const metricsFile = path.join(os.tmpdir(), `harden-metrics-${process.pid}-${Date.now()}-${probeSeq}.json`);
      let scratch = '';
      try {
        // 只有同一臂跑多次时摘要才有可比对象；k=1 时不算，省下整仓哈希的时间
        const inputs = k > 1 ? workspaceInputDigest(tmpDir) : null;
        // 运行目录名固定为 <探针>-<臂>-run<n>；不保留输出时放在一次性目录里，日志里仍能按臂核对
        scratch = keepOutputsDir ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'harden-out-'));
        const outputDir = path.join(keepOutputsDir ? path.resolve(keepOutputsDir) : scratch, `${probeLabel}-${arm.armLabel}-run${i + 1}`);
        fs.rmSync(outputDir, { recursive: true, force: true });
        fs.mkdirSync(outputDir, { recursive: true });
        const t0 = Date.now();
        const proc = spawnSync(cmd, {
          shell: true,
          cwd: tmpDir,
          env: {
            ...process.env,
            HARDEN_TARGET_FILE: targetPath,
            HARDEN_TARGET_FILES: targetPaths.join(path.delimiter),
            HARDEN_WORKSPACE: tmpDir,
            HARDEN_METRICS_FILE: metricsFile,
            HARDEN_OUTPUT_DIR: outputDir,
          },
          encoding: 'utf8',
          timeout: timeoutMs,
          maxBuffer: SPAWN_MAX_BUFFER,
        });
        const notRunnable = startupCheck && arm === arms[0] && i === 0 ? whyNotRunnable(proc) : null;
        if (notRunnable) {
          const tail = (proc.stderr || '').trim().split('\n').pop();
          throw new RejectedError(`probe_not_runnable: ${probeLabel} ${arm.armLabel} run 1 could not start: ${notRunnable}${tail ? `. stderr: ${tail}` : ''}`);
        }
        let metrics = null;
        if (fs.existsSync(metricsFile)) {
          const pm = readJsonSafe(metricsFile, 'metrics');
          if (pm.ok) metrics = sanitizeMetrics(pm.data);
          fs.rmSync(metricsFile, { force: true });
        }
        if (!metrics) metrics = extractMetricsFromSkillUpOutDir(outputDir);
        if (!metrics) {
          const matches = [...(proc.stdout || '').matchAll(METRICS_RE_G)];
          if (matches.length > 0) { try { metrics = sanitizeMetrics(JSON.parse(matches[matches.length - 1][1])); } catch { /* ignore */ } }
        }
        runsByArm.get(arm.armLabel).push({
          run: i + 1,
          passed: proc.status === 0 && !proc.error,
          timed_out: Boolean(proc.error && proc.error.code === 'ETIMEDOUT'),
          exit_code: proc.status,
          spawn_error: proc.error ? String(proc.error.message || proc.error) : null,
          elapsed_ms: Date.now() - t0,
          input_digest: inputs ? inputs.digest : null,
          input_files: inputs ? inputs.count : null,
          output_dir: keepOutputsDir ? outputDir : null,
          metrics,
          stderr_tail: (proc.stderr || '').trim().slice(-400),
        });
      } finally {
        try { fs.rmSync(metricsFile, { force: true }); } catch { /* ignore */ }
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
        if (scratch) { try { fs.rmSync(scratch, { recursive: true, force: true }); } catch { /* ignore */ } }
      }
    }
  }
  const out = {};
  for (const [label, runs] of runsByArm) out[label] = summarizeProbe(runs, k, passThreshold);
  return out;
}

function runProbe(spec, cmd, k, { armLabel = 'run', ...rest } = {}) {
  return runProbeGroup([{ armLabel, spec }], cmd, k, rest)[armLabel];
}

// 输出目录按标签命名；统一按大小写不敏感的文件系统查冲突，保留实际标签及目录的拼写。
function duplicateProbeLabel(parsedCmds) {
  const seen = new Set();
  for (const { label } of parsedCmds) {
    const key = label.toLowerCase();
    if (seen.has(key)) return label;
    seen.add(key);
  }
  return '';
}

function runProbeSuite(spec, parsedCmds, k, opts = {}) {
  const { shortCircuit = false, passThreshold = k, armLabel = 'run', ...rest } = opts;
  const details = [];
  let allPassed = true;
  for (const { label, cmd } of parsedCmds) {
    const res = runProbe(spec, cmd, k, { passThreshold, probeLabel: label, armLabel, ...rest });
    details.push({ label, arm: armLabel, ...res });
    if (!res.pass_k) { allPassed = false; if (shortCircuit) break; }
  }
  return { all_passed: allPassed, details };
}

function isRulerPath(rel) { return RULER_PATH_RE.test(toPosix(rel).toLowerCase()); }

function matchesExplicitRuler(rel, rulerPaths) {
  const p = toPosix(rel).toLowerCase();
  return rulerPaths.some((rp) => {
    const nrp = toPosix(rp).replace(/\/+$/, '').toLowerCase();
    return p === nrp || p.startsWith(`${nrp}/`);
  });
}

// Skill 根下 assets/ 里的 JSON 随 Skill 一起分发，规则与评分标准常放在这里
const isSkillAssetJson = (rel, skillRoots) => {
  const p = toPosix(rel).toLowerCase();
  return p.endsWith('.json') && skillRoots.some((root) => p.startsWith(`${toPosix(root).toLowerCase()}/assets/`));
};

// 门禁、哈希与第三臂共用的标尺判定：命中标尺规则、显式登记，或属于被触达 Skill 的 assets/ JSON。
// 三处必须用同一个集合，否则候选改了门禁不管的规则文件，第三臂也不会复测
function inRulerSet(rel, { rulerPaths = [], skillRoots = [] } = {}) {
  const p = toPosix(rel);
  return isRulerPath(p) || matchesExplicitRuler(p, rulerPaths) || isSkillAssetJson(p, skillRoots);
}

// 被跳过的目录里有没有普通文件：有就说明调用方丢掉了真实内容，而不是一个空壳目录。
// 读不了的目录证明不了它是空的，同样按有内容处理
function holdsFile(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return true; }
  return entries.some((e) => (e.isDirectory() ? holdsFile(path.join(dir, e.name)) : e.isFile()));
}

function assertNoGeneratedPatchPaths(repoRoot, rels, source) {
  const generated = rels.filter((rel) => isGeneratedInput(repoRoot, path.resolve(repoRoot, rel), false)).sort();
  if (generated.length > 0) {
    throw new RejectedError(`generated_path_in_patch: ${source} names generated paths [${generated.join(', ')}]; remove them from the patch and deliver source files only`);
  }
}

function loadCandDir(repoRoot, candDir, { allowEvalEdits = false, rulerPaths = [] } = {}) {
  const absCand = path.resolve(candDir);
  if (!fs.existsSync(absCand) || !fs.statSync(absCand).isDirectory()) {
    throw new RejectedError(`cand_dir_not_found: "${candDir}" does not exist or is not a directory`);
  }
  const absRepo = path.resolve(repoRoot);
  const fileOverrides = new Map();
  const fileModes = new Map();
  const deletedRels = new Set();
  const delFile = path.join(absCand, '.harden-deleted.json');
  if (fs.existsSync(delFile)) {
    const parsedDel = readJsonSafe(delFile, 'harden_deleted_json');
    if (!parsedDel.ok) throw new RejectedError(parsedDel.error);
    if (!Array.isArray(parsedDel.data)) throw new RejectedError('invalid_harden_deleted_json: expected JSON array of relative paths');
    // 路径检查按原样做：空串要在这里拦住（归一化会把它变成 "."，看上去就像指向仓库根）。
    // 登记归一化后的写法：封存时与消失的文件逐个对账，收据里的删除项必须和清单里的路径同形
    parsedDel.data.forEach((r) => {
      const raw = String(r == null ? '' : r).trim();
      safeResolveInside(absRepo, raw);
      deletedRels.add(normalizeRelPath(raw));
    });
    // 宿主镜像与依赖目录从来不是候选补丁的一部分。工作区不带镜像目录，清单点到它们的路径会被无声忽略；
    // node_modules 在工作区里是指向源仓库的链接，点到它的路径会中断在候选臂的工作区准备（此时基线臂的探针已经跑过）
    const protectedRels = [...deletedRels].filter((rel) => rel.split('/').some((seg) => MIRROR_DIRS.has(seg))).sort();
    if (protectedRels.length > 0) {
      throw new RejectedError(`protected_path_in_patch: the deletion list names paths under a host mirror or dependency directory [${protectedRels.join(', ')}]; those trees are never part of a candidate patch`);
    }
    assertNoGeneratedPatchPaths(absRepo, [...deletedRels], 'the deletion list');
    // 清单只能点到一个一个的文件：封存按文件对账，目录路径对不上任何文件，bench 通过了也封不了。
    // 指向已经不存在的路径仍然允许（不带基线、工作树已应用候选的流程依赖它）
    const dirRels = [...deletedRels].filter((rel) => { try { return fs.statSync(path.join(absRepo, rel)).isDirectory(); } catch { return false; } }).sort();
    if (dirRels.length > 0) {
      throw new RejectedError(`deletion_target_not_file: the deletion list names directories [${dirRels.join(', ')}]; list the files inside them individually so the receipt can cover each one at sealing`);
    }
  }
  // 候选目录里的一切都要有着落：进补丁的普通文件、删除清单、空目录。宿主镜像与依赖目录按名字不进补丁，链接与读不了的目录进不了 bench，
  // 这几样过去被无声跳过，现在点名拒绝。例外是 .git：工作树的指针文件、克隆的元数据目录都不是候选内容，照旧跳过不报
  const skippedDirs = [];
  const oddEntries = [];
  const candFiles = walkFiles(absCand, {
    excludeDirs: MIRROR_DIRS, excludeEvals: false,
    onExcludedDir: (dir) => { if (path.basename(dir) !== '.git') skippedDirs.push(dir); },
    onSkipped: (full) => oddEntries.push(toPosix(path.relative(absCand, full))),
    onError: (dir) => oddEntries.push(`${toPosix(path.relative(absCand, dir))}/ (unreadable)`),
  });
  const heldRels = skippedDirs.filter(holdsFile).map((dir) => toPosix(path.relative(absCand, dir))).sort();
  if (heldRels.length > 0) {
    throw new RejectedError(`protected_path_in_patch: the candidate directory holds files under a host mirror or dependency directory [${heldRels.join(', ')}]; those trees are never part of a candidate patch`);
  }
  if (oddEntries.length > 0) {
    throw new RejectedError(`cand_entry_not_file: the candidate directory holds entries that are neither regular files nor readable directories [${[...oddEntries].sort().join(', ')}]; links and unreadable directories never reach the bench, so write the file content there instead`);
  }
  const candidateRels = candFiles.map((full) => toPosix(path.relative(absCand, full))).filter((rel) => rel !== '.harden-deleted.json');
  assertNoGeneratedPatchPaths(absRepo, candidateRels, 'the candidate directory');
  for (const rel of candidateRels) {
    safeResolveInside(absRepo, rel);
    // 按原始字节进候选臂：二进制文件解码成文本会损坏内容，收据哈希也就对不上磁盘文件
    const candAbs = path.join(absCand, rel);
    const rf = readBufferSafe(candAbs);
    if (!rf.ok) throw new RejectedError(rf.error);
    fileOverrides.set(rel, rf.buffer);
    try { fileModes.set(rel, fs.lstatSync(candAbs).mode & 0o777); } catch { /* ignore */ }
  }
  const overlapDeleted = [...fileOverrides.keys()].filter((rel) => deletedRels.has(rel)).sort();
  if (overlapDeleted.length > 0) {
    throw new RejectedError(`conflicting_candidate_patch: paths appear in both candidate files and .harden-deleted.json [${overlapDeleted.join(', ')}]`);
  }
  const touched = [...new Set([...fileOverrides.keys(), ...deletedRels])].sort();
  if (touched.length === 0) throw new RejectedError(`empty_candidate_patch: "${candDir}" contains 0 modified or deleted candidate files`);
  const rulerSet = { rulerPaths: normalizeScopePaths(absRepo, rulerPaths), skillRoots: skillRootsOfPaths(touched) };
  assertNoSymlinkTargetInPatch(absRepo, touched, { rulerPaths, skillRoots: rulerSet.skillRoots, allowEvalEdits });
  let origBytes = 0;
  let candBytes = 0;
  for (const rel of touched) {
    const orig = path.join(absRepo, rel);
    if (fs.existsSync(orig)) origBytes += fs.statSync(orig).size;
    if (fileOverrides.has(rel)) candBytes += byteLen(fileOverrides.get(rel));
  }
  const rulerTouched = touched.filter((rel) => inRulerSet(rel, rulerSet));
  if (rulerTouched.length > 0 && !allowEvalEdits) {
    throw new RejectedError(`ruler_tampering_blocked: candidate patch modifies protected ruler/eval files [${rulerTouched.join(', ')}]`);
  }
  const rulerIntegrity = rulerTouched.length > 0
    ? 'modified_by_candidate'
    : (rulerSet.rulerPaths.length > 0 ? 'explicit_paths_locked' : 'heuristic_no_registered_edits');
  return { fileOverrides, fileModes, deletedRels, touched, rulerTouched, rulerIntegrity, origBytes, candBytes };
}

// Skill 根（skills/<name>）：bench 与 bisect 由触达路径推出，scan 由扫描范围推出。
function skillRootsOfPaths(paths) {
  const roots = new Set();
  for (const p of paths) {
    const m = toPosix(p).match(/^(skills\/[^/]+)(?:\/|$)/);
    if (m) roots.add(m[1]);
  }
  return [...roots].sort();
}

function skillRootsInScope(repoRoot, normalizedScope) {
  // 默认范围的 canonical 集合包含整个 skills/，按命中全部 Skill 根处理
  const whole = normalizedScope.length === 0 || normalizedScope.includes('skills');
  const roots = new Set(skillRootsOfPaths(normalizedScope.filter((s) => s !== 'skills')));
  if (whole) {
    try {
      for (const d of fs.readdirSync(path.join(repoRoot, 'skills'), { withFileTypes: true })) {
        if (d.isDirectory() || d.isSymbolicLink()) roots.add(`skills/${d.name}`);
      }
    } catch { /* 没有 skills 目录 */ }
  }
  return [...roots].sort();
}

const RULER_TOP_DIRS = ['tests', '__tests__', 'evals'];

// 自动发现用到的标尺根：触达或扫描范围内的 Skill 根，加上仓库顶部的评测目录；没有 Skill 根时再带上 spec 与 scripts
function autoRulerRoots(repoRoot, skillRoots = []) {
  const absRepo = path.resolve(repoRoot);
  const tops = skillRoots.length > 0 ? RULER_TOP_DIRS : [...RULER_TOP_DIRS, 'spec', 'scripts'];
  return [...new Set([...skillRoots, ...tops.filter((t) => fs.existsSync(path.join(absRepo, t)))])].sort();
}

// 一个自动发现的标尺根下现有的标尺：命中标尺规则的文件，Skill 根另含 assets/ 下的 JSON
function rulersUnderRoot(repoRoot, root, onError = null) {
  const absRepo = path.resolve(repoRoot);
  const full = path.join(absRepo, root);
  if (!fs.existsSync(full) || isGeneratedInput(absRepo, full)) return [];
  const inSkill = /^skills\/[^/]+$/.test(root);
  const found = new Set();
  for (const f of walkFiles(full, { excludeEvals: false, generatedRoot: absRepo, onError })) {
    const rel = toPosix(path.relative(absRepo, f));
    if (isRulerPath(rel) || (inSkill && isSkillAssetJson(rel, [root]))) found.add(rel);
  }
  return [...found].sort();
}

// 显式登记的标尺根下的现有文件：登记的是目录时，其下全部文件都算标尺。onError 透传给目录遍历
function filesUnderExplicitRuler(absRepo, relRoot, onError = null) {
  const full = safeResolveInside(absRepo, relRoot);
  assertNotGeneratedInput(absRepo, full, '--ruler-paths');
  if (!fs.existsSync(full)) return [];
  const st = fs.statSync(full);
  if (st.isFile()) return [toPosix(path.relative(absRepo, full))];
  return walkFiles(full, { excludeEvals: false, generatedRoot: absRepo, onError }).map((f) => toPosix(path.relative(absRepo, f)));
}

// 这次运行用到的标尺根，写进收据：封存据此核对根下现有的标尺都在收据的标尺哈希里
const rulerRootsOf = (repoRoot, rulerPaths, skillRoots) => [
  ...normalizeScopePaths(repoRoot, rulerPaths).map((p) => ({ path: p, kind: 'explicit' })),
  ...(repoRoot ? autoRulerRoots(repoRoot, skillRoots) : []).map((p) => ({ path: p, kind: 'discovered' })),
];

// 收据里一个标尺根下现有的标尺：显式登记的取其下全部文件，自动发现的按发现规则取
const rulersUnderRulerRoot = (repoRoot, root, onError) => {
  if (!root || typeof root.path !== 'string' || !root.path) return [];
  return root.kind === 'explicit'
    ? filesUnderExplicitRuler(path.resolve(repoRoot), normalizeRelPath(root.path), onError)
    : rulersUnderRoot(repoRoot, root.path, onError);
};

// 标尺哈希集合 = 显式登记 ∪ 自动发现 ∪ includePaths（带基线时为基线记录的标尺）∪ 候选触达的标尺。
// 传 fileOverrides 时，集合内的覆盖项按给定的内容求哈希（候选臂按候选内容；A 臂只对被 --orig 覆盖的目标文件传），其余一律读工作树。
function hashRulerPaths(repoRoot, rulerPaths, { fileOverrides = null, deletedRels = null, skillRoots = [], includePaths = [], autoDiscover = true, onError = null } = {}) {
  if (!repoRoot) return {};
  const absRepo = path.resolve(repoRoot);
  const normExplicit = Array.isArray(rulerPaths) ? rulerPaths.filter(Boolean).map(normalizeRelPath) : [];
  const relExplicit = normalizeScopePaths(absRepo, normExplicit);
  const candidates = new Set();
  for (const rp of normExplicit) for (const rel of filesUnderExplicitRuler(absRepo, rp, onError)) candidates.add(rel);
  if (autoDiscover) {
    for (const root of autoRulerRoots(absRepo, skillRoots)) for (const rel of rulersUnderRoot(absRepo, root, onError)) candidates.add(rel);
  }
  for (const rel of includePaths.map(normalizeRelPath)) {
    assertNotGeneratedInput(absRepo, path.resolve(absRepo, rel), 'a baseline ruler');
    candidates.add(rel);
  }
  if (fileOverrides) {
    for (const rel of fileOverrides.keys()) {
      if (inRulerSet(rel, { rulerPaths: relExplicit, skillRoots })) candidates.add(rel);
    }
  }
  const out = {};
  for (const rel of [...candidates].sort()) {
    if (deletedRels && deletedRels.has(rel)) continue;
    if (fileOverrides && fileOverrides.has(rel)) {
      out[rel] = sha256(fileOverrides.get(rel));
      continue;
    }
    const abs = path.resolve(absRepo, rel);
    const rf = readBufferSafe(abs);
    if (rf.ok) out[rel] = sha256(rf.buffer);
    // 读不了的标尺不能被当成不存在：上报给调用方，否则收据会少记一个标尺
    else if (isUnreadableRead(rf) && onError) onError(abs, { code: rf.code });
  }
  return out;
}

// 带基线时读取并校验版本：旧基线没有标尺哈希与完整清单，做不了身份绑定。
// 封存的压缩率、字节差与棘轮都从基线摘要的数字算起：缺了或不是数字，会被当成 0 而静默通过
const BASELINE_SUMMARY_NUMBERS = ['total_bytes', 'active_hot_bytes', 'active_hot_est_tokens', 'duplicate_wasted_bytes'];

function readBaselineDoc(baselinePath) {
  const absBase = path.resolve(baselinePath);
  if (!fs.existsSync(absBase)) return { ok: false, error: `baseline_not_found: "${baselinePath}"` };
  const parsed = readJsonSafe(absBase, 'baseline');
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const base = parsed.data;
  const version = base && base.schema_version;
  if (version !== SCHEMA_VERSION) {
    return { ok: false, error: `baseline_schema_unsupported: baseline "${baselinePath}" is ${version || '<unversioned>'}, expected ${SCHEMA_VERSION}; rescan with the current script first` };
  }
  const profileError = modelProfileRecordError(base, 'baseline');
  if (profileError) return { ok: false, error: profileError };
  if (base.model_profile) base.model_profile = normalizeModelProfile(base.model_profile);
  // 清单是 A 臂身份预查与封存比对的依据：不带 --json 的 scan 输出只有计数，当基线用时预查无事可查
  for (const key of ['files', 'code_files']) {
    if (!Array.isArray(base[key])) return { ok: false, error: `baseline_invalid: "${key}" in baseline "${baselinePath}" must be an array; save the --json output of scan as the baseline` };
  }
  const entry = base.scope?.prompt_entry;
  const direct = base.tier_basis === 'prompt_entry' || base.files.some(file => file?.tier_basis === 'prompt_entry');
  if ((direct || entry !== undefined) && (typeof entry !== 'string' || !entry || base.routes_source
    || !Array.isArray(base.scope.normalized_paths) || base.scope.normalized_paths.length !== 1 || base.scope.normalized_paths[0] !== entry
    || !Array.isArray(base.external_entry_refs) || base.external_entry_refs.some(ref => typeof ref?.path !== 'string')
    || base.files.length !== 1 || base.files[0]?.path !== entry || base.files[0].runtime_tier !== 'tier1_entry'
    || base.files[0].tier_basis !== 'prompt_entry' || base.tier_basis !== 'prompt_entry')) {
    return { ok: false, error: 'baseline_invalid: inconsistent prompt entry; rescan with --prompt' };
  }
  // 声明为必读却归为条件分支，是旧版 v6.7 计量口径的特征。
  const staleRoute = base.files.find((file) => file && file.tier_basis === 'declared_routes'
    && file.runtime_tier === 'tier3_conditional_branch');
  if (staleRoute) {
    return { ok: false, error: `baseline_route_measurement_stale: "${staleRoute.path}" was classified as conditional despite its declared route; rescan the original with the same --routes before measuring or sealing` };
  }
  const summary = base.summary;
  const missing = BASELINE_SUMMARY_NUMBERS.filter((key) => !summary || !Number.isFinite(summary[key]));
  if (missing.length > 0) {
    return { ok: false, error: `baseline_summary_invalid: baseline "${baselinePath}" is missing numeric summary field(s) [${missing.join(', ')}], so compression ratios and ratchets cannot be computed; rescan with the current script` };
  }
  return { ok: true, base };
}

// 基线是在有输入读不了的时候扫出来的：清单残缺，A 臂身份、压缩率与棘轮都无从对照。返回拒绝原因，没有条目时返回空串
function baselineUnreadableError(base, baselinePath) {
  const listed = (Array.isArray(base.unreadable_inputs) ? base.unreadable_inputs : []).filter((u) => u && typeof u.path === 'string');
  if (listed.length === 0) return '';
  // 每项带上错误码：读不了不只有权限一种原因（路径中间是普通文件、符号链接成环），只说「修权限」会把人引偏
  return `baseline_unreadable_inputs: baseline "${baselinePath}" was scanned while some inputs could not be read [${listed.map((u) => `${u.path} (${u.error})`).join(', ')}], so its manifest is incomplete; make them readable and rescan with the current script`;
}

// A 臂与收据的标尺哈希共用一个读失败收集器：读不了的标尺、标尺发现看不进去的目录都不能被当成不存在，否则收据会少记标尺
function unreadableRulerWatch() {
  const found = new Map();
  return {
    onError: (absPath, err) => { found.set(absPath, String((err && err.code) || err || 'read_failed')); },
    error: (repoRoot) => (found.size === 0 ? '' : `unreadable_inputs: could not be read while collecting rulers [${[...found].sort().map(([p, code]) => `${toPosix(path.relative(repoRoot, p))} (${code})`).join(', ')}]; make them readable and rerun`),
  };
}

// 操作者排除在探针工作区之外的路径里，有没有这次运行要用到的标尺。hashSets 是各臂的标尺哈希，键是仓库相对路径
function overlayExcludeHitsRuler(overlayExclude, ...hashSets) {
  const hits = new Set();
  for (const excluded of overlayExclude) {
    for (const rulers of hashSets) {
      for (const rel of Object.keys(rulers || {})) {
        if (rel === excluded || rel.startsWith(`${excluded}/`)) hits.add(rel);
      }
    }
  }
  return [...hits].sort();
}

// 被排除的标尺探针读不到，收据却会把它记成量过的标尺：这样的运行不出具结论
const overlayExcludeHitsMessage = (overlayExclude, hits) => `overlay_exclude_hits_ruler: --overlay-exclude [${overlayExclude.join(', ')}] keeps ruler(s) [${hits.join(', ')}] out of the probe workspace, so the run would record them as measured without being read; drop the exclusion for these paths`;

// 基线清单摘要：收据靠它认出自己是在哪份基线上量出来的。
// 只读基线文档记录的四类清单（路径与哈希），不重新扫描：同一棵树扫两次得到同一摘要，不受耗时与时间戳影响。
// 清单只覆盖扫描范围内的文件、标尺与入口引用到的文件；清单之外的依赖不绑定
function baselineManifestDigest(base) {
  const byPath = (items, hashKey) => (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item.path === 'string')
    .map((item) => [item.path, item[hashKey] == null ? '' : String(item[hashKey])])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const rulers = Object.entries(base.ruler_hashes && typeof base.ruler_hashes === 'object' ? base.ruler_hashes : {})
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return sha256(JSON.stringify({
    optimization_goal: base.optimization_goal || DEFAULT_OPTIMIZATION_GOAL,
    files: byPath(base.files, 'sha256'),
    code_files: byPath(base.code_files, 'sha256'),
    ruler_hashes: rulers,
    external_entry_refs: byPath(base.external_entry_refs, 'sha256'),
    prompt_entry: base.scope?.prompt_entry,
  }));
}

// 探针前核对 A 臂身份：基线清单里的每个文件（触达与否都算）与每个标尺，都必须等于 A 臂实际读到的内容。
// 降级开关不参与；不符即结构化拒绝，探针一次也不跑。excludePaths：基线文件自己写在范围内时不算工作区的改动。
function checkArmAIdentity({ base, repoRoot, targetRel = '', origContent = null, origName = '', armARulers = {}, excludePaths = [] }) {
  const drifted = [];
  if (base.scope?.prompt_entry && (!repoRoot || (targetRel && targetRel !== base.scope.prompt_entry))) {
    throw new RejectedError('prompt_target_mismatch: use --repo with the scanned prompt as --target-rel');
  }
  if (!repoRoot) {
    // 裸单文件：探针只读得到目标文件，所以只按内容把它绑定到基线里的一个文件；
    // 基线若登记了标尺，这个工作区证明不了它们仍然是基线版本
    const baseFiles = Array.isArray(base.files) ? base.files : [];
    const origHash = origContent === null ? null : sha256(origContent);
    const hits = origHash ? baseFiles.filter((f) => f.sha256 === origHash) : [];
    const bound = hits.find((f) => path.basename(f.path) === origName) || hits[0] || null;
    const baseRulers = Object.keys(base.ruler_hashes || {});
    for (const rp of baseRulers) drifted.push(`${rp} (ruler absent from the single-file workspace)`);
    if (!bound) {
      const sameName = baseFiles.filter((f) => path.basename(f.path) === origName).map((f) => f.path);
      drifted.push(...(sameName.length > 0 ? sameName : [`${origName || '<orig>'} (no baseline file has this content)`]));
    }
    // 裸单文件不重扫工作树，也就没有重扫时读不了的输入
    return { drifted, unreadable: [], targetRel: bound ? bound.path : '', bareWithRulers: baseRulers.length > 0 };
  }
  const scope = Array.isArray(base.scope && base.scope.normalized_paths) ? base.scope.normalized_paths : [];
  // 单文件模式 A 臂读到的入口是 --orig 的内容，不是工作树里那一份：重扫按它算引用
  const current = runScan({ repoRoot, scopePaths: scope, preset: base.scope?.preset || 'spec-first',
    promptEntry: base.scope?.prompt_entry, inventoryOnly: true,
    contentOverrides: targetRel && origContent !== null ? new Map([[targetRel, origContent]]) : null });
  const now = new Map([...(current.files || []), ...(current.code_files || [])].map((f) => [f.path, f.sha256]));
  for (const bf of [...(base.files || []), ...(base.code_files || [])]) {
    if (excludePaths.includes(bf.path)) continue;
    // 单文件模式只有目标文件被 --orig 覆盖，其余输入都来自工作树
    const aHash = (targetRel && bf.path === targetRel && origContent !== null) ? sha256(origContent) : now.get(bf.path);
    if (aHash !== bf.sha256) drifted.push(bf.path);
  }
  for (const [rp, h] of Object.entries(base.ruler_hashes || {})) {
    if (armARulers[rp] !== h) drifted.push(`${rp} (ruler)`);
  }
  // 只对自动发现范围内的标尺根拦截扫描后新注入的标尺（如工作树偷塞 tests/conftest.cjs）；
  // 范围外显式 --ruler-paths 或触达的非自动发现标尺仍保留 unproven_rulers 语义（不误杀 S10/S12）。
  const currentAutoRulers = current.ruler_hashes || {};
  for (const rp of Object.keys(currentAutoRulers)) {
    if (!Object.prototype.hasOwnProperty.call(base.ruler_hashes || {}, rp)) drifted.push(`${rp} (new ruler)`);
  }
  // 入口引用到的范围外文件也是 A 臂读到的输入，与范围内文件同等对待，只比基线记录过的路径。
  // A 臂的入口就是基线那一版，基线记录的引用它都还在读：当前清单里找不到，就是解析不了了（被删、换成了目录）。
  // 不去看断链与解析不了的指令清单：断链清单最多列 20 条，被挤满时分不清是哪一条
  const nowExternal = new Map((current.external_entry_refs || []).map((r) => [r.path, r]));
  // 重扫时读不了的输入：清单比较看不到读不了的文件，单列出来让调用方按 unreadable_inputs 拒绝
  const unreadable = (Array.isArray(current.unreadable_inputs) ? current.unreadable_inputs : []).filter((u) => u && typeof u.path === 'string');
  for (const ref of Array.isArray(base.external_entry_refs) ? base.external_entry_refs : []) {
    if (!ref || typeof ref.path !== 'string' || excludePaths.includes(ref.path)) continue;
    const cur = nowExternal.get(ref.path);
    if (cur) {
      if (externalRefChanged(ref, cur)) drifted.push(`${ref.path} (entry-referenced)`);
    } else if (!unreadable.some((u) => u.path === ref.path)) {
      drifted.push(`${ref.path} (entry-referenced, no longer resolves)`);
    }
  }
  return { drifted, unreadable, targetRel: '' };
}

// A 臂身份复核时重扫工作树，读不了的输入在这里点名
const rescanUnreadableMessage = (unreadable) => `unreadable_inputs: could not be read while rescanning the working tree to check arm A against the baseline [${unreadable.map((u) => `${u.path} (${u.error})`).join(', ')}]; make them readable and rerun`;

// 裸单文件的漂移是另一回事：单文件工作区本来就带不上标尺，说「工作树变了」会把人引去查仓库
const identityMismatch = (drifted, { bareWithRulers = false } = {}) => (bareWithRulers
  ? `baseline_identity_mismatch: a bare single-file run cannot prove the rulers the baseline records, so arm A is not the scanned original [${drifted.join(', ')}]; rerun with --repo <dir> and --target-rel <rel> so arm A runs against the repository`
  : `baseline_identity_mismatch: the working tree no longer matches the baseline, so arm A would not be the scanned original [${drifted.join(', ')}]`);

// 基线与收据自己的路径（写成相对仓库的路径）；它们写在扫描范围内时不算输入的改动
const pathsInsideRepo = (repoRoot, paths) => paths.filter(Boolean).map((p) => toPosix(path.relative(path.resolve(repoRoot), path.resolve(p)))).filter((rel) => rel && !rel.startsWith('../'));

function runBench({
  optimizationGoal = '',
  modelProfile = null,
  modelProfileSource = null,
  origPath,
  candPath,
  candDir,
  cmds = [],
  defectCmds = [],
  aaReceiptPath = '',
  k,
  passThreshold = k,
  paretoTolerancePct = DEFAULT_PARETO_TOLERANCE_PCT,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  keepOutputsDir = '',
  overlayRepo,
  targetRel,
  rulerPaths = [],
  strictPareto = false,
  allowEvalEdits = false,
  allowPassRegression = false,
  overlayExclude = [],
  baselinePath = '',
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bench', status: 'rejected', error } });
  if (optimizationGoal && !OPTIMIZATION_GOALS.has(optimizationGoal)) return reject('invalid_optimization_goal: expected slimming|quality_repair|combined, got ' + optimizationGoal);
  const preserveRaw = Array.isArray(cmds) ? cmds : [];
  const defectRaw = Array.isArray(defectCmds) ? defectCmds : [];
  if (preserveRaw.length === 0 && defectRaw.length === 0) return reject('invalid_arguments: at least one --cmd or --defect-cmd is required');
  const parsedCmds = [
    ...preserveRaw.map((raw, idx) => ({ ...parseLabeledCmd(raw, idx), expect: 'preserve' })),
    ...defectRaw.map((raw, idx) => ({ ...parseLabeledCmd(raw, preserveRaw.length + idx), expect: 'fix' })),
  ];
  if (parsedCmds.some((c) => !c.cmd || !c.cmd.trim())) return reject('invalid_arguments: empty --cmd is not allowed');
  // 排在任何基线读取与探针之前：重复的标签会让两条探针共用输出目录
  const repeatedLabel = duplicateProbeLabel(parsedCmds);
  if (repeatedLabel) return reject(`invalid_arguments: duplicate probe label "${repeatedLabel}"`);
  const isPatchSet = Boolean(candDir);
  if (isPatchSet && !overlayRepo) return reject('invalid_arguments: --cand-dir requires --repo <dir>');
  if (!isPatchSet && (!origPath || !candPath)) return reject('invalid_arguments: provide (--orig & --cand) or (--repo & --cand-dir)');
  if (!isPatchSet && overlayRepo && !targetRel) return reject('invalid_arguments: --repo with --orig/--cand requires --target-rel <rel>');
  if (!isPatchSet && !overlayRepo && targetRel) return reject('invalid_arguments: --target-rel requires --repo <dir>');

  let noiseFloor = null;
  let aaReceipt = null;
  if (aaReceiptPath) {
    const aaParsed = readJsonSafe(aaReceiptPath, 'aa_receipt');
    if (!aaParsed.ok) return reject(`invalid_aa_receipt: ${aaParsed.error}`);
    if (aaParsed.data?.schema_version !== SCHEMA_VERSION || aaParsed.data?.verdict !== 'aa_control'
      || aaParsed.data?.verified_receipt?.aa_control !== true) {
      return reject('invalid_aa_receipt: --aa-receipt must point to an aa_control bench receipt');
    }
    aaReceipt = aaParsed.data;
    const profileError = receiptModelProfileError(aaReceipt, 'aa_receipt');
    if (profileError) return reject(profileError);
    noiseFloor = extractNoiseFloor(aaReceipt);
  }

  let base = null;
  if (baselinePath) {
    const bl = readBaselineDoc(baselinePath);
    if (!bl.ok) return reject(bl.error);
    base = bl.base;
    const recordedGoal = base.optimization_goal || DEFAULT_OPTIMIZATION_GOAL;
    if (!OPTIMIZATION_GOALS.has(recordedGoal)) return reject('baseline_optimization_goal_invalid: ' + recordedGoal);
    if (optimizationGoal && optimizationGoal !== recordedGoal) return reject('optimization_goal_mismatch: baseline is ' + recordedGoal + ' but command requested ' + optimizationGoal);
    optimizationGoal = recordedGoal;
    if (base.model_profile) {
      const baseProfileDigest = modelProfileDigest(base.model_profile);
      if (modelProfile && modelProfileDigest(modelProfile) !== baseProfileDigest) {
        return reject('model_profile_mismatch: command profile differs from the profile recorded by the baseline; rescan or rerun with the same model profile');
      }
      modelProfile = base.model_profile;
      modelProfileSource = base.model_profile_source || null;
    } else if (modelProfile) {
      return reject('baseline_model_profile_missing: the baseline was not bound to a model profile; rescan with --profile before comparing model behavior');
    }
    // 基线自带读不了的输入：清单残缺，开跑前就拒绝
    const unreadableBase = baselineUnreadableError(base, baselinePath);
    if (unreadableBase) return reject(unreadableBase);
  }
  if (aaReceipt) {
    if (modelProfileDigest(aaReceipt.model_profile) !== modelProfileDigest(modelProfile)) {
      return reject('aa_receipt_model_profile_mismatch: calibration and current bench use different model profiles');
    }
    if ((aaReceipt.optimization_goal || DEFAULT_OPTIMIZATION_GOAL) !== (optimizationGoal || DEFAULT_OPTIMIZATION_GOAL)) {
      return reject('aa_receipt_goal_mismatch: calibration and current bench use different goals');
    }
    const calibration = aaReceipt.verified_receipt;
    const commands = [...(calibration.cmds || []), ...(calibration.defect_cmds || [])];
    if (JSON.stringify(commands) !== JSON.stringify([...preserveRaw, ...defectRaw])) {
      return reject('aa_receipt_probe_mismatch: calibration must use the same probe command list');
    }
  }
  const baseRulers = base ? Object.keys(base.ruler_hashes || {}) : [];
  if (isPatchSet && base?.scope?.prompt_entry) {
    if (targetRel && normalizeRelPath(targetRel) !== base.scope.prompt_entry) {
      return reject('prompt_target_mismatch: use the scanned prompt as --target-rel');
    }
    targetRel = base.scope.prompt_entry;
  }

  let origBytes = 0; let candBytes = 0; let specA; let specB; let workspaceMode; let appliedTargetPaths = [];
  let rulerIntegrity = 'single_file_unregistered';
  let verifiedReceipt = { files: [], deleted: [] };
  // A 臂身份：触达路径上它实际读到的内容，以及它实际处在的标尺
  const armA = { files: {}, ruler_hashes: {} };
  let armsIdentical = false;
  // 第三臂只在补丁模式存在：候选的非标尺改动加上基线标尺
  let specC = null;
  let patchTargetRel = '';
  let rewrittenRulers = [];
  let nonRulerTouched = [];
  // A 臂与收据的标尺哈希共用一个收集器：读不了的标尺不当成不存在，一出现就在探针之前拒绝
  const rulerWatch = unreadableRulerWatch();
  const assertRulersReadable = () => {
    const hit = rulerWatch.error(overlayRepo);
    if (hit) throw new RejectedError(hit);
  };
  try {
    if (overlayRepo && targetRel) {
      targetRel = normalizeRelPath(targetRel);
      const full = safeResolveInside(overlayRepo, targetRel);
      assertNotGeneratedInput(overlayRepo, full, '--target-rel');
    }
    if (isPatchSet) {
      const ps = loadCandDir(overlayRepo, candDir, { allowEvalEdits, rulerPaths });
      if (base?.scope?.prompt_entry) {
        const inputs = new Set([targetRel, ...base.external_entry_refs.filter(ref => !ref.outside_repo).map(ref => ref.path)]);
        if (!ps.touched.some(rel => inputs.has(rel))) {
          return reject('prompt_target_mismatch: the patch must include the scanned prompt or one of its direct references');
        }
      }
      ({ origBytes, candBytes, rulerIntegrity } = ps);
      appliedTargetPaths = ps.touched;
      // 补丁模式的目标文件：探针靠它知道该读哪个文件，所以各臂用同一个，且基线臂的工作区里要有它。
      // 优先 --target-rel（原版里存在即采用，哪怕补丁没改它：只改引用、以入口为目标是合法用法），
      // 其次触达的入口文件，再次第一个触达文件。候选新增的文件原版里没有，当不了目标
      const existsInOrig = (rel) => fs.existsSync(path.join(overlayRepo, rel));
      const touchedInOrig = ps.touched.filter(existsInOrig);
      patchTargetRel = (targetRel && existsInOrig(targetRel) ? targetRel : '')
        || touchedInOrig.find(isEntryDoc)
        || touchedInOrig[0] || '';
      const patchSpec = { overlayRepo, overlayExclude, targetRel: patchTargetRel, touchedRels: ps.touched };
      const skillRoots = skillRootsOfPaths(ps.touched);
      for (const rel of ps.touched) {
        const rf = readBufferSafe(path.resolve(overlayRepo, rel));
        if (rf.ok) armA.files[rel] = sha256(rf.buffer);
      }
      // A 臂的标尺集合带上被触达的既有标尺：只命中路径规则、不在自动发现范围内的规则文件也要能看出「被改写」
      armA.ruler_hashes = hashRulerPaths(overlayRepo, rulerPaths, { skillRoots, includePaths: [...baseRulers, ...ps.rulerTouched], onError: rulerWatch.onError });
      // 排在身份复核之前：读不了的标尺否则会被报成内容变了
      assertRulersReadable();
      if (base) {
        const { drifted, unreadable } = checkArmAIdentity({ base, repoRoot: overlayRepo, armARulers: armA.ruler_hashes, excludePaths: pathsInsideRepo(overlayRepo, [baselinePath]) });
        if (drifted.length > 0) return reject(identityMismatch(drifted));
        if (unreadable.length > 0) return reject(rescanUnreadableMessage(unreadable));
      }
      armsIdentical = ps.deletedRels.size === 0 && ps.touched.every((rel) => ps.fileOverrides.has(rel) && armA.files[rel] === sha256(ps.fileOverrides.get(rel)));
      verifiedReceipt = {
        timestamp: new Date().toISOString(),
        k,
        pass_threshold: passThreshold,
        cmds: preserveRaw,
        ...(defectRaw.length > 0 ? { defect_cmds: defectRaw } : {}),
        ...(noiseFloor ? { aa_noise_floor: noiseFloor } : {}),
        ruler_hashes: hashRulerPaths(overlayRepo, rulerPaths, {
          fileOverrides: allowEvalEdits ? ps.fileOverrides : null,
          deletedRels: allowEvalEdits ? ps.deletedRels : null,
          skillRoots,
          includePaths: baseRulers,
          onError: rulerWatch.onError,
        }),
        ruler_roots: rulerRootsOf(overlayRepo, rulerPaths, skillRoots),
        files: [...ps.fileOverrides.entries()].map(([p, body]) => ({ path: p, sha256: sha256(body), bytes: byteLen(body) })),
        deleted: [...ps.deletedRels].sort(),
      };
      assertRulersReadable();
      // 改写以 A、B 两臂的标尺哈希不同为准，删除也算；候选里原样带上的标尺不算改写
      rewrittenRulers = [...new Set([
        ...Object.keys(armA.ruler_hashes),
        ...Object.keys(verifiedReceipt.ruler_hashes),
      ])].filter((rel) => armA.ruler_hashes[rel] !== verifiedReceipt.ruler_hashes[rel]).sort();
      nonRulerTouched = ps.touched.filter((rel) => !ps.rulerTouched.includes(rel));
      // 候选既改写了既有标尺、又有非标尺改动时，两臂对比只证明「候选在自己的标尺下通过」。
      // 第三臂把非标尺改动单独放回基线标尺下复测；只改标尺时它等于 A 臂，没改标尺时等于 B 臂，都不必跑
      if (rewrittenRulers.length > 0 && nonRulerTouched.length > 0) {
        specC = {
          ...patchSpec,
          fileOverrides: new Map([...ps.fileOverrides].filter(([rel]) => !ps.rulerTouched.includes(rel))),
          fileModes: ps.fileModes ? new Map([...ps.fileModes].filter(([rel]) => !ps.rulerTouched.includes(rel))) : null,
          deletedRels: new Set([...ps.deletedRels].filter((rel) => !ps.rulerTouched.includes(rel))),
        };
      }
      specA = { ...patchSpec };
      specB = { ...patchSpec, fileOverrides: ps.fileOverrides, fileModes: ps.fileModes || null, deletedRels: ps.deletedRels };
      workspaceMode = 'multi-file-patchset-no-git';
    } else {
      if (targetRel && !overlayRepo) targetRel = normalizeRelPath(targetRel);
      if (overlayRepo && targetRel) {
        assertNoSymlinkTargetInPatch(overlayRepo, [targetRel], { rulerPaths, skillRoots: skillRootsOfPaths([targetRel]), allowEvalEdits });
        if (inRulerSet(targetRel, { rulerPaths: normalizeScopePaths(overlayRepo, rulerPaths), skillRoots: skillRootsOfPaths([targetRel]) })) {
          if (!allowEvalEdits) throw new RejectedError(`ruler_tampering_blocked: --target-rel "${targetRel}" targets a protected ruler file`);
          rulerIntegrity = 'modified_by_candidate';
        } else {
          rulerIntegrity = rulerPaths.length > 0 ? 'explicit_paths_locked' : 'heuristic_no_registered_edits';
        }
      }
      const origRf = readTextSafe(path.resolve(origPath));
      if (!origRf.ok) throw new RejectedError(origRf.error);
      const candRf = readTextSafe(path.resolve(candPath));
      if (!candRf.ok) throw new RejectedError(candRf.error);
      const origC = origRf.content;
      const candC = candRf.content;
      origBytes = byteLen(origC); candBytes = byteLen(candC);
      const skillRoots = skillRootsOfPaths([targetRel]);
      // 目标文件本身是标尺时，A 臂读到的是被 --orig 覆盖的那一份：按 --orig 的内容算哈希，身份复核才比的是 A 臂实际跑的判据
      armA.ruler_hashes = overlayRepo ? hashRulerPaths(overlayRepo, rulerPaths, { skillRoots, includePaths: baseRulers, fileOverrides: allowEvalEdits && targetRel ? new Map([[targetRel, origC]]) : null, onError: rulerWatch.onError }) : {};
      assertRulersReadable();
      let appliedRel = targetRel || 'SKILL.md';
      if (base) {
        const { drifted, unreadable, targetRel: boundRel, bareWithRulers } = checkArmAIdentity({ base, repoRoot: overlayRepo, targetRel, origContent: origC, origName: path.basename(origPath), armARulers: armA.ruler_hashes, excludePaths: overlayRepo ? pathsInsideRepo(overlayRepo, [baselinePath]) : [] });
        if (drifted.length > 0) return reject(identityMismatch(drifted, { bareWithRulers }));
        if (unreadable.length > 0) return reject(rescanUnreadableMessage(unreadable));
        // 裸单文件没有 --target-rel：收据沿用基线里按内容绑定到的那个文件的路径，封存才对得上
        if (!targetRel) appliedRel = boundRel;
      }
      armA.files = { [appliedRel]: sha256(origC) };
      armsIdentical = origC === candC;
      specA = { content: origC, overlayRepo, targetRel, overlayExclude };
      specB = { content: candC, overlayRepo, targetRel, overlayExclude };
      workspaceMode = overlayRepo && targetRel ? 'repo-overlay-no-git' : 'single-file';
      appliedTargetPaths = [appliedRel];
      verifiedReceipt = {
        timestamp: new Date().toISOString(),
        k,
        pass_threshold: passThreshold,
        cmds: preserveRaw,
        ...(defectRaw.length > 0 ? { defect_cmds: defectRaw } : {}),
        ...(noiseFloor ? { aa_noise_floor: noiseFloor } : {}),
        ruler_hashes: overlayRepo ? hashRulerPaths(overlayRepo, rulerPaths, {
          fileOverrides: allowEvalEdits && targetRel ? new Map([[targetRel, candC]]) : null,
          skillRoots,
          includePaths: baseRulers,
          onError: rulerWatch.onError,
        }) : {},
        ruler_roots: overlayRepo ? rulerRootsOf(overlayRepo, rulerPaths, skillRoots) : [],
        files: [{ path: appliedRel, sha256: sha256(candC), bytes: candBytes }],
        deleted: [],
      };
      assertRulersReadable();
    }
  } catch (err) {
    return reject(err instanceof RejectedError ? err.message : unexpectedMessage('bench', err));
  }
  if (aaReceipt) {
    const calibratedArm = aaReceipt.verified_receipt.arm_a;
    if (!base || !calibratedArm?.baseline_digest) {
      return reject('aa_receipt_unbound: calibration and bench require the same bound baseline');
    }
    if (calibratedArm.baseline_digest !== baselineManifestDigest(base)) {
      return reject('aa_receipt_baseline_mismatch: calibration belongs to another baseline');
    }
    const sortedHashes = (hashes) => Object.entries(hashes || {}).sort((a, b) => a[0].localeCompare(b[0]));
    if (JSON.stringify(sortedHashes(calibratedArm.files)) !== JSON.stringify(sortedHashes(armA.files))
      || JSON.stringify(sortedHashes(calibratedArm.ruler_hashes)) !== JSON.stringify(sortedHashes(armA.ruler_hashes))) {
      return reject('aa_receipt_input_mismatch: calibration and bench require the same arm A files and rulers');
    }
  }
  // 检查集合是这次运行两次标尺哈希的键：A 臂的（含候选触达的标尺）与候选臂的（写进收据）
  const excludedRulers = overlayExcludeHitsRuler(overlayExclude, armA.ruler_hashes, verifiedReceipt.ruler_hashes);
  if (excludedRulers.length > 0) return reject(overlayExcludeHitsMessage(overlayExclude, excludedRulers));
  // 收据记下操作者给的排除清单，封存据此披露「有输入没进探针的工作区」。
  // --keep-outputs-dir 落在仓库内时的内部排除只加在各臂的 spec 上，不进收据；没有仓库可拷贝时排除不起作用，也不记
  verifiedReceipt.overlay_exclude = overlayRepo ? [...overlayExclude] : [];
  if (modelProfile) {
    verifiedReceipt.model_profile = modelProfile;
    verifiedReceipt.model_profile_sha256 = modelProfileDigest(modelProfile);
    verifiedReceipt.model_profile_completeness = modelProfileCompleteness(modelProfile);
    if (modelProfileSource) verifiedReceipt.model_profile_source = modelProfileSource;
  }
  // 两臂相同：带基线时 A 臂已证明等于基线，这是合法的同版对照（量噪声），放行并标注；否则没有可比较的改动。
  if (armsIdentical && !base) {
    return reject('identical_arms: the candidate is byte-identical to the original on every touched path, so there is nothing to compare; pass --baseline to run it as a same-version noise control');
  }
  const aaControl = armsIdentical;
  // A 臂用到、基线没有记录的标尺（不带基线时一个都没记录）：它们的基线版本无人核对过，第三臂的结论对它们不成立
  const unprovenRulers = Object.keys(armA.ruler_hashes).filter((rel) => !base || !Object.prototype.hasOwnProperty.call(base.ruler_hashes || {}, rel));

  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
  const effectiveKeepOutputsDir = keepOutputsDir ? path.join(path.resolve(keepOutputsDir), runId) : '';
  // 输出目录写在仓库内时，上一轮探针留下的输出会被下一轮的工作区副本带走，输入摘要逐轮不同。只排除本次运行的 run 专属目录
  const keptRel = overlayRepo && effectiveKeepOutputsDir ? (pathsInsideRepo(overlayRepo, [effectiveKeepOutputsDir])[0] || '') : '';
  const withKeptOutputs = (spec) => (keptRel ? { ...spec, overlayExclude: [...(spec.overlayExclude || []), keptRel] } : spec);
  const matrix = [];
  const armList = [{ armLabel: 'armA', spec: withKeptOutputs(specA) }, { armLabel: 'armB', spec: withKeptOutputs(specB) }];
  // 第三臂与 A、B 同组交替运行：时间相关的波动在三臂之间均摊，与 A 臂的比较才公平
  if (specC) armList.push({ armLabel: 'armC', spec: withKeptOutputs(specC) });
  for (const { label, cmd, expect } of parsedCmds) {
    const arms = runProbeGroup(armList, cmd, k, { passThreshold, timeoutMs, keepOutputsDir: effectiveKeepOutputsDir, probeLabel: label, startupCheck: true });
    // 同一臂各次运行读到的工作区不一致：这次对照没有量到同一批输入，不出具结论
    const changedArm = Object.entries(arms).find(([, res]) => res.inputs_changed);
    if (changedArm) return reject(inputsChangedMessage(`${label} ${changedArm[0]}`, changedArm[1], k));
    const ev = evaluateProbePair(arms.armA, arms.armB, { strictPareto, rulerIntegrity, paretoTolerancePct, allowPassRegression, expect, noiseFloor });
    // 第三臂只问行为在基线标尺下是否保留：不比较效率，也不接受通过次数回退
    const againstBaselineRulers = arms.armC ? evaluateProbePair(arms.armA, arms.armC, { expect }) : null;
    matrix.push({ label, ...ev, arm_a_baseline: arms.armA, arm_b_candidate: arms.armB, ...(againstBaselineRulers ? { arm_c_baseline_rulers: arms.armC, against_baseline_rulers: againstBaselineRulers } : {}) });
  }

  const hasInvalid = matrix.some((m) => m.verdict === 'baseline_invalid');
  const defectFixesVerified = matrix.filter((m) => m.expect === 'fix' && m.verdict === 'defect_fixed').length;
  const hasPassReg = allowPassRegression && !aaControl && matrix.some((m) => m.expect !== 'fix' && m.arm_b_candidate.pass_count < m.arm_a_baseline.pass_count);
  verifiedReceipt.arm_a = armA;
  // 带基线时把基线清单的摘要写进收据：封存据此认出这份收据是不是在眼前这份基线上量的
  if (base) armA.baseline_digest = baselineManifestDigest(base);
  if (aaControl) verifiedReceipt.aa_control = true;
  if (hasPassReg) verifiedReceipt.allow_pass_regression = true;
  verifiedReceipt.unproven_rulers = unprovenRulers;
  const thirdResults = matrix.filter((m) => m.against_baseline_rulers)
    .map((m) => thirdArmResult(m.label, m.against_baseline_rulers.verdict, m.arm_a_baseline, m.arm_c_baseline_rulers));
  // 第三臂结论：任一探针在基线标尺下不等价/未修复，就确认候选没有保留/达成行为
  const rulerCheckConfirmed = thirdResults.some((r) => !['verified_equivalent', 'defect_fixed'].includes(r.verdict));
  if (thirdResults.length > 0) {
    verifiedReceipt.baseline_ruler_check = {
      checked: true,
      confirmed: rulerCheckConfirmed,
      rewritten_rulers: rewrittenRulers,
      non_ruler_changes: nonRulerTouched,
      results: thirdResults,
    };
  }

  const topVerdict = benchTopVerdict(matrix, { aaControl, rulerCheckConfirmed });
  verifiedReceipt.optimization_goal = optimizationGoal || DEFAULT_OPTIMIZATION_GOAL;

  const effStates = matrix.map((m) => m.context_efficiency);
  const measuredProbes = effStates.filter((s) => s !== 'unmeasured').length;
  const totalProbes = matrix.length;
  let topEff = 'unmeasured';
  if (effStates.includes('regressed')) topEff = 'regressed';
  else if (effStates.includes('mixed')) topEff = 'mixed';
  else if (measuredProbes === 0) topEff = 'unmeasured';
  else if (measuredProbes < totalProbes) topEff = effStates.includes('improved') ? 'partially_improved' : 'partially_measured';
  else if (effStates.every((s) => s === 'within_noise')) topEff = 'within_noise';
  else topEff = effStates.includes('improved') ? 'improved' : 'unchanged';

  // 同版对照只要 A 臂自己通过即可：它量的是噪声，不要求两臂等价
  const passOk = topVerdict === 'aa_control'
    || topVerdict === 'verified_equivalent'
    || (allowEvalEdits && topVerdict === 'passed_with_modified_ruler')
    || (allowPassRegression && topVerdict === 'passed_with_pass_regression');
  return {
    exitCode: hasInvalid ? 2 : (passOk ? 0 : 1),
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'bench',
      optimization_goal: optimizationGoal || DEFAULT_OPTIMIZATION_GOAL,
      ...(modelProfile ? {
        model_profile: modelProfile,
        model_profile_sha256: modelProfileDigest(modelProfile),
        model_profile_completeness: modelProfileCompleteness(modelProfile),
      } : {}),
      verdict: topVerdict,
      aa_control: aaControl,
      defect_fixes_verified: defectFixesVerified,
      functional_passed: matrix.every((m) => m.functional_passed),
      context_efficiency: topEff,
      efficiency_coverage: { measured_probes: measuredProbes, total_probes: totalProbes },
      ruler_integrity: rulerIntegrity,
      strict_pareto: strictPareto,
      pareto_tolerance_pct: paretoTolerancePct,
      workspace_mode: workspaceMode,
      kept_outputs_dir: effectiveKeepOutputsDir || null,
      // 探针实际拿到的目标文件（工作区相对路径）；补丁模式下它是按优先级选出来的，不一定等于 --target-rel
      probe_target_rel: isPatchSet ? patchTargetRel : (targetRel || 'SKILL.md'),
      applied_target_paths: appliedTargetPaths,
      equivalent: topVerdict === 'verified_equivalent',
      over_pruned_warning: matrix.some((m) => m.pareto.over_pruned_warning),
      tokens_regressed_warning: matrix.some((m) => m.pareto.tokens_regressed_warning),
      k,
      pass_threshold: passThreshold,
      orig_bytes: origBytes,
      cand_bytes: candBytes,
      compression_ratio_pct: origBytes > 0 ? Number((((origBytes - candBytes) * 100) / origBytes).toFixed(2)) : 0,
      verified_receipt: verifiedReceipt,
      matrix,
    },
  };
}

function assembleSections(origSecs, candByUid, extras, kept, overrides, anchors) {
  const parts = [];
  for (const s of origSecs) {
    if (overrides && overrides.has(s.uid)) parts.push(overrides.get(s.uid));
    else if (kept.has(s.uid)) { if (candByUid.has(s.uid)) parts.push(candByUid.get(s.uid).body); }
    else parts.push(anchors.has(s.uid) ? stampAnchor(s.body) : s.body);
  }
  for (const ex of extras) if (kept.has(`+NEW:${ex.uid}`)) parts.push(ex.body);
  let out = '';
  for (const part of parts) {
    if (!part) continue;
    if (out && !out.endsWith('\n') && !part.startsWith('\n')) out += '\n';
    out += part;
  }
  return out;
}

function binaryResolve(units, testFn) {
  const kept = new Set();
  const reverted = new Set();
  (function rec(arr) {
    if (!arr.length) return;
    if (testFn(arr, kept)) { arr.forEach((u) => kept.add(u)); return; }
    if (arr.length === 1) { reverted.add(arr[0]); return; }
    const mid = Math.floor(arr.length / 2);
    rec(arr.slice(0, mid));
    rec(arr.slice(mid));
  }(units));
  return { kept, reverted };
}

function splitParagraphBlocks(content) {
  const blocks = [];
  let rest = content;
  // 保持 YAML Frontmatter 为不可切分的首块，避免 L3 下钻向 YAML 内部注入 HTML 注释锚点破坏语法
  const fmMatch = rest.match(FRONTMATTER_RE);
  if (fmMatch) {
    blocks.push(fmMatch[1]);
    rest = rest.slice(fmMatch[1].length);
  }
  const lines = rest.split(/(?<=\n)/);
  let cur = '';
  let fence = null;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    fence = updateFenceState(line, fence).state;
    cur += line;
    const next = lines[i + 1];
    const isBlank = trimmed === '';
    const nextListOrH = next && /^\s*(?:\d+\.\s|\-\s|\*\s|#{1,6}\s)/.test(next);
    if (!fence && ((isBlank && next !== undefined) || (!isBlank && nextListOrH && cur.includes('\n') && byteLen(cur) >= 160))) {
      blocks.push(cur);
      cur = '';
    }
  }
  if (cur.length > 0) blocks.push(cur);
  return blocks.map((body, index) => ({ index, preview: body.trim().replace(/\s+/g, ' ').slice(0, 64), bytes: byteLen(body), body }));
}

function insertBlocksInOrder(origBlocks, candBlock, restoreIdxs, withAnchors) {
  let out = candBlock || '';
  const sorted = [...restoreIdxs].sort((a, b) => a - b);
  for (const idx of sorted) {
    const raw = origBlocks[idx].body;
    let chunk = withAnchors ? stampAnchor(raw) : raw;
    let insertAt = -1;
    for (let j = idx - 1; j >= 0; j -= 1) {
      const probe = origBlocks[j].body.trim();
      if (!probe) continue;
      const pos = out.indexOf(probe);
      if (pos !== -1) { insertAt = pos + probe.length; break; }
    }
    if (insertAt !== -1) {
      const before = out.slice(0, insertAt);
      const after = out.slice(insertAt);
      const sep1 = before.endsWith('\n\n') ? '' : (before.endsWith('\n') ? '\n' : '\n\n');
      const sep2 = after.startsWith('\n') || after === '' ? '' : '\n';
      out = before + sep1 + chunk + sep2 + after;
    } else {
      // P0 fix: when restoring block 0 with matching heading, replace ONLY candidate's first paragraph block under that heading so intermediate rewritten blocks are preserved!
      const rawHeadingM = raw.match(/^(#{1,6}\s[^\n]+)\r?\n/);
      const outHeadingM = out.match(/^((?:---\r?\n[\s\S]*?\r?\n---\r?\n)?#{1,6}\s[^\n]+\r?\n)/);
      if (idx === 0 && rawHeadingM && outHeadingM && outHeadingM[1].trim().endsWith(rawHeadingM[1].trim())) {
        const headPrefix = outHeadingM[1];
        const bodyWithoutHeading = raw.slice(rawHeadingM[0].length);
        const anchoredBody = withAnchors ? stampAnchor(bodyWithoutHeading) : bodyWithoutHeading;
        const outBlocks = splitParagraphBlocks(out);
        if (outBlocks.length > 1 && outBlocks[0].body.startsWith(headPrefix)) {
          const tail = outBlocks.slice(1).map((b) => b.body).join('');
          const sep = anchoredBody.endsWith('\n\n') || !tail ? '' : (anchoredBody.endsWith('\n') ? '\n' : '\n\n');
          out = headPrefix + anchoredBody + sep + tail;
        } else {
          const restAfterHead = out.slice(headPrefix.length);
          const sep = anchoredBody.endsWith('\n') || !restAfterHead ? '' : '\n';
          out = headPrefix + anchoredBody + sep + restAfterHead;
        }
        continue;
      }
      const fm = out.match(FRONTMATTER_RE);
      const hm = out.slice(fm ? fm[1].length : 0).match(/^(#{1,6}\s[^\n]*\r?\n)/);
      const anchorEnd = (fm ? fm[1].length : 0) + (hm ? hm[1].length : 0);
      if (anchorEnd > 0) {
        const before = out.slice(0, anchorEnd);
        const after = out.slice(anchorEnd);
        out = before + (before.endsWith('\n') ? '' : '\n') + chunk + (chunk.endsWith('\n') ? '' : '\n') + after;
      } else {
        out = out + (out && !out.endsWith('\n') ? '\n\n' : '') + chunk;
      }
    }
  }
  return out;
}

function alignParagraphSlots(origBlocks, candBlocks) {
  const n = origBlocks.length;
  const m = candBlocks.length;
  const oKeys = origBlocks.map((b) => b.body.trim());
  const cKeys = candBlocks.map((b) => b.body.trim());
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = oKeys[i] && oKeys[i] === cKeys[j]
        ? 1 + dp[i + 1][j + 1]
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const anchors = [];
  let i = 0; let j = 0;
  while (i < n && j < m) {
    if (oKeys[i] && oKeys[i] === cKeys[j]) {
      anchors.push([i, j]);
      i += 1; j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  anchors.push([n, m]);

  const slots = [];
  let oi = 0; let ci = 0;
  for (const [ai, aj] of anchors) {
    const origSlice = origBlocks.slice(oi, ai);
    const candSlice = candBlocks.slice(ci, aj);
    if (origSlice.length > 0 && candSlice.length > 0) {
      if (origSlice.length === candSlice.length) {
        for (let k = 0; k < origSlice.length; k += 1) {
          slots.push({
            id: `slot-${slots.length}`,
            kind: 'replace',
            origText: origSlice[k].body,
            candText: candSlice[k].body,
            preview: origSlice[k].preview,
            origBytes: origSlice[k].bytes,
          });
        }
      } else {
        const origText = origSlice.map((b) => b.body).join('');
        const candText = candSlice.map((b) => b.body).join('');
        slots.push({
          id: `slot-${slots.length}`,
          kind: 'replace_group',
          origText,
          candText,
          preview: origSlice[0].preview,
          origBytes: byteLen(origText),
        });
      }
    } else if (origSlice.length > 0) {
      for (const ob of origSlice) {
        slots.push({
          id: `slot-${slots.length}`,
          kind: 'deleted',
          origText: ob.body,
          candText: '',
          preview: ob.preview,
          origBytes: ob.bytes,
        });
      }
    } else if (candSlice.length > 0) {
      const candText = candSlice.map((b) => b.body).join('');
      slots.push({
        id: `slot-${slots.length}`,
        kind: 'inserted',
        origText: '',
        candText,
        preview: candSlice[0].preview,
        origBytes: 0,
      });
    }
    if (ai < n && aj < m) {
      slots.push({
        id: `anchor-${slots.length}`,
        kind: 'anchor',
        origText: origBlocks[ai].body,
        candText: candBlocks[aj].body,
        preview: origBlocks[ai].preview,
        origBytes: origBlocks[ai].bytes,
      });
    }
    oi = ai + 1;
    ci = aj + 1;
  }
  return slots;
}

function assembleAlignedParagraphs(slots, keptIds, withAnchors) {
  return slots.map((s) => {
    if (s.kind === 'anchor') return s.origText;
    if (keptIds.has(s.id)) return s.candText;
    if (!s.origText) return '';
    return withAnchors ? stampAnchor(s.origText) : s.origText;
  }).join('');
}

function bisectParagraphLevel(origBlock, candBlock, testWithBlock) {
  const origBlocks = splitParagraphBlocks(origBlock);
  const candBlocks = splitParagraphBlocks(candBlock || '');
  if (origBlocks.length <= 1) return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };

  const slots = alignParagraphSlots(origBlocks, candBlocks);
  const mutableIds = slots.filter((s) => s.kind !== 'anchor').map((s) => s.id);
  if (mutableIds.length <= 1) return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };

  const { kept, reverted } = binaryResolve(mutableIds, (subset, alreadyKept) => {
    const tryKept = new Set([...alreadyKept, ...subset]);
    return testWithBlock(assembleAlignedParagraphs(slots, tryKept, false));
  });

  if (reverted.size === 0) {
    return { text: assembleAlignedParagraphs(slots, kept, false), reverted: [] };
  }
  if (reverted.size === mutableIds.length) {
    return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };
  }
  const merged = assembleAlignedParagraphs(slots, kept, true);
  if (testWithBlock(merged)) {
    const revList = slots.filter((s) => reverted.has(s.id)).map((s) => ({ preview: s.preview, bytes: s.origBytes }));
    return { text: merged, reverted: revList };
  }
  return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };
}

/**
 * Matches candidate sections to original sections by occurrence order for duplicate headings (P2 #18 fix).
 */
function mapSectionsByOccurrence(origSecs, candSecs) {
  const candQueues = new Map();
  for (const cs of candSecs) {
    if (!candQueues.has(cs.heading)) candQueues.set(cs.heading, []);
    candQueues.get(cs.heading).push(cs);
  }
  const candByUid = new Map();
  const matchedCand = new Set();
  for (const os of origSecs) {
    const q = candQueues.get(os.heading);
    if (q && q.length > 0) {
      const cs = q.shift();
      candByUid.set(os.uid, cs);
      matchedCand.add(cs.uid);
    }
  }
  const extras = candSecs.filter((cs) => !matchedCand.has(cs.uid));
  return { candByUid, extras };
}

function runBisect({
  optimizationGoal = '',
  modelProfile = null,
  modelProfileSource = null,
  origPath,
  candPath,
  cmds,
  k = 3,
  passThreshold = k,
  paretoTolerancePct = DEFAULT_PARETO_TOLERANCE_PCT,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  outPath,
  overlayRepo,
  targetRel,
  rulerPaths = [],
  allowEvalEdits = false,
  strictPareto = false,
  allowPassRegression = false,
  overlayExclude = [],
  drillThreshold = DEFAULT_DRILL_THRESHOLD,
  maxDrillLevel = 3,
  baselinePath = '',
}) {
  const rejectBisect = (error) => ({ exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error } });
  if (optimizationGoal && !OPTIMIZATION_GOALS.has(optimizationGoal)) return rejectBisect('invalid_optimization_goal: expected slimming|quality_repair|combined, got ' + optimizationGoal);
  if (allowPassRegression) return rejectBisect('invalid_arguments: --allow-pass-regression requires bench, not bisect');
  if (targetRel) targetRel = normalizeRelPath(targetRel);
  if (!origPath || !candPath || !cmds || cmds.length === 0) return rejectBisect('invalid_arguments: --orig, --cand, and at least one --cmd are required');
  if (overlayRepo && !targetRel) return rejectBisect('invalid_arguments: --repo with --orig/--cand requires --target-rel <rel>');
  if (!overlayRepo && targetRel) return rejectBisect('invalid_arguments: --target-rel requires --repo <dir>');
  // 与 bench 同一标尺集合：命中规则、显式登记，或属于被触达 Skill 的 assets/ JSON
  const bisectRulerSet = { rulerPaths: overlayRepo ? normalizeScopePaths(overlayRepo, rulerPaths) : [], skillRoots: skillRootsOfPaths([targetRel]) };
  try {
    if (overlayRepo && targetRel) {
      const full = safeResolveInside(overlayRepo, targetRel);
      assertNotGeneratedInput(overlayRepo, full, '--target-rel');
      assertNoSymlinkTargetInPatch(overlayRepo, [targetRel], { rulerPaths, skillRoots: bisectRulerSet.skillRoots, allowEvalEdits });
      if (!allowEvalEdits && inRulerSet(targetRel, bisectRulerSet)) {
        throw new Error(`ruler_tampering_blocked: --target-rel "${targetRel}" targets a protected ruler file`);
      }
    }
  }
  catch (err) { return rejectBisect(String(err.message || err)); }

  const parsedCmds = cmds.map((raw, idx) => parseLabeledCmd(raw, idx));
  if (parsedCmds.some((c) => !c.cmd || !c.cmd.trim())) {
    return rejectBisect('invalid_arguments: empty --cmd is not allowed');
  }
  // 与 bench 同一规则，同样排在基线读取之前
  const repeatedLabel = duplicateProbeLabel(parsedCmds);
  if (repeatedLabel) return rejectBisect(`invalid_arguments: duplicate probe label "${repeatedLabel}"`);
  const origRf = readTextSafe(path.resolve(origPath));
  if (!origRf.ok) return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: origRf.error } };
  const candRf = readTextSafe(path.resolve(candPath));
  if (!candRf.ok) return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: candRf.error } };
  const origContent = origRf.content;
  const candContent = candRf.content;
  const origBytes = byteLen(origContent);
  const bisectRulerModified = Boolean(overlayRepo && targetRel && allowEvalEdits && inRulerSet(targetRel, bisectRulerSet));
  const bisectRulerIntegrity = bisectRulerModified ? 'modified_by_candidate' : 'heuristic_no_registered_edits';

  let base = null;
  if (baselinePath) {
    const bl = readBaselineDoc(baselinePath);
    if (!bl.ok) return rejectBisect(bl.error);
    base = bl.base;
    const recordedGoal = base.optimization_goal || DEFAULT_OPTIMIZATION_GOAL;
    if (!OPTIMIZATION_GOALS.has(recordedGoal)) return rejectBisect('baseline_optimization_goal_invalid: ' + recordedGoal);
    if (optimizationGoal && optimizationGoal !== recordedGoal) return rejectBisect('optimization_goal_mismatch: baseline is ' + recordedGoal + ' but command requested ' + optimizationGoal);
    optimizationGoal = recordedGoal;
    if (base.model_profile) {
      const baseProfileDigest = modelProfileDigest(base.model_profile);
      if (modelProfile && modelProfileDigest(modelProfile) !== baseProfileDigest) {
        return rejectBisect('model_profile_mismatch: command profile differs from the profile recorded by the baseline; rescan or rerun with the same model profile');
      }
      modelProfile = base.model_profile;
      modelProfileSource = base.model_profile_source || null;
    } else if (modelProfile) {
      return rejectBisect('baseline_model_profile_missing: the baseline was not bound to a model profile; rescan with --profile before comparing model behavior');
    }
    // 基线自带读不了的输入：清单残缺，开跑前就拒绝
    const unreadableBase = baselineUnreadableError(base, baselinePath);
    if (unreadableBase) return rejectBisect(unreadableBase);
  }
  const rulerOptions = { skillRoots: skillRootsOfPaths([targetRel]), includePaths: base ? Object.keys(base.ruler_hashes || {}) : [] };
  // A 臂与收据的标尺哈希共用一个收集器：读不了的标尺不当成不存在。A 臂算完就查，排在身份复核之前。
  // 目标文件本身是标尺时，A 臂读到的是被 --orig 覆盖的那一份：按 --orig 的内容算哈希
  const rulerWatch = unreadableRulerWatch();
  const armARulers = overlayRepo ? hashRulerPaths(overlayRepo, rulerPaths, { ...rulerOptions, fileOverrides: bisectRulerModified ? new Map([[targetRel, origContent]]) : null, onError: rulerWatch.onError }) : {};
  const unreadableRulers = rulerWatch.error(overlayRepo);
  if (unreadableRulers) return rejectBisect(unreadableRulers);
  // 候选臂的标尺集合是 A 臂的加上修复后的目标文件：目标文件本身是标尺时它多出这一个键
  const excludedRulers = overlayExcludeHitsRuler(overlayExclude, armARulers, bisectRulerModified ? { [targetRel]: '' } : {});
  if (excludedRulers.length > 0) return rejectBisect(overlayExcludeHitsMessage(overlayExclude, excludedRulers));
  let appliedRel = targetRel || 'SKILL.md';
  if (base) {
    const { drifted, unreadable, targetRel: boundRel, bareWithRulers } = checkArmAIdentity({ base, repoRoot: overlayRepo, targetRel, origContent, origName: path.basename(origPath), armARulers, excludePaths: overlayRepo ? pathsInsideRepo(overlayRepo, [baselinePath]) : [] });
    if (drifted.length > 0) return rejectBisect(identityMismatch(drifted, { bareWithRulers }));
    if (unreadable.length > 0) return rejectBisect(rescanUnreadableMessage(unreadable));
    // 裸单文件没有 --target-rel：收据沿用基线里按内容绑定到的那个文件的路径，封存才对得上
    if (!targetRel) appliedRel = boundRel;
  }
  // bisect 没有同版对照的用法：两臂相同就没有可筛选的改动，带不带基线都拒绝
  if (origContent === candContent) return rejectBisect('identical_arms: --orig and --cand are byte-identical, so there is no change to bisect');
  const armA = { files: { [appliedRel]: sha256(origContent) }, ruler_hashes: armARulers };
  // 与 bench 同一个字段：封存据此认出这份收据是不是在眼前这份基线上量的
  if (base) armA.baseline_digest = baselineManifestDigest(base);
  // 两处收据只有最终内容不同：候选直接通过时是候选全文，修复之后是修复稿
  const receiptFor = (finalText) => {
    const rulers = overlayRepo ? hashRulerPaths(overlayRepo, rulerPaths, { ...rulerOptions, fileOverrides: bisectRulerModified ? new Map([[targetRel, finalText]]) : null, onError: rulerWatch.onError }) : {};
    // 探针已经跑过：这时才发现读不了的标尺，收据照样不能出具
    const hit = rulerWatch.error(overlayRepo);
    if (hit) throw new RejectedError(hit);
    return {
      timestamp: new Date().toISOString(),
      optimization_goal: optimizationGoal || DEFAULT_OPTIMIZATION_GOAL,
      ...(modelProfile ? {
        model_profile: modelProfile,
        model_profile_sha256: modelProfileDigest(modelProfile),
        model_profile_completeness: modelProfileCompleteness(modelProfile),
        ...(modelProfileSource ? { model_profile_source: modelProfileSource } : {}),
      } : {}),
      k,
      pass_threshold: passThreshold,
      cmds,
      ruler_hashes: rulers,
      ruler_roots: overlayRepo ? rulerRootsOf(overlayRepo, rulerPaths, rulerOptions.skillRoots) : [],
      files: [{ path: appliedRel, sha256: sha256(finalText), bytes: byteLen(finalText) }],
      deleted: [],
      // 与 bench 同一个字段：操作者给的排除清单
      overlay_exclude: overlayRepo ? [...overlayExclude] : [],
      arm_a: armA,
    };
  };

  try {
  // 同一臂各次运行读到的工作区不一致：这次筛选没有量到同一批输入，不出具结论
  const rejectChangedInputs = (suite) => {
    const hit = suite.details.find((d) => d.inputs_changed);
    if (hit) throw new RejectedError(inputsChangedMessage(`${hit.label} ${hit.arm}`, hit, k));
  };
  // 基线臂的第一次运行就没跑起来时，筛选不往下走：那是探针命令的问题，不是原版或候选的结论
  const baseSuite = runProbeSuite({ content: origContent, overlayRepo, targetRel, overlayExclude }, parsedCmds, k, { passThreshold, timeoutMs, armLabel: 'orig', startupCheck: true });
  rejectChangedInputs(baseSuite);
  if (!baseSuite.all_passed) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', optimization_goal: optimizationGoal || DEFAULT_OPTIMIZATION_GOAL, status: 'baseline_invalid', written: false, out_path: null, k, baseline_suite: baseSuite.details } };
  }
  const suiteAccepted = (suiteDetails) => suiteDetails.every((candDet, i) => {
    const ev = evaluateProbePair(baseSuite.details[i], candDet, { strictPareto, paretoTolerancePct, rulerIntegrity: bisectRulerIntegrity });
    return ev.equivalent || (allowEvalEdits && ev.verdict === 'passed_with_modified_ruler');
  });

  const candSuite = runProbeSuite({ content: candContent, overlayRepo, targetRel, overlayExclude }, parsedCmds, k, { passThreshold, timeoutMs, armLabel: 'cand' });
  rejectChangedInputs(candSuite);
  if (suiteAccepted(candSuite.details)) {
    if (outPath) writeFileAtomic(outPath, candContent);
    const cb = byteLen(candContent);
    return {
      exitCode: 0,
      output: {
        schema_version: SCHEMA_VERSION,
        mode: 'bisect',
        optimization_goal: optimizationGoal || DEFAULT_OPTIMIZATION_GOAL,
        ...(modelProfile ? { model_profile_sha256: modelProfileDigest(modelProfile), model_profile_completeness: modelProfileCompleteness(modelProfile) } : {}),
        status: bisectRulerModified ? 'passed_with_modified_ruler' : 'all_cuts_passed',
        strict_pareto: strictPareto,
        pareto_tolerance_pct: paretoTolerancePct,
        baseline_suite: baseSuite.details,
        applied_target_paths: [appliedRel],
        verified_receipt: receiptFor(candContent),
        written: Boolean(outPath),
        out_path: outPath || null,
        k,
        orig_bytes: origBytes,
        final_bytes: cb,
        compression_ratio_pct: origBytes ? Number((((origBytes - cb) * 100) / origBytes).toFixed(2)) : 0,
        final_verified: true,
        final_suite: candSuite.details,
      },
    };
  }

  // 筛选用 k=1：strictPareto 模式下同样评估成本回归，避免 over_pruned 候选二分空转。
  const fastTest = (text) => {
    const res = runProbeSuite({ content: text, overlayRepo, targetRel, overlayExclude }, parsedCmds, 1, { passThreshold: 1, shortCircuit: true, timeoutMs });
    if (!res.all_passed) return false;
    if (!strictPareto) return true;
    return res.details.every((det, i) => {
      const ev = evaluateProbePair(baseSuite.details[i], det, { strictPareto: true, paretoTolerancePct, rulerIntegrity: bisectRulerIntegrity });
      return ev.equivalent || (allowEvalEdits && ev.verdict === 'passed_with_modified_ruler');
    });
  };
  const origSecs = splitByHeadingLevel(origContent, 2);
  const candSecs = splitByHeadingLevel(candContent, 2);
  const { candByUid, extras } = mapSectionsByOccurrence(origSecs, candSecs);
  const changed = [
    ...origSecs.filter((s) => !candByUid.has(s.uid) || candByUid.get(s.uid).body !== s.body).map((s) => s.uid),
    ...extras.map((e) => `+NEW:${e.uid}`),
  ];

  const { kept, reverted } = binaryResolve(changed, (sub, cur) => fastTest(assembleSections(origSecs, candByUid, extras, new Set([...cur, ...sub]), null, new Set())));

  const overrides = new Map();
  const anchors = new Set();
  const revertedLabels = [];
  const drillTrace = [];
  for (const u of reverted) {
    if (u.startsWith('+NEW:')) continue;
    const origSec = origSecs.find((s) => s.uid === u);
    const candSec = candByUid.get(u);
    const candSecBody = candSec ? candSec.body : '';
    const testSec = (secBody) => { const ov = new Map(overrides); ov.set(u, secBody); return fastTest(assembleSections(origSecs, candByUid, extras, kept, ov, anchors)); };

    if (maxDrillLevel >= 2 && origSec.bytes > drillThreshold) {
      const origSubs = splitByHeadingLevel(origSec.body, 3);
      if (origSubs.length >= 2) {
        const candSubs = splitByHeadingLevel(candSecBody, 3);
        const { candByUid: subCandByUid, extras: subExtras } = mapSectionsByOccurrence(origSubs, candSubs);
        const subChanged = [
          ...origSubs.filter((s) => !subCandByUid.has(s.uid) || subCandByUid.get(s.uid).body !== s.body).map((s) => s.uid),
          ...subExtras.map((e) => `+NEW:${e.uid}`),
        ];
        const subRes = binaryResolve(subChanged, (sub, cur) => testSec(assembleSections(origSubs, subCandByUid, subExtras, new Set([...cur, ...sub]), null, new Set())));
        const subOverrides = new Map();
        const subAnchors = new Set();
        const localTrace = [];
        const localLabels = [];
        for (const su of subRes.reverted) {
          if (su.startsWith('+NEW:')) continue;
          const origSub = origSubs.find((s) => s.uid === su);
          const candSub = subCandByUid.get(su);
          if (maxDrillLevel >= 3 && origSub && origSub.bytes > drillThreshold) {
            const testSub = (b) => { const sov = new Map(subOverrides); sov.set(su, b); return testSec(assembleSections(origSubs, subCandByUid, subExtras, subRes.kept, sov, subAnchors)); };
            const pRes = bisectParagraphLevel(origSub.body, candSub ? candSub.body : '', testSub);
            subOverrides.set(su, pRes.text);
            localTrace.push({ level: 'L1->L2->L3', section: origSec.heading, subsection: origSub.heading, orig_bytes: origSub.bytes, repaired_bytes: byteLen(pRes.text), reverted_blocks: pRes.reverted });
            pRes.reverted.forEach((rb) => localLabels.push(`${origSec.heading} > ${origSub.heading} > "${rb.preview}"`));
          } else {
            subAnchors.add(su);
            localTrace.push({ level: 'L1->L2', section: origSec.heading, subsection: origSub.heading, orig_bytes: origSub.bytes, repaired_bytes: byteLen(stampAnchor(origSub.body)) });
            localLabels.push(`${origSec.heading} > ${origSub.heading}`);
          }
        }
        const drilled = assembleSections(origSubs, subCandByUid, subExtras, subRes.kept, subOverrides, subAnchors);
        const allowDrilledSize = (optimizationGoal === 'quality_repair') || byteLen(drilled) < origSec.bytes;
        if (allowDrilledSize && testSec(drilled)) {
          overrides.set(u, drilled);
          drillTrace.push(...localTrace);
          revertedLabels.push(...localLabels);
          continue;
        }
      }
      if (maxDrillLevel >= 3) {
        const pRes = bisectParagraphLevel(origSec.body, candSecBody, testSec);
        const allowParaSize = (optimizationGoal === 'quality_repair') || byteLen(pRes.text) < origSec.bytes;
        if (allowParaSize && testSec(pRes.text)) {
          overrides.set(u, pRes.text);
          drillTrace.push({ level: 'L1->L3', section: origSec.heading, orig_bytes: origSec.bytes, repaired_bytes: byteLen(pRes.text), reverted_blocks: pRes.reverted });
          pRes.reverted.forEach((rb) => revertedLabels.push(`${origSec.heading} > "${rb.preview}"`));
          continue;
        }
      }
    }
    anchors.add(u);
    revertedLabels.push(origSec.heading);
  }

  const repaired = assembleSections(origSecs, candByUid, extras, kept, overrides, anchors);
  const finalSuite = runProbeSuite({ content: repaired, overlayRepo, targetRel, overlayExclude }, parsedCmds, k, { passThreshold, timeoutMs, armLabel: 'repaired' });
  rejectChangedInputs(finalSuite);
  const finalAccepted = finalSuite.all_passed && suiteAccepted(finalSuite.details);
  let written = false;
  if (finalAccepted && outPath) { writeFileAtomic(outPath, repaired); written = true; }
  const fb = byteLen(repaired);
  // 首跑没过、终检（全 k）通过且一节都没退回：候选是在重试时通过的，如实标注
  const status = !finalAccepted ? 'residual_failure'
    : (bisectRulerModified ? 'passed_with_modified_ruler'
      : (repaired === candContent ? 'candidate_passed_on_retry' : 'bisected_and_repaired'));

  return {
    exitCode: finalAccepted ? 0 : 1,
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'bisect',
      optimization_goal: optimizationGoal || DEFAULT_OPTIMIZATION_GOAL,
      ...(modelProfile ? { model_profile_sha256: modelProfileDigest(modelProfile), model_profile_completeness: modelProfileCompleteness(modelProfile) } : {}),
      status,
      strict_pareto: strictPareto,
      pareto_tolerance_pct: paretoTolerancePct,
      baseline_suite: baseSuite.details,
      applied_target_paths: [appliedRel],
      verified_receipt: receiptFor(repaired),
      written,
      k,
      orig_bytes: origBytes,
      final_bytes: fb,
      compression_ratio_pct: origBytes ? Number((((origBytes - fb) * 100) / origBytes).toFixed(2)) : 0,
      reverted_anchored_sections: revertedLabels,
      drill_trace: drillTrace,
      out_path: written ? outPath : null,
      final_verified: finalAccepted,
      final_suite: finalSuite.details,
    },
  };
  } catch (err) {
    return rejectBisect(err instanceof RejectedError ? err.message : unexpectedMessage('bisect', err));
  }
}

const auditDeps = () => ({
  schemaVersion: SCHEMA_VERSION,
  defaultOptimizationGoal: DEFAULT_OPTIMIZATION_GOAL,
  loadRoutesContract,
  readJsonSafe,
  runScan,
  sha256,
  estimateTokens,
});

function runAuditGen(opts) {
  return runAuditGenImpl(opts, auditDeps());
}

function runAuditSeal(opts) {
  return runAuditSealImpl(opts, auditDeps());
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    cmd: args[0] || '--help',
    optimizationGoal: '',
    goalSeen: false,
    repoRoot: process.cwd(),
    overlayRepo: '',
    targetRel: '',
    scopePaths: [],
    preset: 'spec-first',
    tier: 0,
    baselinePath: '',
    benchReceiptPath: '',
    allowModifiedRuler: false,
    allowBaselineRulerFailure: false,
    rulerPaths: [],
    targetRatio: 70,
    ratchet: false,
    ratchetOn: 'hot',
    enforceTarget: false,
    strictPareto: false,
    paretoTolerancePct: DEFAULT_PARETO_TOLERANCE_PCT,
    allowEvalEdits: false,
    allowPassRegression: false,
    allowAnchorRetirement: false,
    checkProjections: false,
    overlayExclude: [],
    routesPath: '',
    auditPath: '',
    auditLedgerPath: '',
    reviewReceiptPath: '',
    requireReview: false,
    reviewStatus: '',
    reviewer: '',
    freshSourceEval: '',
    reviewFindings: { p0: 0, p1: 0, p2: 0, p3: 0 },
    reviewSummary: '',
    notRunReason: '',
    carryOverPath: '',
    modelProfilePath: '',
    modelProfile: null,
    modelProfileSource: null,
    origPath: '',
    candPath: '',
    candDir: '',
    stagedRoot: '',
    outDir: '',
    journalPath: '',
    aaReceiptPath: '',
    casesPath: '',
    runnerCmd: '',
    seed: '',
    swapOrder: false,
    maxCases: 10,
    maxCatalogTokens: null,
    targetModel: '',
    candidatesDir: '',
    maxRounds: 5,
    evaluationSplit: 'development',
    slug: '',
    force: false,
    cmds: [],
    defectCmds: [],
    outPath: '',
    keepOutputsDir: '',
    timeoutMs: DEFAULT_TIMEOUT_MS,
    k: 3,
    passThreshold: null,
    drillThreshold: DEFAULT_DRILL_THRESHOLD,
    maxDrillLevel: 3,
    json: false,
    errors: [],
  };
  const preflightFlags = new Set(['--repo', '--baseline', '--target', '--enforce-target', '--ratchet-on', '--goal', '--profile', '--allow-anchor-retirement', '--check-projections', '--json']);
  for (let i = 1; i < args.length; i += 1) {
    const a = args[i];
    if (opts.cmd === 'preflight' && !preflightFlags.has(a)) {
      opts.errors.push(`unsupported preflight argument: ${a}`);
      break;
    }
    const needVal = (flag) => {
      if (i + 1 >= args.length || args[i + 1].startsWith('--')) {
        opts.errors.push(`missing value for ${flag}`);
        return null;
      }
      i += 1;
      return args[i];
    };
    if (a === '--json') opts.json = true;
    else if (a === '--goal') {
      const v = needVal(a); if (v === null) continue;
      if (opts.goalSeen) opts.errors.push('duplicate --goal is not allowed');
      opts.goalSeen = true;
      if (!OPTIMIZATION_GOALS.has(v)) opts.errors.push('invalid --goal: expected slimming|quality_repair|combined');
      else opts.optimizationGoal = v;
    }
    else if (a === '--ratchet') opts.ratchet = true;
    else if (a === '--ratchet-on') {
      const v = needVal(a); if (v === null) continue;
      if (!['hot', 'total', 'both'].includes(v)) opts.errors.push(`invalid --ratchet-on: "${v}" (expected hot|total|both)`);
      else opts.ratchetOn = v;
    }
    else if (a === '--enforce-target') opts.enforceTarget = true;
    else if (a === '--strict-pareto') opts.strictPareto = true;
    else if (a === '--pareto-tolerance') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) opts.errors.push('invalid --pareto-tolerance: expected non-negative number');
      else opts.paretoTolerancePct = n;
    }
    else if (a === '--allow-eval-edits') opts.allowEvalEdits = true;
    else if (a === '--allow-modified-ruler') opts.allowModifiedRuler = true;
    else if (a === '--allow-baseline-ruler-failure') opts.allowBaselineRulerFailure = true;
    else if (a === '--allow-pass-regression') opts.allowPassRegression = true;
    else if (a === '--allow-anchor-retirement') opts.allowAnchorRetirement = true;
    else if (a === '--check-projections') opts.checkProjections = true;
    else if (a === '--staged') { const raw = needVal(a); if (raw !== null) opts.stagedRoot = path.resolve(raw); }
    else if (a === '--out-dir') { const raw = needVal(a); if (raw !== null) opts.outDir = path.resolve(raw); }
    else if (a === '--journal') { const raw = needVal(a); if (raw !== null) opts.journalPath = path.resolve(raw); }
    else if (a === '--aa-receipt') { const raw = needVal(a); if (raw !== null) opts.aaReceiptPath = raw; }
    else if (a === '--cases') { const raw = needVal(a); if (raw !== null) opts.casesPath = path.resolve(raw); }
    else if (a === '--runner-cmd') { const raw = needVal(a); if (raw !== null) opts.runnerCmd = raw; }
    else if (a === '--seed') { const raw = needVal(a); if (raw !== null) opts.seed = raw; }
    else if (a === '--swap-order') opts.swapOrder = true;
    else if (a === '--max-cases') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isInteger(n) || n < 1) opts.errors.push('invalid --max-cases: expected integer >= 1');
      else opts.maxCases = n;
    }
    else if (a === '--max-catalog-tokens') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isFinite(n) || n < 1) opts.errors.push('invalid --max-catalog-tokens: expected number >= 1');
      else opts.maxCatalogTokens = n;
    }
    else if (a === '--target-model') { const raw = needVal(a); if (raw !== null) opts.targetModel = raw.trim(); }
    else if (a === '--candidates-dir') { const raw = needVal(a); if (raw !== null) opts.candidatesDir = path.resolve(raw); }
    else if (a === '--evaluation-split') {
      const raw = needVal(a);
      if (raw !== null && !['development', 'holdout'].includes(raw)) opts.errors.push('invalid --evaluation-split: expected development or holdout');
      else if (raw !== null) opts.evaluationSplit = raw;
    }
    else if (a === '--max-rounds') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isInteger(n) || n < 1) opts.errors.push('invalid --max-rounds: expected integer >= 1');
      else opts.maxRounds = n;
    }
    else if (a === '--slug') { const raw = needVal(a); if (raw !== null) opts.slug = raw.trim(); }
    else if (a === '--force') opts.force = true;
    else if (a === '--defect-cmd') {
      const v = needVal(a); if (v === null) continue;
      if (!v || !v.trim()) opts.errors.push('empty --defect-cmd is not allowed');
      else opts.defectCmds.push(v);
    }
    else if (a === '--overlay-exclude') { const raw = needVal(a); if (raw !== null) opts.overlayExclude = raw.split(',').map((s) => normalizeRelPath(s).replace(/\/+$/, '')).filter(Boolean); }
    else if (a === '--routes') { const raw = needVal(a); if (raw !== null) opts.routesPath = raw; }
    else if (a === '--audit') { const raw = needVal(a); if (raw !== null) opts.auditPath = path.resolve(raw); }
    else if (a === '--audit-ledger') { const raw = needVal(a); if (raw !== null) opts.auditLedgerPath = path.resolve(raw); }
    else if (a === '--review-receipt') { const raw = needVal(a); if (raw !== null) opts.reviewReceiptPath = path.resolve(raw); }
    else if (a === '--require-review') opts.requireReview = true;
    else if (a === '--status') { const raw = needVal(a); if (raw !== null) opts.reviewStatus = raw.trim(); }
    else if (a === '--reviewer') { const raw = needVal(a); if (raw !== null) opts.reviewer = raw.trim(); }
    else if (a === '--fresh-source-eval') { const raw = needVal(a); if (raw !== null) opts.freshSourceEval = raw.trim(); }
    else if (a === '--findings') {
      const raw = needVal(a); if (raw === null) continue;
      const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
      const positional = parts.every((p) => /^\d+$/.test(p));
      if (positional && parts.length === 4) {
        const nums = parts.map(Number);
        opts.reviewFindings = { p0: nums[0], p1: nums[1], p2: nums[2], p3: nums[3] };
      } else if (parts.length > 0 && parts.every((p) => /^p[0-3]=\d+$/i.test(p))) {
        const next = { p0: 0, p1: 0, p2: 0, p3: 0 };
        for (const p of parts) {
          const [k, v] = p.split('=');
          next[k.toLowerCase()] = Number(v);
        }
        opts.reviewFindings = next;
      } else {
        opts.errors.push('invalid --findings: expected p0,p1,p2,p3 (e.g. 0,0,0,1) or p0=0,p1=0,p2=0,p3=1');
      }
    }
    else if (a === '--summary') { const raw = needVal(a); if (raw !== null) opts.reviewSummary = raw; }
    else if (a === '--not-run-reason') { const raw = needVal(a); if (raw !== null) opts.notRunReason = raw; }
    else if (a === '--carry-over') { const raw = needVal(a); if (raw !== null) opts.carryOverPath = path.resolve(raw); }
    else if (a === '--profile') { const raw = needVal(a); if (raw !== null) opts.modelProfilePath = raw; }
    else if (a === '--prompt') {
      const raw = needVal(a);
      if (opts.cmd !== 'scan' || opts.promptEntry || !raw?.trim()) opts.errors.push('scan requires one nonempty --prompt path');
      else opts.promptEntry = normalizeRelPath(raw);
    }
    else if (a === '--repo') { const raw = needVal(a); if (raw === null) continue; const v = path.resolve(raw); opts.repoRoot = v; opts.overlayRepo = v; }
    else if (a === '--target-rel') { const raw = needVal(a); if (raw !== null) opts.targetRel = raw; }
    else if (a === '--scope') { const raw = needVal(a); if (raw !== null) opts.scopePaths = raw.split(',').map((s) => s.trim()).filter(Boolean); }
    else if (a === '--ruler-paths') { const raw = needVal(a); if (raw !== null) opts.rulerPaths = raw.split(',').map((s) => s.trim()).filter(Boolean); }
    else if (a === '--preset') {
      const v = needVal(a); if (v === null) continue;
      if (!['spec-first', 'generic'].includes(v)) opts.errors.push(`invalid --preset: "${v}"`);
      else opts.preset = v;
    }
    else if (a === '--tier') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isInteger(n) || n < 0) opts.errors.push('invalid --tier: expected integer >= 0');
      else opts.tier = n;
    }
    else if (a === '--baseline') { const raw = needVal(a); if (raw !== null) opts.baselinePath = raw; }
    else if (a === '--bench-receipt') { const raw = needVal(a); if (raw !== null) opts.benchReceiptPath = raw; }
    else if (a === '--target') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isFinite(n) || n < 0 || n > 100) opts.errors.push('invalid --target: expected number in 0..100');
      else opts.targetRatio = n;
    }
    else if (a === '--orig') { const raw = needVal(a); if (raw !== null) opts.origPath = raw; }
    else if (a === '--cand') { const raw = needVal(a); if (raw !== null) opts.candPath = raw; }
    else if (a === '--cand-dir') { const raw = needVal(a); if (raw !== null) opts.candDir = raw; }
    else if (a === '--cmd') {
      const v = needVal(a); if (v === null) continue;
      if (!v || !v.trim()) opts.errors.push('empty --cmd is not allowed');
      else opts.cmds.push(v);
    }
    else if (a === '--out') { const raw = needVal(a); if (raw !== null) opts.outPath = raw; }
    else if (a === '--keep-outputs-dir') { const raw = needVal(a); if (raw !== null) opts.keepOutputsDir = raw; }
    else if (a === '--timeout-ms') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isFinite(n) || n < 1000) opts.errors.push('invalid --timeout-ms: expected number >= 1000');
      else opts.timeoutMs = n;
    }
    else if (a === '--k') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isInteger(n) || n < 1) opts.errors.push('invalid --k: expected integer >= 1');
      else opts.k = n;
    }
    else if (a === '--pass-threshold') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isInteger(n) || n < 1) opts.errors.push('invalid --pass-threshold: expected integer >= 1');
      else opts.passThreshold = n;
    }
    else if (a === '--drill-threshold') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isFinite(n) || n < 1) opts.errors.push('invalid --drill-threshold: expected number >= 1');
      else opts.drillThreshold = n;
    }
    else if (a === '--max-drill-level') {
      const raw = needVal(a); if (raw === null) continue; const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 3) opts.errors.push('invalid --max-drill-level: expected 1|2|3');
      else opts.maxDrillLevel = n;
    }
    else opts.errors.push(`unknown argument: ${a}`);
  }
  if (opts.promptEntry && (args.includes('--scope') || args.includes('--routes'))) {
    opts.errors.push('--prompt selects a standalone entry; omit --scope and --routes');
  }
  if (opts.cmd === 'preflight') {
    if (!opts.overlayRepo || !opts.baselinePath) opts.errors.push('preflight requires --repo <candidate-copy> and --baseline <scan.json>');
    if (opts.enforceTarget && !args.includes('--target')) opts.errors.push('preflight --enforce-target requires an explicit --target');
    opts.ratchet = opts.optimizationGoal !== 'quality_repair';
  }
  if (opts.cmd === 'verify' && opts.enforceTarget && !args.includes('--target')) {
    opts.errors.push('verify --enforce-target requires an explicit --target');
  }
  // 冷热口径必须前后一致：合同由基线记录，封存从基线重读，scan / audit-gen / workspace-init 可读入合同
  if (opts.routesPath && !['scan', 'audit-gen', 'workspace-init'].includes(opts.cmd)) opts.errors.push('--routes is a scan/audit-gen/workspace-init option: the baseline records the routes contract and verify re-reads it from there');
  if (opts.carryOverPath && opts.cmd !== 'audit-gen') opts.errors.push('--carry-over is an audit-gen option');
  if (opts.auditLedgerPath && opts.cmd !== 'verify') opts.errors.push('--audit-ledger is a verify option');
  if (opts.reviewReceiptPath && opts.cmd !== 'verify') opts.errors.push('--review-receipt is a verify option');
  if (opts.requireReview && opts.cmd !== 'verify') opts.errors.push('--require-review is a verify option');
  if ((opts.reviewStatus || opts.reviewer || opts.freshSourceEval || opts.reviewSummary || opts.notRunReason || args.includes('--findings')) && opts.cmd !== 'review-record') {
    opts.errors.push('--status/--reviewer/--fresh-source-eval/--findings/--summary/--not-run-reason are review-record options');
  }
  if (opts.cmd === 'audit-seal' && !opts.auditPath) opts.errors.push('audit-seal requires --audit <audit-gen.json>');
  if (opts.passThreshold === null || opts.passThreshold > opts.k) opts.passThreshold = opts.k;
  // 参数错误统一带原因码：与各命令的拒绝同一形态，消费者按前缀归因
  opts.errors = opts.errors.map((message) => `invalid_arguments: ${message}`);
  return opts;
}

function main() {
  const opts = parseArgs(process.argv);
  if (['--help', '-h'].includes(opts.cmd)) {
    console.log(JSON.stringify({ schema_version: SCHEMA_VERSION, commands: ['scan', 'preflight', 'workspace-init', 'workspace-clean', 'stage-patch', 'apply', 'rollback', 'review-record', 'verify --tier 0', 'bench', 'bisect', 'audit-gen', 'audit-seal', 'blind-eval', 'mine-traces', 'catalog-audit', 'evolve'] }, null, 2));
    process.exitCode = 0; return;
  }
  if (opts.errors.length > 0) {
    console.error(JSON.stringify({ schema_version: SCHEMA_VERSION, status: 'rejected', error: opts.errors[0], errors: opts.errors }, null, 2));
    process.exitCode = 2; return;
  }
  if (opts.modelProfilePath) {
    const loaded = loadModelProfile(opts.modelProfilePath, opts.repoRoot);
    if (!loaded.ok) {
      console.log(JSON.stringify({ schema_version: SCHEMA_VERSION, status: 'rejected', error: loaded.error }, null, 2));
      process.exitCode = 2; return;
    }
    opts.modelProfile = loaded.profile;
    opts.modelProfileSource = loaded.source;
  }
  // 各命令里意外抛出的异常收束成带原因码的拒绝：退出 2、JSON 输出，不出裸堆栈。带原因码的拒绝原样透出
  const emitGuarded = (mode, run) => {
    try {
      const { exitCode, output } = run();
      console.log(JSON.stringify(output, null, 2));
      process.exitCode = exitCode;
    } catch (err) {
      const error = err instanceof RejectedError ? err.message : unexpectedMessage(mode, err);
      console.log(JSON.stringify({ schema_version: SCHEMA_VERSION, mode, status: 'rejected', error }, null, 2));
      process.exitCode = 2;
    }
  };
  if (opts.cmd === 'scan') {
    // 路线合同读不了或形状不对：结构化拒绝，不出基线
    let routesContract = null;
    if (opts.routesPath) {
      const lc = loadRoutesContract(opts.routesPath, opts.repoRoot);
      if (!lc.ok) {
        console.log(JSON.stringify({ schema_version: SCHEMA_VERSION, mode: 'scan', status: 'rejected', error: `invalid_routes_contract: ${lc.detail}` }, null, 2));
        process.exitCode = 2; return;
      }
      routesContract = lc;
    }
    return emitGuarded('scan', () => {
      const r = runScan({ repoRoot: opts.repoRoot, scopePaths: opts.scopePaths, preset: opts.preset, routesContract, promptEntry: opts.promptEntry, optimizationGoal: opts.optimizationGoal || DEFAULT_OPTIMIZATION_GOAL, modelProfile: opts.modelProfile, modelProfileSource: opts.modelProfileSource });
      // 非 --json 输出是给人看的摘要：清单与标尺哈希只报数量，全文用 --json 取
      const brief = {
        ...r,
        files: undefined,
        code_files: undefined,
        code_files_count: r.code_files.length,
        ruler_hashes: undefined,
        ruler_hashes_count: Object.keys(r.ruler_hashes).length,
      };
      return { exitCode: 0, output: opts.json ? r : brief };
    });
  }
  if (opts.cmd === 'preflight') return emitGuarded('preflight', () => checkTree(opts, true));
  if (opts.cmd === 'workspace-init') {
    return emitGuarded('workspace-init', () => runWorkspaceInit({
      repoRoot: opts.repoRoot,
      slug: opts.slug,
      scopePaths: opts.scopePaths,
      routesPath: opts.routesPath,
      schemaVersion: SCHEMA_VERSION,
    }));
  }
  if (opts.cmd === 'workspace-clean') {
    return emitGuarded('workspace-clean', () => runWorkspaceClean({
      repoRoot: opts.repoRoot,
      stagedRoot: opts.stagedRoot,
      force: opts.force,
      schemaVersion: SCHEMA_VERSION,
    }));
  }
  if (opts.cmd === 'stage-patch') {
    return emitGuarded('stage-patch', () => runStagePatch({
      repoRoot: opts.repoRoot,
      stagedRoot: opts.stagedRoot,
      baselinePath: opts.baselinePath,
      outDir: opts.outDir,
      schemaVersion: SCHEMA_VERSION,
      readBaselineDoc,
      loadRoutesContract,
      runScan,
      sha256,
      safeResolveInside,
      isGeneratedInput,
      writeFileAtomic,
    }));
  }
  if (opts.cmd === 'apply') {
    return emitGuarded('apply', () => runApply({
      repoRoot: opts.repoRoot,
      baselinePath: opts.baselinePath,
      candDir: opts.candDir,
      journalPath: opts.journalPath,
      allowEvalEdits: opts.allowEvalEdits,
      rulerPaths: opts.rulerPaths,
      schemaVersion: SCHEMA_VERSION,
      readBaselineDoc,
      loadCandDir,
      sha256,
      safeResolveInside,
      writeFileAtomic,
      assertNoSymlinkInWritePath,
    }));
  }
  if (opts.cmd === 'rollback') {
    return emitGuarded('rollback', () => runRollback({
      repoRoot: opts.repoRoot,
      journalPath: opts.journalPath,
      schemaVersion: SCHEMA_VERSION,
      sha256,
      safeResolveInside,
      writeFileAtomic,
      assertNoSymlinkInWritePath,
    }));
  }
  if (opts.cmd === 'review-record') {
    return emitGuarded('review-record', () => runReviewRecord({
      repoRoot: opts.repoRoot,
      baselinePath: opts.baselinePath,
      outPath: opts.outPath,
      status: opts.reviewStatus,
      reviewer: opts.reviewer,
      freshSourceEval: opts.freshSourceEval,
      findings: opts.reviewFindings,
      summary: opts.reviewSummary,
      notRunReason: opts.notRunReason,
      schemaVersion: SCHEMA_VERSION,
      readBaselineDoc,
      loadRoutesContract,
      runScan,
      pathsInsideRepo,
      sha256,
      safeResolveInside,
      assertNoSymlinkInWritePath,
      writeFileAtomic,
    }));
  }
  if (opts.cmd === 'verify' && opts.tier === 0) return emitGuarded('verify-tier0', () => runVerifyTier0(opts));
  if (opts.cmd === 'bench') return emitGuarded('bench', () => runBench(opts));
  if (opts.cmd === 'bisect') return emitGuarded('bisect', () => runBisect(opts));
  if (opts.cmd === 'audit-gen') return emitGuarded('audit-gen', () => runAuditGen(opts));
  if (opts.cmd === 'audit-seal') return emitGuarded('audit-seal', () => runAuditSeal(opts));
  if (opts.cmd === 'blind-eval') {
    return emitGuarded('blind-eval', () => runBlindEval({
      armAPath: opts.origPath,
      armBPath: opts.candPath,
      casesPath: opts.casesPath,
      modelProfile: opts.modelProfile,
      modelProfileSource: opts.modelProfileSource,
      runnerCmd: opts.runnerCmd,
      outDir: opts.outDir,
      seed: opts.seed,
      swapOrder: opts.swapOrder,
      timeoutMs: opts.timeoutMs,
      schemaVersion: SCHEMA_VERSION,
      sha256,
      writeFileAtomic,
    }));
  }
  if (opts.cmd === 'mine-traces') {
    return emitGuarded('mine-traces', () => runMineTraces({
      repoRoot: opts.repoRoot,
      scopePaths: opts.scopePaths,
      outDir: opts.outDir,
      maxCases: opts.maxCases,
      schemaVersion: SCHEMA_VERSION,
      writeFileAtomic,
    }));
  }
  if (opts.cmd === 'catalog-audit') {
    return emitGuarded('catalog-audit', () => runCatalogAudit({
      repoRoot: opts.repoRoot,
      scopePaths: opts.scopePaths,
      maxCatalogTokens: opts.maxCatalogTokens,
      schemaVersion: SCHEMA_VERSION,
      estimateTokens,
    }));
  }
  if (opts.cmd === 'evolve') {
    return emitGuarded('evolve', () => runEvolve({
      repoRoot: opts.repoRoot,
      baselinePath: opts.baselinePath,
      candidatesDir: opts.candidatesDir,
      outDir: opts.outDir,
      maxRounds: opts.maxRounds,
      benchOpts: opts,
      schemaVersion: SCHEMA_VERSION,
      runBench,
      checkTree,
      readBaselineDoc,
      loadCandDir,
      safeResolveInside,
      assertNoSymlinkInWritePath,
      writeFileAtomic,
    }));
  }
  const unsupported = `invalid_arguments: unsupported command: ${opts.cmd}`;
  console.error(JSON.stringify({ schema_version: SCHEMA_VERSION, status: 'rejected', error: unsupported, errors: [unsupported] }, null, 2));
  process.exitCode = 2;
}

if (require.main === module) main();
module.exports = {
  normalizeModelProfile,
  runScan,
  runVerifyTier0,
  runBench,
  runBisect,
  runAuditGen,
  runAuditSeal,
  splitByHeadingLevel,
  splitParagraphBlocks,
  alignParagraphSlots,
  assembleAlignedParagraphs,
  insertBlocksInOrder,
  parseLabeledCmd,
  hasRealAnchor,
  stampAnchor,
  safeResolveInside,
  assertNoSymlinkEscape,
  estimateTokens,
  loadRuleMaturity,
};

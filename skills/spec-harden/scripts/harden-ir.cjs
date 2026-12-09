#!/usr/bin/env node
/**
 * harden-ir.cjs (v6.4) — 3D Skill Radar, Hardened Verify, Multi-File Bench & Order-Preserving Section Bisect
 *
 * Zero external dependencies (Node.js >= 20 CommonJS).
 *
 * Usage:
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" scan [--repo <dir>] [--scope <p1,p2>] [--preset spec-first|generic] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" verify --tier 0 [--repo <dir>] [--baseline <scan.json>] [--bench-receipt <bench.json>] [--allow-modified-ruler] [--allow-pass-regression] [--scope <p1,p2>] [--target <70>] [--enforce-target] [--ratchet] [--ratchet-on hot|total|both] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" bench (--orig <f> --cand <f> [--repo <dir> --target-rel <rel>] | --repo <dir> --cand-dir <dir>) --cmd "[label::]<cmd>" [--cmd ...] [--ruler-paths <p1,p2>] [--allow-eval-edits] [--allow-pass-regression] [--k <3>] [--pass-threshold <k>] [--pareto-tolerance <5>] [--timeout-ms <1800000>] [--keep-outputs-dir <dir>] [--strict-pareto] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" bisect --orig <f> --cand <f> --cmd "[label::]<cmd>" [--cmd ...] [--repo <dir> --target-rel <rel>] [--ruler-paths <p1,p2>] [--k <3>] [--pass-threshold <k>] [--pareto-tolerance <5>] [--timeout-ms <1800000>] [--strict-pareto] [--drill-threshold <1024>] [--max-drill-level <1|2|3>] [--out <f>] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" audit-gen [--repo <dir>] [--scope <p1,p2>] [--json]
 */

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const SCHEMA_VERSION = 'harden-ir.v6.4';
const DEFAULT_DRILL_THRESHOLD = 1024;
const DEFAULT_TIMEOUT_MS = 1800000;
const DEFAULT_PARETO_TOLERANCE_PCT = 5;
const OVER_PRUNE_TURNS_PCT = 20;
const SPAWN_MAX_BUFFER = 20 * 1024 * 1024;
const ANCHOR_MARKER = '<!-- HIGH_LEVERAGE_ANCHOR -->';
const ANCHOR_LINE_RE = /^\s*<!--\s*HIGH_LEVERAGE_ANCHOR\s*-->\s*$/;
const FRONTMATTER_RE = /^(---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$))/;
const EXCEPTION_RE = /harden-exception\s*:\s*([^\n]+)/gi;
const METRICS_RE_G = /HARDEN_METRICS:\s*(\{[^\n]+\})/g;
const RULER_PATH_RE = /(?:^|\/)(?:evals|tests?|__tests__|spec)(?:\/|$)|(?:^|\/)(?:check-[^/]+|check)\.(?:sh|js|cjs|mjs|py)$/i;
const MIRROR_DIRS = new Set(['.claude', '.codex', '.cursor', '.agents', '.kiro', '.qoder', '.zcode', '.pi', '.opencode', '.git', 'node_modules']);
const ALWAYS_EXCLUDE_DIRS = new Set([
  ...MIRROR_DIRS,
  '.codegraph', 'graphify-out', '.spec-first', '.skill-up-workspaces', '.archive',
]);
const TOP_LEVEL_BUILD_DIRS = new Set(['dist', 'build', '.next', 'coverage', '.cache', 'out']);
const CODE_STOPWORDS = new Set([
  'return', 'import', 'export', 'default', 'function', 'string', 'number', 'boolean',
  'object', 'length', 'format', 'output', 'result', 'results', 'status', 'errors',
  'options', 'config', 'values', 'source', 'target', 'filter', 'module', 'script',
  'stdout', 'stderr', 'system', 'python', 'exists', 'isfile', 'append', 'extend',
]);

const sha256 = (s) => Buffer.isBuffer(s) ? crypto.createHash('sha256').update(s).digest('hex') : crypto.createHash('sha256').update(String(s || ''), 'utf8').digest('hex');
const toPosix = (p) => p.split(path.sep).join('/');
const normalizeRelPath = (p) => toPosix(path.posix.normalize(toPosix(String(p || '').trim()))).replace(/^\.\//, '');
const byteLen = (s) => Buffer.byteLength(s || '', 'utf8');
const todayIso = () => new Date().toISOString().slice(0, 10);

function readBufferSafe(filePath) {
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile()) return { ok: false, error: `not_a_file: ${filePath}` };
    return { ok: true, buffer: fs.readFileSync(filePath) };
  } catch (err) {
    return { ok: false, error: `read_failed: ${filePath} (${String(err.message || err)})` };
  }
}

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
    throw new Error(`path_traversal_blocked: invalid relative path "${relPath}"`);
  }
  const absRoot = path.resolve(rootDir);
  const absDest = path.resolve(absRoot, relPath);
  if (absDest !== absRoot && !absDest.startsWith(`${absRoot}${path.sep}`)) {
    throw new Error(`path_traversal_blocked: "${relPath}" escapes workspace root`);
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

function assertNoSymlinkEscape(rootDir, targetPath) {
  const absRoot = fs.realpathSync(path.resolve(rootDir));
  const rel = path.relative(path.resolve(rootDir), path.resolve(targetPath));
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error(`symlink_escape_blocked: "${targetPath}" outside workspace`);
  }
  let cur = path.resolve(rootDir);
  for (const part of rel.split(path.sep)) {
    cur = path.join(cur, part);
    if (!fs.existsSync(cur)) {
      try {
        if (fs.lstatSync(cur).isSymbolicLink()) throw new Error(`symlink_escape_blocked: dangling symlink "${rel}"`);
      } catch (err) {
        if (err && err.code !== 'ENOENT') throw err;
      }
      break;
    }
    const lst = fs.lstatSync(cur);
    if (lst.isSymbolicLink()) {
      const real = fs.realpathSync(cur);
      if (real !== absRoot && !real.startsWith(`${absRoot}${path.sep}`)) {
        throw new Error(`symlink_escape_blocked: symlink "${rel}" resolves outside workspace`);
      }
    }
  }
}

function writeFileAtomic(targetPath, content) {
  const abs = path.resolve(targetPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = path.join(path.dirname(abs), `.${path.basename(abs)}.harden-tmp-${process.pid}-${Date.now()}`);
  try {
    fs.writeFileSync(tmp, content, 'utf8');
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

function walkFiles(dir, { excludeDirs = MIRROR_DIRS, excludeEvals = true, exts = null } = {}) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  (function rec(cur) {
    let entries;
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (excludeDirs.has(e.name) || (excludeEvals && e.name === 'evals')) continue;
      const full = path.join(cur, e.name);
      if (e.isDirectory()) rec(full);
      else if (e.isFile() && (!exts || exts.some((ext) => e.name.endsWith(ext)))) out.push(full);
    }
  }(dir));
  return out.sort();
}

function collectCanonicalMarkdown(repoRoot, scopePaths, preset) {
  const files = new Set();
  const defaults = preset === 'generic' ? ['AGENTS.md', 'CLAUDE.md', 'skills', '.cursor/rules'] : ['AGENTS.md', 'CLAUDE.md', 'skills'];
  for (const target of (scopePaths.length > 0 ? scopePaths : defaults).map((s) => path.resolve(repoRoot, s))) {
    try {
      const st = fs.statSync(target);
      if (st.isFile() && (target.endsWith('.md') || target.endsWith('.mdc'))) files.add(target);
      else if (st.isDirectory()) walkFiles(target, { excludeEvals: true, exts: ['.md', '.mdc'] }).forEach((f) => files.add(f));
    } catch { /* skip dangling symlinks or inaccessible targets */ }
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

function extractMarkdownRefs(content, filePath, repoRoot) {
  const hotLinks = new Set();
  const refs = new Set();
  const broken = [];
  const dir = path.dirname(filePath);
  const relSelf = toPosix(path.relative(repoRoot, filePath));
  const skillMatch = relSelf.match(/^(skills\/[^/]+)\//);
  const skillRoot = skillMatch ? path.join(repoRoot, skillMatch[1]) : null;

  // Strip fences, inline backticks, AND HTML comments before checking markdown [text](target) links
  const cleanForLinks = stripFencesAndInlineCode(content, { keepInline: false, stripHtmlComments: true });
  for (const m of cleanForLinks.matchAll(/\[[^\]]*\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
    const raw = m[1];
    if (/^(https?:|mailto:|data:|#)/i.test(raw)) continue;
    const resolved = path.resolve(dir, raw);
    const rel = toPosix(path.relative(repoRoot, resolved));
    hotLinks.add(rel);
    refs.add(rel);
    if (!fs.existsSync(resolved)) broken.push({ from: relSelf, target: raw, resolved: rel });
  }
  // Also recognize explicit `references/...md` or `assets/...md` backtick directives outside fenced blocks & HTML comments
  const nonFenceNoComments = stripFencesAndInlineCode(content, { keepInline: true, stripHtmlComments: true });
  for (const m of nonFenceNoComments.matchAll(/`((?:references|assets)\/[A-Za-z0-9._/-]+\.md)`/g)) {
    const raw = m[1];
    const candidates = [path.resolve(dir, raw), path.resolve(repoRoot, raw)];
    if (skillRoot) candidates.push(path.resolve(skillRoot, raw));
    const hit = candidates.find((c) => fs.existsSync(c));
    if (hit) {
      const rel = toPosix(path.relative(repoRoot, hit));
      hotLinks.add(rel);
      refs.add(rel);
    }
  }
  // Passive mentions (including inline backticks & HTML comments) protect against false orphans without inflating tier2_hot_ref
  const nonFenceAll = stripFencesAndInlineCode(content, { keepInline: true, stripHtmlComments: false });
  for (const m of nonFenceAll.matchAll(/([A-Za-z0-9._/-]+\.md)\b/g)) {
    const raw = m[1];
    const candidates = [path.resolve(dir, raw), path.resolve(repoRoot, raw)];
    if (skillRoot) candidates.push(path.resolve(skillRoot, raw));
    const hit = candidates.find((c) => fs.existsSync(c));
    if (hit) refs.add(toPosix(path.relative(repoRoot, hit)));
  }
  return { refs: [...refs], hotLinks: [...hotLinks], broken };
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

/**
 * Queries rule-maturity via official CLI contract (`spec-first internal rule-maturity list --json`)
 * instead of reading private storage files or assuming `shadow_hits` semantics.
 */
function loadRuleMaturity(repoRoot) {
  try {
    const localBin = path.join(repoRoot, 'bin', 'spec-first.js');
    const proc = fs.existsSync(localBin)
      ? spawnSync(process.execPath, [localBin, 'internal', 'rule-maturity', 'list', '--repo', repoRoot, '--json'], { encoding: 'utf8', timeout: 5000 })
      : spawnSync('spec-first', ['internal', 'rule-maturity', 'list', '--repo', repoRoot, '--json'], { encoding: 'utf8', timeout: 5000 });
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
    if (!fs.existsSync(evalsDir)) {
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
    const all = walkFiles(evalsDir, { excludeEvals: false });
    const hasEvalYaml = ymlRead.ok;
    const checkScriptCount = all.filter((f) => path.basename(f).startsWith('check-') && f.endsWith('.sh')).length;
    const nonEmptyCaseFiles = all.filter((f) => {
      if (!f.includes(`${path.sep}cases${path.sep}`) || !/\.ya?ml$/.test(f)) return false;
      const cr = readTextSafe(f);
      return cr.ok && cr.content.trim().length >= 30;
    });
    const rawCaseCount = Math.max(validYamlCases.length, nonEmptyCaseFiles.length);
    const executableCaseCount = (hasEvalYaml || checkScriptCount > 0) ? rawCaseCount : 0;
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

function classifyRuntimeTier(rel, hotLinkedFromEntry) {
  const bn = path.basename(rel).toLowerCase();
  if (bn === 'skill.md' || rel === 'CLAUDE.md' || rel === 'AGENTS.md') return 'tier1_entry';
  if (/\/(personas|agents|overlays)\//.test(rel)) return 'tier3_conditional_branch';
  if (/(examples?|templates?|rubrics?|catalogs?|appendix|glossary|cold|archive)/i.test(bn)) return 'tier4_cold_or_template';
  if (hotLinkedFromEntry) return 'tier2_hot_ref';
  return 'tier4_cold_or_template';
}

function runScan({ repoRoot, scopePaths, preset = 'spec-first' }) {
  const t0 = Date.now();
  const normalizedScope = normalizeScopePaths(repoRoot, scopePaths);
  const mdFiles = collectCanonicalMarkdown(repoRoot, normalizedScope, preset);
  const mdContents = new Map();
  const incomingRefs = new Map();
  const entryLinkedSet = new Set();
  const allBrokenLinks = [];
  const paraMap = new Map();
  const siblingClusters = new Map();
  const mdExpired = [];
  const mdMalformed = [];
  const anchorInventory = [];
  const perSkill = {};
  const fileEntries = [];
  let totalBytes = 0;
  let totalLines = 0;
  let totalEstTokens = 0;

  const scanWarnings = [];
  for (const full of mdFiles) {
    const rel = toPosix(path.relative(repoRoot, full));
    const rf = readTextSafe(full);
    if (!rf.ok) { scanWarnings.push(rf.error); continue; }
    const content = rf.content;
    const bytes = byteLen(content);
    const lines = content.split(/\r?\n/).length;
    const estTokens = estimateTokens(content);
    totalBytes += bytes;
    totalLines += lines;
    totalEstTokens += estTokens;
    mdContents.set(rel, content);

    const exc = scanInlineExceptions(content, rel);
    mdExpired.push(...exc.expired);
    mdMalformed.push(...exc.malformed);

    const sm = rel.match(/^skills\/([^/]+)\//);
    const group = sm ? sm[1] : '<root>';
    if (!perSkill[group]) perSkill[group] = { files: 0, bytes: 0, lines: 0 };
    perSkill[group].files += 1;
    perSkill[group].bytes += bytes;
    perSkill[group].lines += lines;

    const isEntry = path.basename(rel) === 'SKILL.md' || group === '<root>';
    const { refs, hotLinks, broken } = extractMarkdownRefs(content, full, repoRoot);
    for (const r of refs) {
      if (!incomingRefs.has(r)) incomingRefs.set(r, []);
      incomingRefs.get(r).push(rel);
    }
    if (isEntry) for (const hl of hotLinks) entryLinkedSet.add(hl);
    allBrokenLinks.push(...broken);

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

    const fm = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    fileEntries.push({
      path: rel,
      skill: group,
      bytes,
      lines,
      est_tokens: estTokens,
      sha256: sha256(content),
      has_frontmatter_desc: Boolean(fm && /^\s*description\s*:/m.test(fm[1])),
      anchored_headings: anchoredHeadings,
    });
  }

  const repoIncomingRefs = new Map(incomingRefs);
  const repoEntryLinked = new Set(entryLinkedSet);
  const slugs = new Set();
  const dirPrefixes = new Set();
  const allRepoMd = normalizedScope.length > 0 ? collectCanonicalMarkdown(repoRoot, [], preset) : mdFiles;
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

  // Scope-bounded code scanning (P1 #13: never fail a scoped skill verify on unrelated src/ scripts)
  const codeMdRefs = new Set();
  const codeExpired = [];
  const codeMalformed = [];
  const inScopeCodeDirs = normalizedScope.length === 0
    ? [path.join(repoRoot, 'src'), path.join(repoRoot, 'scripts'), path.join(repoRoot, 'skills')]
    : [...new Set(normalizedScope.map((s) => {
        const sm = toPosix(s).match(/^(skills\/[^/]+)(?:\/|$)/);
        return path.resolve(repoRoot, sm ? sm[1] : s);
      }))];
  const codeFileEntries = [];
  const seenCodePaths = new Set();
  for (const cdir of inScopeCodeDirs) {
    for (const cf of walkFiles(cdir, { exts: ['.js', '.cjs', '.mjs', '.ts', '.py', '.sh', '.json'] })) {
      const relCf = toPosix(path.relative(repoRoot, cf));
      const rf = readTextSafe(cf);
      if (!rf.ok) { scanWarnings.push(rf.error); continue; }
      const txt = rf.content;
      if (!seenCodePaths.has(relCf) && !relCf.endsWith('.json')) {
        seenCodePaths.add(relCf);
        codeFileEntries.push({ path: relCf, sha256: sha256(txt), bytes: byteLen(txt) });
      }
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
    if (!fs.existsSync(sdir)) continue;
    const sc = walkFiles(sdir, { exts: ['.py', '.js', '.cjs', '.mjs', '.sh'] })
      .map((f) => { const rf = readTextSafe(f); return rf.ok ? { name: path.basename(f), symbols: extractScriptSymbols(rf.content) } : null; })
      .filter(Boolean);
    if (sc.length > 0) skillScriptsMap.set(sk, sc);
  }

  const trueOrphans = [];
  const externalProtected = [];
  const codeShadow = [];
  const runtimeTopology = {
    heuristic_basis: 'static_link_graph_estimate',
    tier1_entry: { files: 0, bytes: 0, est_tokens: 0 },
    tier2_hot_ref: { files: 0, bytes: 0, est_tokens: 0 },
    tier3_conditional_branch: { files: 0, bytes: 0, est_tokens: 0 },
    tier4_cold_or_template: { files: 0, bytes: 0, est_tokens: 0 },
  };
  const dirPrefixArr = [...dirPrefixes];

  for (const entry of fileEntries) {
    const content = mdContents.get(entry.path);
    const bn = path.basename(entry.path);
    const stem = bn.replace(/\.md$/, '');
    const tier = classifyRuntimeTier(entry.path, repoEntryLinked.has(entry.path));
    entry.runtime_tier = tier;
    runtimeTopology[tier].files += 1;
    runtimeTopology[tier].bytes += entry.bytes;
    runtimeTopology[tier].est_tokens += entry.est_tokens;

    const isRootOrEntry = entry.skill === '<root>' || bn === 'SKILL.md' || entry.path.startsWith('skills/_shared/');
    if (!isRootOrEntry && (incomingRefs.get(entry.path) || []).length === 0) {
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

  const duplicates = [...paraMap.values()].filter((d) => d.files.length >= 2)
    .map((d) => ({ occurrences: d.files.length, wasted_bytes: d.bytes * (d.files.length - 1), preview: d.preview, files: [...new Set(d.files)].slice(0, 6) }))
    .sort((a, b) => b.wasted_bytes - a.wasted_bytes);

  const siblingBoilerplate = [...siblingClusters.values()].filter((sc) => sc.files.length >= 3)
    .map((sc) => ({ dir: sc.dir, heading: sc.heading, file_count: sc.files.length, total_bytes: sc.total_bytes, extract_savings_est_bytes: Math.max(0, sc.total_bytes - Math.round(sc.total_bytes / sc.files.length)) }))
    .sort((a, b) => b.extract_savings_est_bytes - a.extract_savings_est_bytes);

  const activeHotBytes = runtimeTopology.tier1_entry.bytes + runtimeTopology.tier2_hot_ref.bytes;
  const activeHotEstTokens = runtimeTopology.tier1_entry.est_tokens + runtimeTopology.tier2_hot_ref.est_tokens;

  return {
    schema_version: SCHEMA_VERSION,
    mode: 'scan',
    scope: { normalized_paths: normalizedScope, is_default: normalizedScope.length === 0, preset },
    elapsed_ms: Date.now() - t0,
    toolchain: detectSkillUpCli(),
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
    per_skill_top10: Object.entries(perSkill).map(([skill, s]) => ({ skill, ...s })).sort((a, b) => b.bytes - a.bytes).slice(0, 10),
    code_shadow_candidates_top10: codeShadow.sort((a, b) => b.bytes - a.bytes).slice(0, 10),
    sibling_clusters_top10: siblingBoilerplate.slice(0, 10),
    duplicates_top10: duplicates.slice(0, 10),
    eval_suite_inventory: inspectEvalSuites(repoRoot, skillsInScope, perSkill).slice(0, 15),
    true_orphans_top15: trueOrphans.sort((a, b) => b.bytes - a.bytes).slice(0, 15),
    external_consumer_protected: externalProtected.slice(0, 15),
    anchors: anchorInventory,
    broken_links: allBrokenLinks.slice(0, 20),
    exceptions: { expired: [...codeExpired, ...mdExpired], malformed: [...codeMalformed, ...mdMalformed] },
    rule_maturity: loadRuleMaturity(repoRoot),
    warnings: scanWarnings,
    code_files: codeFileEntries,
    files: fileEntries,
  };
}

function runVerifyTier0({
  repoRoot,
  baselinePath,
  benchReceiptPath = '',
  allowModifiedRuler = false,
  allowPassRegression = false,
  scopePaths,
  targetRatio,
  ratchet,
  ratchetOn = 'hot',
  enforceTarget = false,
  preset,
}) {
  const errors = [];
  const warnings = [];
  if (!fs.existsSync(repoRoot) || !fs.statSync(repoRoot).isDirectory()) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'verify-tier0', passed: false, errors: [`repo_not_found: ${repoRoot}`] } };
  }
  if (ratchet && !baselinePath) warnings.push('ratchet_without_baseline: --ratchet has no effect without --baseline');
  let effectiveScope = normalizeScopePaths(repoRoot, scopePaths);
  let effectivePreset = preset;
  let base = null;

  if (baselinePath) {
    const absBase = path.resolve(baselinePath);
    if (!fs.existsSync(absBase)) {
      return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'verify-tier0', passed: false, errors: [`baseline not found: ${baselinePath}`] } };
    }
    const parsedBase = readJsonSafe(absBase, 'baseline');
    if (!parsedBase.ok) return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'verify-tier0', passed: false, errors: [parsedBase.error] } };
    base = parsedBase.data;
    const baseScope = (base.scope && Array.isArray(base.scope.normalized_paths)) ? base.scope.normalized_paths : null;
    if (baseScope !== null) {
      if (effectiveScope.length === 0) {
        effectiveScope = baseScope;
        effectivePreset = (base.scope && base.scope.preset) || preset;
      } else if (JSON.stringify(effectiveScope) !== JSON.stringify(baseScope)) {
        return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'verify-tier0', passed: false, errors: [`scope_mismatch: verify [${effectiveScope.join(', ')}] != baseline [${baseScope.join(', ') || '<default>'}]`] } };
      }
    }
  }

  const current = runScan({ repoRoot, scopePaths: effectiveScope, preset: effectivePreset });
  if (current.summary.total_files === 0) errors.push(`empty_scope: 0 canonical markdown files matched in [${effectiveScope.join(', ') || '<default>'}]`);
  for (const bl of current.broken_links) errors.push(`broken_link: ${bl.from} -> ${bl.target}`);
  for (const ex of current.exceptions.expired) errors.push(`expired_exception: ${ex.file} (${ex.expires})`);
  for (const mf of current.exceptions.malformed) errors.push(`malformed_exception: ${mf.file}`);

  let byteDelta = null;
  let hotByteDelta = null;
  let compressionRatioPct = null;
  let hotCompressionRatioPct = null;
  let meetsTarget = null;
  const disappearedFiles = [];
  const changedOrAddedFiles = [];

  if (base) {
    const baseBytes = (base.summary && base.summary.total_bytes) || 0;
    const baseHotBytes = (base.summary && base.summary.active_hot_bytes) || 0;
    const baseHotTokens = (base.summary && base.summary.active_hot_est_tokens) || 0;
    const baseDup = (base.summary && base.summary.duplicate_wasted_bytes) || 0;
    byteDelta = current.summary.total_bytes - baseBytes;
    hotByteDelta = current.summary.active_hot_bytes - baseHotBytes;
    const hotTokenDelta = current.summary.active_hot_est_tokens - baseHotTokens;
    if (baseBytes > 0 && current.summary.total_files > 0) {
      compressionRatioPct = Number((((baseBytes - current.summary.total_bytes) * 100) / baseBytes).toFixed(2));
    }
    if (baseHotTokens > 0 && current.summary.total_files > 0) {
      hotCompressionRatioPct = Number((((baseHotTokens - current.summary.active_hot_est_tokens) * 100) / baseHotTokens).toFixed(2));
    } else if (baseHotBytes > 0 && current.summary.total_files > 0) {
      hotCompressionRatioPct = Number((((baseHotBytes - current.summary.active_hot_bytes) * 100) / baseHotBytes).toFixed(2));
    }
    const primaryRatio = ratchetOn === 'total' ? compressionRatioPct : (hotCompressionRatioPct !== null ? hotCompressionRatioPct : compressionRatioPct);
    meetsTarget = primaryRatio !== null ? primaryRatio >= targetRatio : null;

    if (ratchet) {
      if ((ratchetOn === 'hot' || ratchetOn === 'both') && baseHotTokens > 0 && current.summary.active_hot_est_tokens > baseHotTokens) {
        errors.push(`ratchet_hot_bloat: +${hotTokenDelta} est_tokens (+${hotByteDelta} B)`);
      }
      if ((ratchetOn === 'total' || ratchetOn === 'both') && current.summary.total_bytes > baseBytes) {
        errors.push(`ratchet_total_bloat: +${byteDelta} B`);
      }
      if (current.summary.duplicate_wasted_bytes > baseDup) errors.push(`ratchet_duplicates: +${current.summary.duplicate_wasted_bytes - baseDup} B`);
    }

    const baseByPath = new Map((base.files || []).map((f) => [f.path, f]));
    const curByPath = new Map((current.files || []).map((f) => [f.path, f]));
    for (const bf of base.files || []) {
      const cf = curByPath.get(bf.path);
      if (!cf) {
        disappearedFiles.push(bf.path);
        if ((bf.anchored_headings || []).length > 0) errors.push(`anchor_deleted: ${bf.path}`);
        if (bf.has_frontmatter_desc && path.basename(bf.path) === 'SKILL.md') errors.push(`skill_entry_deleted: ${bf.path}`);
        continue;
      }
      if (bf.sha256 && cf.sha256 && bf.sha256 !== cf.sha256) changedOrAddedFiles.push(cf.path);
      if (bf.has_frontmatter_desc && !cf.has_frontmatter_desc) errors.push(`frontmatter_description_lost: ${bf.path}`);
      const lost = (bf.anchored_headings || []).filter((h) => !(cf.anchored_headings || []).includes(h));
      if (lost.length > 0) errors.push(`anchor_lost: ${bf.path} lost [${lost.join(', ')}]`);
    }
    for (const cf of current.files || []) {
      if (!baseByPath.has(cf.path)) changedOrAddedFiles.push(cf.path);
    }
    const baseCodeByPath = new Map((base.code_files || []).map((f) => [f.path, f]));
    const curCodeByPath = new Map((current.code_files || []).map((f) => [f.path, f]));
    for (const bc of base.code_files || []) {
      const cc = curCodeByPath.get(bc.path);
      if (!cc) disappearedFiles.push(bc.path);
      else if (bc.sha256 !== cc.sha256) changedOrAddedFiles.push(cc.path);
    }
    for (const cc of current.code_files || []) {
      if (!baseCodeByPath.has(cc.path)) changedOrAddedFiles.push(cc.path);
    }
    // Anti-tier-manipulation: detect renaming to cold suffix (-catalog), delinking hot refs without cutting bytes, or moving identical content out to docs/ or evals/
    const tierManipulations = [];
    const curBySha = new Map();
    for (const cf of current.files || []) {
      if (!curBySha.has(cf.sha256)) curBySha.set(cf.sha256, []);
      curBySha.get(cf.sha256).push(cf.path);
    }
    const isHotTier = (t) => t === 'tier1_entry' || t === 'tier2_hot_ref';
    let outOfScopeShaMap = null;
    const getOutOfScopeShaMap = () => {
      if (outOfScopeShaMap) return outOfScopeShaMap;
      outOfScopeShaMap = new Map();
      for (const od of ['docs', 'evals']) {
        const oFull = path.join(repoRoot, od);
        if (!fs.existsSync(oFull)) continue;
        for (const f of walkFiles(oFull, { excludeDirs: ALWAYS_EXCLUDE_DIRS, excludeEvals: false, exts: ['.md', '.mdc'] })) {
          const rb = readBufferSafe(f);
          if (rb.ok) {
            const h = sha256(rb.buffer);
            if (!outOfScopeShaMap.has(h)) outOfScopeShaMap.set(h, toPosix(path.relative(repoRoot, f)));
          }
        }
      }
      return outOfScopeShaMap;
    };
    for (const bf of base.files || []) {
      if (!isHotTier(bf.runtime_tier)) continue;
      const cf = curByPath.get(bf.path);
      if (cf) {
        if (!isHotTier(cf.runtime_tier) && cf.bytes >= bf.bytes * 0.9) {
          tierManipulations.push(`delinked_without_reduction: ${bf.path} (${bf.runtime_tier} -> ${cf.runtime_tier}, ${bf.bytes}B -> ${cf.bytes}B)`);
        }
      } else {
        const sameShaPaths = (curBySha.get(bf.sha256) || []).filter((p) => !baseByPath.has(p));
        const coldRename = sameShaPaths.find((p) => {
          const cf2 = curByPath.get(p);
          return cf2 && !isHotTier(cf2.runtime_tier);
        });
        if (coldRename) {
          tierManipulations.push(`renamed_to_cold_tier: ${bf.path} -> ${coldRename}`);
        } else {
          const movedOut = getOutOfScopeShaMap().get(bf.sha256);
          if (movedOut) tierManipulations.push(`moved_out_of_scope: ${bf.path} -> ${movedOut}`);
        }
      }
    }
    for (const tm of tierManipulations) errors.push(`tier_manipulation_detected: ${tm}`);

    if (disappearedFiles.length > 0) warnings.push(`disappeared_baseline_files (${disappearedFiles.length}): ${disappearedFiles.slice(0, 6).join(', ')}`);
    if (enforceTarget && meetsTarget === false) errors.push(`target_not_met: ${primaryRatio}% < ${targetRatio}%`);
  }

  let receiptVerified = null;
  if (benchReceiptPath) {
    const absRec = path.resolve(benchReceiptPath);
    if (!fs.existsSync(absRec)) {
      errors.push(`bench_receipt_not_found: ${benchReceiptPath}`);
      receiptVerified = false;
    } else {
      const parsedRec = readJsonSafe(absRec, 'bench_receipt');
      if (!parsedRec.ok) {
        errors.push(parsedRec.error);
        receiptVerified = false;
      } else {
        const recDoc = parsedRec.data;
        const receipt = recDoc.verified_receipt;
        let allMatch = true;
        if (recDoc.mode === 'bench') {
          const okVerdict = recDoc.verdict === 'verified_equivalent'
            || (allowModifiedRuler && recDoc.verdict === 'passed_with_modified_ruler')
            || (allowPassRegression && recDoc.verdict === 'passed_with_pass_regression');
          if (!okVerdict) { errors.push(`bench_receipt_not_equivalent: verdict is ${recDoc.verdict}`); allMatch = false; }
          if (allowPassRegression && recDoc.verdict === 'passed_with_pass_regression') {
            warnings.push('accepted_pass_regression: candidate pass_count < baseline pass_count');
          }
        } else if (recDoc.mode === 'bisect') {
          const okStatus = ['all_cuts_passed', 'bisected_and_repaired'].includes(recDoc.status)
            || (allowModifiedRuler && recDoc.status === 'passed_with_modified_ruler');
          if (recDoc.final_verified !== true || !okStatus) {
            errors.push(`bisect_receipt_not_verified: status=${recDoc.status}, final_verified=${recDoc.final_verified}`);
            allMatch = false;
          }
        } else {
          errors.push(`bench_receipt_unsupported_mode: ${recDoc.mode}`);
          allMatch = false;
        }

        if (!receipt || !Array.isArray(receipt.files) || (receipt.files.length === 0 && (!Array.isArray(receipt.deleted) || receipt.deleted.length === 0))) {
          errors.push('bench_receipt_empty: missing verified_receipt.files/deleted');
          allMatch = false;
        } else {
          const receiptFileSet = new Set();
          const receiptDelSet = new Set((Array.isArray(receipt.deleted) ? receipt.deleted : []).map(normalizeRelPath));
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
          // P1 #4 fix: verify every ruler_hashes entry still matches disk!
          if (receipt.ruler_hashes && typeof receipt.ruler_hashes === 'object') {
            for (const [rp, expectedHash] of Object.entries(receipt.ruler_hashes)) {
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
          }
          // P0 #1 fix: every file changed/added/deleted vs baseline MUST be covered by the receipt!
          if (base) {
            const uncoveredChanged = changedOrAddedFiles.filter((p) => !receiptFileSet.has(p));
            const uncoveredDeleted = disappearedFiles.filter((p) => !receiptDelSet.has(p));
            if (uncoveredChanged.length > 0) {
              errors.push(`receipt_uncovered_changes: [${uncoveredChanged.join(', ')}] modified outside bench receipt`);
              allMatch = false;
            }
            if (uncoveredDeleted.length > 0) {
              errors.push(`receipt_uncovered_deletions: [${uncoveredDeleted.join(', ')}] deleted outside bench receipt`);
              allMatch = false;
            }
          } else {
            warnings.push('bench_receipt_without_baseline: verified listed hashes only; pass --baseline to verify no uncovered changes');
          }
        }
        receiptVerified = allMatch;
      }
    }
  }

  const passed = errors.length === 0;
  return {
    exitCode: passed ? 0 : 1,
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'verify-tier0',
      passed,
      ratchet,
      ratchet_on: ratchetOn,
      scope: current.scope,
      elapsed_ms: current.elapsed_ms,
      total_files: current.summary.total_files,
      total_bytes: current.summary.total_bytes,
      total_est_tokens: current.summary.total_est_tokens,
      active_hot_bytes: current.summary.active_hot_bytes,
      active_hot_est_tokens: current.summary.active_hot_est_tokens,
      byte_delta: byteDelta,
      hot_byte_delta: hotByteDelta,
      compression_ratio_pct: compressionRatioPct,
      hot_compression_ratio_pct: hotCompressionRatioPct,
      target_ratio_pct: targetRatio,
      meets_target: meetsTarget,
      disappeared_files: disappearedFiles,
      receipt_verified: receiptVerified,
      broken_links_count: current.broken_links.length,
      errors,
      warnings,
    },
  };
}

function prepareSanitizedWorkspace({ content = null, overlayRepo = '', targetRel = '', fileOverrides = null, deletedRels = null, overlayExclude = [] } = {}) {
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
          const base = path.basename(abs);
          if (ALWAYS_EXCLUDE_DIRS.has(base)) return false;
          if (path.dirname(abs) === srcRepo && TOP_LEVEL_BUILD_DIRS.has(base)) return false;
          if (overlayExclude.length > 0) {
            const relFromRoot = toPosix(path.relative(srcRepo, abs));
            if (overlayExclude.some((ex) => relFromRoot === ex || relFromRoot.startsWith(`${ex}/`))) return false;
          }
          try {
            const st = fs.lstatSync(src);
            // P0 #3 fix: skip sockets, FIFOs, block/char devices!
            if (st.isSymbolicLink()) {
              const targetReal = fs.realpathSync(src);
              return targetReal === realSrcRepo || targetReal.startsWith(`${realSrcRepo}${path.sep}`);
            }
            return st.isDirectory() || st.isFile();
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
    if (content !== null) fs.writeFileSync(targetPath, content, 'utf8');
    if (fileOverrides) {
      for (const [rel, body] of fileOverrides.entries()) {
        const dest = safeResolveInside(tmpDir, rel);
        assertNoSymlinkEscape(tmpDir, dest);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, body, 'utf8');
      }
    }
    if (deletedRels) {
      for (const rel of deletedRels) {
        const dest = safeResolveInside(tmpDir, rel);
        assertNoSymlinkEscape(tmpDir, dest);
        if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
      }
    }
    return { tmpDir, targetPath };
  } catch (err) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    throw err;
  }
}

const avgOf = (arr) => { const n = arr.filter((v) => typeof v === 'number' && Number.isFinite(v)); return n.length ? Number((n.reduce((a, b) => a + b, 0) / n.length).toFixed(2)) : null; };
const deltaPct = (a, b) => (a === null || b === null || a === 0 ? null : Number((((b - a) * 100) / a).toFixed(2)));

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
    if (!parsed.ok || !Array.isArray(parsed.data.case_results) || parsed.data.case_results.length === 0) continue;
    let tokSum = 0; let tokCnt = 0; let turnSum = 0; let turnCnt = 0;
    for (const c of parsed.data.case_results) {
      const tok = typeof c.input_tokens === 'number' ? c.input_tokens : (typeof c.tokens === 'number' ? c.tokens : (c.usage && typeof c.usage.input_tokens === 'number' ? c.usage.input_tokens : null));
      const trn = c.grading && typeof c.grading.turns_executed === 'number' ? c.grading.turns_executed : (typeof c.turns_executed === 'number' ? c.turns_executed : (typeof c.turns === 'number' ? c.turns : null));
      if (tok !== null) { tokSum += tok; tokCnt += 1; }
      if (trn !== null) { turnSum += trn; turnCnt += 1; }
    }
    if (tokCnt > 0 || turnCnt > 0) {
      return {
        input_tokens: tokCnt > 0 ? Math.round(tokSum / tokCnt) : null,
        turns: turnCnt > 0 ? Number((turnSum / turnCnt).toFixed(2)) : null,
      };
    }
  }
  return null;
}

function runProbe(spec, cmd, k, { passThreshold = k, timeoutMs = DEFAULT_TIMEOUT_MS, keepOutputsDir = '', armLabel = 'run', probeLabel = 'probe' } = {}) {
  const runs = [];
  for (let i = 0; i < k; i += 1) {
    const { tmpDir, targetPath } = prepareSanitizedWorkspace(spec);
    const metricsFile = path.join(os.tmpdir(), `harden-metrics-${process.pid}-${Date.now()}-${i}.json`);
    const outputDir = keepOutputsDir
      ? path.join(path.resolve(keepOutputsDir), `${probeLabel}-${armLabel}-run${i + 1}`)
      : path.join(os.tmpdir(), `harden-out-${process.pid}-${Date.now()}-${i}`);
    fs.rmSync(outputDir, { recursive: true, force: true });
    fs.mkdirSync(outputDir, { recursive: true });
    try {
      const t0 = Date.now();
      const proc = spawnSync(cmd, {
        shell: true,
        cwd: tmpDir,
        env: {
          ...process.env,
          HARDEN_TARGET_FILE: targetPath,
          HARDEN_WORKSPACE: tmpDir,
          HARDEN_METRICS_FILE: metricsFile,
          HARDEN_OUTPUT_DIR: outputDir,
        },
        encoding: 'utf8',
        timeout: timeoutMs,
        maxBuffer: SPAWN_MAX_BUFFER,
      });
      let metrics = null;
      if (fs.existsSync(metricsFile)) {
        const pm = readJsonSafe(metricsFile, 'metrics');
        if (pm.ok) metrics = pm.data;
        fs.rmSync(metricsFile, { force: true });
      }
      if (!metrics) metrics = extractMetricsFromSkillUpOutDir(outputDir);
      if (!metrics) {
        const matches = [...(proc.stdout || '').matchAll(METRICS_RE_G)];
        if (matches.length > 0) { try { metrics = JSON.parse(matches[matches.length - 1][1]); } catch { /* ignore */ } }
      }
      runs.push({
        run: i + 1,
        passed: proc.status === 0 && !proc.error,
        timed_out: Boolean(proc.error && proc.error.code === 'ETIMEDOUT'),
        exit_code: proc.status,
        spawn_error: proc.error ? String(proc.error.message || proc.error) : null,
        elapsed_ms: Date.now() - t0,
        output_dir: keepOutputsDir ? outputDir : null,
        metrics,
        stderr_tail: (proc.stderr || '').trim().slice(-400),
      });
    } finally {
      try { fs.rmSync(metricsFile, { force: true }); } catch { /* ignore */ }
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
      if (!keepOutputsDir) { try { fs.rmSync(outputDir, { recursive: true, force: true }); } catch { /* ignore */ } }
    }
  }
  const passCount = runs.filter((r) => r.passed).length;
  return {
    k,
    pass_threshold: passThreshold,
    pass_count: passCount,
    pass_k: passCount >= passThreshold,
    avg_elapsed_ms: avgOf(runs.map((r) => r.elapsed_ms)),
    avg_input_tokens: avgOf(runs.map((r) => r.metrics && r.metrics.input_tokens)),
    avg_turns: avgOf(runs.map((r) => r.metrics && r.metrics.turns)),
    avg_uplift_score: avgOf(runs.map((r) => r.metrics && r.metrics.uplift_score)),
    runs,
  };
}

/**
 * Parses `[label::]cmd` cleanly, and only accepts legacy `label=cmd` when label is lowercase `[a-z][a-z0-9.-]*`
 * (never splits uppercase ENV=val like `CI=true node check.js`!).
 */
function parseLabeledCmd(raw, idx) {
  const dbl = raw.match(/^([A-Za-z0-9._-]+)::([\s\S]+)$/);
  if (dbl) return { label: dbl[1], cmd: dbl[2].trim() };
  return { label: `probe-${idx + 1}`, cmd: raw };
}

function runProbeSuite(spec, parsedCmds, k, opts = {}) {
  const { shortCircuit = false, passThreshold = k, ...rest } = opts;
  const details = [];
  let allPassed = true;
  for (const { label, cmd } of parsedCmds) {
    const res = runProbe(spec, cmd, k, { passThreshold, probeLabel: label, ...rest });
    details.push({ label, ...res });
    if (!res.pass_k) { allPassed = false; if (shortCircuit) break; }
  }
  return { all_passed: allPassed, details };
}

function isRulerPath(rel) { return RULER_PATH_RE.test(toPosix(rel)); }

function matchesExplicitRuler(rel, rulerPaths) {
  const p = toPosix(rel);
  return rulerPaths.some((rp) => {
    const nrp = toPosix(rp).replace(/\/+$/, '');
    return p === nrp || p.startsWith(`${nrp}/`);
  });
}

function loadCandDir(repoRoot, candDir, { allowEvalEdits = false, rulerPaths = [] } = {}) {
  const absCand = path.resolve(candDir);
  if (!fs.existsSync(absCand) || !fs.statSync(absCand).isDirectory()) {
    throw new Error(`cand_dir_not_found: "${candDir}" does not exist or is not a directory`);
  }
  const absRepo = path.resolve(repoRoot);
  const fileOverrides = new Map();
  const deletedRels = new Set();
  const delFile = path.join(absCand, '.harden-deleted.json');
  if (fs.existsSync(delFile)) {
    const parsedDel = readJsonSafe(delFile, 'harden_deleted_json');
    if (!parsedDel.ok) throw new Error(parsedDel.error);
    if (!Array.isArray(parsedDel.data)) throw new Error('invalid_harden_deleted_json: expected JSON array of relative paths');
    parsedDel.data.forEach((r) => { const rel = toPosix(String(r)); safeResolveInside(absRepo, rel); deletedRels.add(rel); });
  }
  for (const full of walkFiles(absCand, { excludeEvals: false })) {
    const rel = toPosix(path.relative(absCand, full));
    if (rel === '.harden-deleted.json') continue;
    safeResolveInside(absRepo, rel);
    const rf = readTextSafe(full);
    if (!rf.ok) throw new Error(rf.error);
    fileOverrides.set(rel, rf.content);
  }
  const touched = [...new Set([...fileOverrides.keys(), ...deletedRels])].sort();
  if (touched.length === 0) throw new Error(`empty_candidate_patch: "${candDir}" contains 0 modified or deleted candidate files`);
  let origBytes = 0;
  let candBytes = 0;
  for (const rel of touched) {
    const orig = path.join(absRepo, rel);
    if (fs.existsSync(orig)) origBytes += fs.statSync(orig).size;
    if (fileOverrides.has(rel)) candBytes += byteLen(fileOverrides.get(rel));
  }
  const normRulers = normalizeScopePaths(absRepo, rulerPaths);
  const rulerTouched = touched.filter((rel) => isRulerPath(rel) || matchesExplicitRuler(rel, normRulers));
  if (rulerTouched.length > 0 && !allowEvalEdits) {
    throw new Error(`ruler_tampering_blocked: candidate patch modifies protected ruler/eval files [${rulerTouched.join(', ')}]`);
  }
  const rulerIntegrity = rulerTouched.length > 0
    ? 'modified_by_candidate'
    : (normRulers.length > 0 ? 'explicit_paths_locked' : 'heuristic_no_registered_edits');
  return { fileOverrides, deletedRels, touched, rulerTouched, rulerIntegrity, origBytes, candBytes };
}

function evaluateProbePair(armA, armB, { strictPareto = false, rulerIntegrity = 'heuristic_no_registered_edits', paretoTolerancePct = DEFAULT_PARETO_TOLERANCE_PCT, allowPassRegression = false } = {}) {
  const turnsDelta = deltaPct(armA.avg_turns, armB.avg_turns);
  const tokensDelta = deltaPct(armA.avg_input_tokens, armB.avg_input_tokens);
  const turnsOverPruned = turnsDelta !== null && turnsDelta > OVER_PRUNE_TURNS_PCT;
  const tokensRegressed = tokensDelta !== null && tokensDelta > paretoTolerancePct;
  const tokensImproved = tokensDelta !== null && tokensDelta < -paretoTolerancePct;
  const metricsDroppedOnCand = (armA.avg_input_tokens !== null && armB.avg_input_tokens === null) || (armA.avg_turns !== null && armB.avg_turns === null);

  let contextEfficiency = 'unmeasured';
  if (tokensDelta !== null || turnsDelta !== null) {
    if (turnsOverPruned || tokensRegressed) contextEfficiency = 'regressed';
    else if (tokensImproved || (turnsDelta !== null && turnsDelta < -paretoTolerancePct)) contextEfficiency = 'improved';
    else contextEfficiency = 'unchanged';
  }

  let verdict = 'verified_equivalent';
  if (!armA.pass_k) verdict = 'baseline_invalid';
  else if (!armB.pass_k || (!allowPassRegression && armB.pass_count < armA.pass_count)) verdict = 'regressed';
  else if (rulerIntegrity === 'modified_by_candidate') verdict = 'passed_with_modified_ruler';
  else if (allowPassRegression && armB.pass_count < armA.pass_count) verdict = 'passed_with_pass_regression';
  else if (strictPareto && metricsDroppedOnCand) verdict = 'metrics_missing_on_candidate';
  else if (strictPareto && turnsOverPruned) verdict = 'over_pruned';
  else if (strictPareto && tokensRegressed) verdict = 'efficiency_regressed';

  return {
    verdict,
    functional_passed: Boolean(armA.pass_k && armB.pass_k),
    equivalent: verdict === 'verified_equivalent',
    context_efficiency: contextEfficiency,
    pareto: {
      input_tokens_delta_pct: tokensDelta,
      turns_delta_pct: turnsDelta,
      elapsed_ms_delta_pct: deltaPct(armA.avg_elapsed_ms, armB.avg_elapsed_ms),
      uplift_delta: armA.avg_uplift_score !== null && armB.avg_uplift_score !== null ? Number((armB.avg_uplift_score - armA.avg_uplift_score).toFixed(2)) : null,
      over_pruned_warning: turnsOverPruned,
      tokens_regressed_warning: tokensRegressed,
    },
  };
}

function collectAutoRulerPaths(repoRoot, touchedPaths = []) {
  const absRepo = path.resolve(repoRoot);
  const found = new Set();
  const skillRoots = new Set();
  for (const tp of touchedPaths) {
    const m = toPosix(tp).match(/^(skills\/[^/]+)(?:\/|$)/);
    if (m) skillRoots.add(m[1]);
  }
  const scanDirs = [];
  if (skillRoots.size > 0) {
    for (const sr of skillRoots) {
      scanDirs.push(path.join(absRepo, sr));
      const assetsDir = path.join(absRepo, sr, 'assets');
      if (fs.existsSync(assetsDir)) {
        for (const f of walkFiles(assetsDir, { excludeDirs: ALWAYS_EXCLUDE_DIRS, excludeEvals: false, exts: ['.json'] })) {
          found.add(toPosix(path.relative(absRepo, f)));
        }
      }
    }
    for (const top of ['tests', '__tests__', 'evals']) {
      const td = path.join(absRepo, top);
      if (fs.existsSync(td)) scanDirs.push(td);
    }
  } else {
    for (const top of ['tests', '__tests__', 'evals', 'spec', 'scripts']) {
      const td = path.join(absRepo, top);
      if (fs.existsSync(td)) scanDirs.push(td);
    }
  }
  for (const sd of scanDirs) {
    if (!fs.existsSync(sd)) continue;
    for (const full of walkFiles(sd, { excludeDirs: ALWAYS_EXCLUDE_DIRS, excludeEvals: false })) {
      const rel = toPosix(path.relative(absRepo, full));
      if (isRulerPath(rel)) found.add(rel);
    }
  }
  return [...found].sort();
}

function hashRulerPaths(repoRoot, rulerPaths, { fileOverrides = null, deletedRels = null, touchedPaths = [], autoDiscover = true } = {}) {
  if (!repoRoot) return {};
  const absRepo = path.resolve(repoRoot);
  const normExplicit = Array.isArray(rulerPaths) ? rulerPaths.filter(Boolean) : [];
  const candidates = new Set();
  for (const rp of normExplicit) {
    const normRp = normalizeRelPath(rp);
    const full = safeResolveInside(absRepo, normRp);
    if (!fs.existsSync(full)) continue;
    const st = fs.statSync(full);
    if (st.isFile()) candidates.add(toPosix(path.relative(absRepo, full)));
    else if (st.isDirectory()) {
      for (const f of walkFiles(full, { excludeDirs: ALWAYS_EXCLUDE_DIRS, excludeEvals: false })) {
        candidates.add(toPosix(path.relative(absRepo, f)));
      }
    }
  }
  if (autoDiscover) {
    for (const rel of collectAutoRulerPaths(absRepo, touchedPaths)) candidates.add(rel);
  }
  if (fileOverrides) {
    for (const rel of fileOverrides.keys()) {
      if (isRulerPath(rel) || matchesExplicitRuler(rel, normalizeScopePaths(absRepo, normExplicit))) {
        candidates.add(rel);
      }
    }
  }
  const out = {};
  for (const rel of [...candidates].sort()) {
    if (deletedRels && deletedRels.has(rel)) continue;
    if (fileOverrides && fileOverrides.has(rel)) {
      out[rel] = sha256(fileOverrides.get(rel));
      continue;
    }
    const rf = readBufferSafe(path.resolve(absRepo, rel));
    if (rf.ok) out[rel] = sha256(rf.buffer);
  }
  return out;
}

function runBench({
  origPath,
  candPath,
  candDir,
  cmds,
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
}) {
  if (!cmds || cmds.length === 0) return { exitCode: 2, output: { status: 'rejected', error: 'at least one --cmd is required' } };
  const parsedCmds = cmds.map((raw, idx) => parseLabeledCmd(raw, idx));
  if (parsedCmds.some((c) => !c.cmd || !c.cmd.trim())) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bench', status: 'rejected', error: 'empty --cmd is not allowed' } };
  }
  const isPatchSet = Boolean(candDir);
  if (isPatchSet && !overlayRepo) return { exitCode: 2, output: { status: 'rejected', error: '--cand-dir requires --repo <dir>' } };
  if (!isPatchSet && (!origPath || !candPath)) return { exitCode: 2, output: { status: 'rejected', error: 'provide (--orig & --cand) or (--repo & --cand-dir)' } };
  if (!isPatchSet && overlayRepo && !targetRel) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bench', status: 'rejected', error: '--repo with --orig/--cand requires --target-rel <rel>' } };
  }

  let origBytes = 0; let candBytes = 0; let specA; let specB; let workspaceMode; let appliedTargetPaths = [];
  let rulerIntegrity = 'single_file_unregistered';
  let verifiedReceipt = { files: [], deleted: [] };
  try {
    if (isPatchSet) {
      const ps = loadCandDir(overlayRepo, candDir, { allowEvalEdits, rulerPaths });
      ({ origBytes, candBytes, rulerIntegrity } = ps);
      appliedTargetPaths = ps.touched;
      verifiedReceipt = {
        timestamp: new Date().toISOString(),
        k,
        pass_threshold: passThreshold,
        cmds,
        ruler_hashes: hashRulerPaths(overlayRepo, rulerPaths, {
          fileOverrides: allowEvalEdits ? ps.fileOverrides : null,
          deletedRels: allowEvalEdits ? ps.deletedRels : null,
          touchedPaths: ps.touched,
        }),
        files: [...ps.fileOverrides.entries()].map(([p, body]) => ({ path: p, sha256: sha256(body), bytes: byteLen(body) })),
        deleted: [...ps.deletedRels].sort(),
      };
      specA = { overlayRepo, overlayExclude };
      specB = { overlayRepo, fileOverrides: ps.fileOverrides, deletedRels: ps.deletedRels, overlayExclude };
      workspaceMode = 'multi-file-patchset-no-git';
    } else {
      if (targetRel) targetRel = normalizeRelPath(targetRel);
      if (overlayRepo && targetRel) {
        safeResolveInside(overlayRepo, targetRel);
        if (isRulerPath(targetRel) || matchesExplicitRuler(targetRel, normalizeScopePaths(overlayRepo, rulerPaths))) {
          if (!allowEvalEdits) throw new Error(`ruler_tampering_blocked: --target-rel "${targetRel}" targets a protected ruler file`);
          rulerIntegrity = 'modified_by_candidate';
        } else {
          rulerIntegrity = rulerPaths.length > 0 ? 'explicit_paths_locked' : 'heuristic_no_registered_edits';
        }
      }
      const origRf = readTextSafe(path.resolve(origPath));
      if (!origRf.ok) throw new Error(origRf.error);
      const candRf = readTextSafe(path.resolve(candPath));
      if (!candRf.ok) throw new Error(candRf.error);
      const origC = origRf.content;
      const candC = candRf.content;
      origBytes = byteLen(origC); candBytes = byteLen(candC);
      specA = { content: origC, overlayRepo, targetRel, overlayExclude };
      specB = { content: candC, overlayRepo, targetRel, overlayExclude };
      workspaceMode = overlayRepo && targetRel ? 'repo-overlay-no-git' : 'single-file';
      appliedTargetPaths = [targetRel || 'SKILL.md'];
      verifiedReceipt = {
        timestamp: new Date().toISOString(),
        k,
        pass_threshold: passThreshold,
        cmds,
        ruler_hashes: overlayRepo ? hashRulerPaths(overlayRepo, rulerPaths, {
          fileOverrides: allowEvalEdits && targetRel ? new Map([[targetRel, candC]]) : null,
          touchedPaths: [targetRel],
        }) : {},
        files: [{ path: targetRel || 'SKILL.md', sha256: sha256(candC), bytes: candBytes }],
        deleted: [],
      };
    }
  } catch (err) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bench', status: 'rejected', error: String(err.message || err) } };
  }

  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
  const effectiveKeepOutputsDir = keepOutputsDir ? path.join(path.resolve(keepOutputsDir), runId) : '';
  const matrix = parsedCmds.map(({ label, cmd }) => {
    const armA = runProbe(specA, cmd, k, { passThreshold, timeoutMs, keepOutputsDir: effectiveKeepOutputsDir, armLabel: 'armA', probeLabel: label });
    const armB = runProbe(specB, cmd, k, { passThreshold, timeoutMs, keepOutputsDir: effectiveKeepOutputsDir, armLabel: 'armB', probeLabel: label });
    const ev = evaluateProbePair(armA, armB, { strictPareto, rulerIntegrity, paretoTolerancePct, allowPassRegression });
    return { label, ...ev, arm_a_baseline: armA, arm_b_candidate: armB };
  });

  const hasInvalid = matrix.some((m) => m.verdict === 'baseline_invalid');
  const hasReg = matrix.some((m) => m.verdict === 'regressed');
  const hasMetricsMissing = matrix.some((m) => m.verdict === 'metrics_missing_on_candidate');
  const hasOverPrunedFail = matrix.some((m) => m.verdict === 'over_pruned');
  const hasEffReg = matrix.some((m) => m.verdict === 'efficiency_regressed');
  const hasModRuler = matrix.some((m) => m.verdict === 'passed_with_modified_ruler');
  const hasPassReg = matrix.some((m) => m.verdict === 'passed_with_pass_regression');

  const topVerdict = hasInvalid ? 'baseline_invalid'
    : (hasReg ? 'regressed'
      : (hasMetricsMissing ? 'metrics_missing_on_candidate'
        : (hasOverPrunedFail ? 'over_pruned'
          : (hasEffReg ? 'efficiency_regressed'
            : (hasModRuler ? 'passed_with_modified_ruler'
              : (hasPassReg ? 'passed_with_pass_regression' : 'verified_equivalent'))))));
  if (hasPassReg) verifiedReceipt.allow_pass_regression = true;

  const effStates = matrix.map((m) => m.context_efficiency);
  const measuredProbes = effStates.filter((s) => s !== 'unmeasured').length;
  const totalProbes = matrix.length;
  let topEff = 'unmeasured';
  if (effStates.includes('regressed')) topEff = 'regressed';
  else if (measuredProbes === 0) topEff = 'unmeasured';
  else if (measuredProbes < totalProbes) topEff = effStates.includes('improved') ? 'partially_improved' : 'partially_measured';
  else topEff = effStates.includes('improved') ? 'improved' : 'unchanged';

  const passOk = topVerdict === 'verified_equivalent'
    || (allowEvalEdits && topVerdict === 'passed_with_modified_ruler')
    || (allowPassRegression && topVerdict === 'passed_with_pass_regression');
  return {
    exitCode: hasInvalid ? 2 : (passOk ? 0 : 1),
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'bench',
      verdict: topVerdict,
      functional_passed: matrix.every((m) => m.functional_passed),
      context_efficiency: topEff,
      efficiency_coverage: { measured_probes: measuredProbes, total_probes: totalProbes },
      ruler_integrity: rulerIntegrity,
      strict_pareto: strictPareto,
      pareto_tolerance_pct: paretoTolerancePct,
      workspace_mode: workspaceMode,
      kept_outputs_dir: effectiveKeepOutputsDir || null,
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
  return parts.join('');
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
  const lines = content.split(/(?<=\n)/);
  const blocks = [];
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

  if (reverted.size === 0 || reverted.size === mutableIds.length) {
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
}) {
  if (targetRel) targetRel = normalizeRelPath(targetRel);
  if (!origPath || !candPath || !cmds || cmds.length === 0) {
    return { exitCode: 2, output: { status: 'rejected', error: '--orig, --cand, and at least one --cmd are required' } };
  }
  if (overlayRepo && !targetRel) return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: '--repo with --orig/--cand requires --target-rel <rel>' } };
  try {
    if (overlayRepo && targetRel) {
      safeResolveInside(overlayRepo, targetRel);
      if (!allowEvalEdits && (isRulerPath(targetRel) || matchesExplicitRuler(targetRel, normalizeScopePaths(overlayRepo, rulerPaths)))) {
        throw new Error(`ruler_tampering_blocked: --target-rel "${targetRel}" targets a protected ruler file`);
      }
    }
  }
  catch (err) { return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: String(err.message) } }; }

  const parsedCmds = cmds.map((raw, idx) => parseLabeledCmd(raw, idx));
  if (parsedCmds.some((c) => !c.cmd || !c.cmd.trim())) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: 'empty --cmd is not allowed' } };
  }
  const origRf = readTextSafe(path.resolve(origPath));
  if (!origRf.ok) return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: origRf.error } };
  const candRf = readTextSafe(path.resolve(candPath));
  if (!candRf.ok) return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: candRf.error } };
  const origContent = origRf.content;
  const candContent = candRf.content;
  const origBytes = byteLen(origContent);
  const bisectRulerModified = Boolean(overlayRepo && targetRel && allowEvalEdits && (isRulerPath(targetRel) || matchesExplicitRuler(targetRel, normalizeScopePaths(overlayRepo, rulerPaths))));
  const bisectRulerIntegrity = bisectRulerModified ? 'modified_by_candidate' : 'heuristic_no_registered_edits';

  try {
  const baseSuite = runProbeSuite({ content: origContent, overlayRepo, targetRel, overlayExclude }, parsedCmds, k, { passThreshold, timeoutMs, armLabel: 'orig' });
  if (!baseSuite.all_passed) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'baseline_invalid', written: false, k, baseline_suite: baseSuite.details } };
  }
  const suiteAccepted = (suiteDetails) => suiteDetails.every((candDet, i) => {
    const ev = evaluateProbePair(baseSuite.details[i], candDet, { strictPareto, paretoTolerancePct, allowPassRegression, rulerIntegrity: bisectRulerIntegrity });
    return ev.equivalent || (allowEvalEdits && ev.verdict === 'passed_with_modified_ruler');
  });

  const candSuite = runProbeSuite({ content: candContent, overlayRepo, targetRel, overlayExclude }, parsedCmds, k, { passThreshold, timeoutMs, armLabel: 'cand' });
  if (suiteAccepted(candSuite.details)) {
    if (outPath) writeFileAtomic(outPath, candContent);
    const cb = byteLen(candContent);
    return {
      exitCode: 0,
      output: {
        schema_version: SCHEMA_VERSION,
        mode: 'bisect',
        status: bisectRulerModified ? 'passed_with_modified_ruler' : 'all_cuts_passed',
        strict_pareto: strictPareto,
        applied_target_paths: [targetRel || 'SKILL.md'],
        verified_receipt: { timestamp: new Date().toISOString(), k, pass_threshold: passThreshold, cmds, ruler_hashes: overlayRepo ? hashRulerPaths(overlayRepo, rulerPaths, { fileOverrides: bisectRulerModified ? new Map([[targetRel, candContent]]) : null, touchedPaths: [targetRel] }) : {}, files: [{ path: targetRel || 'SKILL.md', sha256: sha256(candContent), bytes: cb }], deleted: [] },
        written: Boolean(outPath),
        k,
        orig_bytes: origBytes,
        final_bytes: cb,
        compression_ratio_pct: origBytes ? Number((((origBytes - cb) * 100) / origBytes).toFixed(2)) : 0,
        final_verified: true,
        final_suite: candSuite.details,
      },
    };
  }

  const fastTest = (text) => {
    const s = runProbeSuite({ content: text, overlayRepo, targetRel, overlayExclude }, parsedCmds, 1, { passThreshold: 1, shortCircuit: true, timeoutMs });
    return s.all_passed && suiteAccepted(s.details);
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
        for (const su of subRes.reverted) {
          if (su.startsWith('+NEW:')) continue;
          const origSub = origSubs.find((s) => s.uid === su);
          const candSub = subCandByUid.get(su);
          if (maxDrillLevel >= 3 && origSub && origSub.bytes > drillThreshold) {
            const testSub = (b) => { const sov = new Map(subOverrides); sov.set(su, b); return testSec(assembleSections(origSubs, subCandByUid, subExtras, subRes.kept, sov, subAnchors)); };
            const pRes = bisectParagraphLevel(origSub.body, candSub ? candSub.body : '', testSub);
            subOverrides.set(su, pRes.text);
            drillTrace.push({ level: 'L1->L2->L3', section: origSec.heading, subsection: origSub.heading, orig_bytes: origSub.bytes, repaired_bytes: byteLen(pRes.text), reverted_blocks: pRes.reverted });
            pRes.reverted.forEach((rb) => revertedLabels.push(`${origSec.heading} > ${origSub.heading} > "${rb.preview}"`));
          } else {
            subAnchors.add(su);
            drillTrace.push({ level: 'L1->L2', section: origSec.heading, subsection: origSub.heading, orig_bytes: origSub.bytes, repaired_bytes: origSub.bytes });
            revertedLabels.push(`${origSec.heading} > ${origSub.heading}`);
          }
        }
        const drilled = assembleSections(origSubs, subCandByUid, subExtras, subRes.kept, subOverrides, subAnchors);
        if (byteLen(drilled) < origSec.bytes && testSec(drilled)) { overrides.set(u, drilled); continue; }
      }
      if (maxDrillLevel >= 3) {
        const pRes = bisectParagraphLevel(origSec.body, candSecBody, testSec);
        if (byteLen(pRes.text) < origSec.bytes && testSec(pRes.text)) {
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
  const finalAccepted = finalSuite.all_passed && suiteAccepted(finalSuite.details);
  let written = false;
  if (finalAccepted && outPath) { writeFileAtomic(outPath, repaired); written = true; }
  const fb = byteLen(repaired);

  return {
    exitCode: finalAccepted ? 0 : 1,
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'bisect',
      status: finalAccepted ? (bisectRulerModified ? 'passed_with_modified_ruler' : 'bisected_and_repaired') : 'residual_failure',
      strict_pareto: strictPareto,
      applied_target_paths: [targetRel || 'SKILL.md'],
      verified_receipt: { timestamp: new Date().toISOString(), k, pass_threshold: passThreshold, cmds, ruler_hashes: overlayRepo ? hashRulerPaths(overlayRepo, rulerPaths, { fileOverrides: bisectRulerModified ? new Map([[targetRel, repaired]]) : null, touchedPaths: [targetRel] }) : {}, files: [{ path: targetRel || 'SKILL.md', sha256: sha256(repaired), bytes: fb }], deleted: [] },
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
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: String(err.message || err) } };
  }
}

function runAuditGen(opts) {
  const scan = runScan(opts);
  const retestQueue = scan.files
    .filter((f) => f.anchored_headings.length > 0 || f.bytes >= 8192)
    .map((f) => ({ path: f.path, bytes: f.bytes, runtime_tier: f.runtime_tier, anchored_headings: f.anchored_headings, reason: f.anchored_headings.length ? 'retest_legacy_anchors_on_new_model' : 'bloated_skill_reablation' }))
    .sort((a, b) => b.bytes - a.bytes).slice(0, 25);
  return {
    exitCode: 0,
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'audit-gen',
      note: 'Static retest queue only; run bench/evals against the target model before retiring any anchor or clause.',
      total_candidates: retestQueue.length,
      expired_exceptions: scan.exceptions.expired,
      eval_blind_spots: scan.eval_suite_inventory.filter((e) => e.blind_spot_risk === 'high'),
      retest_queue: retestQueue,
    },
  };
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const opts = {
    cmd: args[0] || '--help',
    repoRoot: process.cwd(),
    overlayRepo: '',
    targetRel: '',
    scopePaths: [],
    preset: 'spec-first',
    tier: 0,
    baselinePath: '',
    benchReceiptPath: '',
    allowModifiedRuler: false,
    rulerPaths: [],
    targetRatio: 70,
    ratchet: false,
    ratchetOn: 'hot',
    enforceTarget: false,
    strictPareto: false,
    paretoTolerancePct: DEFAULT_PARETO_TOLERANCE_PCT,
    allowEvalEdits: false,
    allowPassRegression: false,
    overlayExclude: [],
    origPath: '',
    candPath: '',
    candDir: '',
    cmds: [],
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
  for (let i = 1; i < args.length; i += 1) {
    const a = args[i];
    const needVal = (flag) => {
      if (i + 1 >= args.length || args[i + 1].startsWith('--')) {
        opts.errors.push(`missing value for ${flag}`);
        return null;
      }
      i += 1;
      return args[i];
    };
    if (a === '--json') opts.json = true;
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
    else if (a === '--allow-pass-regression') opts.allowPassRegression = true;
    else if (a === '--overlay-exclude') { const raw = needVal(a); if (raw !== null) opts.overlayExclude = raw.split(',').map((s) => normalizeRelPath(s)).filter(Boolean); }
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
  if (opts.passThreshold === null || opts.passThreshold > opts.k) opts.passThreshold = opts.k;
  return opts;
}

function main() {
  const opts = parseArgs(process.argv);
  if (['--help', '-h'].includes(opts.cmd)) {
    console.log(JSON.stringify({ schema_version: SCHEMA_VERSION, commands: ['scan', 'verify --tier 0', 'bench', 'bisect', 'audit-gen'] }, null, 2));
    process.exitCode = 0; return;
  }
  if (opts.errors.length > 0) { console.error(JSON.stringify({ status: 'rejected', errors: opts.errors }, null, 2)); process.exitCode = 2; return; }
  if (opts.cmd === 'scan') { const r = runScan(opts); console.log(JSON.stringify(opts.json ? r : { ...r, files: undefined }, null, 2)); process.exitCode = 0; return; }
  if (opts.cmd === 'verify' && opts.tier === 0) { const { exitCode, output } = runVerifyTier0(opts); console.log(JSON.stringify(output, null, 2)); process.exitCode = exitCode; return; }
  if (opts.cmd === 'bench') { const { exitCode, output } = runBench(opts); console.log(JSON.stringify(output, null, 2)); process.exitCode = exitCode; return; }
  if (opts.cmd === 'bisect') { const { exitCode, output } = runBisect(opts); console.log(JSON.stringify(output, null, 2)); process.exitCode = exitCode; return; }
  if (opts.cmd === 'audit-gen') { const { exitCode, output } = runAuditGen(opts); console.log(JSON.stringify(output, null, 2)); process.exitCode = exitCode; return; }
  console.error(JSON.stringify({ status: 'rejected', errors: [`unsupported command: ${opts.cmd}`] }, null, 2));
  process.exitCode = 2;
}

if (require.main === module) main();
module.exports = {
  runScan,
  runVerifyTier0,
  runBench,
  runBisect,
  runAuditGen,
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
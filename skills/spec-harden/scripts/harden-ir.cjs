#!/usr/bin/env node
/**
 * harden-ir.cjs (v6.0) — 3D Skill Radar, Hardened Verify, Multi-File Bench & Order-Preserving Section Bisect
 *
 * Zero external dependencies (Node.js >= 20 CommonJS).
 *
 * Usage:
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" scan [--repo <dir>] [--scope <p1,p2>] [--preset spec-first|generic] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" verify --tier 0 [--repo <dir>] [--baseline <scan.json>] [--bench-receipt <bench.json>] [--scope <p1,p2>] [--target <70>] [--enforce-target] [--ratchet] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" bench (--orig <f> --cand <f> [--repo <dir> --target-rel <rel>] | --repo <dir> --cand-dir <dir>) --cmd "[label=]<cmd>" [--cmd ...] [--ruler-paths <p1,p2>] [--allow-eval-edits] [--k <3>] [--strict-pareto] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" bisect --orig <f> --cand <f> --cmd "[label=]<cmd>" [--cmd ...] [--repo <dir> --target-rel <rel>] [--k <3>] [--strict-pareto] [--drill-threshold <1024>] [--max-drill-level <1|2|3>] [--out <f>] [--json]
 *   node "$SKILL_DIR/scripts/harden-ir.cjs" audit-gen [--repo <dir>] [--scope <p1,p2>] [--json]
 */

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const SCHEMA_VERSION = 'harden-ir.v6.0';
const RULER_PATH_RE = /(?:^|\/)(?:evals|tests?|__tests__|spec)(?:\/|$)|(?:^|\/)(?:check-[^/]+|check)\.(?:sh|js|cjs|mjs|py)$/i;
const COPY_EXCLUDE_DIRS = new Set(['.git', 'node_modules', 'dist', 'build', '.next', 'coverage', '.cache', 'out']);
const DEFAULT_DRILL_THRESHOLD = 1024;
const OVER_PRUNE_TURNS_PCT = 20;
const ANCHOR_MARKER = '<!-- HIGH_LEVERAGE_ANCHOR -->';
const ANCHOR_LINE_RE = /^\s*<!--\s*HIGH_LEVERAGE_ANCHOR\s*-->\s*$/;
const FRONTMATTER_RE = /^(---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$))/;
const EXCEPTION_RE = /harden-exception\s*:\s*([^\n]+)/gi;
const METRICS_RE_G = /HARDEN_METRICS:\s*(\{[^\n]+\})/g;
const MIRROR_DIRS = new Set(['.claude', '.codex', '.cursor', '.agents', '.kiro', '.qoder', '.zcode', '.pi', '.git', 'node_modules']);
const CODE_STOPWORDS = new Set([
  'return', 'import', 'export', 'default', 'function', 'string', 'number', 'boolean',
  'object', 'length', 'format', 'output', 'result', 'results', 'status', 'errors',
  'options', 'config', 'values', 'source', 'target', 'filter', 'module', 'script',
  'stdout', 'stderr', 'system', 'python', 'exists', 'isfile', 'append', 'extend',
]);

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const toPosix = (p) => p.split(path.sep).join('/');
const byteLen = (s) => Buffer.byteLength(s || '', 'utf8');
const todayIso = () => new Date().toISOString().slice(0, 10);

function readJsonSafe(filePath, label = 'json') {
  try {
    return { ok: true, data: JSON.parse(fs.readFileSync(filePath, 'utf8')) };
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

/**
 * Prevents symlink-escape writes/deletes inside tmpDir by checking existing path segments with lstatSync.
 */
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
        const lst = fs.lstatSync(cur);
        if (lst.isSymbolicLink()) throw new Error(`symlink_escape_blocked: dangling symlink "${rel}"`);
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
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, abs);
}

/**
 * CommonMark fenced code block state tracker: supports both backtick (```) and tilde (~~~) fences (length >= 3).
 */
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
    if (!fs.existsSync(target)) continue;
    const st = fs.statSync(target);
    if (st.isFile() && (target.endsWith('.md') || target.endsWith('.mdc'))) files.add(target);
    else if (st.isDirectory()) walkFiles(target, { excludeEvals: true, exts: ['.md', '.mdc'] }).forEach((f) => files.add(f));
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
    return { index: idx, level, heading, bytes: byteLen(body), lines: body.split(/\r?\n/).length, has_anchor: hasRealAnchor(body), body };
  });
}

function extractMarkdownRefs(content, filePath, repoRoot) {
  const refs = new Set();
  const broken = [];
  const dir = path.dirname(filePath);
  for (const m of content.matchAll(/\[[^\]]*\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
    const raw = m[1];
    if (/^(https?:|mailto:|data:|#)/i.test(raw)) continue;
    const resolved = path.resolve(dir, raw);
    const rel = toPosix(path.relative(repoRoot, resolved));
    refs.add(rel);
    if (!fs.existsSync(resolved)) broken.push({ from: toPosix(path.relative(repoRoot, filePath)), target: raw, resolved: rel });
  }
  for (const m of content.matchAll(/`((?:references|assets|scripts|skills|docs)\/[A-Za-z0-9._/-]+\.md)`/g)) {
    const raw = m[1];
    const hit = fs.existsSync(path.resolve(dir, raw)) ? path.resolve(dir, raw) : (fs.existsSync(path.resolve(repoRoot, raw)) ? path.resolve(repoRoot, raw) : null);
    if (hit) refs.add(toPosix(path.relative(repoRoot, hit)));
  }
  return { refs: [...refs], broken };
}

function scanInlineExceptions(content, relPath) {
  const today = todayIso();
  const expired = [];
  const malformed = [];
  for (const m of content.matchAll(EXCEPTION_RE)) {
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
  for (const m of txt.matchAll(/["'`](--[a-z][a-z0-9-]{2,32})["'`]/g)) syms.add(m[1]);
  for (const m of txt.matchAll(/["']([a-z][a-z0-9]*(?:_[a-z0-9]+)+|[a-z][a-z0-9]*(?:-[a-z0-9]+)+)["']/g)) {
    if (m[1].length >= 6 && m[1].length <= 42 && !CODE_STOPWORDS.has(m[1])) syms.add(m[1]);
  }
  for (const m of txt.matchAll(/["'](P[0-3]|gated_auto|manual|advisory|fail_closed|read_only)["']/g)) syms.add(m[1]);
  return syms;
}

function loadRuleMaturity(repoRoot) {
  const p = path.join(repoRoot, '.spec-first', 'governance', 'rule-maturity.json');
  if (!fs.existsSync(p)) return { available: false, status: 'not_found', sink_priority: [] };
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    const records = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' && Array.isArray(raw.records) ? raw.records : null);
    if (!records) return { available: false, status: 'incompatible_schema', error: 'expected array or { records: [...] }', sink_priority: [] };
    return {
      available: true,
      status: 'ok',
      format: Array.isArray(raw) ? 'array' : 'store_object',
      total_rules: records.length,
      sink_priority: records
        .filter((r) => r && Array.isArray(r.shadow_hits) && r.shadow_hits.length >= 2)
        .map((r) => ({ rule_id: r.rule_id, stage: r.stage || 'shadow', shadow_hit_count: r.shadow_hits.length }))
        .sort((a, b) => b.shadow_hit_count - a.shadow_hit_count),
    };
  } catch (err) {
    return { available: false, status: 'corrupt', error: String(err.message || err), sink_priority: [] };
  }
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
    const yamlCases = [];
    const missingYamlCases = [];
    const validYamlCases = [];
    if (fs.existsSync(yml)) {
      const txt = fs.readFileSync(yml, 'utf8');
      const em = txt.match(/engine:\s*\r?\n\s*name:\s*([A-Za-z0-9._-]+)/);
      if (em) engine = em[1];
      for (const cm of txt.matchAll(/-\s+(evals\/[^\s]+\.ya?ml)/g)) {
        const relCase = cm[1];
        const absCase = path.join(repoRoot, 'skills', skill, relCase);
        if (fs.existsSync(absCase) && fs.statSync(absCase).isFile() && fs.readFileSync(absCase, 'utf8').trim().length >= 30) {
          validYamlCases.push(relCase);
        } else {
          missingYamlCases.push(relCase);
        }
      }
    }
    const all = walkFiles(evalsDir, { excludeEvals: false });
    const hasEvalYaml = fs.existsSync(yml);
    const checkScriptCount = all.filter((f) => path.basename(f).startsWith('check-') && f.endsWith('.sh')).length;
    const nonEmptyCaseFiles = all.filter((f) => f.includes(`${path.sep}cases${path.sep}`) && /\.ya?ml$/.test(f) && fs.readFileSync(f, 'utf8').trim().length >= 30);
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

function classifyRuntimeTier(rel, linkedFromEntry) {
  const bn = path.basename(rel).toLowerCase();
  if (bn === 'skill.md' || rel === 'CLAUDE.md' || rel === 'AGENTS.md') return 'tier1_entry';
  if (linkedFromEntry) return 'tier2_hot_ref';
  if (/\/(personas|agents|overlays)\//.test(rel)) return 'tier3_conditional_branch';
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

  for (const full of mdFiles) {
    const rel = toPosix(path.relative(repoRoot, full));
    const content = fs.readFileSync(full, 'utf8');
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
    const { refs, broken } = extractMarkdownRefs(content, full, repoRoot);
    for (const r of refs) {
      if (!incomingRefs.has(r)) incomingRefs.set(r, []);
      incomingRefs.get(r).push(rel);
      if (isEntry) entryLinkedSet.add(r);
    }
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
      has_frontmatter_desc: Boolean(fm && /^\s*description\s*:/m.test(fm[1])),
      anchored_headings: anchoredHeadings,
    });
  }

  // Repo-wide incoming refs + SKILL.md outgoing links (fixes BOTH P2-1 cross-skill orphans AND single-file active_hot_bytes!)
  const repoIncomingRefs = new Map(incomingRefs);
  const repoEntryLinked = new Set(entryLinkedSet);
  const slugs = new Set();
  const dirPrefixes = new Set();
  const allRepoMd = normalizedScope.length > 0 ? collectCanonicalMarkdown(repoRoot, [], preset) : mdFiles;
  for (const full of allRepoMd) {
    const rel = toPosix(path.relative(repoRoot, full));
    const txt = mdContents.has(rel) ? mdContents.get(rel) : fs.readFileSync(full, 'utf8');
    if (normalizedScope.length > 0 && !mdContents.has(rel)) {
      const isEntry = path.basename(rel) === 'SKILL.md' || !rel.startsWith('skills/');
      const { refs } = extractMarkdownRefs(txt, full, repoRoot);
      for (const r of refs) {
        if (!repoIncomingRefs.has(r)) repoIncomingRefs.set(r, []);
        repoIncomingRefs.get(r).push(rel);
        if (isEntry) repoEntryLinked.add(r);
      }
    }
    if (rel.endsWith('SKILL.md') || /(catalog|dispatch|route|registry|persona|agent|index|selector)/i.test(path.basename(rel))) {
      for (const h of txt.matchAll(/`([a-z0-9][a-z0-9-]{3,60})`/g)) slugs.add(h[1]);
      const sm = rel.match(/^(skills\/[^/]+)\//);
      if (sm) for (const d of txt.matchAll(/(references\/(?:personas|agents)\/|assets\/overlays\/)/g)) dirPrefixes.add(`${sm[1]}/${d[1]}`);
    }
  }

  const codeMdRefs = new Set();
  const codeExpired = [];
  const codeMalformed = [];
  for (const cf of [
    ...walkFiles(path.join(repoRoot, 'src'), { exts: ['.js', '.cjs', '.mjs', '.ts', '.json'] }),
    ...walkFiles(path.join(repoRoot, 'scripts'), { exts: ['.js', '.cjs', '.mjs', '.py', '.sh'] }),
    ...walkFiles(path.join(repoRoot, 'skills'), { exts: ['.js', '.cjs', '.py', '.sh'] }),
  ]) {
    const txt = fs.readFileSync(cf, 'utf8');
    for (const m of txt.matchAll(/([a-zA-Z0-9._-]+\.md)\b/g)) codeMdRefs.add(m[1]);
    const exc = scanInlineExceptions(txt, toPosix(path.relative(repoRoot, cf)));
    codeExpired.push(...exc.expired);
    codeMalformed.push(...exc.malformed);
  }

  const skillsInScope = Object.keys(perSkill);
  const skillScriptsMap = new Map();
  for (const sk of skillsInScope) {
    if (sk === '<root>') continue;
    const sdir = path.join(repoRoot, 'skills', sk, 'scripts');
    if (!fs.existsSync(sdir)) continue;
    const sc = walkFiles(sdir, { exts: ['.py', '.js', '.cjs', '.mjs', '.sh'] }).map((f) => ({
      name: path.basename(f),
      symbols: extractScriptSymbols(fs.readFileSync(f, 'utf8')),
    }));
    if (sc.length > 0) skillScriptsMap.set(sk, sc);
  }

  const trueOrphans = [];
  const externalProtected = [];
  const codeShadow = [];
  const runtimeTopology = {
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
    runtime_topology: { heuristic_basis: 'static_link_graph_estimate', ...runtimeTopology },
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
    files: fileEntries,
  };
}

function runVerifyTier0({ repoRoot, baselinePath, benchReceiptPath = '', scopePaths, targetRatio, ratchet, enforceTarget = false, preset }) {
  const errors = [];
  const warnings = [];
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
  let compressionRatioPct = null;
  let meetsTarget = null;
  const disappearedFiles = [];

  if (base) {
    const baseBytes = (base.summary && base.summary.total_bytes) || 0;
    const baseDup = (base.summary && base.summary.duplicate_wasted_bytes) || 0;
    byteDelta = current.summary.total_bytes - baseBytes;
    if (baseBytes > 0 && current.summary.total_files > 0) {
      compressionRatioPct = Number((((baseBytes - current.summary.total_bytes) * 100) / baseBytes).toFixed(2));
      meetsTarget = compressionRatioPct >= targetRatio;
    }
    if (ratchet) {
      if (current.summary.total_bytes > baseBytes) errors.push(`ratchet_bloat: +${byteDelta} B`);
      if (current.summary.duplicate_wasted_bytes > baseDup) errors.push(`ratchet_duplicates: +${current.summary.duplicate_wasted_bytes - baseDup} B`);
    }
    const curByPath = new Map((current.files || []).map((f) => [f.path, f]));
    for (const bf of base.files || []) {
      const cf = curByPath.get(bf.path);
      if (!cf) {
        disappearedFiles.push(bf.path);
        if ((bf.anchored_headings || []).length > 0) errors.push(`anchor_deleted: ${bf.path}`);
        if (bf.has_frontmatter_desc && path.basename(bf.path) === 'SKILL.md') errors.push(`skill_entry_deleted: ${bf.path}`);
        continue;
      }
      if (bf.has_frontmatter_desc && !cf.has_frontmatter_desc) errors.push(`frontmatter_description_lost: ${bf.path}`);
      const lost = (bf.anchored_headings || []).filter((h) => !(cf.anchored_headings || []).includes(h));
      if (lost.length > 0) errors.push(`anchor_lost: ${bf.path} lost [${lost.join(', ')}]`);
    }
    if (disappearedFiles.length > 0) warnings.push(`disappeared_baseline_files (${disappearedFiles.length}): ${disappearedFiles.slice(0, 6).join(', ')}`);
    if (enforceTarget && meetsTarget === false) errors.push(`target_not_met: ${compressionRatioPct}% < ${targetRatio}%`);
  }

  let receiptVerified = null;
  if (benchReceiptPath) {
    const absRec = path.resolve(benchReceiptPath);
    if (!fs.existsSync(absRec)) {
      errors.push(`bench_receipt_not_found: ${benchReceiptPath}`);
      receiptVerified = false;
    } else {
      const parsedRec = readJsonSafe(absRec, 'bench_receipt');
      if (!parsedRec.ok) { errors.push(parsedRec.error); receiptVerified = false; } else {
      const recDoc = parsedRec.data;
      const receipt = recDoc.verified_receipt;
      if (!receipt || !Array.isArray(receipt.files)) {
        errors.push('bench_receipt_invalid: missing verified_receipt.files');
        receiptVerified = false;
      } else {
        let allMatch = true;
        if (recDoc.mode === 'bench' && recDoc.verdict !== 'verified_equivalent') {
          errors.push(`bench_receipt_not_equivalent: receipt verdict is ${recDoc.verdict}`);
          allMatch = false;
        }
        for (const item of receipt.files) {
          const full = safeResolveInside(repoRoot, item.path);
          if (!fs.existsSync(full)) {
            errors.push(`receipt_file_missing: ${item.path}`);
            allMatch = false;
          } else {
            const actualHash = sha256(fs.readFileSync(full, 'utf8'));
            if (actualHash !== item.sha256) {
              errors.push(`receipt_hash_mismatch: ${item.path} (expected ${item.sha256.slice(0, 12)}, got ${actualHash.slice(0, 12)})`);
              allMatch = false;
            }
          }
        }
        for (const delRel of receipt.deleted || []) {
          const full = safeResolveInside(repoRoot, delRel);
          if (fs.existsSync(full)) {
            errors.push(`receipt_deleted_file_still_present: ${delRel}`);
            allMatch = false;
          }
        }
        receiptVerified = allMatch;
      }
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
      scope: current.scope,
      elapsed_ms: current.elapsed_ms,
      total_files: current.summary.total_files,
      total_bytes: current.summary.total_bytes,
      total_est_tokens: current.summary.total_est_tokens,
      active_hot_bytes: current.summary.active_hot_bytes,
      active_hot_est_tokens: current.summary.active_hot_est_tokens,
      byte_delta: byteDelta,
      compression_ratio_pct: compressionRatioPct,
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

function prepareSanitizedWorkspace({ content = null, overlayRepo = '', targetRel = '', fileOverrides = null, deletedRels = null } = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-run-'));
  let targetPath = path.join(tmpDir, 'SKILL.md');
  try {
    if (overlayRepo) {
      const srcRepo = path.resolve(overlayRepo);
      const realSrcRepo = fs.realpathSync(srcRepo);
      fs.cpSync(srcRepo, tmpDir, {
        recursive: true,
        filter: (src) => {
          if (COPY_EXCLUDE_DIRS.has(path.basename(src))) return false;
          try {
            if (fs.lstatSync(src).isSymbolicLink()) {
              const targetReal = fs.realpathSync(src);
              if (targetReal !== realSrcRepo && !targetReal.startsWith(`${realSrcRepo}${path.sep}`)) return false;
            }
          } catch { return false; }
          return true;
        },
      });
      const srcNm = path.join(srcRepo, 'node_modules');
      if (fs.existsSync(srcNm)) { try { fs.symlinkSync(srcNm, path.join(tmpDir, 'node_modules'), 'dir'); } catch { /* ignore */ } }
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
        if (fs.existsSync(dest)) fs.rmSync(dest, { force: true });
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

function runProbe(spec, cmd, k) {
  const runs = [];
  for (let i = 0; i < k; i += 1) {
    const { tmpDir, targetPath } = prepareSanitizedWorkspace(spec);
    try {
      const t0 = Date.now();
      const metricsFile = path.join(os.tmpdir(), `harden-metrics-${process.pid}-${Date.now()}-${i}.json`);
      const proc = spawnSync(cmd, { shell: true, cwd: tmpDir, env: { ...process.env, HARDEN_TARGET_FILE: targetPath, HARDEN_WORKSPACE: tmpDir, HARDEN_METRICS_FILE: metricsFile }, encoding: 'utf8', timeout: 180000 });
      let metrics = null;
      if (fs.existsSync(metricsFile)) {
        try { metrics = JSON.parse(fs.readFileSync(metricsFile, 'utf8')); } catch { /* ignore */ }
        fs.rmSync(metricsFile, { force: true });
      }
      if (!metrics) {
        const matches = [...(proc.stdout || '').matchAll(METRICS_RE_G)];
        if (matches.length > 0) { try { metrics = JSON.parse(matches[matches.length - 1][1]); } catch { /* ignore */ } }
      }
      runs.push({ run: i + 1, passed: proc.status === 0, exit_code: proc.status, elapsed_ms: Date.now() - t0, metrics, stderr_tail: (proc.stderr || '').trim().slice(-240) });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
  const passCount = runs.filter((r) => r.passed).length;
  return {
    k,
    pass_count: passCount,
    pass_k: passCount === k,
    avg_elapsed_ms: avgOf(runs.map((r) => r.elapsed_ms)),
    avg_input_tokens: avgOf(runs.map((r) => r.metrics && r.metrics.input_tokens)),
    avg_turns: avgOf(runs.map((r) => r.metrics && r.metrics.turns)),
    avg_uplift_score: avgOf(runs.map((r) => r.metrics && r.metrics.uplift_score)),
    runs,
  };
}

function parseLabeledCmd(raw, idx) {
  const m = raw.match(/^([A-Za-z0-9._-]+)=(.+)$/);
  return m && !m[1].includes(' ') && !m[1].startsWith('-') ? { label: m[1], cmd: m[2].trim() } : { label: `probe-${idx + 1}`, cmd: raw };
}

function runProbeSuite(spec, parsedCmds, k, { shortCircuit = false } = {}) {
  const details = [];
  let allPassed = true;
  for (const { label, cmd } of parsedCmds) {
    const res = runProbe(spec, cmd, k);
    details.push({ label, ...res });
    if (!res.pass_k) { allPassed = false; if (shortCircuit) break; }
  }
  return { all_passed: allPassed, details };
}

function isRulerPath(rel) {
  return RULER_PATH_RE.test(toPosix(rel));
}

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
    const arr = parsedDel.data;
    if (Array.isArray(arr)) arr.forEach((r) => { const rel = toPosix(String(r)); safeResolveInside(absRepo, rel); deletedRels.add(rel); });
  }
  for (const full of walkFiles(absCand, { excludeEvals: false })) {
    const rel = toPosix(path.relative(absCand, full));
    if (rel === '.harden-deleted.json') continue;
    safeResolveInside(absRepo, rel);
    fileOverrides.set(rel, fs.readFileSync(full, 'utf8'));
  }
  const touched = [...new Set([...fileOverrides.keys(), ...deletedRels])].sort();
  if (touched.length === 0) {
    throw new Error(`empty_candidate_patch: "${candDir}" contains 0 modified or deleted candidate files`);
  }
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
    throw new Error(`ruler_tampering_blocked: candidate patch modifies protected ruler/eval files [${rulerTouched.join(', ')}]; keep the ruler independent or pass --allow-eval-edits`);
  }
  const rulerIntegrity = rulerTouched.length > 0
    ? 'tampered_allowed'
    : (normRulers.length > 0 ? 'explicit_paths_locked' : 'heuristic_no_registered_edits');
  return { fileOverrides, deletedRels, touched, rulerTouched, independentRuler: rulerTouched.length === 0, rulerIntegrity, origBytes, candBytes };
}

function evaluateProbePair(armA, armB, { strictPareto = false, independentRuler = true } = {}) {
  const turnsDelta = deltaPct(armA.avg_turns, armB.avg_turns);
  const tokensDelta = deltaPct(armA.avg_input_tokens, armB.avg_input_tokens);
  const turnsOverPruned = turnsDelta !== null && turnsDelta > OVER_PRUNE_TURNS_PCT;
  const tokensRegressed = tokensDelta !== null && tokensDelta > 0;
  const metricsDroppedOnCand = (armA.avg_input_tokens !== null && armB.avg_input_tokens === null) || (armA.avg_turns !== null && armB.avg_turns === null);
  let contextEfficiency = 'unmeasured';
  if (tokensDelta !== null || turnsDelta !== null) {
    if (turnsOverPruned || tokensRegressed) contextEfficiency = 'regressed';
    else if ((tokensDelta !== null && tokensDelta < 0) || (turnsDelta !== null && turnsDelta < 0)) contextEfficiency = 'improved';
    else contextEfficiency = 'unchanged';
  }

  let verdict = 'verified_equivalent';
  if (!armA.pass_k) verdict = 'baseline_invalid';
  else if (!armB.pass_k) verdict = 'regressed';
  else if (!independentRuler) verdict = 'unverified_shared_ruler';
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

function runBench({ origPath, candPath, candDir, cmds, k, overlayRepo, targetRel, rulerPaths = [], strictPareto = false, allowEvalEdits = false }) {
  if (!cmds || cmds.length === 0) return { exitCode: 2, output: { status: 'rejected', error: 'at least one --cmd is required' } };
  const isPatchSet = Boolean(candDir);
  if (isPatchSet && !overlayRepo) return { exitCode: 2, output: { status: 'rejected', error: '--cand-dir requires --repo <dir>' } };
  if (!isPatchSet && (!origPath || !candPath)) return { exitCode: 2, output: { status: 'rejected', error: 'provide (--orig & --cand) or (--repo & --cand-dir)' } };

  if (!isPatchSet && overlayRepo && !targetRel) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bench', status: 'rejected', error: '--repo with --orig/--cand requires --target-rel <rel> to guarantee candidate overrides the repo target' } };
  }

  let origBytes = 0; let candBytes = 0; let specA; let specB; let workspaceMode; let appliedTargetPaths = []; let independentRuler = true; let rulerIntegrity = rulerPaths.length > 0 ? 'explicit_paths_locked' : 'heuristic_no_registered_edits'; let verifiedReceipt = { files: [], deleted: [] };
  try {
    if (isPatchSet) {
      const ps = loadCandDir(overlayRepo, candDir, { allowEvalEdits, rulerPaths });
      ({ origBytes, candBytes, independentRuler, rulerIntegrity } = ps);
      appliedTargetPaths = ps.touched;
      verifiedReceipt = { files: [...ps.fileOverrides.entries()].map(([p, body]) => ({ path: p, sha256: sha256(body), bytes: byteLen(body) })), deleted: [...ps.deletedRels].sort() };
      specA = { overlayRepo };
      specB = { overlayRepo, fileOverrides: ps.fileOverrides, deletedRels: ps.deletedRels };
      workspaceMode = 'multi-file-patchset-no-git';
    } else {
      if (overlayRepo && targetRel) safeResolveInside(overlayRepo, targetRel);
      const origC = fs.readFileSync(path.resolve(origPath), 'utf8');
      const candC = fs.readFileSync(path.resolve(candPath), 'utf8');
      origBytes = byteLen(origC); candBytes = byteLen(candC);
      specA = { content: origC, overlayRepo, targetRel };
      specB = { content: candC, overlayRepo, targetRel };
      workspaceMode = overlayRepo && targetRel ? 'repo-overlay-no-git' : 'single-file';
      appliedTargetPaths = [targetRel || 'SKILL.md'];
      verifiedReceipt = { files: [{ path: targetRel || 'SKILL.md', sha256: sha256(candC), bytes: candBytes }], deleted: [] };
    }
  } catch (err) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bench', status: 'rejected', error: String(err.message || err) } };
  }

  const matrix = cmds.map((raw, idx) => {
    const { label, cmd } = parseLabeledCmd(raw, idx);
    const armA = runProbe(specA, cmd, k);
    const armB = runProbe(specB, cmd, k);
    const ev = evaluateProbePair(armA, armB, { strictPareto, independentRuler });
    return { label, ...ev, arm_a_baseline: armA, arm_b_candidate: armB };
  });

  const hasInvalid = matrix.some((m) => m.verdict === 'baseline_invalid');
  const hasReg = matrix.some((m) => m.verdict === 'regressed');
  const hasSharedRuler = matrix.some((m) => m.verdict === 'unverified_shared_ruler');
  const hasMetricsMissing = matrix.some((m) => m.verdict === 'metrics_missing_on_candidate');
  const hasOverPrunedFail = matrix.some((m) => m.verdict === 'over_pruned');
  const hasEffReg = matrix.some((m) => m.verdict === 'efficiency_regressed');
  const topVerdict = hasInvalid ? 'baseline_invalid' : (hasReg ? 'regressed' : (hasSharedRuler ? 'unverified_shared_ruler' : (hasMetricsMissing ? 'metrics_missing_on_candidate' : (hasOverPrunedFail ? 'over_pruned' : (hasEffReg ? 'efficiency_regressed' : 'verified_equivalent')))));
  const effStates = matrix.map((m) => m.context_efficiency);
  const measuredProbes = effStates.filter((s) => s !== 'unmeasured').length;
  const totalProbes = matrix.length;
  let topEff = 'unmeasured';
  if (effStates.includes('regressed')) topEff = 'regressed';
  else if (measuredProbes === 0) topEff = 'unmeasured';
  else if (measuredProbes < totalProbes) topEff = effStates.includes('improved') ? 'partially_improved' : 'partially_measured';
  else topEff = effStates.includes('improved') ? 'improved' : 'unchanged';

  return {
    exitCode: hasInvalid ? 2 : (topVerdict === 'verified_equivalent' ? 0 : 1),
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'bench',
      verdict: topVerdict,
      functional_passed: matrix.every((m) => m.functional_passed),
      context_efficiency: topEff,
      efficiency_coverage: { measured_probes: measuredProbes, total_probes: totalProbes },
      ruler_integrity: rulerIntegrity,
      verified_receipt: verifiedReceipt,
      strict_pareto: strictPareto,
      workspace_mode: workspaceMode,
      applied_target_paths: appliedTargetPaths,
      equivalent: topVerdict === 'verified_equivalent',
      over_pruned_warning: matrix.some((m) => m.pareto.over_pruned_warning),
      tokens_regressed_warning: matrix.some((m) => m.pareto.tokens_regressed_warning),
      k,
      orig_bytes: origBytes,
      cand_bytes: candBytes,
      compression_ratio_pct: origBytes > 0 ? Number((((origBytes - candBytes) * 100) / origBytes).toFixed(2)) : 0,
      matrix,
    },
  };
}

function assembleSections(origSecs, candByH, extras, kept, overrides, anchors) {
  const parts = [];
  for (const s of origSecs) {
    if (overrides && overrides.has(s.heading)) parts.push(overrides.get(s.heading));
    else if (kept.has(s.heading)) { if (candByH.has(s.heading)) parts.push(candByH.get(s.heading).body); }
    else parts.push(anchors.has(s.heading) ? stampAnchor(s.body) : s.body);
  }
  for (const ex of extras) if (kept.has(`+NEW:${ex.heading}`)) parts.push(ex.body);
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

/**
 * Order-preserving paragraph restoration: inserts restored original block(s) right after
 * their nearest preceding surviving neighbor (or after frontmatter/heading) instead of dumping at EOF.
 */
function insertBlocksInOrder(origBlocks, candBlock, restoreIdxs, withAnchors) {
  let out = candBlock || '';
  const sorted = [...restoreIdxs].sort((a, b) => a - b);
  for (const idx of sorted) {
    const raw = origBlocks[idx].body;
    const chunk = withAnchors ? stampAnchor(raw) : raw;
    let insertAt = -1;
    // Find nearest preceding original block that exists in current output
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
      // Place after YAML frontmatter or leading heading if present
      const fm = out.match(FRONTMATTER_RE);
      const h = !fm ? out.match(/^(#{1,6}\s[^\n]*\r?\n)/) : null;
      const anchorEnd = fm ? fm[1].length : (h ? h[1].length : 0);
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

function bisectParagraphLevel(origBlock, candBlock, testWithBlock) {
  const origBlocks = splitParagraphBlocks(origBlock);
  if (origBlocks.length <= 1) return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };
  const missing = origBlocks.filter((b) => b.body.trim().length > 0 && !candBlock.includes(b.body.trim())).map((b) => b.index);
  if (missing.length <= 1) return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };

  const { reverted: mustRestore } = binaryResolve(missing, (subset, alreadyDropped) => {
    const dropSet = new Set([...alreadyDropped, ...subset]);
    const keepRestore = missing.filter((idx) => !dropSet.has(idx));
    return testWithBlock(insertBlocksInOrder(origBlocks, candBlock, keepRestore, false));
  });

  if (mustRestore.size === 0 || mustRestore.size === missing.length) {
    return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };
  }
  const merged = insertBlocksInOrder(origBlocks, candBlock, [...mustRestore], true);
  if (testWithBlock(merged)) {
    return { text: merged, reverted: [...mustRestore].sort((a, b) => a - b).map((i) => ({ preview: origBlocks[i].preview, bytes: origBlocks[i].bytes })) };
  }
  return { text: stampAnchor(origBlock), reverted: [{ preview: origBlock.trim().slice(0, 64), bytes: byteLen(origBlock) }] };
}

/**
 * Hierarchical L1 (##) -> L2 (###) -> L3 (order-preserving paragraph block) bisect.
 * Preserves fine granularity on monolithic blocks (e.g., 15 KB scope.md) without rolling back whole blocks.
 */
function runBisect({ origPath, candPath, cmds, k = 3, outPath, overlayRepo, targetRel, strictPareto = false, drillThreshold = DEFAULT_DRILL_THRESHOLD, maxDrillLevel = 3 }) {
  if (overlayRepo && !targetRel) return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: '--repo with --orig/--cand requires --target-rel <rel>' } };
  if (!origPath || !candPath || !cmds || cmds.length === 0) {
    return { exitCode: 2, output: { status: 'rejected', error: '--orig, --cand, and at least one --cmd are required' } };
  }
  try { if (overlayRepo && targetRel) safeResolveInside(overlayRepo, targetRel); }
  catch (err) { return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'rejected', error: String(err.message) } }; }

  const parsedCmds = cmds.map((raw, idx) => parseLabeledCmd(raw, idx));
  const origContent = fs.readFileSync(path.resolve(origPath), 'utf8');
  const candContent = fs.readFileSync(path.resolve(candPath), 'utf8');
  const origBytes = byteLen(origContent);

  const baseSuite = runProbeSuite({ content: origContent, overlayRepo, targetRel }, parsedCmds, k);
  if (!baseSuite.all_passed) {
    return { exitCode: 2, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'baseline_invalid', written: false, k, baseline_suite: baseSuite.details } };
  }
  const suiteAccepted = (suiteDetails) => suiteDetails.every((candDet, i) => evaluateProbePair(baseSuite.details[i], candDet, { strictPareto }).equivalent);

  const candSuite = runProbeSuite({ content: candContent, overlayRepo, targetRel }, parsedCmds, k);
  if (suiteAccepted(candSuite.details)) {
    if (outPath) writeFileAtomic(outPath, candContent);
    const cb = byteLen(candContent);
    return { exitCode: 0, output: { schema_version: SCHEMA_VERSION, mode: 'bisect', status: 'all_cuts_passed', strict_pareto: strictPareto, applied_target_paths: [targetRel || 'SKILL.md'], verified_receipt: { files: [{ path: targetRel || 'SKILL.md', sha256: sha256(candContent), bytes: cb }], deleted: [] }, written: Boolean(outPath), k, orig_bytes: origBytes, final_bytes: cb, compression_ratio_pct: origBytes ? Number((((origBytes - cb) * 100) / origBytes).toFixed(2)) : 0, final_verified: true, final_suite: candSuite.details } };
  }

  const fastTest = (text) => {
    const s = runProbeSuite({ content: text, overlayRepo, targetRel }, parsedCmds, 1, { shortCircuit: true });
    return s.all_passed && suiteAccepted(s.details);
  };
  const origSecs = splitByHeadingLevel(origContent, 2);
  const candSecs = splitByHeadingLevel(candContent, 2);
  const origSet = new Set(origSecs.map((s) => s.heading));
  const candByH = new Map(candSecs.map((s) => [s.heading, s]));
  const extras = candSecs.filter((s) => !origSet.has(s.heading));
  const changed = [
    ...origSecs.filter((s) => !candByH.has(s.heading) || candByH.get(s.heading).body !== s.body).map((s) => s.heading),
    ...extras.map((e) => `+NEW:${e.heading}`),
  ];

  const { kept, reverted } = binaryResolve(changed, (sub, cur) => fastTest(assembleSections(origSecs, candByH, extras, new Set([...cur, ...sub]), null, new Set())));

  // Hierarchical L2 (###) -> L3 (order-preserving paragraph) drill-down
  const overrides = new Map();
  const anchors = new Set();
  const revertedLabels = [];
  const drillTrace = [];
  for (const u of reverted) {
    if (u.startsWith('+NEW:')) continue;
    const origSec = origSecs.find((s) => s.heading === u);
    const candSec = candByH.get(u);
    const candSecBody = candSec ? candSec.body : '';
    const testSec = (secBody) => { const ov = new Map(overrides); ov.set(u, secBody); return fastTest(assembleSections(origSecs, candByH, extras, kept, ov, anchors)); };

    if (maxDrillLevel >= 2 && origSec.bytes > drillThreshold) {
      const origSubs = splitByHeadingLevel(origSec.body, 3);
      if (origSubs.length >= 2) {
        const candSubs = splitByHeadingLevel(candSecBody, 3);
        const subOrigSet = new Set(origSubs.map((s) => s.heading));
        const subCandByH = new Map(candSubs.map((s) => [s.heading, s]));
        const subExtras = candSubs.filter((s) => !subOrigSet.has(s.heading));
        const subChanged = [
          ...origSubs.filter((s) => !subCandByH.has(s.heading) || subCandByH.get(s.heading).body !== s.body).map((s) => s.heading),
          ...subExtras.map((e) => `+NEW:${e.heading}`),
        ];
        const subRes = binaryResolve(subChanged, (sub, cur) => testSec(assembleSections(origSubs, subCandByH, subExtras, new Set([...cur, ...sub]), null, new Set())));
        const subOverrides = new Map();
        const subAnchors = new Set();
        for (const su of subRes.reverted) {
          if (su.startsWith('+NEW:')) continue;
          const origSub = origSubs.find((s) => s.heading === su);
          const candSub = subCandByH.get(su);
          if (maxDrillLevel >= 3 && origSub && origSub.bytes > drillThreshold) {
            const testSub = (b) => { const sov = new Map(subOverrides); sov.set(su, b); return testSec(assembleSections(origSubs, subCandByH, subExtras, subRes.kept, sov, subAnchors)); };
            const pRes = bisectParagraphLevel(origSub.body, candSub ? candSub.body : '', testSub);
            subOverrides.set(su, pRes.text);
            drillTrace.push({ level: 'L1->L2->L3', section: u, subsection: su, orig_bytes: origSub.bytes, repaired_bytes: byteLen(pRes.text), reverted_blocks: pRes.reverted });
            pRes.reverted.forEach((rb) => revertedLabels.push(`${u} > ${su} > "${rb.preview}"`));
          } else {
            subAnchors.add(su);
            drillTrace.push({ level: 'L1->L2', section: u, subsection: su, orig_bytes: origSub.bytes, repaired_bytes: origSub.bytes });
            revertedLabels.push(`${u} > ${su}`);
          }
        }
        const drilled = assembleSections(origSubs, subCandByH, subExtras, subRes.kept, subOverrides, subAnchors);
        if (byteLen(drilled) < origSec.bytes && testSec(drilled)) {
          overrides.set(u, drilled);
          continue;
        }
      }
      if (maxDrillLevel >= 3) {
        const pRes = bisectParagraphLevel(origSec.body, candSecBody, testSec);
        if (byteLen(pRes.text) < origSec.bytes && testSec(pRes.text)) {
          overrides.set(u, pRes.text);
          drillTrace.push({ level: 'L1->L3', section: u, orig_bytes: origSec.bytes, repaired_bytes: byteLen(pRes.text), reverted_blocks: pRes.reverted });
          pRes.reverted.forEach((rb) => revertedLabels.push(`${u} > "${rb.preview}"`));
          continue;
        }
      }
    }
    anchors.add(u);
    revertedLabels.push(u);
  }

  const repaired = assembleSections(origSecs, candByH, extras, kept, overrides, anchors);
  const finalSuite = runProbeSuite({ content: repaired, overlayRepo, targetRel }, parsedCmds, k);
  const finalAccepted = finalSuite.all_passed && suiteAccepted(finalSuite.details);
  let written = false;
  if (finalAccepted && outPath) { writeFileAtomic(outPath, repaired); written = true; }
  const fb = byteLen(repaired);

  return {
    exitCode: finalAccepted ? 0 : 1,
    output: {
      schema_version: SCHEMA_VERSION,
      mode: 'bisect',
      status: finalAccepted ? 'bisected_and_repaired' : 'residual_failure',
      strict_pareto: strictPareto,
      applied_target_paths: [targetRel || 'SKILL.md'],
      verified_receipt: { files: [{ path: targetRel || 'SKILL.md', sha256: sha256(repaired), bytes: fb }], deleted: [] },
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
  const opts = { cmd: args[0] || '--help', repoRoot: process.cwd(), overlayRepo: '', targetRel: '', scopePaths: [], preset: 'spec-first', tier: 0, baselinePath: '', benchReceiptPath: '', rulerPaths: [], targetRatio: 70, ratchet: false, enforceTarget: false, strictPareto: false, allowEvalEdits: false, origPath: '', candPath: '', candDir: '', cmds: [], outPath: '', k: 3, drillThreshold: DEFAULT_DRILL_THRESHOLD, maxDrillLevel: 3, json: false, errors: [] };
  for (let i = 1; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--json') opts.json = true;
    else if (a === '--ratchet') opts.ratchet = true;
    else if (a === '--enforce-target') opts.enforceTarget = true;
    else if (a === '--strict-pareto') opts.strictPareto = true;
    else if (a === '--allow-eval-edits') opts.allowEvalEdits = true;
    else if (a === '--repo') { const v = path.resolve(args[++i] || ''); opts.repoRoot = v; opts.overlayRepo = v; }
    else if (a === '--target-rel') opts.targetRel = args[++i] || '';
    else if (a === '--scope') opts.scopePaths = (args[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--preset') opts.preset = args[++i] || 'spec-first';
    else if (a === '--tier') opts.tier = Number(args[++i]);
    else if (a === '--baseline') opts.baselinePath = args[++i] || '';
    else if (a === '--bench-receipt') opts.benchReceiptPath = args[++i] || '';
    else if (a === '--ruler-paths') opts.rulerPaths = (args[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--target') opts.targetRatio = Number(args[++i]);
    else if (a === '--orig') opts.origPath = args[++i] || '';
    else if (a === '--cand') opts.candPath = args[++i] || '';
    else if (a === '--cand-dir') opts.candDir = args[++i] || '';
    else if (a === '--cmd') opts.cmds.push(args[++i] || '');
    else if (a === '--out') opts.outPath = args[++i] || '';
    else if (a === '--k') opts.k = Math.max(1, Number(args[++i]) || 3);
    else if (a === '--drill-threshold') opts.drillThreshold = Math.max(128, Number(args[++i]) || DEFAULT_DRILL_THRESHOLD);
    else if (a === '--max-drill-level') opts.maxDrillLevel = Math.min(3, Math.max(1, Number(args[++i]) || 3));
    else opts.errors.push(`unknown argument: ${a}`);
  }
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
module.exports = { runScan, runVerifyTier0, runBench, runBisect, runAuditGen, splitByHeadingLevel, hasRealAnchor, stampAnchor, safeResolveInside, assertNoSymlinkEscape, estimateTokens, loadRuleMaturity };
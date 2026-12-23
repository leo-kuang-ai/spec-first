'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const INDEX_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'when', 'into', 'your', 'only',
  'use', 'used', 'using', 'skill', 'skills', 'workflow', 'workflows', 'agent', 'agents',
  'task', 'tasks', 'file', 'files', 'code', 'project', 'repo', 'repository', 'source',
  'mode', 'plan', 'apply', 'run', 'check', 'checks', 'real', 'existing', 'new', 'not',
  'against', 'about', 'after', 'before', 'without', 'through', 'route', 'routes',
]);

const toPosix = (p) => p.split(path.sep).join('/');

function parseFrontmatterFields(content) {
  const m = String(content || '').match(/^---\r?\n([\s\S]*?\r?\n)---(?:\r?\n|$)/);
  if (!m) return { hasFrontmatter: false, name: '', description: '', argumentHint: '' };
  const lines = m[1].split(/\r?\n/);
  const readField = (key) => {
    const keyRe = new RegExp(`^${key}:\\s*(.*)$`);
    for (let i = 0; i < lines.length; i += 1) {
      const hit = lines[i].match(keyRe);
      if (!hit) continue;
      let val = hit[1].trim();
      // 支持 YAML 块标量（>、|、>-、|- 等）或缩进续行
      if (/^[>|][+-]?\d*$/.test(val) || val === '') {
        const folded = val.startsWith('>');
        const collected = [];
        for (let j = i + 1; j < lines.length; j += 1) {
          const next = lines[j];
          if (next.trim() === '') {
            collected.push('');
            continue;
          }
          if (!/^[ \t]+/.test(next)) break;
          collected.push(next.trim());
        }
        val = (folded ? collected.join(' ') : collected.join('\n')).replace(/\s+/g, ' ').trim();
      } else if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      return val.trim();
    }
    return '';
  };
  return {
    hasFrontmatter: true,
    name: readField('name'),
    description: readField('description'),
    argumentHint: readField('argument-hint'),
  };
}

const CJK_STOPWORDS = new Set(['用于', '使用', '用户', '需要', '文件', '进行', '通过', '以及', '或者', '如果', '可以', '提供', '支持']);
const EXCLUSION_NON_TARGETS = new Set(['this', 'the', 'it', 'that', 'these', 'those', 'a', 'an', 'your', 'our']);

function hasExclusionCue(desc, selfName = '') {
  const text = String(desc || '');
  const selfLower = String(selfName || '').trim().toLowerCase();
  if (/\b(?:do not|don't|never|exclude|avoid|instead|route\b.*\bto|stays with|not for|prefer\s+[a-z0-9_-]+\s+for)\b/i.test(text)) {
    return true;
  }
  if (/(?:不用于|不负责|不要用于|勿用于|请改用|改用|转由|交给|路由到)/.test(text)) {
    return true;
  }
  // 匹配 “Use <other-skill> for ...” 或 “For ..., use <other-skill>”，但排除自指（selfName）和冠词/代词（this/the/it）
  for (const m of text.matchAll(/\buse\s+([a-z][a-z0-9]*(?:-[a-z0-9]+)+)\s+for\b/gi)) {
    const target = m[1].toLowerCase();
    if (!EXCLUSION_NON_TARGETS.has(target) && (!selfLower || target !== selfLower)) return true;
  }
  for (const m of text.matchAll(/\bfor\s+[^.;,]{2,60},\s*use\s+([a-z][a-z0-9_-]+)\b/gi)) {
    const target = m[1].toLowerCase();
    if (!EXCLUSION_NON_TARGETS.has(target) && (!selfLower || target !== selfLower)) return true;
  }
  return false;
}

function indexTokens(text) {
  const raw = String(text || '');
  const latin = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !INDEX_STOPWORDS.has(w));
  // 对长度 >= 2 的中文词段统一切分 2-gram，避免 <=4 字与 >4 字词段完全零重叠
  const cjk = [];
  for (const run of raw.match(/[\u4e00-\u9fff]{2,}/g) || []) {
    for (let i = 0; i <= run.length - 2; i += 1) {
      const gram = run.slice(i, i + 2);
      if (!CJK_STOPWORDS.has(gram)) cjk.push(gram);
    }
  }
  return [...new Set([...latin, ...cjk])];
}

function scanActivationIndex(repoRoot, scannedFiles, estimateTokens) {
  const entries = (scannedFiles || []).filter((f) => path.basename(f.path).toLowerCase() === 'skill.md');
  if (entries.length === 0) return { entries: [], collision_warnings: [] };

  const siblings = [];
  const skillsDir = path.join(repoRoot, 'skills');
  if (fs.existsSync(skillsDir)) {
    try {
      for (const d of fs.readdirSync(skillsDir, { withFileTypes: true })) {
        if (!d.isDirectory() || d.name.startsWith('.') || d.name === '_shared') continue;
        const sm = path.join(skillsDir, d.name, 'SKILL.md');
        if (!fs.existsSync(sm)) continue;
        try {
          const text = fs.readFileSync(sm, 'utf8');
          const fm = parseFrontmatterFields(text);
          siblings.push({
            path: `skills/${d.name}/SKILL.md`,
            name: fm.name || d.name,
            description: fm.description,
            tokens: new Set(indexTokens(fm.description)),
          });
        } catch {}
      }
    } catch {}
  }

  const results = [];
  const collisionWarnings = [];
  for (const entry of entries) {
    const full = path.join(repoRoot, entry.path);
    let raw = '';
    try { raw = fs.readFileSync(full, 'utf8'); } catch { continue; }
    const fm = parseFrontmatterFields(raw);
    const desc = fm.description || '';
    const descBytes = Buffer.byteLength(desc, 'utf8');
    const descEstTokens = estimateTokens(desc);
    const entryName = fm.name || path.basename(path.dirname(entry.path));
    const hasExclusion = hasExclusionCue(desc, entryName);
    const myTokens = indexTokens(desc);
    const overlaps = [];
    for (const sib of siblings) {
      if (sib.path === entry.path) continue;
      const shared = myTokens.filter((t) => sib.tokens.has(t));
      const denom = Math.max(1, Math.min(myTokens.length, sib.tokens.size));
      const overlapRatio = Number((shared.length / denom).toFixed(2));
      if (shared.length >= 3 && overlapRatio >= 0.35) {
        overlaps.push({ sibling: sib.name, path: sib.path, shared_terms: shared.slice(0, 8), overlap_ratio: overlapRatio });
      }
    }
    overlaps.sort((a, b) => b.overlap_ratio - a.overlap_ratio || b.shared_terms.length - a.shared_terms.length);
    if (overlaps.length > 0) {
      collisionWarnings.push(
        `activation_index_overlap: ${entry.path} shares trigger terms with [${overlaps.slice(0, 3).map((o) => `${o.sibling} (${o.shared_terms.join('/')})`).join(', ')}]; verify natural-language routing boundaries`,
      );
    }
    results.push({
      path: entry.path,
      name: fm.name || path.basename(path.dirname(entry.path)),
      description_chars: desc.length,
      description_bytes: descBytes,
      description_est_tokens: descEstTokens,
      has_argument_hint: Boolean(fm.argumentHint),
      has_exclusion_cue: hasExclusion,
      sibling_overlaps: overlaps.slice(0, 5),
    });
  }
  return { entries: results, collision_warnings: collisionWarnings };
}

function canonicalizePath(p) {
  const abs = path.resolve(p);
  try { return fs.realpathSync(abs); } catch {}
  const parts = [];
  let cur = abs;
  while (true) {
    const parent = path.dirname(cur);
    if (parent === cur) return abs;
    parts.unshift(path.basename(cur));
    cur = parent;
    try {
      return path.join(fs.realpathSync(cur), ...parts);
    } catch {}
  }
}

function isSameOrInside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function assertSafeOutDir(outDir, protectedRoots) {
  const outCanon = canonicalizePath(outDir);
  if (path.dirname(outCanon) === outCanon) {
    return `unsafe_out_dir: refusing to overwrite filesystem root "${outCanon}"`;
  }
  for (const root of protectedRoots) {
    if (!root) continue;
    const rootCanon = canonicalizePath(root);
    // Never allow outDir to equal or contain a protected root
    if (isSameOrInside(rootCanon, outCanon)) {
      return `unsafe_out_dir: --out-dir must be outside protected directory "${root}" (got "${outDir}")`;
    }
    // Allow outDir inside a dedicated excluded .harden/ artifacts subdirectory, reject any other path inside root
    if (isSameOrInside(outCanon, rootCanon)) {
      const rel = toPosix(path.relative(rootCanon, outCanon));
      const inHardenArtifacts = rel.startsWith('.harden/') || /^\.worktrees\/[^/]+\/\.harden\/.+/.test(rel);
      if (!inHardenArtifacts) {
        return `unsafe_out_dir: --out-dir must be outside protected directory "${root}" (got "${outDir}")`;
      }
    }
  }
  return '';
}

function stripFencedCodeBlocks(text) {
  const lines = String(text || '').split(/\r?\n/);
  const kept = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  for (const line of lines) {
    const m = line.match(/^\s*(`{3,}|~{3,})/);
    if (m) {
      const ch = m[1][0];
      const len = m[1].length;
      if (!inFence) { inFence = true; fenceChar = ch; fenceLen = len; }
      else if (ch === fenceChar && len >= fenceLen) { inFence = false; }
      continue;
    }
    if (!inFence) kept.push(line);
  }
  return kept.join('\n');
}

function checkMultiHostProjections(repoRoot, scannedFiles) {
  // Always load adapters from the trusted installed spec-first package (never require() target repo code).
  const adapterEntry = path.resolve(__dirname, '../../../src/cli/adapters/index.js');
  if (!fs.existsSync(adapterEntry)) {
    return { status: 'unavailable', reason: 'no_trusted_adapters', platforms_checked: [], files_checked: 0, issues: [] };
  }
  let adapters;
  try {
    adapters = require(adapterEntry);
  } catch (err) {
    return { status: 'unavailable', reason: `adapter_load_error: ${err.message}`, platforms_checked: [], files_checked: 0, issues: [] };
  }
  if (typeof adapters.getSupportedPlatforms !== 'function' || typeof adapters.getAdapter !== 'function') {
    return { status: 'unavailable', reason: 'invalid_adapter_registry', platforms_checked: [], files_checked: 0, issues: [] };
  }
  const platforms = adapters.getSupportedPlatforms();
  // 全包检查：覆盖 skills/<name>/SKILL.md 以及同包内非 evals/ 的全部 references/agents Markdown 文件
  const skillMarkdownFiles = (scannedFiles || []).filter(
    (f) => /^skills\/[^/]+\/.+\.md$/i.test(f.path) && !/^skills\/[^/]+\/(?:evals|tests)\//i.test(f.path),
  );
  const issues = [];
  for (const entry of skillMarkdownFiles) {
    const parts = entry.path.split('/');
    const skillName = parts[1];
    const relativePath = parts.slice(2).join('/');
    const isEntry = relativePath.toLowerCase() === 'skill.md';
    const isAgent = /^references\/agents\/[^/]+\.md$/i.test(relativePath);
    let raw = '';
    try { raw = fs.readFileSync(path.join(repoRoot, entry.path), 'utf8'); } catch { continue; }
    const origFm = isEntry ? parseFrontmatterFields(raw) : null;
    const hintTokens = origFm && origFm.argumentHint
      ? [...new Set((origFm.argumentHint.match(/\b[a-z][a-z0-9_-]*:/gi) || []).map((t) => t.toLowerCase()))]
      : [];
    for (const platform of platforms) {
      const adapter = adapters.getAdapter(platform);
      if (!adapter || typeof adapter.transformSkillContent !== 'function') continue;
      let projected;
      try {
        projected = adapter.transformSkillContent(raw, { skillName, relativePath });
      } catch (err) {
        issues.push({ path: entry.path, platform, code: 'projection_transform_error', detail: err.message });
        continue;
      }
      if (isEntry) {
        if (projected.includes('<this-skill-dir>')) {
          issues.push({ path: entry.path, platform, code: 'projection_unresolved_skill_dir', detail: 'projected SKILL.md still contains unrewritten <this-skill-dir>' });
        }
        const projFm = parseFrontmatterFields(projected);
        if (origFm.argumentHint && !projFm.argumentHint && hintTokens.length > 0) {
          const bodyOnly = projected.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '').toLowerCase();
          const missing = hintTokens.filter((tok) => !bodyOnly.includes(tok));
          if (missing.length > 0) {
            issues.push({
              path: entry.path,
              platform,
              code: 'projection_argument_hint_stripped',
              detail: `adapter strips argument-hint and body omits [${missing.join(', ')}]`,
            });
          }
        }
      } else {
        // 非入口文档：直接检查完整投射正文（含代码块命令），单独提及 `<this-skill-dir>` 概念不带 `/` 不会误报
        if (/<this-skill-dir>\/[^\s`'"]+/.test(projected)) {
          issues.push({ path: entry.path, platform, code: 'projection_unresolved_skill_dir', detail: `projected ${relativePath} still contains unrewritten <this-skill-dir>/ path` });
        }
        if (isAgent && typeof adapter.transformAgentContent === 'function') {
          try {
            const agentProjected = adapter.transformAgentContent(raw);
            if (/<this-skill-dir>\/[^\s`'"]+/.test(agentProjected)) {
              issues.push({ path: entry.path, platform, code: 'projection_unresolved_skill_dir', detail: `projected agent ${relativePath} still contains unrewritten <this-skill-dir>/ path` });
            }
          } catch (err) {
            issues.push({ path: entry.path, platform, code: 'projection_transform_error', detail: `transformAgentContent failed: ${err.message}` });
          }
        }
      }
    }
  }
  return { status: 'checked', platforms_checked: platforms, files_checked: skillMarkdownFiles.length, issues };
}

function readBufferSafeLocal(filePath) {
  try {
    const st = fs.lstatSync(filePath);
    if (st.isSymbolicLink()) return { ok: false, code: 'SYMLINK' };
    if (!st.isFile()) return { ok: false, code: 'NOT_A_FILE' };
    return { ok: true, buf: fs.readFileSync(filePath), mode: st.mode & 0o777 };
  } catch (err) {
    return { ok: false, code: err && err.code ? err.code : 'ERR' };
  }
}

function runStagePatch({
  repoRoot,
  stagedRoot,
  baselinePath,
  outDir,
  schemaVersion,
  readBaselineDoc,
  loadRoutesContract,
  runScan,
  sha256,
  safeResolveInside,
  isGeneratedInput,
  writeFileAtomic,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'stage-patch', status: 'rejected', error } });
  if (!repoRoot || !stagedRoot || !baselinePath || !outDir) {
    return reject('invalid_arguments: stage-patch requires --repo <dir>, --staged <candidate-copy>, --baseline <scan.json>, and --out-dir <patch-dir>');
  }
  if (!fs.existsSync(repoRoot) || !fs.existsSync(stagedRoot)) {
    return reject('repo_not_found: --repo and --staged must both exist');
  }
  if (path.resolve(repoRoot) === path.resolve(stagedRoot)) {
    return reject('invalid_arguments: --staged must be a separate copy outside --repo');
  }
  const resolvedOut = path.resolve(outDir);
  const unsafeMsg = assertSafeOutDir(resolvedOut, [repoRoot, stagedRoot]);
  if (unsafeMsg) return reject(unsafeMsg);
  const bl = readBaselineDoc(baselinePath);
  if (!bl.ok) return reject(bl.error);
  const base = bl.base;
  let routesContract = null;
  if (base.routes_source && typeof base.routes_source.path === 'string' && base.routes_source.path) {
    const recPath = base.routes_source.path;
    const resolvedContract = path.isAbsolute(recPath) ? recPath : path.resolve(stagedRoot, recPath);
    const lc = loadRoutesContract(resolvedContract, stagedRoot);
    if (lc.ok) routesContract = lc;
  }
  const scope = Array.isArray(base.scope && base.scope.normalized_paths) ? base.scope.normalized_paths : [];
  const preset = (base.scope && base.scope.preset) || 'spec-first';
  const promptEntry = (base.scope && base.scope.prompt_entry) || '';
  const stagedScan = runScan({
    repoRoot: stagedRoot,
    scopePaths: scope,
    preset,
    routesContract,
    promptEntry,
    inventoryOnly: true,
    optimizationGoal: base.optimization_goal || 'slimming',
  });

  const baseMap = new Map();
  for (const item of [...(base.files || []), ...(base.code_files || [])]) {
    if (item && typeof item.path === 'string') baseMap.set(item.path, item.sha256);
  }
  for (const ref of (base.external_entry_refs || [])) {
    if (ref && typeof ref.path === 'string' && !ref.outside_repo && ref.sha256) baseMap.set(ref.path, ref.sha256);
  }
  const scopeList = scope.map((s) => toPosix(String(s)).replace(/\/+$/, '')).filter(Boolean);
  const inScopeRuler = (rp) => scopeList.length === 0 || scopeList.some((sp) => rp === sp || rp.startsWith(`${sp}/`));
  for (const [rp, h] of Object.entries(base.ruler_hashes || {})) {
    if (typeof rp === 'string' && typeof h === 'string' && inScopeRuler(rp)) baseMap.set(rp, h);
  }

  const curMap = new Map();
  for (const item of [...(stagedScan.files || []), ...(stagedScan.code_files || [])]) {
    if (item && typeof item.path === 'string') curMap.set(item.path, item.sha256);
  }
  for (const ref of (stagedScan.external_entry_refs || [])) {
    if (ref && typeof ref.path === 'string' && !ref.outside_repo && ref.sha256) curMap.set(ref.path, ref.sha256);
  }
  for (const [rp, h] of Object.entries(stagedScan.ruler_hashes || {})) {
    if (typeof rp === 'string' && typeof h === 'string' && inScopeRuler(rp)) curMap.set(rp, h);
  }

  const changed = [];
  const deleted = [];
  for (const [rel, curHash] of curMap.entries()) {
    if (baseMap.get(rel) !== curHash) changed.push(rel);
  }
  for (const rel of baseMap.keys()) {
    if (!curMap.has(rel)) {
      const stagedAbs = safeResolveInside(stagedRoot, rel);
      if (!fs.existsSync(stagedAbs)) deleted.push(rel);
      else {
        const rf = readBufferSafeLocal(stagedAbs);
        if (rf.ok && sha256(rf.buf) !== baseMap.get(rel)) changed.push(rel);
      }
    }
  }
  changed.sort();
  deleted.sort();

  fs.rmSync(resolvedOut, { recursive: true, force: true });
  fs.mkdirSync(resolvedOut, { recursive: true });

  const writtenFiles = [];
  for (const rel of changed) {
    const srcAbs = safeResolveInside(stagedRoot, rel);
    if (isGeneratedInput(stagedRoot, srcAbs, false)) {
      return reject(`generated_path_in_patch: staged change "${rel}" is a generated path`);
    }
    const rf = readBufferSafeLocal(srcAbs);
    if (!rf.ok) return reject(`unreadable_inputs: cannot read staged file "${rel}" (${rf.code})`);
    const dstAbs = safeResolveInside(resolvedOut, rel);
    fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
    writeFileAtomic(dstAbs, rf.buf, rf.mode);
    writtenFiles.push({ path: rel, sha256: sha256(rf.buf), bytes: rf.buf.length, mode: rf.mode });
  }
  if (deleted.length > 0) {
    writeFileAtomic(path.join(resolvedOut, '.harden-deleted.json'), `${JSON.stringify(deleted, null, 2)}\n`);
  }
  return {
    exitCode: 0,
    output: {
      schema_version: schemaVersion,
      mode: 'stage-patch',
      status: changed.length === 0 && deleted.length === 0 ? 'no_changes' : 'staged',
      out_dir: resolvedOut,
      files: writtenFiles,
      deleted,
      changed_count: writtenFiles.length,
      deleted_count: deleted.length,
    },
  };
}

function runApply({
  repoRoot,
  baselinePath,
  candDir,
  journalPath,
  allowEvalEdits = false,
  rulerPaths = [],
  schemaVersion,
  readBaselineDoc,
  loadCandDir,
  sha256,
  safeResolveInside,
  writeFileAtomic,
  assertNoSymlinkInWritePath,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'apply', status: 'rejected', error } });
  if (!repoRoot || !baselinePath || !candDir || !journalPath) {
    return reject('invalid_arguments: apply requires --repo <dir>, --baseline <scan.json>, --cand-dir <patch>, and --journal <file>');
  }
  if (!fs.existsSync(repoRoot)) return reject(`repo_not_found: ${repoRoot}`);
  const bl = readBaselineDoc(baselinePath);
  if (!bl.ok) return reject(bl.error);
  const base = bl.base;
  const ps = loadCandDir(repoRoot, candDir, { allowEvalEdits, rulerPaths });

  const baseHashes = new Map();
  for (const item of [...(base.files || []), ...(base.code_files || [])]) {
    if (item && typeof item.path === 'string') baseHashes.set(item.path, item.sha256);
  }
  for (const ref of (base.external_entry_refs || [])) {
    if (ref && typeof ref.path === 'string' && !ref.outside_repo && ref.sha256) baseHashes.set(ref.path, ref.sha256);
  }
  for (const [rp, h] of Object.entries(base.ruler_hashes || {})) baseHashes.set(rp, h);

  const conflicts = [];
  const alreadyApplied = [];
  const toApply = [];

  for (const [rel, candBuf] of ps.fileOverrides.entries()) {
    const targetAbs = safeResolveInside(repoRoot, rel);
    assertNoSymlinkInWritePath(repoRoot, targetAbs);
    const candHash = sha256(candBuf);
    const baseHash = baseHashes.has(rel) ? baseHashes.get(rel) : null;
    const disk = readBufferSafeLocal(targetAbs);
    if (!disk.ok && disk.code !== 'ENOENT') {
      conflicts.push({ path: rel, kind: 'non_file_conflict', detail: disk.code, baseline_sha256: baseHash, current_sha256: null, candidate_sha256: candHash });
      continue;
    }
    const diskHash = disk.ok ? sha256(disk.buf) : null;

    if (disk.ok && diskHash === candHash) {
      alreadyApplied.push(rel);
      continue;
    }
    if (baseHash !== diskHash) {
      conflicts.push({ path: rel, kind: 'modified_concurrently', baseline_sha256: baseHash, current_sha256: diskHash, candidate_sha256: candHash });
      continue;
    }
    const candMode = ps.fileModes && typeof ps.fileModes.get(rel) === 'number' ? ps.fileModes.get(rel) : null;
    const origMode = disk.ok && typeof disk.mode === 'number' ? disk.mode : null;
    // 修改脚本时默认保住原可执行权限位；若候选自身带可执行位（如新建脚本 chmod 755）则沿用候选位
    const appliedMode = candMode !== null && (candMode & 0o111) !== 0
      ? candMode
      : (origMode !== null && (origMode & 0o111) !== 0 ? origMode : candMode);
    toApply.push({
      path: rel,
      action: baseHash === null ? 'add' : 'modify',
      baseline_sha256: baseHash,
      applied_sha256: candHash,
      original_mode: origMode,
      applied_mode: appliedMode,
      original_base64: disk.ok ? disk.buf.toString('base64') : null,
      candBuf,
    });
  }

  for (const rel of [...ps.deletedRels].sort()) {
    const targetAbs = safeResolveInside(repoRoot, rel);
    assertNoSymlinkInWritePath(repoRoot, targetAbs);
    const baseHash = baseHashes.has(rel) ? baseHashes.get(rel) : null;
    const disk = readBufferSafeLocal(targetAbs);
    if (!disk.ok && disk.code !== 'ENOENT') {
      conflicts.push({ path: rel, kind: 'non_file_conflict', detail: disk.code, baseline_sha256: baseHash, current_sha256: null, candidate_sha256: null });
      continue;
    }
    const diskHash = disk.ok ? sha256(disk.buf) : null;

    if (!disk.ok && disk.code === 'ENOENT') {
      alreadyApplied.push(rel);
      continue;
    }
    if (baseHash !== diskHash) {
      conflicts.push({ path: rel, kind: 'delete_conflict', baseline_sha256: baseHash, current_sha256: diskHash, candidate_sha256: null });
      continue;
    }
    toApply.push({
      path: rel,
      action: 'delete',
      baseline_sha256: baseHash,
      applied_sha256: null,
      original_mode: disk.ok && typeof disk.mode === 'number' ? disk.mode : null,
      applied_mode: null,
      original_base64: disk.ok ? disk.buf.toString('base64') : null,
      candBuf: null,
    });
  }

  if (conflicts.length > 0) {
    return {
      exitCode: 1,
      output: {
        schema_version: schemaVersion,
        mode: 'apply',
        status: 'concurrent_edit_conflict',
        applied: [],
        skipped_already_applied: alreadyApplied.sort(),
        conflicts,
        error: `concurrent_edit_conflict: ${conflicts.length} path(s) changed on disk since baseline [${conflicts.map((c) => c.path).join(', ')}]; no files were written`,
      },
    };
  }

  if (toApply.length === 0) {
    return {
      exitCode: 0,
      output: {
        schema_version: schemaVersion,
        mode: 'apply',
        status: 'already_applied',
        journal_path: path.resolve(journalPath),
        applied: [],
        skipped_already_applied: alreadyApplied.sort(),
        conflicts: [],
      },
    };
  }

  const journalDoc = {
    schema_version: schemaVersion,
    mode: 'apply-journal',
    timestamp: new Date().toISOString(),
    repo_root: path.resolve(repoRoot),
    baseline_path: path.resolve(baselinePath),
    entries: toApply.map(({ candBuf, ...entry }) => entry),
  };
  writeFileAtomic(path.resolve(journalPath), `${JSON.stringify(journalDoc, null, 2)}\n`);

  const applied = [];
  for (const item of toApply) {
    const targetAbs = safeResolveInside(repoRoot, item.path);
    if (item.action === 'delete') {
      fs.rmSync(targetAbs, { force: true });
    } else {
      fs.mkdirSync(path.dirname(targetAbs), { recursive: true });
      writeFileAtomic(targetAbs, item.candBuf, item.applied_mode ?? null);
    }
    applied.push({ path: item.path, action: item.action, sha256: item.applied_sha256 });
  }

  return {
    exitCode: 0,
    output: {
      schema_version: schemaVersion,
      mode: 'apply',
      status: applied.length === 0 ? 'already_applied' : 'applied',
      journal_path: path.resolve(journalPath),
      applied,
      skipped_already_applied: alreadyApplied.sort(),
      conflicts: [],
    },
  };
}

function runRollback({
  repoRoot,
  journalPath,
  schemaVersion,
  sha256,
  safeResolveInside,
  writeFileAtomic,
  assertNoSymlinkInWritePath,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'rollback', status: 'rejected', error } });
  if (!repoRoot || !journalPath) {
    return reject('invalid_arguments: rollback requires --repo <dir> and --journal <file>');
  }
  if (!fs.existsSync(journalPath)) return reject(`journal_not_found: ${journalPath}`);
  let journal;
  try {
    journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
  } catch (err) {
    return reject(`invalid_journal: ${err.message}`);
  }
  if (!journal || journal.mode !== 'apply-journal' || !Array.isArray(journal.entries)) {
    return reject('invalid_journal: expected apply-journal with entries[]');
  }

  // Pre-validate every journal entry before mutating any file on disk.
  const validated = [];
  for (const entry of journal.entries) {
    if (!entry || typeof entry !== 'object' || typeof entry.path !== 'string' || !['add', 'modify', 'delete'].includes(entry.action)) {
      return reject('invalid_journal: entry missing valid path or action (add|modify|delete)');
    }
    if ((entry.action === 'modify' || entry.action === 'delete') && entry.original_base64 !== null && typeof entry.original_base64 !== 'string') {
      return reject(`invalid_journal: entry "${entry.path}" has malformed original_base64`);
    }
    const targetAbs = safeResolveInside(repoRoot, entry.path);
    assertNoSymlinkInWritePath(repoRoot, targetAbs);
    validated.push({ entry, targetAbs });
  }

  const restored = [];
  const preservedConflicts = [];

  for (const { entry, targetAbs } of validated) {
    const disk = readBufferSafeLocal(targetAbs);
    const diskHash = disk.ok ? sha256(disk.buf) : null;

    if (entry.action === 'delete') {
      if (disk.ok || (!disk.ok && disk.code !== 'ENOENT')) {
        preservedConflicts.push({ path: entry.path, reason: 'file_recreated_concurrently', current_sha256: diskHash });
        continue;
      }
      if (typeof entry.original_base64 === 'string') {
        fs.mkdirSync(path.dirname(targetAbs), { recursive: true });
        writeFileAtomic(targetAbs, Buffer.from(entry.original_base64, 'base64'), entry.original_mode ?? null);
        restored.push({ path: entry.path, action: 'recreated_from_journal' });
      }
      continue;
    }

    if (!disk.ok || diskHash !== entry.applied_sha256) {
      preservedConflicts.push({
        path: entry.path,
        reason: 'modified_after_apply',
        expected_applied_sha256: entry.applied_sha256,
        current_sha256: diskHash,
      });
      continue;
    }

    if (entry.action === 'add') {
      fs.rmSync(targetAbs, { force: true });
      restored.push({ path: entry.path, action: 'removed_added_file' });
    } else if (typeof entry.original_base64 === 'string') {
      writeFileAtomic(targetAbs, Buffer.from(entry.original_base64, 'base64'), entry.original_mode ?? null);
      restored.push({ path: entry.path, action: 'restored_original' });
    }
  }

  return {
    exitCode: preservedConflicts.length > 0 ? 1 : 0,
    output: {
      schema_version: schemaVersion,
      mode: 'rollback',
      status: preservedConflicts.length > 0 ? 'partial_rollback_preserved_conflicts' : 'rolled_back',
      restored,
      preserved_conflicts: preservedConflicts,
    },
  };
}

function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function ensureGitignoreEntries(repoRoot, entries) {
  const gitignorePath = path.join(repoRoot, '.gitignore');
  const existing = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
  const lines = existing.split(/\r?\n/);
  const toAdd = [];
  for (const entry of entries) {
    const bare = entry.replace(/\/+$/, '');
    const alreadyPresent = lines.some((l) => {
      const t = l.trim().replace(/\/+$/, '');
      return t === bare || t === `/${bare}`;
    });
    if (!alreadyPresent) toAdd.push(entry);
  }
  if (toAdd.length === 0) return [];
  const prefix = existing.length > 0 && !existing.endsWith('\n') ? '\n' : '';
  fs.writeFileSync(gitignorePath, `${existing}${prefix}${toAdd.join('\n')}\n`, 'utf8');
  return toAdd;
}

function runWorkspaceInit({
  repoRoot,
  slug = '',
  scopePaths = [],
  routesPath = '',
  schemaVersion,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'workspace-init', status: 'rejected', error } });
  if (!repoRoot || !fs.existsSync(repoRoot)) return reject(`repo_not_found: ${repoRoot}`);
  const absRepo = canonicalizePath(repoRoot);

  const scopeHint = scopePaths.length > 0 ? path.basename(String(scopePaths[0]).replace(/\/+$/, '')) : 'skill';
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const safeSlug = sanitizeSlug(slug) || sanitizeSlug(`harden-${scopeHint}-${stamp}`) || `harden-${stamp}`;
  const branchName = safeSlug.startsWith('harden/') ? safeSlug : `harden/${safeSlug}`;
  const dirSlug = safeSlug.replace(/\//g, '-');

  const artifactPathsFor = (wsRoot) => {
    const artifactsDir = path.join(wsRoot, '.harden');
    fs.mkdirSync(artifactsDir, { recursive: true });
    return {
      worktree_path: wsRoot,
      artifacts_dir: artifactsDir,
      baseline_path: path.join(artifactsDir, 'baseline.json'),
      patch_dir: path.join(artifactsDir, 'patch'),
      receipt_path: path.join(artifactsDir, 'receipt.json'),
      journal_path: path.join(artifactsDir, 'journal.json'),
    };
  };

  // Detect git state
  let isGit = false;
  let gitDir = '';
  let commonDir = '';
  let superproject = '';
  let hasHead = false;
  try {
    gitDir = execFileSync('git', ['-C', absRepo, 'rev-parse', '--absolute-git-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    commonDir = execFileSync('git', ['-C', absRepo, 'rev-parse', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (!path.isAbsolute(commonDir)) commonDir = path.resolve(absRepo, commonDir);
    gitDir = canonicalizePath(gitDir);
    commonDir = canonicalizePath(commonDir);
    try {
      superproject = execFileSync('git', ['-C', absRepo, 'rev-parse', '--show-superproject-working-tree'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {}
    try {
      execFileSync('git', ['-C', absRepo, 'rev-parse', '--verify', 'HEAD'], { stdio: 'ignore' });
      hasHead = true;
    } catch {}
    isGit = true;
  } catch {
    isGit = false;
  }

  // Case 1: Non-git repo or unborn HEAD -> honest tmp_fallback
  if (!isGit || !hasHead) {
    const tmpWs = canonicalizePath(fs.mkdtempSync(path.join(os.tmpdir(), `spec-harden-ws-${dirSlug}-`)));
    fs.cpSync(absRepo, tmpWs, {
      recursive: true,
      filter: (src) => {
        const b = path.basename(src);
        return b !== 'node_modules' && b !== '.git' && b !== '.worktrees' && b !== '.harden';
      },
    });
    const paths = artifactPathsFor(tmpWs);
    return {
      exitCode: 0,
      output: {
        schema_version: schemaVersion,
        mode: 'workspace-init',
        status: 'created',
        workspace_mode: 'tmp_fallback',
        branch: null,
        ...paths,
        synced_dirty_files: [],
        gitignore_updated: [],
        degraded: ['worktree_unavailable_tmp_fallback'],
      },
    };
  }

  // Case 2: Already inside a linked worktree -> do not nest worktrees
  if (gitDir !== commonDir && !superproject) {
    const paths = artifactPathsFor(absRepo);
    return {
      exitCode: 0,
      output: {
        schema_version: schemaVersion,
        mode: 'workspace-init',
        status: 'reused_existing_worktree',
        workspace_mode: 'existing_worktree',
        branch: (() => {
          try { return execFileSync('git', ['-C', absRepo, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
        })(),
        ...paths,
        synced_dirty_files: [],
        gitignore_updated: [],
        degraded: [],
      },
    };
  }

  // Case 3: Ordinary checkout (or submodule) -> create isolated git worktree under .worktrees/<dirSlug>
  const gitignoreAdded = ensureGitignoreEntries(absRepo, ['.worktrees/', '.harden/']);
  const worktreesBase = path.join(absRepo, '.worktrees');
  fs.mkdirSync(worktreesBase, { recursive: true });
  const worktreePath = path.join(worktreesBase, dirSlug);
  if (fs.existsSync(worktreePath)) {
    return reject(`worktree_already_exists: "${worktreePath}" already exists; choose a different --slug or clean it first`);
  }

  try {
    execFileSync('git', ['-C', absRepo, 'worktree', 'add', '-b', branchName, worktreePath, 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    return reject(`worktree_create_failed: ${String((err && err.stderr) || (err && err.message) || err).trim()}`);
  }

  // Sync any uncommitted dirty files in --scope from main working tree so worktree starts byte-identical to Arm A
  const syncedDirty = [];
  const initDegraded = [];
  const skipDirtyRel = (rel) => !rel || rel.startsWith('.worktrees/') || rel.startsWith('.harden/') || rel === '.gitignore';
  const syncPath = (rel, deleted) => {
    if (skipDirtyRel(rel)) return;
    const srcAbs = path.join(absRepo, rel);
    const dstAbs = path.join(worktreePath, rel);
    if (deleted || !fs.existsSync(srcAbs)) {
      if (fs.existsSync(dstAbs)) {
        fs.rmSync(dstAbs, { force: true });
        syncedDirty.push(rel);
      }
    } else if (fs.lstatSync(srcAbs).isFile()) {
      fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
      fs.copyFileSync(srcAbs, dstAbs);
      syncedDirty.push(rel);
    }
  };
  try {
    const syncTargets = [...scopePaths];
    if (routesPath) {
      const absRoutes = path.isAbsolute(routesPath) ? routesPath : path.resolve(absRepo, routesPath);
      const relRoutes = toPosix(path.relative(absRepo, absRoutes));
      if (relRoutes && !relRoutes.startsWith('..') && !path.isAbsolute(relRoutes)) syncTargets.push(relRoutes);
    }
    const statusArgs = ['-C', absRepo, '-c', 'core.quotepath=false', 'status', '--porcelain', '-z', '-uall', ...(syncTargets.length > 0 ? ['--', ...syncTargets] : [])];
    const stOut = execFileSync('git', statusArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const tokens = stOut.split('\0');
    for (let i = 0; i < tokens.length; i += 1) {
      const entry = tokens[i];
      if (!entry || entry.length < 4) continue;
      const code = entry.slice(0, 2);
      const rel = entry.slice(3);
      if (code.includes('R') || code.includes('C')) {
        // -z 格式下 R/C 条目紧跟源路径（newPath\0oldPath）
        const oldRel = tokens[i + 1] || '';
        i += 1;
        if (code.includes('R') && oldRel) syncPath(oldRel, true);
        syncPath(rel, false);
      } else {
        syncPath(rel, code.includes('D') && !fs.existsSync(path.join(absRepo, rel)));
      }
    }
  } catch {
    initDegraded.push('dirty_sync_failed');
  }

  const paths = artifactPathsFor(canonicalizePath(worktreePath));
  return {
    exitCode: 0,
    output: {
      schema_version: schemaVersion,
      mode: 'workspace-init',
      status: 'created',
      workspace_mode: 'git_worktree',
      branch: branchName,
      ...paths,
      synced_dirty_files: [...new Set(syncedDirty)].sort(),
      gitignore_updated: gitignoreAdded,
      degraded: initDegraded,
    },
  };
}

function runWorkspaceClean({
  repoRoot,
  stagedRoot,
  force = false,
  schemaVersion,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'workspace-clean', status: 'rejected', error } });
  if (!repoRoot || !stagedRoot) {
    return reject('invalid_arguments: workspace-clean requires --repo <dir> and --staged <worktree-or-tmp-dir>');
  }
  if (!fs.existsSync(stagedRoot)) {
    return {
      exitCode: 0,
      output: { schema_version: schemaVersion, mode: 'workspace-clean', status: 'already_removed', removed_path: path.resolve(stagedRoot), branch_deleted: null },
    };
  }
  const absRepo = canonicalizePath(repoRoot);
  const absStaged = canonicalizePath(stagedRoot);
  if (absStaged === absRepo || isSameOrInside(absRepo, absStaged)) {
    return reject(`unsafe_clean_target: refusing to remove repository or ancestor "${stagedRoot}"`);
  }

  const tmpBase = canonicalizePath(os.tmpdir());
  const isTmpFallback = isSameOrInside(absStaged, tmpBase) && path.basename(absStaged).startsWith('spec-harden-ws-');
  const worktreesBase = path.join(absRepo, '.worktrees');
  const isManagedWorktree = fs.existsSync(worktreesBase) && isSameOrInside(absStaged, canonicalizePath(worktreesBase)) && absStaged !== canonicalizePath(worktreesBase);

  if (!isTmpFallback && !isManagedWorktree) {
    return reject(`unsafe_clean_target: "${stagedRoot}" is neither a managed .worktrees/ directory nor a spec-harden-ws-* temp workspace`);
  }

  if (isTmpFallback) {
    fs.rmSync(absStaged, { recursive: true, force: true });
    return {
      exitCode: 0,
      output: { schema_version: schemaVersion, mode: 'workspace-clean', status: 'removed', workspace_mode: 'tmp_fallback', removed_path: absStaged, branch_deleted: null },
    };
  }

  // Managed git worktree: refuse dirty removal unless --force
  let branchName = null;
  try {
    branchName = execFileSync('git', ['-C', absStaged, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {}

  if (!force) {
    let stOut;
    try {
      stOut = execFileSync('git', ['-C', absStaged, '-c', 'core.quotepath=false', 'status', '--porcelain', '-z'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      return reject(`worktree_status_failed: unable to verify worktree cleanliness (${String((err && err.stderr) || (err && err.message) || err).trim()}); pass --force to override`);
    }
    const tokens = stOut.split('\0');
    const dirty = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const entry = tokens[i];
      if (!entry || entry.length < 4) continue;
      const code = entry.slice(0, 2);
      const rel = entry.slice(3);
      if (code.includes('R') || code.includes('C')) i += 1;
      if (rel && !rel.startsWith('.harden/')) dirty.push(rel);
    }
    if (dirty.length > 0) {
      return {
        exitCode: 1,
        output: {
          schema_version: schemaVersion,
          mode: 'workspace-clean',
          status: 'worktree_dirty',
          removed_path: null,
          dirty_entries: dirty.length,
          error: `worktree_dirty: "${absStaged}" has ${dirty.length} uncommitted change(s); commit them or pass --force to discard`,
        },
      };
    }
  }

  // Remove .harden/ artifacts dir first so git worktree remove works cleanly without --force when tree is clean
  fs.rmSync(path.join(absStaged, '.harden'), { recursive: true, force: true });
  try {
    execFileSync('git', ['-C', absRepo, 'worktree', 'remove', ...(force ? ['--force'] : []), absStaged], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    return reject(`worktree_remove_failed: ${String((err && err.stderr) || (err && err.message) || err).trim()}`);
  }

  let branchDeleted = null;
  if (branchName && branchName.startsWith('harden/')) {
    try {
      execFileSync('git', ['-C', absRepo, 'branch', force ? '-D' : '-d', branchName], { stdio: 'ignore' });
      branchDeleted = branchName;
    } catch {}
  }

  return {
    exitCode: 0,
    output: {
      schema_version: schemaVersion,
      mode: 'workspace-clean',
      status: 'removed',
      workspace_mode: 'git_worktree',
      removed_path: absStaged,
      branch_deleted: branchDeleted,
    },
  };
}

const NON_INDEPENDENT_REVIEWERS = /^(self|none|auto|author|same[-_ ]?session|unreviewed|n\/a)$/i;
const VALID_REVIEW_STATUSES = new Set(['passed', 'concerns', 'not_run']);
const CLI_FRESH_SOURCE_STATUSES = new Set(['passed', 'concerns', 'not_run', 'N/A']);
const VALID_FRESH_SOURCE_STATUSES = new Set(['passed', 'concerns', 'not_run', 'N/A', 'not_checked']);

function isProseFile(rel) {
  return /\.(md|mdc|txt)$/i.test(String(rel || ''));
}

function runReviewRecord({
  repoRoot,
  baselinePath,
  outPath = '',
  status = '',
  reviewer = '',
  freshSourceEval = '',
  findings = {},
  summary = '',
  notRunReason = '',
  schemaVersion,
  readBaselineDoc,
  loadRoutesContract,
  runScan,
  pathsInsideRepo,
  sha256,
  safeResolveInside,
  assertNoSymlinkInWritePath,
  writeFileAtomic,
}) {
  const reject = (error) => ({
    exitCode: 2,
    output: { schema_version: schemaVersion, mode: 'review-record', status: 'rejected', error },
  });
  if (!repoRoot || !fs.existsSync(repoRoot) || !fs.statSync(repoRoot).isDirectory()) {
    return reject(`repo_not_found: ${repoRoot || '<missing>'}`);
  }
  if (!baselinePath) return reject('invalid_arguments: review-record requires --baseline <scan.json>');
  if (!VALID_REVIEW_STATUSES.has(status)) {
    return reject('invalid_arguments: review-record requires --status passed|concerns|not_run');
  }
  const cleanReviewer = String(reviewer || '').trim();
  if (!cleanReviewer) {
    return reject('invalid_arguments: review-record requires non-empty --reviewer <name>');
  }
  if (status === 'passed' && NON_INDEPENDENT_REVIEWERS.test(cleanReviewer)) {
    return reject(`review_not_independent: status=passed requires an independent reviewer (got "${cleanReviewer}")`);
  }
  const p0 = findings.p0 ?? 0;
  const p1 = findings.p1 ?? 0;
  const p2 = findings.p2 ?? 0;
  const p3 = findings.p3 ?? 0;
  for (const [label, val] of [['p0', p0], ['p1', p1], ['p2', p2], ['p3', p3]]) {
    if (!Number.isInteger(val) || val < 0) {
      return reject(`invalid_arguments: findings.${label} must be an integer >= 0`);
    }
  }
  const cleanNotRunReason = String(notRunReason || '').trim();
  if (status === 'not_run' && !cleanNotRunReason) {
    return reject('review_not_run_reason_missing: --not-run-reason is required when --status not_run');
  }
  if (freshSourceEval && !CLI_FRESH_SOURCE_STATUSES.has(freshSourceEval)) {
    return reject('invalid_arguments: --fresh-source-eval must be passed|concerns|not_run|N/A');
  }
  if (status === 'passed' && (p0 + p1 + p2 > 0 || freshSourceEval === 'concerns')) {
    return reject('review_receipt_inconsistent: status=passed cannot have unresolved P0/P1/P2 findings or fresh_source_eval=concerns');
  }
  if (status === 'not_run' && freshSourceEval === 'passed') {
    return reject('review_receipt_inconsistent: status=not_run cannot pair with fresh_source_eval=passed');
  }
  if (freshSourceEval === 'not_run' && !cleanNotRunReason) {
    return reject('fresh_source_eval_not_run_reason_missing: --not-run-reason is required when --fresh-source-eval not_run');
  }

  const bl = readBaselineDoc(baselinePath);
  if (!bl.ok) return reject(bl.error);
  const base = bl.base;

  // 若 --out 落在仓库内，先防符号链接写穿并禁止覆盖基线受控源文件
  let resolvedOut = '';
  if (outPath) {
    resolvedOut = path.resolve(outPath);
    const outInsideRels = pathsInsideRepo(repoRoot, [resolvedOut]);
    if (outInsideRels.length > 0) {
      const outRel = outInsideRels[0];
      const baseTracked = new Set([
        ...(base.files || []).map((f) => f && f.path).filter(Boolean),
        ...(base.code_files || []).map((f) => f && f.path).filter(Boolean),
        ...Object.keys(base.ruler_hashes || {}),
      ]);
      if (baseTracked.has(outRel)) {
        return reject(`unsafe_out_path: --out "${outRel}" would overwrite a baseline-tracked file`);
      }
      if (typeof assertNoSymlinkInWritePath === 'function') {
        assertNoSymlinkInWritePath(repoRoot, resolvedOut);
      }
    }
  }

  let routesContract = null;
  if (base.routes_source && typeof base.routes_source.path === 'string' && base.routes_source.path) {
    const recPath = base.routes_source.path;
    const resolvedContract = path.isAbsolute(recPath) ? recPath : path.resolve(repoRoot, recPath);
    const lc = loadRoutesContract(resolvedContract, repoRoot);
    if (lc.ok) routesContract = lc;
  }
  const scope = Array.isArray(base.scope && base.scope.normalized_paths) ? base.scope.normalized_paths : [];
  const preset = (base.scope && base.scope.preset) || 'spec-first';
  const promptEntry = (base.scope && base.scope.prompt_entry) || '';
  const curScan = runScan({
    repoRoot,
    scopePaths: scope,
    preset,
    routesContract,
    promptEntry,
    inventoryOnly: true,
    optimizationGoal: base.optimization_goal || 'slimming',
  });

  const exemptSet = new Set(pathsInsideRepo(repoRoot, [baselinePath, resolvedOut].filter(Boolean)));
  const isExempt = (rel) => exemptSet.has(rel);

  const baseMap = new Map();
  for (const item of [...(base.files || []), ...(base.code_files || [])]) {
    if (item && typeof item.path === 'string' && !isExempt(item.path)) baseMap.set(item.path, item.sha256);
  }
  for (const ref of (base.external_entry_refs || [])) {
    if (ref && typeof ref.path === 'string' && !ref.outside_repo && ref.sha256 && !isExempt(ref.path)) baseMap.set(ref.path, ref.sha256);
  }
  for (const [rp, h] of Object.entries(base.ruler_hashes || {})) {
    if (typeof rp === 'string' && typeof h === 'string' && !isExempt(rp)) baseMap.set(rp, h);
  }

  const curMap = new Map();
  for (const item of [...(curScan.files || []), ...(curScan.code_files || [])]) {
    if (item && typeof item.path === 'string' && !isExempt(item.path)) curMap.set(item.path, item.sha256);
  }
  for (const ref of (curScan.external_entry_refs || [])) {
    if (ref && typeof ref.path === 'string' && !ref.outside_repo && ref.sha256 && !isExempt(ref.path)) curMap.set(ref.path, ref.sha256);
  }
  for (const [rp, h] of Object.entries(curScan.ruler_hashes || {})) {
    if (typeof rp === 'string' && typeof h === 'string' && !isExempt(rp)) curMap.set(rp, h);
  }

  const reviewedEntries = [];
  for (const [rel, curHash] of curMap.entries()) {
    if (baseMap.get(rel) !== curHash) reviewedEntries.push([rel, curHash]);
  }
  for (const rel of baseMap.keys()) {
    if (!curMap.has(rel)) {
      const abs = safeResolveInside(repoRoot, rel);
      let lstatExists = false;
      try { fs.lstatSync(abs); lstatExists = true; } catch { lstatExists = false; }
      if (!lstatExists) reviewedEntries.push([rel, 'DELETED']);
      else {
        const rf = readBufferSafeLocal(abs);
        if (!rf.ok) return reject(`unreadable_inputs: baseline path "${rel}" is not a readable regular file (${rf.code})`);
        if (sha256(rf.buf) !== baseMap.get(rel)) reviewedEntries.push([rel, sha256(rf.buf)]);
      }
    }
  }
  reviewedEntries.sort((a, b) => a[0].localeCompare(b[0]));
  const reviewedFiles = Object.fromEntries(reviewedEntries);
  const proseFilesChanged = reviewedEntries.filter(([rel]) => isProseFile(rel)).length;
  const effectiveFreshEval = freshSourceEval
    || (status === 'not_run' ? 'not_run' : (proseFilesChanged > 0 ? 'not_checked' : 'N/A'));

  const receipt = {
    schema_version: schemaVersion,
    mode: 'review-record',
    recorded_at: new Date().toISOString(),
    status,
    reviewer: cleanReviewer,
    fresh_source_eval: effectiveFreshEval,
    findings: { p0, p1, p2, p3 },
    prose_files_changed: proseFilesChanged,
    reviewed_files: reviewedFiles,
    reviewed_files_digest: sha256(JSON.stringify(reviewedEntries)),
    ...(summary ? { summary: String(summary).trim() } : {}),
    ...(cleanNotRunReason ? { not_run_reason: cleanNotRunReason } : {}),
  };

  if (resolvedOut) {
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    writeFileAtomic(resolvedOut, `${JSON.stringify(receipt, null, 2)}\n`);
  }

  return { exitCode: 0, output: receipt };
}

function validateReviewReceipt({
  receipt,
  schemaVersion,
  sha256,
  changedOrAddedFiles,
  disappearedFiles,
  currentShaByPath,
  requireReview = false,
  errors,
  warnings,
  degraded,
}) {
  if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt)) {
    return { rejected: 'invalid_review_receipt: expected JSON object' };
  }
  if (receipt.schema_version !== undefined && receipt.schema_version !== schemaVersion) {
    return { rejected: `invalid_review_receipt: unsupported schema_version "${receipt.schema_version}"` };
  }
  if (receipt.mode !== undefined && receipt.mode !== 'review-record') {
    return { rejected: `invalid_review_receipt: unexpected mode "${receipt.mode}"` };
  }
  const status = typeof receipt.status === 'string' ? receipt.status.trim() : '';
  if (!VALID_REVIEW_STATUSES.has(status)) {
    return { rejected: `invalid_review_receipt: status must be passed|concerns|not_run (got "${status}")` };
  }
  const reviewer = typeof receipt.reviewer === 'string' ? receipt.reviewer.trim() : '';
  if (!reviewer) {
    return { rejected: 'invalid_review_receipt: reviewer must be a non-empty string' };
  }
  const rawFindings = receipt.findings && typeof receipt.findings === 'object' && !Array.isArray(receipt.findings)
    ? receipt.findings
    : null;
  if (!rawFindings) {
    return { rejected: 'invalid_review_receipt: findings object { p0, p1, p2, p3 } is required' };
  }
  const p0 = rawFindings.p0 ?? 0;
  const p1 = rawFindings.p1 ?? 0;
  const p2 = rawFindings.p2 ?? 0;
  const p3 = rawFindings.p3 ?? 0;
  for (const [label, val] of [['p0', p0], ['p1', p1], ['p2', p2], ['p3', p3]]) {
    if (!Number.isInteger(val) || val < 0) {
      return { rejected: `invalid_review_receipt: findings.${label} must be an integer >= 0` };
    }
  }
  let freshSourceEval = 'not_checked';
  if (receipt.fresh_source_eval !== undefined) {
    if (typeof receipt.fresh_source_eval !== 'string' || !VALID_FRESH_SOURCE_STATUSES.has(receipt.fresh_source_eval.trim())) {
      return { rejected: `invalid_review_receipt: invalid fresh_source_eval "${receipt.fresh_source_eval}"` };
    }
    freshSourceEval = receipt.fresh_source_eval.trim();
  }
  const notRunReason = typeof receipt.not_run_reason === 'string' ? receipt.not_run_reason.trim() : '';
  const summary = typeof receipt.summary === 'string' ? receipt.summary.trim() : '';
  const reviewedFiles = receipt.reviewed_files && typeof receipt.reviewed_files === 'object' && !Array.isArray(receipt.reviewed_files)
    ? receipt.reviewed_files
    : null;

  if (receipt.reviewed_files_digest !== undefined) {
    if (!reviewedFiles || typeof receipt.reviewed_files_digest !== 'string') {
      errors.push('review_receipt_inconsistent: reviewed_files_digest requires reviewed_files object');
    } else {
      const sortedEntries = Object.entries(reviewedFiles).sort((a, b) => a[0].localeCompare(b[0]));
      const expectedDigest = sha256(JSON.stringify(sortedEntries));
      if (receipt.reviewed_files_digest !== expectedDigest) {
        errors.push('review_receipt_inconsistent: reviewed_files_digest does not match reviewed_files');
      }
    }
  }

  const blockingFindings = p0 + p1 + p2;
  if (status === 'passed') {
    if (NON_INDEPENDENT_REVIEWERS.test(reviewer)) {
      errors.push(`review_not_independent: status=passed cannot use reviewer "${reviewer}"`);
    }
    if (blockingFindings > 0 || freshSourceEval === 'concerns') {
      errors.push(`review_receipt_inconsistent: status=passed conflicts with unresolved P0=${p0} P1=${p1} P2=${p2} or fresh_source_eval=${freshSourceEval}`);
    }
    if (!reviewedFiles) {
      errors.push('invalid_review_receipt: reviewed_files object is required when status=passed');
    } else {
      for (const rel of changedOrAddedFiles) {
        if (!Object.prototype.hasOwnProperty.call(reviewedFiles, rel)) {
          errors.push(`review_receipt_missing_file: ${rel}`);
          continue;
        }
        const recHash = reviewedFiles[rel];
        const curHash = currentShaByPath.get(rel);
        if (typeof recHash !== 'string' || !/^[a-f0-9]{64}$/i.test(recHash) || recHash !== curHash) {
          errors.push(`review_receipt_stale: ${rel} modified after review`);
        }
      }
      for (const rel of disappearedFiles) {
        if (reviewedFiles[rel] !== 'DELETED') {
          errors.push(`review_receipt_missing_deletion: ${rel}`);
        }
      }
    }
    const proseTouched = [...changedOrAddedFiles, ...disappearedFiles].some((rel) => isProseFile(rel));
    if (proseTouched) {
      if (freshSourceEval === 'not_run') {
        if (!notRunReason) {
          errors.push('fresh_source_eval_not_run_reason_missing: prose files changed with fresh_source_eval=not_run without not_run_reason');
        } else {
          if (!degraded.includes('fresh_source_eval_not_run')) degraded.push('fresh_source_eval_not_run');
          warnings.push(`fresh_source_eval_not_run: ${notRunReason}`);
        }
      } else if (freshSourceEval !== 'passed') {
        warnings.push('fresh_source_eval_not_recorded: prose files changed without fresh_source_eval=passed');
      }
    }
  } else if (status === 'concerns') {
    errors.push(`review_blocking_findings: status=concerns (unresolved P0=${p0} P1=${p1} P2=${p2}, fresh_source_eval=${freshSourceEval})`);
  } else if (status === 'not_run') {
    if (freshSourceEval === 'passed') {
      errors.push('review_receipt_inconsistent: status=not_run cannot pair with fresh_source_eval=passed');
    }
    if (!notRunReason) {
      errors.push('review_not_run_reason_missing: status=not_run requires a non-empty not_run_reason');
    } else {
      if (!degraded.includes('post_optimization_review_not_run')) degraded.push('post_optimization_review_not_run');
      warnings.push(`post_optimization_review_not_run: ${notRunReason}`);
    }
    if (requireReview) {
      errors.push('review_receipt_required: --require-review does not accept status=not_run');
    }
  }

  return {
    rejected: null,
    summary: {
      status,
      reviewer,
      fresh_source_eval: freshSourceEval,
      reviewed_files_count: reviewedFiles ? Object.keys(reviewedFiles).length : 0,
      findings: { p0, p1, p2, p3 },
      ...(summary ? { summary } : {}),
      ...(notRunReason ? { not_run_reason: notRunReason } : {}),
    },
  };
}

module.exports = {
  assertSafeOutDir,
  hasExclusionCue,
  indexTokens,
  parseFrontmatterFields,
  scanActivationIndex,
  checkMultiHostProjections,
  runStagePatch,
  runApply,
  runRollback,
  runWorkspaceInit,
  runWorkspaceClean,
  runReviewRecord,
  validateReviewReceipt,
};

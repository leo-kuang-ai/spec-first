'use strict';

const fs = require('node:fs');
const path = require('node:path');

const INDEX_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'when', 'into', 'your', 'only',
  'use', 'used', 'using', 'skill', 'skills', 'workflow', 'workflows', 'agent', 'agents',
  'task', 'tasks', 'file', 'files', 'code', 'project', 'repo', 'repository', 'source',
  'mode', 'plan', 'apply', 'run', 'check', 'checks', 'real', 'existing', 'new', 'not',
  'for', 'against', 'about', 'after', 'before', 'without', 'through', 'route', 'routes',
]);

const toPosix = (p) => p.split(path.sep).join('/');

function parseFrontmatterFields(content) {
  const m = String(content || '').match(/^---\r?\n([\s\S]*?\r?\n)---(?:\r?\n|$)/);
  if (!m) return { hasFrontmatter: false, name: '', description: '', argumentHint: '' };
  const block = m[1];
  const readField = (key) => {
    const re = new RegExp(`^${key}:\\s*(.*)$`, 'm');
    const hit = block.match(re);
    if (!hit) return '';
    let val = hit[1].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    return val.trim();
  };
  return {
    hasFrontmatter: true,
    name: readField('name'),
    description: readField('description'),
    argumentHint: readField('argument-hint'),
  };
}

function indexTokens(text) {
  return [...new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !INDEX_STOPWORDS.has(w)),
  )];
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
    const hasExclusionCue = /\b(?:do not|don't|never|exclude|instead|route\b.*\bto|stays with|not for)\b/i.test(desc);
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
      has_exclusion_cue: hasExclusionCue,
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
    if (isSameOrInside(outCanon, rootCanon) || isSameOrInside(rootCanon, outCanon)) {
      return `unsafe_out_dir: --out-dir "${outDir}" overlaps protected directory "${root}"`;
    }
  }
  return '';
}

function checkMultiHostProjections(repoRoot, scannedFiles) {
  // Always load adapters from the trusted installed spec-first package (never require() target repo code).
  const adapterEntry = path.resolve(__dirname, '../../../src/cli/adapters/index.js');
  if (!fs.existsSync(adapterEntry)) {
    return { status: 'unavailable', reason: 'no_trusted_adapters', platforms_checked: [], issues: [] };
  }
  let adapters;
  try {
    adapters = require(adapterEntry);
  } catch (err) {
    return { status: 'unavailable', reason: `adapter_load_error: ${err.message}`, platforms_checked: [], issues: [] };
  }
  if (typeof adapters.getSupportedPlatforms !== 'function' || typeof adapters.getAdapter !== 'function') {
    return { status: 'unavailable', reason: 'invalid_adapter_registry', platforms_checked: [], issues: [] };
  }
  const platforms = adapters.getSupportedPlatforms();
  const skillEntries = (scannedFiles || []).filter((f) => /^skills\/[^/]+\/SKILL\.md$/i.test(f.path));
  const issues = [];
  for (const entry of skillEntries) {
    const skillName = entry.path.split('/')[1];
    let raw = '';
    try { raw = fs.readFileSync(path.join(repoRoot, entry.path), 'utf8'); } catch { continue; }
    const origFm = parseFrontmatterFields(raw);
    const hintTokens = origFm.argumentHint
      ? [...new Set((origFm.argumentHint.match(/\b[a-z][a-z0-9_-]*:/gi) || []).map((t) => t.toLowerCase()))]
      : [];
    for (const platform of platforms) {
      const adapter = adapters.getAdapter(platform);
      if (!adapter || typeof adapter.transformSkillContent !== 'function') continue;
      let projected;
      try {
        projected = adapter.transformSkillContent(raw, { skillName, relativePath: 'SKILL.md' });
      } catch (err) {
        issues.push({ path: entry.path, platform, code: 'projection_transform_error', detail: err.message });
        continue;
      }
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
    }
  }
  return { status: 'checked', platforms_checked: platforms, issues };
}

function readBufferSafeLocal(filePath) {
  try {
    const st = fs.lstatSync(filePath);
    if (st.isSymbolicLink()) return { ok: false, code: 'SYMLINK' };
    if (!st.isFile()) return { ok: false, code: 'NOT_A_FILE' };
    return { ok: true, buf: fs.readFileSync(filePath) };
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
  const resolvedRepo = path.resolve(repoRoot);
  const resolvedStaged = path.resolve(stagedRoot);
  const resolvedOut = path.resolve(outDir);
  const isInside = (child, parent) => child === parent || child.startsWith(parent + path.sep);
  if (isInside(resolvedOut, resolvedRepo) || isInside(resolvedOut, resolvedStaged)) {
    return reject('invalid_arguments: --out-dir must be outside both --repo and --staged because stage-patch replaces its contents');
  }
  const bl = readBaselineDoc(baselinePath);
  if (!bl.ok) return reject(bl.error);
  const base = bl.base;
  let routesContract = null;
  if (base.tier_basis && base.tier_basis.routes_contract && base.tier_basis.routes_contract.path) {
    const lc = loadRoutesContract(base.tier_basis.routes_contract.path, stagedRoot);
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

  const curMap = new Map();
  for (const item of [...(stagedScan.files || []), ...(stagedScan.code_files || [])]) {
    if (item && typeof item.path === 'string') curMap.set(item.path, item.sha256);
  }
  for (const ref of (stagedScan.external_entry_refs || [])) {
    if (ref && typeof ref.path === 'string' && !ref.outside_repo && ref.sha256) curMap.set(ref.path, ref.sha256);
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

  const unsafeMsg = assertSafeOutDir(resolvedOut, [repoRoot, stagedRoot]);
  if (unsafeMsg) return reject(unsafeMsg);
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
    writeFileAtomic(dstAbs, rf.buf);
    writtenFiles.push({ path: rel, sha256: sha256(rf.buf), bytes: rf.buf.length });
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
    toApply.push({
      path: rel,
      action: baseHash === null ? 'add' : 'modify',
      baseline_sha256: baseHash,
      applied_sha256: candHash,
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
      writeFileAtomic(targetAbs, item.candBuf);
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
        writeFileAtomic(targetAbs, Buffer.from(entry.original_base64, 'base64'));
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
      writeFileAtomic(targetAbs, Buffer.from(entry.original_base64, 'base64'));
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

module.exports = {
  assertSafeOutDir,
  parseFrontmatterFields,
  scanActivationIndex,
  checkMultiHostProjections,
  runStagePatch,
  runApply,
  runRollback,
};

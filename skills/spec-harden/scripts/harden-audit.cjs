'use strict';

const fs = require('node:fs');
const path = require('node:path');

const toPosix = (p) => String(p || '').split(path.sep).join('/');

const AUDIT_UNREVIEWED_BASES = new Set(['', 'static_inventory_only', 'stale_after_source_edit']);
const AUDIT_DEFAULT_REASONS = new Set([
  'audit-gen inventories the file but does not establish behavioral evidence',
  'Source file hash changed since prior audit; prior evidence is invalidated until re-verified',
]);
const AUDIT_EVIDENCE_TIERS = new Set(['[CODE]', '[EVAL]', '[BLIND]']);
const AUDIT_DISPOSITIONS = new Set(['retain', 'modify', 'merge', 'move_on_demand', 'delete_candidate', 'protect', 'evidence_missing']);

function classifyPackageSurface(p) {
  const rel = String(p || '').replace(/\\/g, '/');
  return rel.endsWith('/SKILL.md') || rel === 'SKILL.md' ? 'entry'
    : /(?:^|\/)(?:test|tests|evals)(?:\/|$)/.test(rel) ? 'test_or_eval'
    : rel.includes('/scripts/') ? 'script'
    : rel.includes('/contracts/') || /(?:contract|schema)[^/]*\.(?:json|ya?ml)$/i.test(rel) ? 'contract'
    : rel.includes('/assets/') ? 'asset'
    : rel.includes('/references/') ? 'reference'
    : /(?:NOTICE|LICENSE|README|docs?\/)/i.test(rel) ? 'notice_or_docs' : 'other';
}

function classifyOptimizationWave(surface, runtimeTier) {
  if (surface === 'entry') return { wave: 1, wave_name: 'entry_and_discovery' };
  if (surface === 'reference' && (runtimeTier === 'tier1_entry' || runtimeTier === 'tier2_hot_ref')) {
    return { wave: 2, wave_name: 'hot_references' };
  }
  if (surface === 'reference') return { wave: 3, wave_name: 'conditional_refs_and_agents' };
  if (surface === 'script' || surface === 'contract' || surface === 'asset') {
    return { wave: 4, wave_name: 'scripts_and_contracts' };
  }
  if (surface === 'test_or_eval') return { wave: 5, wave_name: 'evals_and_tests' };
  return { wave: 6, wave_name: 'notices_and_docs' };
}

function summarizePackageSurfaces(doc, isExempt = () => false) {
  const seen = new Map();
  for (const item of [...(doc && Array.isArray(doc.files) ? doc.files : []), ...(doc && Array.isArray(doc.code_files) ? doc.code_files : [])]) {
    if (!item || typeof item.path !== 'string' || isExempt(item.path)) continue;
    if (!seen.has(item.path)) seen.set(item.path, Number(item.bytes || 0));
  }
  const bySurface = {};
  let totalBytes = 0;
  for (const [rel, bytes] of seen.entries()) {
    const surface = classifyPackageSurface(rel);
    if (!bySurface[surface]) bySurface[surface] = { files: 0, bytes: 0 };
    bySurface[surface].files += 1;
    bySurface[surface].bytes += bytes;
    totalBytes += bytes;
  }
  return { total_files: seen.size, total_bytes: totalBytes, by_surface: bySurface };
}

function diffPackageSurfaces(basePkg, curPkg) {
  const surfaces = [...new Set([...Object.keys(basePkg.by_surface), ...Object.keys(curPkg.by_surface)])].sort();
  const out = {};
  for (const surface of surfaces) {
    const b = basePkg.by_surface[surface] || { files: 0, bytes: 0 };
    const c = curPkg.by_surface[surface] || { files: 0, bytes: 0 };
    out[surface] = {
      baseline_files: b.files,
      current_files: c.files,
      baseline_bytes: b.bytes,
      current_bytes: c.bytes,
      byte_delta: c.bytes - b.bytes,
    };
  }
  return out;
}

function runAuditGen(opts, deps) {
  const {
    schemaVersion,
    defaultOptimizationGoal,
    loadRoutesContract,
    readJsonSafe,
    runScan,
    sha256,
    estimateTokens,
  } = deps;
  let routesContract = opts.routesContract || null;
  if (!routesContract && opts.routesPath) {
    const resolvedRoutes = path.isAbsolute(opts.routesPath)
      ? opts.routesPath
      : (fs.existsSync(path.resolve(opts.repoRoot, opts.routesPath))
        ? path.resolve(opts.repoRoot, opts.routesPath)
        : path.resolve(opts.routesPath));
    const lc = loadRoutesContract(resolvedRoutes, opts.repoRoot);
    if (!lc.ok) {
      return { exitCode: 2, output: { schema_version: schemaVersion, mode: 'audit-gen', status: 'rejected', error: `invalid_routes_contract: ${lc.detail}` } };
    }
    routesContract = lc;
  }
  let priorLedgerByPath = null;
  if (opts.carryOverPath) {
    const parsedPrior = readJsonSafe(opts.carryOverPath, 'carry_over_audit');
    if (!parsedPrior.ok) {
      return { exitCode: 2, output: { schema_version: schemaVersion, mode: 'audit-gen', status: 'rejected', error: `invalid_carry_over_audit: ${parsedPrior.error}` } };
    }
    const priorDoc = parsedPrior.data;
    if (!priorDoc || priorDoc.mode !== 'audit-gen' || !Array.isArray(priorDoc.coverage_ledger)) {
      return { exitCode: 2, output: { schema_version: schemaVersion, mode: 'audit-gen', status: 'rejected', error: 'invalid_carry_over_audit: expected an audit-gen JSON with coverage_ledger' } };
    }
    priorLedgerByPath = new Map();
    for (const row of priorDoc.coverage_ledger) {
      if (row && typeof row.path === 'string' && row.path) priorLedgerByPath.set(row.path, row);
    }
  }
  const scan = runScan({ ...opts, routesContract, optimizationGoal: opts.optimizationGoal || defaultOptimizationGoal });
  const candidates = scan.files
    .filter((f) => f.anchored_headings.length > 0 || f.bytes >= 8192)
    .sort((a, b) => Number(b.anchored_headings.length > 0) - Number(a.anchored_headings.length > 0)
      || b.bytes - a.bytes);
  const retestQueue = candidates.slice(0, 25)
    .map((f) => ({ path: f.path, bytes: f.bytes, runtime_tier: f.runtime_tier, anchored_headings: f.anchored_headings, reason: f.anchored_headings.length ? 'retest_legacy_anchors_on_new_model' : 'bloated_skill_reablation' }));
  const markdown = new Map(scan.files.map((f) => [f.path, f]));
  const ruleDecay = Array.isArray(scan.rule_decay_inventory) ? scan.rule_decay_inventory : [];

  // 聚合全包单文件诊断信号，辅助强模型适配、精简压缩与分波排序
  const compensatingByPath = new Map();
  const invariantByPath = new Map();
  for (const r of ruleDecay) {
    if (r.rule_class === 'compensating') compensatingByPath.set(r.path, (compensatingByPath.get(r.path) || 0) + 1);
    else if (r.rule_class === 'invariant') invariantByPath.set(r.path, (invariantByPath.get(r.path) || 0) + 1);
  }
  const hygieneByPath = new Map();
  for (const h of scan.prompt_hygiene || []) hygieneByPath.set(h.path, (hygieneByPath.get(h.path) || 0) + 1);
  const codeShadowSet = new Set((scan.code_shadow_candidates_top10 || []).map((c) => c.path));
  const duplicateSet = new Set((scan.duplicates_top10 || []).flatMap((d) => d.files || []));
  const orphanSet = new Set((scan.true_orphans_top15 || []).map((o) => o.path));
  const siblingDirSet = new Set((scan.sibling_clusters_top10 || []).map((s) => s.dir));
  const brittleBySkill = new Map();
  for (const bt of scan.brittle_test_coupling || []) {
    for (const sk of bt.referenced_skills || []) brittleBySkill.set(sk, (brittleBySkill.get(sk) || 0) + 1);
  }

  const activationByPath = new Map((scan.activation_index || []).map((a) => [a.path, a]));
  const buildSignals = (relPath, md) => {
    const dir = toPosix(path.dirname(relPath));
    const skMatch = relPath.match(/^skills\/([^/]+)\//);
    const skillName = skMatch ? skMatch[1] : '';
    const act = activationByPath.get(relPath);
    return {
      anchored_headings_count: md ? (md.anchored_headings || []).length : 0,
      compensating_rules_count: compensatingByPath.get(relPath) || 0,
      invariant_rules_count: invariantByPath.get(relPath) || 0,
      prompt_hygiene_count: hygieneByPath.get(relPath) || 0,
      large_fenced_blocks_count: md ? Number(md.large_fenced_blocks_count || 0) : 0,
      fenced_bytes: md ? Number(md.fenced_bytes || 0) : 0,
      code_shadow: codeShadowSet.has(relPath),
      duplicate_overlap: duplicateSet.has(relPath),
      sibling_boilerplate: Boolean(md && siblingDirSet.has(dir)),
      is_orphan: orphanSet.has(relPath),
      brittle_tests_count: relPath.endsWith('/SKILL.md') && skillName ? (brittleBySkill.get(skillName) || 0) : 0,
      discovery_missing_exclusion: Boolean(act && !act.has_exclusion_cue),
      discovery_sibling_overlaps: act ? (act.sibling_overlaps || []).length : 0,
    };
  };

  const ledgerMap = new Map();
  const defaultEvidenceTier = () => '[BLIND]';
  const defaultNextAction = 'Collect task, code, or probe evidence and assign a disposition before closeout';
  const makeLedgerRow = (relPath, bytes, digest, md) => {
    const surface = classifyPackageSurface(relPath);
    const runtimeTier = md?.runtime_tier || null;
    const { wave, wave_name } = classifyOptimizationWave(surface, runtimeTier);
    return {
      path: relPath,
      bytes,
      est_tokens: md?.est_tokens ?? null,
      sha256: digest || null,
      surface,
      wave,
      wave_name,
      runtime_tier: runtimeTier,
      signals: buildSignals(relPath, md),
      evidence_tier: defaultEvidenceTier(),
      evidence_basis: 'static_inventory_only',
      disposition: 'evidence_missing',
      owner: null,
      source_ref: null,
      next_action: defaultNextAction,
      reason: 'audit-gen inventories the file but does not establish behavioral evidence',
    };
  };

  const exemptSet = new Set(Array.isArray(opts.exemptPaths) ? opts.exemptPaths.map((p) => toPosix(p)) : []);
  for (const f of scan.code_files || []) {
    if (exemptSet.has(f.path)) continue;
    ledgerMap.set(f.path, makeLedgerRow(f.path, f.bytes, f.sha256, markdown.get(f.path)));
  }
  // 把范围内 Skill 的 evals/ 文件一并纳入台账，避免 test_or_eval 漏计
  for (const rp of Object.keys(scan.ruler_hashes || {})) {
    if (ledgerMap.has(rp) || exemptSet.has(rp)) continue;
    const inScopeEval = scan.scope.normalized_paths.length === 0
      || scan.scope.normalized_paths.some((sp) => rp === sp || rp.startsWith(`${sp}/`));
    if (!inScopeEval) continue;
    let sz = 0;
    try { sz = fs.statSync(path.join(opts.repoRoot, rp)).size; } catch {}
    let digest = null;
    try { digest = sha256(fs.readFileSync(path.join(opts.repoRoot, rp))); } catch {}
    ledgerMap.set(rp, makeLedgerRow(rp, sz, digest, markdown.get(rp)));
  }

  let carryOverSummary = null;
  if (priorLedgerByPath) {
    let carriedUnchanged = 0;
    let carriedStaleUnresolved = 0;
    let invalidatedChanged = 0;
    const addedFiles = [];
    for (const row of ledgerMap.values()) {
      const prior = priorLedgerByPath.get(row.path);
      if (!prior) {
        addedFiles.push(row.path);
        continue;
      }
      if (prior.stale_due_to_edit === true) {
        // 绝不静默洗白前序未重验的 stale 行：无论原 disposition 如何都保持失效并保留溯源
        row.evidence_tier = '[BLIND]';
        row.evidence_basis = 'stale_after_source_edit';
        row.disposition = 'evidence_missing';
        row.stale_due_to_edit = true;
        row.prior_sha256 = prior.prior_sha256 || prior.sha256 || null;
        row.prior_evidence_tier = prior.prior_evidence_tier ?? prior.evidence_tier ?? null;
        row.prior_disposition = prior.prior_disposition ?? prior.disposition ?? null;
        row.owner = prior.owner ?? null;
        row.source_ref = null;
        row.next_action = 'Re-verify edited file with fresh task, code, or probe evidence and reassign disposition';
        row.reason = 'Source file hash changed since prior audit; prior evidence is invalidated until re-verified';
        carriedStaleUnresolved += 1;
      } else if (prior.sha256 && row.sha256 && prior.sha256 === row.sha256 && prior.disposition && prior.disposition !== 'evidence_missing') {
        row.evidence_tier = prior.evidence_tier;
        row.evidence_basis = prior.evidence_basis;
        row.disposition = prior.disposition;
        row.owner = prior.owner ?? null;
        row.source_ref = prior.source_ref ?? null;
        row.next_action = prior.next_action ?? null;
        row.reason = prior.reason ?? null;
        if (prior.positive_probe_ref !== undefined) row.positive_probe_ref = prior.positive_probe_ref;
        if (prior.adversarial_probe_ref !== undefined) row.adversarial_probe_ref = prior.adversarial_probe_ref;
        carriedUnchanged += 1;
      } else if (prior.sha256 && row.sha256 && prior.sha256 !== row.sha256) {
        row.evidence_tier = '[BLIND]';
        row.evidence_basis = 'stale_after_source_edit';
        row.disposition = 'evidence_missing';
        row.stale_due_to_edit = true;
        row.prior_sha256 = prior.sha256;
        row.prior_evidence_tier = prior.evidence_tier ?? null;
        row.prior_disposition = prior.disposition ?? null;
        row.owner = prior.owner ?? null;
        row.source_ref = null;
        row.next_action = 'Re-verify edited file with fresh task, code, or probe evidence and reassign disposition';
        row.reason = 'Source file hash changed since prior audit; prior evidence is invalidated until re-verified';
        invalidatedChanged += 1;
      }
    }
    const removedFiles = [...priorLedgerByPath.keys()].filter((p) => !ledgerMap.has(p)).sort();
    carryOverSummary = {
      prior_path: path.resolve(opts.carryOverPath),
      carried_unchanged: carriedUnchanged,
      carried_stale_unresolved: carriedStaleUnresolved,
      invalidated_changed: invalidatedChanged,
      added_files: addedFiles.sort(),
      removed_files: removedFiles,
    };
  }

  const coverage_ledger = [...ledgerMap.values()].sort((a, b) => a.path.localeCompare(b.path));
  const sourceInventoryDigest = sha256(JSON.stringify(coverage_ledger.map((row) => ({ path: row.path, bytes: row.bytes, sha256: row.sha256 }))));
  const targetModel = opts.targetModel || '';
  const ablationCandidates = ruleDecay
    .filter((r) => r.rule_class === 'compensating')
    .map((r) => ({
      ...r,
      cross_generation: null,
      model_changed: Boolean(targetModel && r.added_for !== 'unspecified' && r.added_for.toLowerCase() !== targetModel.toLowerCase()),
      evidence_status: 'ablation_not_run',
      est_tokens: estimateTokens(r.preview),
    }))
    .sort((a, b) => Number(b.model_changed) - Number(a.model_changed) || b.block_bytes - a.block_bytes);

  const bySurface = {};
  const byWave = {};
  let totalPkgBytes = 0;
  let totalPkgEstTokens = 0;
  let largeFencedTotal = 0;
  const optimizationBacklog = [];
  for (const row of coverage_ledger) {
    totalPkgBytes += row.bytes;
    if (typeof row.est_tokens === 'number') totalPkgEstTokens += row.est_tokens;
    if (row.signals && row.signals.large_fenced_blocks_count > 0) largeFencedTotal += row.signals.large_fenced_blocks_count;
    if (!bySurface[row.surface]) bySurface[row.surface] = { files: 0, bytes: 0, est_tokens: 0 };
    bySurface[row.surface].files += 1;
    bySurface[row.surface].bytes += row.bytes;
    if (typeof row.est_tokens === 'number') bySurface[row.surface].est_tokens += row.est_tokens;
    const wk = `wave${row.wave}_${row.wave_name}`;
    if (!byWave[wk]) byWave[wk] = { wave: row.wave, wave_name: row.wave_name, files: 0, bytes: 0, est_tokens: 0 };
    byWave[wk].files += 1;
    byWave[wk].bytes += row.bytes;
    if (typeof row.est_tokens === 'number') byWave[wk].est_tokens += row.est_tokens;

    const reasons = [];
    const s = row.signals || {};
    if (s.discovery_sibling_overlaps > 0) reasons.push('discovery_routing_overlap');
    if (s.discovery_missing_exclusion) reasons.push('discovery_missing_exclusion_cue');
    if (s.prompt_hygiene_count > 0) reasons.push('prompt_hygiene_finding');
    if (s.compensating_rules_count > 0) reasons.push('compensating_rule_ablation');
    if (s.code_shadow) reasons.push('code_shadow_sink_candidate');
    if (s.duplicate_overlap) reasons.push('duplicate_paragraph_overlap');
    if (s.sibling_boilerplate) reasons.push('sibling_boilerplate_cluster');
    if (s.large_fenced_blocks_count > 0) reasons.push('large_fenced_template_bloat');
    if (s.is_orphan) reasons.push('orphan_review_candidate');
    if ((row.runtime_tier === 'tier1_entry' || row.runtime_tier === 'tier2_hot_ref') && row.bytes >= 12288) reasons.push('hot_file_oversized');
    if (reasons.length > 0) {
      optimizationBacklog.push({
        path: row.path,
        surface: row.surface,
        wave: row.wave,
        wave_name: row.wave_name,
        runtime_tier: row.runtime_tier,
        bytes: row.bytes,
        est_tokens: row.est_tokens,
        reasons,
      });
    }
  }
  optimizationBacklog.sort((a, b) => a.wave - b.wave || b.reasons.length - a.reasons.length || b.bytes - a.bytes);
  const packageSummary = {
    total_files: coverage_ledger.length,
    total_bytes: totalPkgBytes,
    total_est_tokens: totalPkgEstTokens,
    hot_bytes: scan.summary.active_hot_bytes,
    hot_est_tokens: scan.summary.active_hot_est_tokens,
    cold_bytes: Math.max(0, totalPkgBytes - scan.summary.active_hot_bytes),
    compensating_rules_total: ablationCandidates.length,
    prompt_hygiene_total: (scan.prompt_hygiene || []).length,
    large_fenced_blocks_total: largeFencedTotal,
    duplicate_wasted_bytes: scan.summary.duplicate_wasted_bytes,
    backlog_files_count: optimizationBacklog.length,
    by_surface: bySurface,
    by_wave: byWave,
  };

  return {
    exitCode: 0,
    output: {
      schema_version: schemaVersion,
      mode: 'audit-gen',
      optimization_goal: scan.optimization_goal,
      target_model: targetModel || null,
      scope: scan.scope,
      routes_source: scan.routes_source,
      source_inventory_digest: sourceInventoryDigest,
      note: 'Model-name differences are review triggers, with generation and capability unverified. Static coverage ledger and anchor/size retest queue only; rerank by failure, impact and frequency from real evidence, assign dispositions, then run bench/evals before retiring any clause.',
      tier_basis: scan.tier_basis,
      package_summary: packageSummary,
      ...(carryOverSummary ? { carry_over_summary: carryOverSummary } : {}),
      activation_index: scan.activation_index || [],
      rule_decay_inventory: ruleDecay,
      ablation_candidates: ablationCandidates,
      optimization_backlog: optimizationBacklog,
      total_files: coverage_ledger.length,
      coverage_ledger,
      total_candidates: candidates.length,
      expired_exceptions: scan.exceptions.expired,
      eval_blind_spots: scan.eval_suite_inventory.filter((e) => e.blind_spot_risk === 'high'),
      retest_queue: retestQueue,
    },
  };
}

function runAuditSeal(opts, deps) {
  const { schemaVersion, defaultOptimizationGoal, readJsonSafe, sha256 } = deps;
  if (!opts.auditPath) {
    return { exitCode: 2, output: { schema_version: schemaVersion, mode: 'audit-seal', status: 'rejected', error: 'invalid_arguments: audit-seal requires --audit <audit-gen.json>' } };
  }
  const parsed = readJsonSafe(opts.auditPath, 'audit');
  if (!parsed.ok) return { exitCode: 2, output: { schema_version: schemaVersion, mode: 'audit-seal', status: 'rejected', error: parsed.error } };
  const audit = parsed.data;
  if (audit.schema_version !== schemaVersion || audit.mode !== 'audit-gen' || !Array.isArray(audit.coverage_ledger)) {
    return { exitCode: 2, output: { schema_version: schemaVersion, mode: 'audit-seal', status: 'rejected', error: 'audit_invalid: expected an audit-gen JSON with coverage_ledger' } };
  }
  const scopePaths = Array.isArray(audit.scope?.normalized_paths) ? audit.scope.normalized_paths : [];
  const rawRoutesPath = typeof audit.routes_source?.path === 'string' && audit.routes_source.path ? audit.routes_source.path : '';
  const routesPath = rawRoutesPath
    ? (path.isAbsolute(rawRoutesPath) ? rawRoutesPath : path.resolve(opts.repoRoot, rawRoutesPath))
    : '';
  // 若台账文件恰好位于被检目录内，自动豁免该控制文件本身，避免自引漂移
  const auditRel = toPosix(path.relative(path.resolve(opts.repoRoot), path.resolve(opts.auditPath)));
  const exemptPaths = [...(Array.isArray(opts.exemptPaths) ? opts.exemptPaths : [])];
  if (auditRel && !auditRel.startsWith('..') && !path.isAbsolute(auditRel)) exemptPaths.push(auditRel);
  let freshRes;
  try {
    freshRes = runAuditGen({
      repoRoot: opts.repoRoot,
      scopePaths,
      preset: audit.scope?.preset || 'spec-first',
      routesPath,
      exemptPaths,
      optimizationGoal: audit.optimization_goal || defaultOptimizationGoal,
      targetModel: audit.target_model || '',
    }, deps);
  } catch (err) {
    return { exitCode: 2, output: { schema_version: schemaVersion, mode: 'audit-seal', status: 'rejected', error: `audit_refresh_failed: ${err.message || err}` } };
  }
  if (!freshRes || freshRes.exitCode !== 0 || !freshRes.output || !Array.isArray(freshRes.output.coverage_ledger)) {
    return {
      exitCode: 2,
      output: {
        schema_version: schemaVersion,
        mode: 'audit-seal',
        status: 'rejected',
        error: `audit_refresh_failed: ${(freshRes && freshRes.output && freshRes.output.error) || 'unable to refresh current package inventory'}`,
      },
    };
  }
  const fresh = freshRes.output;
  const sourceDigest = sha256(JSON.stringify(fresh.coverage_ledger.map((row) => ({ path: row.path, bytes: row.bytes, sha256: row.sha256 }))));
  const errors = [];
  if (audit.routes_source && typeof audit.routes_source.sha256 === 'string' && fresh.routes_source?.sha256
    && audit.routes_source.sha256 !== fresh.routes_source.sha256) {
    errors.push(`audit_routes_contract_changed: routes contract "${rawRoutesPath}" changed since audit-gen; rerun audit-gen before sealing`);
  }
  if (typeof audit.source_inventory_digest !== 'string' || !/^[a-f0-9]{64}$/i.test(audit.source_inventory_digest)) {
    errors.push('audit_inventory_digest_missing: audit JSON must include a valid 64-hex source_inventory_digest');
  } else if (audit.source_inventory_digest !== sourceDigest) {
    errors.push('audit_inventory_stale: source files changed since audit-gen; rerun audit-gen before sealing');
  }
  const freshByPath = new Map(fresh.coverage_ledger.map((row) => [row.path, row]));
  const seen = new Set();
  for (const row of audit.coverage_ledger) {
    if (!row || typeof row.path !== 'string' || !row.path) {
      errors.push('ledger_row_invalid: every row needs a repository-relative path');
      continue;
    }
    if (seen.has(row.path)) errors.push(`ledger_duplicate_path: ${row.path}`);
    seen.add(row.path);
    const current = freshByPath.get(row.path);
    if (!current) {
      errors.push(`ledger_path_missing: ${row.path} is not in the current package inventory`);
    } else if (!current.sha256) {
      errors.push(`ledger_file_unreadable: ${row.path} could not be hashed from current source`);
    } else if (typeof row.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(row.sha256)) {
      errors.push(`ledger_sha256_missing: ${row.path} must carry a valid 64-hex sha256 matching current source`);
    } else if (row.sha256 !== current.sha256) {
      errors.push(`ledger_file_changed: ${row.path} differs from the audited source`);
    }
    if (row.stale_due_to_edit === true) {
      errors.push(`ledger_row_stale_after_edit: ${row.path} was edited after prior evidence and must be re-verified`);
    }
    if (!AUDIT_EVIDENCE_TIERS.has(row.evidence_tier)) errors.push(`ledger_evidence_tier_invalid: ${row.path}`);
    if (!AUDIT_DISPOSITIONS.has(row.disposition)) errors.push(`ledger_disposition_invalid: ${row.path}`);
    if (row.disposition === 'evidence_missing') errors.push(`ledger_evidence_missing: ${row.path}`);
    if (row.evidence_tier === '[BLIND]') {
      const reasonStr = typeof row.reason === 'string' ? row.reason.trim() : '';
      if (!reasonStr || AUDIT_DEFAULT_REASONS.has(reasonStr)) {
        errors.push(`ledger_blind_reason_missing: ${row.path} requires an explicit review reason (stock audit-gen placeholder is not accepted)`);
      }
    }
    // 反橡皮图章门禁：所有非 evidence_missing 行（含 [BLIND]）都必须给出审阅后的 evidence_basis；[CODE]/[EVAL] 还必须附带可回源 source_ref
    if (row.disposition && row.disposition !== 'evidence_missing') {
      const basis = typeof row.evidence_basis === 'string' ? row.evidence_basis.trim() : '';
      if (AUDIT_UNREVIEWED_BASES.has(basis)) {
        errors.push(`ledger_evidence_basis_unreviewed: ${row.path} claims ${row.evidence_tier}/${row.disposition} while evidence_basis is "${basis || '<empty>'}"`);
      }
      if ((row.evidence_tier === '[CODE]' || row.evidence_tier === '[EVAL]')
        && (typeof row.source_ref !== 'string' || !row.source_ref.trim())) {
        errors.push(`ledger_evidence_source_ref_missing: ${row.path} claims ${row.evidence_tier} without a verifiable source_ref`);
      }
    }
    if (!['retain', 'protect'].includes(row.disposition)) {
      for (const field of ['owner', 'source_ref', 'next_action']) {
        if (typeof row[field] !== 'string' || !row[field].trim()) errors.push(`ledger_${field}_missing: ${row.path}`);
      }
    }
    if (row.evidence_tier === '[BLIND]' && row.disposition === 'delete_candidate') {
      const pos = typeof row.positive_probe_ref === 'string' ? row.positive_probe_ref.trim() : '';
      const adv = typeof row.adversarial_probe_ref === 'string' ? row.adversarial_probe_ref.trim() : '';
      if (!pos || !adv || pos === adv) {
        errors.push(`blind_delete_probe_missing: ${row.path} needs distinct positive_probe_ref and adversarial_probe_ref`);
      }
    }
  }
  for (const row of fresh.coverage_ledger) if (!seen.has(row.path)) errors.push(`ledger_row_missing: ${row.path}`);
  const counts = {};
  const evidenceTierCounts = { '[CODE]': 0, '[EVAL]': 0, '[BLIND]': 0 };
  const waveCounts = {};
  for (const row of audit.coverage_ledger) {
    if (!row || typeof row !== 'object') continue;
    counts[row.disposition] = (counts[row.disposition] || 0) + 1;
    if (AUDIT_EVIDENCE_TIERS.has(row.evidence_tier)) evidenceTierCounts[row.evidence_tier] += 1;
    const current = freshByPath.get(row.path);
    const wKey = current ? `wave${current.wave}_${current.wave_name}` : 'unknown';
    waveCounts[wKey] = (waveCounts[wKey] || 0) + 1;
  }
  const canonicalRows = [...audit.coverage_ledger]
    .filter((r) => r && typeof r.path === 'string')
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((r) => ({
      path: r.path,
      sha256: r.sha256 || null,
      evidence_tier: r.evidence_tier || null,
      evidence_basis: r.evidence_basis || null,
      disposition: r.disposition || null,
      owner: r.owner || null,
      source_ref: r.source_ref || null,
      next_action: r.next_action || null,
      reason: r.reason || null,
      positive_probe_ref: r.positive_probe_ref || null,
      adversarial_probe_ref: r.adversarial_probe_ref || null,
    }));
  const ledgerSha256 = sha256(JSON.stringify(canonicalRows));
  return {
    exitCode: errors.length > 0 ? 1 : 0,
    output: {
      schema_version: schemaVersion,
      mode: 'audit-seal',
      status: errors.length > 0 ? 'incomplete' : 'sealed',
      package_scope: scopePaths,
      total_files: fresh.coverage_ledger.length,
      disposition_counts: counts,
      evidence_tier_counts: evidenceTierCounts,
      wave_counts: waveCounts,
      package_summary: fresh.package_summary,
      source_inventory_digest: sourceDigest,
      ledger_sha256: ledgerSha256,
      unresolved: errors,
      evidence_status: errors.length > 0 ? 'incomplete' : 'complete',
    },
  };
}

module.exports = {
  classifyPackageSurface,
  classifyOptimizationWave,
  summarizePackageSurfaces,
  diffPackageSurfaces,
  runAuditGen,
  runAuditSeal,
};

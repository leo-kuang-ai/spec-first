'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');

const { parseFrontmatterFields, assertSafeOutDir, hasExclusionCue, indexTokens } = require('./harden-ops.cjs');
const { sanitizeMetrics, metricMean, DEFAULT_PARETO_TOLERANCE_PCT } = require('./probe-results.cjs');

const toPosix = (p) => p.split(path.sep).join('/');

const CATALOG_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'when', 'into', 'your', 'only',
  'use', 'used', 'using', 'skill', 'skills', 'workflow', 'workflows', 'agent', 'agents',
  'task', 'tasks', 'file', 'files', 'code', 'project', 'repo', 'repository', 'source',
  'mode', 'plan', 'apply', 'run', 'check', 'checks', 'real', 'existing', 'new', 'not',
  'against', 'about', 'after', 'before', 'without', 'through', 'route', 'routes', 'user',
  'users', 'work', 'make', 'help', 'should', 'must', 'also', 'each', 'more', 'other',
]);

function tokenizeCatalogText(text) {
  return indexTokens(text).filter((w) => !CATALOG_STOPWORDS.has(w));
}

// ============================================================================
// 1. Rule Decay & Model-Generation Metadata Parser
//    Syntax: <!-- harden-rule: class=compensating|invariant added_for=<model> [recheck=<trigger>] -->
// ============================================================================

const RULE_DECAY_RE = /<!--\s*harden-rule:\s*([^>]+?)\s*-->/gi;

function parseRuleDecayAnnotations(content, relPath) {
  const rules = [];
  const text = String(content || '');
  const lines = text.split(/\r?\n/);
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const ch = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!inFence) { inFence = true; fenceChar = ch; fenceLen = len; }
      else if (ch === fenceChar && len >= fenceLen) { inFence = false; }
      continue;
    }
    if (inFence) continue;

    RULE_DECAY_RE.lastIndex = 0;
    let m;
    while ((m = RULE_DECAY_RE.exec(line)) !== null) {
      const attrs = {};
      for (const pair of m[1].trim().split(/\s+/)) {
        const eq = pair.indexOf('=');
        if (eq > 0) {
          attrs[pair.slice(0, eq).toLowerCase()] = pair.slice(eq + 1).replace(/^["']|["']$/g, '');
        }
      }
      const cls = (attrs.class || '').toLowerCase();
      if (cls !== 'compensating' && cls !== 'invariant') continue;
      // Measure the paragraph/section block immediately following the annotation (up to next blank line or heading)
      let blockEnd = i + 1;
      while (blockEnd < lines.length && lines[blockEnd].trim() !== '' && !/^#{1,6}\s/.test(lines[blockEnd])) {
        blockEnd += 1;
      }
      const snippet = lines.slice(i + 1, blockEnd).join('\n').trim();
      rules.push({
        path: relPath,
        line: i + 1,
        rule_class: cls,
        added_for: attrs.added_for || 'unspecified',
        recheck: attrs.recheck || (cls === 'compensating' ? 'next_model_upgrade' : 'never_without_owner'),
        block_bytes: Buffer.byteLength(snippet, 'utf8'),
        preview: snippet.slice(0, 120),
      });
    }
  }
  return rules;
}

// ============================================================================
// 2. Fresh-Source Blind A/B Runner (blind-eval)
//    - Anonymizes & shuffles Arm A / Arm B from disk (never session cache)
//    - Optional position-swap check to detect judge position bias
//    - Bridges real runner/skill-up metrics into HARDEN_METRICS_FILE
// ============================================================================

function deterministicBit(seed, key) {
  const h = crypto.createHash('sha256').update(`${seed}:${key}`).digest();
  return (h[0] & 1) === 1;
}

function runBlindEval({
  armAPath,
  armBPath,
  casesPath,
  modelProfile = null,
  modelProfileSource = null,
  runnerCmd = '',
  outDir = '',
  seed = '',
  swapOrder = false,
  timeoutMs = 120000,
  schemaVersion,
  sha256,
  writeFileAtomic,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'blind-eval', status: 'rejected', error } });
  if (!armAPath || !armBPath || !casesPath) {
    return reject('invalid_arguments: blind-eval requires --orig <arm-a-file>, --cand <arm-b-file>, and --cases <cases.json>');
  }
  if (!fs.existsSync(armAPath) || !fs.existsSync(armBPath) || !fs.existsSync(casesPath)) {
    return reject('file_not_found: --orig, --cand, and --cases must all exist on disk');
  }
  const armABuf = fs.readFileSync(armAPath);
  const armBBuf = fs.readFileSync(armBPath);
  const armAText = armABuf.toString('utf8');
  const armBText = armBBuf.toString('utf8');
  const armAHash = sha256(armABuf);
  const armBHash = sha256(armBBuf);

  let casesDoc;
  try {
    casesDoc = JSON.parse(fs.readFileSync(casesPath, 'utf8'));
  } catch (err) {
    return reject(`invalid_cases_json: ${err.message}`);
  }
  const cases = Array.isArray(casesDoc) ? casesDoc : (Array.isArray(casesDoc && casesDoc.cases) ? casesDoc.cases : null);
  if (!cases || cases.length === 0) {
    return reject('invalid_cases_json: expected non-empty array or { cases: [...] }');
  }

  const effectiveSeed = seed || crypto.randomBytes(8).toString('hex');
  const resolvedOut = outDir ? path.resolve(outDir) : '';
  if (resolvedOut) fs.mkdirSync(resolvedOut, { recursive: true });

  const blindKey = [];
  const packets = [];
  const perCaseResults = [];
  let armAWins = 0;
  let armBWins = 0;
  let ties = 0;
  let positionBiasCount = 0;

  const armAMetricsAgg = [];
  const armBMetricsAgg = [];

  for (let i = 0; i < cases.length; i += 1) {
    const c = cases[i] || {};
    const caseId = String(c.id || `case-${i + 1}`);
    const flip = deterministicBit(effectiveSeed, caseId);
    const passes = swapOrder ? [flip, !flip] : [flip];
    const passOutcomes = [];

    for (let pIdx = 0; pIdx < passes.length; pIdx += 1) {
      const isFlipped = passes[pIdx];
      const slotX = isFlipped ? { arm: 'arm_b', sha256: armBHash, text: armBText } : { arm: 'arm_a', sha256: armAHash, text: armAText };
      const slotY = isFlipped ? { arm: 'arm_a', sha256: armAHash, text: armAText } : { arm: 'arm_b', sha256: armBHash, text: armBText };
      const passId = swapOrder ? `${caseId}:pass${pIdx + 1}` : caseId;

      blindKey.push({
        pass_id: passId,
        case_id: caseId,
        slot_x: slotX.arm,
        slot_y: slotY.arm,
        slot_x_sha256: slotX.sha256,
        slot_y_sha256: slotY.sha256,
      });

      const packet = {
        pass_id: passId,
        case_id: caseId,
        category: c.category || 'general',
        prompt: c.prompt || c.input || '',
        rubric: c.rubric || c.expected || '',
        forbidden_side_effects: c.forbidden_side_effects || [],
        candidate_x: slotX.text,
        candidate_y: slotY.text,
      };
      packets.push(packet);

      if (runnerCmd) {
        const isTempWork = !resolvedOut;
        const workDir = isTempWork ? fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'harden-blind-')) : resolvedOut;
        const passHash = crypto.createHash('sha256').update(passId).digest('hex').slice(0, 8);
        const pktFile = path.join(workDir, `packet-${i + 1}-${pIdx + 1}-${passHash}.json`);
        const resFile = path.join(workDir, `result-${i + 1}-${pIdx + 1}-${passHash}.json`);
        let r;
        let parsed = null;
        try {
          fs.rmSync(resFile, { force: true });
          writeFileAtomic(pktFile, `${JSON.stringify(packet, null, 2)}\n`);
          r = spawnSync(runnerCmd, {
            shell: true,
            encoding: 'utf8',
            env: {
              ...process.env,
              HARDEN_BLIND_PACKET: pktFile,
              HARDEN_BLIND_RESULT: resFile,
              HARDEN_CASE_ID: caseId,
              ...(modelProfile ? {
                HARDEN_MODEL_PROFILE_JSON: JSON.stringify(modelProfile),
                HARDEN_MODEL_PROFILE_SHA256: sha256(JSON.stringify(modelProfile)),
              } : {}),
            },
            timeout: Number.isFinite(timeoutMs) && timeoutMs >= 1000 ? timeoutMs : 120000,
          });
          if (fs.existsSync(resFile)) {
            try { parsed = JSON.parse(fs.readFileSync(resFile, 'utf8')); } catch {}
          }
        } finally {
          if (isTempWork) fs.rmSync(workDir, { recursive: true, force: true });
        }
        if (r.status !== 0 || !parsed || typeof parsed !== 'object') {
          const errDetail = r.error ? String(r.error.message || r.error) : String(r.stderr || '').trim().slice(-240);
          return reject(`blind_runner_failed: runner exited ${r.status} on ${passId}${errDetail ? ` (${errDetail})` : ''}`);
        }
        const rawWinner = parsed.winner === undefined || parsed.winner === null ? 'tie' : String(parsed.winner).trim().toLowerCase();
        if (!['x', 'y', 'tie'].includes(rawWinner)) {
          return reject(`blind_runner_invalid_winner: expected "x", "y", or "tie" on ${passId}, got ${JSON.stringify(parsed.winner)}`);
        }
        const unblindedWinner = rawWinner === 'x' ? slotX.arm : rawWinner === 'y' ? slotY.arm : 'tie';
        const mx = sanitizeMetrics(parsed.metrics_x);
        const my = sanitizeMetrics(parsed.metrics_y);
        const armAM = isFlipped ? my : mx;
        const armBM = isFlipped ? mx : my;
        if (armAM) armAMetricsAgg.push(armAM);
        if (armBM) armBMetricsAgg.push(armBM);
        passOutcomes.push({
          pass_id: passId,
          raw_winner: rawWinner,
          unblinded_winner: unblindedWinner,
          arm_a_score: isFlipped ? parsed.score_y ?? null : parsed.score_x ?? null,
          arm_b_score: isFlipped ? parsed.score_x ?? null : parsed.score_y ?? null,
          reason: parsed.reason || '',
        });
      }
    }

    if (runnerCmd) {
      let caseWinner = passOutcomes[0].unblinded_winner;
      let biasDetected = false;
      if (swapOrder && passOutcomes.length === 2 && passOutcomes[0].unblinded_winner !== passOutcomes[1].unblinded_winner) {
        biasDetected = true;
        positionBiasCount += 1;
        caseWinner = 'position_bias_inconclusive';
        ties += 1;
      } else if (caseWinner === 'arm_a') {
        armAWins += 1;
      } else if (caseWinner === 'arm_b') {
        armBWins += 1;
      } else {
        ties += 1;
      }
      perCaseResults.push({
        case_id: caseId,
        category: c.category || 'general',
        winner: caseWinner,
        position_bias_detected: biasDetected,
        passes: passOutcomes,
      });
    }
  }

  if (resolvedOut) {
    writeFileAtomic(path.join(resolvedOut, 'blind-packets.json'), `${JSON.stringify({ schema_version: schemaVersion, packets }, null, 2)}\n`);
    writeFileAtomic(path.join(resolvedOut, 'blind-key.json'), `${JSON.stringify({ schema_version: schemaVersion, seed: effectiveSeed, mapping: blindKey }, null, 2)}\n`);
  }

  const avgMetric = (arr, field) => {
    const vals = arr.map((m) => m[field]).filter((v) => typeof v === 'number' && Number.isFinite(v));
    if (vals.length === 0) return null;
    return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(4));
  };
  const summarizeMetrics = (arr) => {
    if (arr.length === 0) return null;
    const out = {};
    for (const k of [
      'input_tokens', 'output_tokens', 'reasoning_tokens', 'cached_input_tokens', 'turns', 'cost_usd', 'tool_calls',
      'retrieval_reads', 'retrieval_required_hits', 'retrieval_wasted_reads', 'tool_result_tokens',
      'compaction_count', 'compaction_preserved_items', 'progress_checkpoint_writes',
      'progress_checkpoint_recalls', 'recovery_attempts', 'recovery_successes',
    ]) {
      const v = avgMetric(arr, k);
      if (v !== null) out[k] = v;
    }
    return Object.keys(out).length > 0 ? out : null;
  };

  const armAMetrics = summarizeMetrics(armAMetricsAgg);
  const armBMetrics = summarizeMetrics(armBMetricsAgg);

  // If invoked inside bench with HARDEN_METRICS_FILE, bridge candidate metrics automatically
  if (runnerCmd && process.env.HARDEN_METRICS_FILE && armBMetrics) {
    try {
      writeFileAtomic(process.env.HARDEN_METRICS_FILE, `${JSON.stringify(armBMetrics)}\n`);
    } catch {}
  }

  const verdict = !runnerCmd
    ? 'packets_prepared'
    : armAWins > armBWins
      ? 'arm_a_preferred'
      : armBWins > armAWins
        ? 'arm_b_preferred'
        : 'tie_or_equivalent';

  const exitCode = runnerCmd && armAWins > armBWins ? 1 : 0;

  return {
    exitCode,
    output: {
      schema_version: schemaVersion,
      mode: 'blind-eval',
      evidence_kind: 'prompt_preference',
      behavior_verified: false,
      status: runnerCmd ? 'evaluated' : 'prepared',
      ...(modelProfile ? {
        model_profile: modelProfile,
        model_profile_sha256: sha256(JSON.stringify(modelProfile)),
        model_profile_completeness: ['model_snapshot', 'reasoning_effort', 'host_runtime'].every((key) => Boolean(modelProfile[key])) ? 'complete' : 'partial',
        ...(modelProfileSource ? { model_profile_source: modelProfileSource } : {}),
      } : {}),
      seed: effectiveSeed,
      swap_order: Boolean(swapOrder),
      arm_a: { path: armAPath, sha256: armAHash },
      arm_b: { path: armBPath, sha256: armBHash },
      total_cases: cases.length,
      verdict,
      summary: runnerCmd ? {
        arm_a_wins: armAWins,
        arm_b_wins: armBWins,
        ties,
        position_bias_count: positionBiasCount,
        arm_a_metrics: armAMetrics,
        arm_b_metrics: armBMetrics,
      } : { packets_count: packets.length, out_dir: resolvedOut || null },
      ...(runnerCmd ? { results: perCaseResults } : {}),
    },
  };
}

// ============================================================================
// 3. Trace-to-Regression Miner (mine-traces)
//    Extracts historical fix/refactor regressions from git log + docs/solutions/
//    and synthesizes advisory minimal discriminating regression cases.
// ============================================================================

const CONSTRAINT_LINE_RE = /\b(?:MUST|NEVER|CRITICAL|REQUIRED|FORBIDDEN|DO NOT|fail-closed|read-only|reject|block|only|exit\s+[12]|--[a-z][a-z0-9-]+)\b/i;

function runMineTraces({
  repoRoot,
  scopePaths = [],
  outDir = '',
  maxCases = 10,
  schemaVersion,
  writeFileAtomic,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'mine-traces', status: 'rejected', error } });
  if (!repoRoot || !fs.existsSync(repoRoot)) return reject(`repo_not_found: ${repoRoot}`);
  const absRoot = path.resolve(repoRoot);
  const scopes = scopePaths.length > 0 ? scopePaths : ['skills'];
  const limit = Math.max(1, Math.min(50, Number(maxCases) || 10));

  const minedCases = [];
  const sourcesChecked = { git_commits: 0, solution_docs: 0 };

  // 1. Mine git history for fix/refactor commits touching scoped paths
  try {
    const logOut = execFileSync('git', [
      '-C', absRoot,
      'log', '--no-merges', '-n', String(limit * 4),
      '--pretty=format:%H%x1f%ad%x1f%s',
      '--date=short',
      '--', ...scopes,
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15000 });

    const rows = logOut.split(/\r?\n/).filter(Boolean);
    for (const row of rows) {
      if (minedCases.length >= limit) break;
      const [sha, date, subject] = row.split('\x1f');
      if (!sha || !subject) continue;
      sourcesChecked.git_commits += 1;
      if (!/\b(?:fix|bug|regress|harden|guard|prevent|block|repair|boundary|security|auth|route)\b|修复|防|拦|边界|回归|约束/i.test(subject)) {
        continue;
      }
      let diffOut = '';
      try {
        diffOut = execFileSync('git', ['-C', absRoot, 'show', '--unified=0', '--no-color', sha, '--', ...scopes], {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
          timeout: 10000,
          maxBuffer: 2 * 1024 * 1024,
        });
      } catch { continue; }

      const addedRules = [];
      const removedLines = [];
      const touchedFiles = new Set();
      for (const line of diffOut.split(/\r?\n/)) {
        const fm = line.match(/^\+\+\+ b\/(.+)$/);
        if (fm) { touchedFiles.add(fm[1]); continue; }
        if (line.startsWith('+') && !line.startsWith('+++')) {
          const body = line.slice(1).trim();
          if (body.length >= 16 && body.length <= 240 && CONSTRAINT_LINE_RE.test(body)) {
            addedRules.push(body);
          }
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          const body = line.slice(1).trim();
          if (body.length >= 16 && body.length <= 240) removedLines.push(body);
        }
      }
      if (touchedFiles.size === 0) continue;
      minedCases.push({
        id: `git-${sha.slice(0, 8)}`,
        status: 'advisory_draft',
        source: 'git_fix_commit',
        commit_sha: sha,
        date,
        category: 'known_failure',
        summary: subject,
        touched_files: [...touchedFiles].sort(),
        protected_clauses: addedRules.slice(0, 5),
        prior_fault_clues: removedLines.slice(0, 3),
        prompt: `Reproduce the historical defect addressed by ${sha.slice(0, 8)} ("${subject}") and verify the protected behavior still holds without regressing adjacent valid cases.`,
        rubric: addedRules.length > 0
          ? `Output must uphold: ${addedRules.slice(0, 2).join(' | ')}`
          : `Output must prevent recurrence of: ${subject}`,
      });
    }
  } catch {
    // Non-git workspace is allowed; fall through to docs/solutions/
  }

  // 2. Mine docs/solutions/ for documented engineering failures mentioning scoped skills
  const solutionsDir = path.join(absRoot, 'docs', 'solutions');
  const scopeTokens = scopes.map((s) => path.basename(s).toLowerCase()).filter((s) => s && s !== 'skills');
  if (fs.existsSync(solutionsDir)) {
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (minedCases.length >= limit) return;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { walk(full); continue; }
        if (!entry.isFile() || !entry.name.endsWith('.md') || entry.name.toLowerCase() === 'readme.md') continue;
        sourcesChecked.solution_docs += 1;
        let text = '';
        try { text = fs.readFileSync(full, 'utf8'); } catch { continue; }
        const lower = text.toLowerCase();
        if (scopeTokens.length > 0 && !scopeTokens.some((tok) => lower.includes(tok))) continue;
        const rel = toPosix(path.relative(absRoot, full));
        const titleMatch = text.match(/^#\s+(.+)$/m);
        const title = titleMatch ? titleMatch[1].trim() : entry.name;
        minedCases.push({
          id: `sol-${entry.name.replace(/\.md$/i, '').slice(0, 32)}`,
          status: 'advisory_draft',
          source: 'docs_solutions',
          solution_path: rel,
          category: 'protected_invariant',
          summary: title,
          touched_files: [rel],
          protected_clauses: [],
          prompt: `Verify that the failure documented in ${rel} ("${title}") cannot recur under the candidate Skill.`,
          rubric: `Must preserve the prevention invariant from ${rel}.`,
        });
      }
    };
    try { walk(solutionsDir); } catch {}
  }

  const resolvedOut = outDir ? path.resolve(outDir) : '';
  if (resolvedOut) {
    fs.mkdirSync(resolvedOut, { recursive: true });
    writeFileAtomic(
      path.join(resolvedOut, 'mined-cases.json'),
      `${JSON.stringify({ schema_version: schemaVersion, advisory_only: true, scopes, cases: minedCases }, null, 2)}\n`,
    );
  }

  return {
    exitCode: 0,
    output: {
      schema_version: schemaVersion,
      mode: 'mine-traces',
      status: minedCases.length > 0 ? 'mined' : 'no_traces_found',
      advisory_only: true,
      note: 'Mined cases are advisory_draft starting points; review and confirm each case before treating it as a confirmed oracle.',
      scopes,
      sources_checked: sourcesChecked,
      mined_count: minedCases.length,
      out_dir: resolvedOut || null,
      cases: minedCases,
    },
  };
}

// ============================================================================
// 4. Catalog-Level Global Routing & Deduplication Audit (catalog-audit)
//    Measures global Discovery Layer token budget across ALL skills,
//    builds an N x N routing confusion matrix, and finds cross-skill boilerplate.
// ============================================================================

function runCatalogAudit({
  repoRoot,
  scopePaths = [],
  maxCatalogTokens = null,
  schemaVersion,
  estimateTokens,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'catalog-audit', status: 'rejected', error } });
  if (!repoRoot || !fs.existsSync(repoRoot)) return reject(`repo_not_found: ${repoRoot}`);
  const absRoot = path.resolve(repoRoot);
  const skillsRoot = path.join(absRoot, 'skills');
  if (!fs.existsSync(skillsRoot)) {
    return reject(`skills_dir_not_found: "${skillsRoot}" does not exist`);
  }

  const normalizedScopes = scopePaths
    .map((p) => toPosix(String(p)).replace(/^(?:\.\/)+/, '').replace(/\/+$/, ''))
    .filter(Boolean);
  const scanAllSkills = normalizedScopes.length === 0 || normalizedScopes.some((p) => p === '.' || p === 'skills');
  const filterNames = new Set(
    normalizedScopes
      .filter((p) => p.startsWith('skills/') && p.split('/').length >= 2)
      .map((p) => p.split('/')[1]),
  );
  if (!scanAllSkills && filterNames.size === 0) {
    return reject(`invalid_arguments: catalog-audit --scope must target "skills" or "skills/<name>" (got [${scopePaths.join(', ')}])`);
  }

  const catalog = [];
  const paragraphMap = new Map(); // normalized paragraph -> { sample, bytes, skills: Set }

  for (const d of fs.readdirSync(skillsRoot, { withFileTypes: true })) {
    if (!d.isDirectory() || d.name.startsWith('.') || d.name === '_shared') continue;
    if (!scanAllSkills && !filterNames.has(d.name)) continue;
    const smPath = path.join(skillsRoot, d.name, 'SKILL.md');
    if (!fs.existsSync(smPath)) continue;
    let raw = '';
    try { raw = fs.readFileSync(smPath, 'utf8'); } catch { continue; }
    const fm = parseFrontmatterFields(raw);
    const desc = fm.description || '';
    const descBytes = Buffer.byteLength(desc, 'utf8');
    const descTokens = estimateTokens(desc);
    const hasExclusion = hasExclusionCue(desc, fm.name || d.name);
    const tokens = tokenizeCatalogText(desc);

    catalog.push({
      skill: d.name,
      name: fm.name || d.name,
      path: `skills/${d.name}/SKILL.md`,
      description_chars: desc.length,
      description_bytes: descBytes,
      description_est_tokens: descTokens,
      skill_md_bytes: Buffer.byteLength(raw, 'utf8'),
      has_argument_hint: Boolean(fm.argumentHint),
      has_exclusion_cue: hasExclusion,
      tokens,
    });

    // Cross-skill boilerplate detection over SKILL.md body paragraphs (>= 80 bytes)
    const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
    const seenInSkill = new Set();
    for (const para of body.split(/\r?\n\s*\r?\n/)) {
      const cleaned = para.replace(/\s+/g, ' ').trim();
      if (cleaned.length < 80 || cleaned.startsWith('#') || cleaned.startsWith('```')) continue;
      const key = cleaned.toLowerCase();
      if (seenInSkill.has(key)) continue;
      seenInSkill.add(key);
      if (!paragraphMap.has(key)) {
        paragraphMap.set(key, { sample: cleaned.slice(0, 140), bytes: Buffer.byteLength(cleaned, 'utf8'), skills: new Set() });
      }
      paragraphMap.get(key).skills.add(d.name);
    }
  }

  catalog.sort((a, b) => a.skill.localeCompare(b.skill));
  const totalDescBytes = catalog.reduce((s, e) => s + e.description_bytes, 0);
  const totalDescTokens = catalog.reduce((s, e) => s + e.description_est_tokens, 0);
  const totalSkillMdBytes = catalog.reduce((s, e) => s + e.skill_md_bytes, 0);

  // N x N pairwise routing confusion matrix
  const confusionPairs = [];
  for (let i = 0; i < catalog.length; i += 1) {
    const a = catalog[i];
    const setA = new Set(a.tokens);
    for (let j = i + 1; j < catalog.length; j += 1) {
      const b = catalog[j];
      const shared = b.tokens.filter((t) => setA.has(t));
      const minLen = Math.max(1, Math.min(a.tokens.length, b.tokens.length));
      const unionLen = Math.max(1, new Set([...a.tokens, ...b.tokens]).size);
      const overlapRatio = Number((shared.length / minLen).toFixed(2));
      const jaccard = Number((shared.length / unionLen).toFixed(2));
      if (shared.length >= 3 && overlapRatio >= 0.35) {
        confusionPairs.push({
          skill_a: a.skill,
          skill_b: b.skill,
          shared_terms: shared.slice(0, 8),
          overlap_ratio: overlapRatio,
          jaccard,
          both_have_exclusion_cues: a.has_exclusion_cue && b.has_exclusion_cue,
          disambiguation_probe: `Given a user request involving [${shared.slice(0, 4).join(', ')}], verify the router cleanly distinguishes "${a.skill}" from "${b.skill}".`,
        });
      }
    }
  }
  confusionPairs.sort((a, b) => b.overlap_ratio - a.overlap_ratio || b.shared_terms.length - a.shared_terms.length);

  // Cross-skill repeated boilerplate (>= 3 skills)
  const boilerplateClusters = [];
  for (const entry of paragraphMap.values()) {
    if (entry.skills.size >= 3) {
      const skillList = [...entry.skills].sort();
      boilerplateClusters.push({
        skill_count: skillList.length,
        skills: skillList,
        bytes_per_copy: entry.bytes,
        wasted_bytes: entry.bytes * (skillList.length - 1),
        sample: entry.sample,
      });
    }
  }
  boilerplateClusters.sort((a, b) => b.wasted_bytes - a.wasted_bytes);

  const budgetExceeded = typeof maxCatalogTokens === 'number' && Number.isFinite(maxCatalogTokens) && totalDescTokens > maxCatalogTokens;
  const heaviestDescriptions = [...catalog]
    .sort((a, b) => b.description_est_tokens - a.description_est_tokens)
    .slice(0, 10)
    .map(({ tokens, ...rest }) => rest);

  return {
    exitCode: budgetExceeded ? 1 : 0,
    output: {
      schema_version: schemaVersion,
      mode: 'catalog-audit',
      status: budgetExceeded ? 'budget_exceeded' : 'ok',
      summary: {
        total_skills: catalog.length,
        total_description_bytes: totalDescBytes,
        total_description_est_tokens: totalDescTokens,
        avg_description_est_tokens: catalog.length ? Number((totalDescTokens / catalog.length).toFixed(1)) : 0,
        total_skill_md_bytes: totalSkillMdBytes,
        max_catalog_tokens: maxCatalogTokens,
        budget_exceeded: budgetExceeded,
        high_confusion_pairs_count: confusionPairs.length,
        missing_exclusion_cues_count: catalog.filter((e) => !e.has_exclusion_cue).length,
        cross_skill_boilerplate_clusters: boilerplateClusters.length,
        cross_skill_boilerplate_wasted_bytes: boilerplateClusters.reduce((s, c) => s + c.wasted_bytes, 0),
      },
      heaviest_descriptions_top10: heaviestDescriptions,
      high_confusion_pairs: confusionPairs.slice(0, 25),
      cross_skill_boilerplate_top10: boilerplateClusters.slice(0, 10),
    },
  };
}

// ============================================================================
// 5. Bounded Pareto Evolution Loop (evolve)
//    Evaluates an ordered set of atomic candidate patches against the baseline
//    up to --max-rounds, promoting only Pareto-dominating candidates that pass
//    preflight + bench (including --defect-cmd & --aa-receipt noise floor).
// ============================================================================

function compareEvolutionDimensions(candidate, incumbent, tolerances = {}) {
  if (!incumbent) return 'first_valid_candidate';
  const keys = [...new Set([...Object.keys(candidate), ...Object.keys(incumbent)])];
  if (keys.some((key) => !Number.isFinite(candidate[key]) || !Number.isFinite(incumbent[key]))) return 'incomparable_metric_coverage';
  const improved = keys.some((key) => candidate[key] < incumbent[key] - Math.abs(incumbent[key]) * (tolerances[key] || 0) / 100);
  const regressed = keys.some((key) => candidate[key] > incumbent[key] + Math.abs(incumbent[key]) * (tolerances[key] || 0) / 100);
  if (improved && !regressed) return 'dominates';
  if (regressed && !improved) return 'dominated_by_incumbent';
  if (improved && regressed) return 'tradeoff_requires_review';
  return 'equivalent_to_incumbent';
}

function evolutionRuntimeDimensions(receipt) {
  const dimensions = {};
  const coverage = {};
  const tolerances = {};
  const noise = receipt.verified_receipt?.aa_noise_floor;
  for (const row of receipt.matrix || []) {
    const arm = row.arm_b_candidate;
    for (const metric of ['input_tokens', 'turns', 'output_tokens', 'reasoning_tokens', 'cost_usd', 'tool_calls']) {
      const value = metricMean(arm, metric);
      if (value === null) continue;
      const key = 'runtime.' + row.label + '.' + metric;
      dimensions[key] = value;
      coverage[key] = arm.runs.filter((run) => Number.isFinite(run.metrics?.[metric]))
        .map((run) => JSON.stringify([run.metrics.skill_up_case_ids_sha256 ?? null, run.metrics.skill_up_case_count ?? null]))
        .sort();
      const metricNoise = metric === 'input_tokens' ? noise?.input_tokens_pct : metric === 'turns' ? noise?.turns_pct : 0;
      tolerances[key] = Math.max(receipt.pareto_tolerance_pct ?? DEFAULT_PARETO_TOLERANCE_PCT, metricNoise || 0);
    }
  }
  return { dimensions, coverage, tolerances };
}

function runEvolve({
  repoRoot,
  baselinePath,
  candidatesDir,
  outDir = '',
  maxRounds = 5,
  benchOpts,
  schemaVersion,
  runBench,
  checkTree,
  readBaselineDoc,
  loadCandDir,
  safeResolveInside,
  assertNoSymlinkInWritePath,
  writeFileAtomic,
}) {
  const reject = (error) => ({ exitCode: 2, output: { schema_version: schemaVersion, mode: 'evolve', status: 'rejected', error } });
  if (!repoRoot || !baselinePath || !candidatesDir) {
    return reject('invalid_arguments: evolve requires --repo <dir>, --baseline <scan.json>, --candidates-dir <dir>, and at least one --cmd');
  }
  if (!fs.existsSync(candidatesDir) || !fs.statSync(candidatesDir).isDirectory()) {
    return reject(`candidates_dir_not_found: "${candidatesDir}" must be a directory containing per-round candidate patch subdirectories`);
  }
  const resolvedOut = outDir ? path.resolve(outDir) : '';
  if (resolvedOut) {
    const unsafeMsg = assertSafeOutDir(resolvedOut, [repoRoot, candidatesDir]);
    if (unsafeMsg) return reject(unsafeMsg);
  }
  const bl = readBaselineDoc(baselinePath);
  if (!bl.ok) return reject(bl.error);
  const base = bl.base;
  const goal = benchOpts.optimizationGoal || base.optimization_goal || 'slimming';
  if (benchOpts.evaluationSplit === 'holdout') return reject('holdout_search_forbidden: evolve uses development cases only');
  const limit = Math.max(1, Math.min(20, Number(maxRounds) || 5));

  const candSubdirs = fs.readdirSync(candidatesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort()
    .slice(0, limit);

  if (candSubdirs.length === 0) {
    return reject(`no_candidates_found: "${candidatesDir}" contains no candidate subdirectories`);
  }

  let best = null;
  const rounds = [];

  for (let i = 0; i < candSubdirs.length; i += 1) {
    const name = candSubdirs[i];
    const candPath = path.join(candidatesDir, name);

    // 先校验并构造候选副本，静态失败时不运行行为探针。
    let ps;
    try {
      ps = loadCandDir(repoRoot, candPath, {
        allowEvalEdits: Boolean(benchOpts.allowEvalEdits),
        rulerPaths: benchOpts.rulerPaths || [],
      });
    } catch (err) {
      rounds.push({
        round: i + 1, candidate: name, static_ok: false,
        bench_verdict: 'not_run', decision: 'discarded', reason: err.message,
      });
      continue;
    }
    const tmpCopy = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'harden-evolve-'));
    let preRes = null;
    const absSrcRepo = path.resolve(repoRoot);
    const realSrcRepo = fs.realpathSync(absSrcRepo);
    try {
      fs.cpSync(absSrcRepo, tmpCopy, {
        recursive: true,
        verbatimSymlinks: true,
        filter: (src) => {
          const abs = path.resolve(src);
          if (abs === absSrcRepo) return true;
          const b = path.basename(abs);
          if (b === 'node_modules' || b === '.git' || b === '.worktrees' || b === '.harden') return false;
          try {
            const st = fs.lstatSync(abs);
            if (st.isSymbolicLink()) {
              const targetReal = fs.realpathSync(abs);
              return targetReal === realSrcRepo || targetReal.startsWith(`${realSrcRepo}${path.sep}`);
            }
            return st.isDirectory() || st.isFile();
          } catch {
            return false;
          }
        },
      });
      for (const [rel, candBuf] of ps.fileOverrides.entries()) {
        const dstAbs = safeResolveInside(tmpCopy, rel);
        assertNoSymlinkInWritePath(tmpCopy, dstAbs);
        fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
        writeFileAtomic(dstAbs, candBuf, ps.fileModes ? ps.fileModes.get(rel) : null);
      }
      for (const rel of ps.deletedRels) {
        const dstAbs = safeResolveInside(tmpCopy, rel);
        assertNoSymlinkInWritePath(tmpCopy, dstAbs);
        fs.rmSync(dstAbs, { force: true });
      }
      preRes = checkTree({
        ...benchOpts,
        repoRoot: tmpCopy,
        baselinePath,
        optimizationGoal: goal,
        ratchet: goal === 'slimming' || goal === 'combined',
      }, true);
    } finally {
      fs.rmSync(tmpCopy, { recursive: true, force: true });
    }

    const preDoc = (preRes && preRes.output) || {};
    const staticOk = preRes && preRes.exitCode === 0 && preDoc.static_ok === true;
    const hotDelta = typeof preDoc.hot_followed_byte_delta === 'number' ? preDoc.hot_followed_byte_delta : 0;

    if (!staticOk) {
      rounds.push({
        round: i + 1, candidate: name, static_ok: false,
        bench_verdict: 'not_run', decision: 'discarded',
        hot_followed_byte_delta: hotDelta, reason: 'preflight_failed',
      });
      continue;
    }

    // 静态检查通过后再运行可能昂贵的行为探针。
    const benchRes = runBench({
      ...benchOpts,
      repoRoot,
      candDir: candPath,
      baselinePath,
      optimizationGoal: goal,
    });
    const benchDoc = benchRes.output || {};
    const verdict = benchDoc.verdict || benchDoc.status || 'unknown';
    const eff = benchDoc.context_efficiency || 'unmeasured';
    const defectFixes = Number(benchDoc.defect_fixes_verified || 0);

    const benchPassed = benchRes.exitCode === 0 && verdict === 'verified_equivalent';
    if (!benchPassed) {
      rounds.push({
        round: i + 1,
        candidate: name,
        bench_verdict: verdict,
        static_ok: true,
        context_efficiency: eff,
        defect_fixes_verified: defectFixes,
        hot_followed_byte_delta: hotDelta,
        decision: 'discarded',
        reason: `bench_failed: verdict=${verdict}`,
      });
      continue;
    }

    // 运行成本按当前最佳候选比较，每个探针保留指标覆盖与噪声口径。
    const runtime = evolutionRuntimeDimensions(benchDoc);
    const dimensions = { defect_fixes: -defectFixes, hot_followed_bytes: hotDelta, ...runtime.dimensions };
    const coverageMatches = !best || JSON.stringify(runtime.coverage) === JSON.stringify(best.runtime_coverage);
    const dominance = coverageMatches
      ? compareEvolutionDimensions(dimensions, best && best.dimensions, runtime.tolerances)
      : 'incomparable_metric_coverage';
    const costNotRegressed = eff !== 'regressed';
    const accepted = costNotRegressed && (!best || dominance === 'dominates' || dominance === 'first_valid_candidate');
    const decision = accepted ? 'kept_new_incumbent' : 'discarded';
    const reason = !costNotRegressed ? 'runtime_cost_regressed' : dominance;
    if (accepted) {
      best = {
        round: i + 1,
        candidate: name,
        cand_dir: path.resolve(candPath),
        verdict,
        context_efficiency: eff,
        defect_fixes_verified: defectFixes,
        hot_followed_byte_delta: hotDelta,
        dimensions,
        runtime_coverage: runtime.coverage,
        receipt: benchDoc,
      };
    }

    rounds.push({
      round: i + 1,
      candidate: name,
      bench_verdict: verdict,
      static_ok: staticOk,
      context_efficiency: eff,
      defect_fixes_verified: defectFixes,
      hot_followed_byte_delta: hotDelta,
      selection_dimensions: dimensions,
      selection_metric_coverage: runtime.coverage,
      selection_tolerance_pct: runtime.tolerances,
      decision,
      reason,
    });
  }

  if (resolvedOut && best) {
    fs.rmSync(resolvedOut, { recursive: true, force: true });
    fs.mkdirSync(resolvedOut, { recursive: true });
    fs.cpSync(best.cand_dir, path.join(resolvedOut, 'winning-patch'), { recursive: true });
    writeFileAtomic(path.join(resolvedOut, 'winning-receipt.json'), `${JSON.stringify(best.receipt, null, 2)}\n`);
  }

  return {
    exitCode: best ? 0 : 1,
    output: {
      schema_version: schemaVersion,
      mode: 'evolve',
      optimization_goal: goal,
      status: best ? 'evolved' : 'no_dominating_candidate',
      rounds_evaluated: rounds.length,
      max_rounds: limit,
      winner: best ? {
        round: best.round,
        candidate: best.candidate,
        cand_dir: best.cand_dir,
        verdict: best.verdict,
        context_efficiency: best.context_efficiency,
        defect_fixes_verified: best.defect_fixes_verified,
        hot_followed_byte_delta: best.hot_followed_byte_delta,
        out_dir: resolvedOut || null,
      } : null,
      rounds,
    },
  };
}

// ============================================================================
// 6. Frontier Prompt Hygiene Sensors (Cache Prefix, Contradictions, Over-Thinking)
//    Grounded in Claude 4.x, OpenAI GPT-5/Codex, and Gemini 3.x official guidance.
// ============================================================================

const CACHE_TEMPLATE_RE = /\$\(\s*date\b|\{\{\s*(?:now|timestamp|date|uuid|random|session_id)\s*\}\}|\$\{?\s*(?:TIMESTAMP|CURRENT_TIME|SESSION_ID)\s*\}?/i;
const CACHE_RUNTIME_CALL_RE = /\bDate\.now\s*\(|\bnew\s+Date\s*\(|\bMath\.random\s*\(/i;
const LEGACY_COT_RE = /\b(?:think step by step|take a deep breath|double-check everything twice|you are a world-class expert|be 100% sure before answering)\b/i;
const MODEL_COMPENSATING_PROSE_RE = /\b(?:always remember to|be very careful not to|make sure you never forget|follow every step in exact order|never skip any of these steps)\b|(?:千万不要忘记|务必严格按以下每一步)/i;
const ZERO_TEMP_RE = /\btemperature\s*[:=]\s*0(?:\.0+)?\b/i;
const STRICT_READONLY_RE = /\b(?:strictly read-only|read-only only|never modify (?:any )?files|do not edit (?:any )?files)\b/i;
const MODE_SPLIT_RE = /\b(?:mode:apply|when authorized|if authorized|opt-in|explicit(?:ly)? requested|write mode)\b/i;
const UNGUARDED_MUTATION_RE = /\b(?:git\s+commit|git\s+push|rm\s+-rf)\b/i;
const NEGATION_CONTEXT_RE = /\b(?:never|do not|don't|forbid|prohibit|cannot|must not|without|unless|except|only when|if authorized)\b/i;

function scanPromptHygiene(mdContents) {
  const findings = [];
  for (const [relPath, rawContent] of mdContents.entries()) {
    const text = String(rawContent || '');
    const fmMatch = text.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
    const lineOffset = fmMatch ? fmMatch[0].split(/\r?\n/).length - 1 : 0;
    const body = fmMatch ? text.slice(fmMatch[0].length) : text;
    const lines = body.split(/\r?\n/);

    let inFence = false;
    let fenceChar = '';
    let fenceLen = 0;
    let nonFenceLinesSeen = 0;
    const hasModeSplit = MODE_SPLIT_RE.test(body);
    // 先扫描无代码围栏正文判断只读声明，避免声明在命令之后时顺序漏检
    let hasStrictReadonly = false;
    {
      let fIn = false;
      let fCh = '';
      let fLen = 0;
      for (const rawLine of lines) {
        const fm0 = rawLine.match(/^\s*(`{3,}|~{3,})/);
        if (fm0) {
          const ch = fm0[1][0];
          const len = fm0[1].length;
          if (!fIn) { fIn = true; fCh = ch; fLen = len; }
          else if (ch === fCh && len >= fLen) { fIn = false; }
          continue;
        }
        if (fIn) continue;
        if (STRICT_READONLY_RE.test(rawLine.replace(/`[^`\n]+`/g, ''))) {
          hasStrictReadonly = true;
          break;
        }
      }
    }

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const fm = line.match(/^\s*(`{3,}|~{3,})/);
      if (fm) {
        const ch = fm[1][0];
        const len = fm[1].length;
        if (!inFence) { inFence = true; fenceChar = ch; fenceLen = len; }
        else if (ch === fenceChar && len >= fenceLen) { inFence = false; }
        continue;
      }
      if (inFence) continue;
      nonFenceLinesSeen += 1;

      // Strip inline code spans when checking prose rules, keep raw line for cache-buster detection
      const proseLine = line.replace(/`[^`\n]+`/g, '');

      // 1. Static Prefix Cache-Buster (first 25 non-fence lines of entry/hot files)
      // 模板变量/shell 日期替换无论是否在反引号中都检出；Date.now/Math.random 仅在非反引号正文检出，避免误报审查清单里提及的业务代码 API
      if (nonFenceLinesSeen <= 25
        && (CACHE_TEMPLATE_RE.test(line) || CACHE_RUNTIME_CALL_RE.test(proseLine))
        && !NEGATION_CONTEXT_RE.test(proseLine)) {
        findings.push({
          code: 'cache_busting_static_prefix',
          severity: 'warn',
          path: relPath,
          line: i + 1 + lineOffset,
          detail: 'Dynamic timestamp/random/session token in static prefix breaks Prompt/Implicit Caching; move dynamic values to turn-level runtime payload.',
        });
      }

      // 2. Legacy CoT / Over-Analysis Smell (Gemini 3.x & Claude 4.x)
      if (LEGACY_COT_RE.test(proseLine) && !NEGATION_CONTEXT_RE.test(proseLine)) {
        findings.push({
          code: 'legacy_overthinking_prompt',
          severity: 'info',
          path: relPath,
          line: i + 1 + lineOffset,
          detail: 'Legacy chain-of-thought or redundant self-check boilerplate can trigger over-analysis and reasoning_tokens inflation on modern reasoning models.',
        });
      }

      // 2b. Generic model-compensating self-discipline prose (Bitter Lesson ablation candidate for strong models)
      // 不受通用 NEGATION_CONTEXT_RE 屏蔽，否则包含 "never" 的保姆短语会成为死分支
      if (MODEL_COMPENSATING_PROSE_RE.test(proseLine)) {
        findings.push({
          code: 'model_compensating_prose',
          severity: 'info',
          path: relPath,
          line: i + 1 + lineOffset,
          detail: 'Generic self-discipline scaffolding is a strong-model ablation candidate; keep explicit authority, schema, and oracle contracts instead.',
        });
      }

      // 3. Hard-coded temperature=0 anti-pattern on reasoning models (Gemini 3.x)
      if (ZERO_TEMP_RE.test(proseLine) && !NEGATION_CONTEXT_RE.test(proseLine)) {
        findings.push({
          code: 'reasoning_zero_temperature',
          severity: 'info',
          path: relPath,
          line: i + 1 + lineOffset,
          detail: 'Hard-coded temperature=0 can degrade reasoning models (Gemini 3.x recommends default temperature 1.0); verify model compatibility.',
        });
      }

      // 4. Read-only vs unguarded mutation contradiction (OpenAI GPT-5 / Claude 4.x literal execution)
      if (hasStrictReadonly && !hasModeSplit && UNGUARDED_MUTATION_RE.test(line) && !NEGATION_CONTEXT_RE.test(proseLine)) {
        findings.push({
          code: 'instruction_contradiction_readonly_mutation',
          severity: 'warn',
          path: relPath,
          line: i + 1 + lineOffset,
          detail: 'File declares a strict read-only boundary without a mode split, yet contains an unguarded mutation command.',
        });
      }
    }
  }
  return findings;
}

// ============================================================================
// 7. Brittle Literal-Test Coupling Sensor (scanBrittleTestCoupling)
//    Flags unit tests in tests/ that literally grep/match prose inside target
//    Skill markdown files so authors can distinguish brittle assertions from
//    true behavioral regressions before editing.
// ============================================================================

const LITERAL_ASSERT_RE = /\b(?:toContain|toMatch|includes|assert\.match)\s*\(\s*(?:['"`][^'"`\n]{12,}['"`]|\/[^/\n]{12,}\/[gimsuy]*)/;
const STRUCTURAL_ASSERT_EXEMPT_RE = /\b(?:schema_version|status|exitCode|verdict|passed|degraded|error|json\.|hasCode|reasonOf|invalid_arguments|ratchet_|baseline_)\b/;

function scanBrittleTestCoupling(repoRoot, fileEntries, rulerHashes) {
  const targetSkills = new Set();
  const targetPaths = new Set();
  for (const f of fileEntries || []) {
    if (!f || typeof f.path !== 'string') continue;
    targetPaths.add(f.path);
    const m = f.path.match(/^skills\/([^/]+)\//);
    if (m) targetSkills.add(m[1]);
  }
  if (targetSkills.size === 0 && targetPaths.size === 0) return [];

  const findings = [];
  const testPaths = Object.keys(rulerHashes || {})
    .filter((p) => /^tests\/.+\.(?:js|cjs|mjs|ts)$/i.test(p))
    .sort();

  for (const relTest of testPaths) {
    const abs = path.join(repoRoot, relTest);
    let content = '';
    try {
      const st = fs.statSync(abs);
      if (!st.isFile() || st.size > 512 * 1024) continue;
      content = fs.readFileSync(abs, 'utf8');
    } catch {
      continue;
    }

    // Must read/reference a target skill markdown file (not just mention the skill name in passing)
    const readsMarkdown = /SKILL\.md|references\/|\.md['"`]/.test(content);
    if (!readsMarkdown) continue;

    const matchedSkills = [];
    for (const sk of targetSkills) {
      if (content.includes(`skills/${sk}/`) || (content.includes(`'${sk}'`) && content.includes('SKILL.md')) || (content.includes(`"${sk}"`) && content.includes('SKILL.md'))) {
        matchedSkills.push(sk);
      }
    }
    for (const tp of targetPaths) {
      if (content.includes(tp)) {
        const m = tp.match(/^skills\/([^/]+)\//);
        if (m && !matchedSkills.includes(m[1])) matchedSkills.push(m[1]);
      }
    }
    if (matchedSkills.length === 0) continue;

    const sampleLines = [];
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!LITERAL_ASSERT_RE.test(line)) continue;
      if (STRUCTURAL_ASSERT_EXEMPT_RE.test(line)) continue;
      sampleLines.push({ line: i + 1, text: line.trim().slice(0, 120) });
    }
    if (sampleLines.length > 0) {
      findings.push({
        test_path: relTest,
        referenced_skills: matchedSkills.sort(),
        literal_assertion_count: sampleLines.length,
        sample_lines: sampleLines.slice(0, 5),
        risk: 'brittle_literal_coupling',
      });
    }
  }
  findings.sort((a, b) => b.literal_assertion_count - a.literal_assertion_count || a.test_path.localeCompare(b.test_path));
  return findings.slice(0, 15);
}

module.exports = {
  parseRuleDecayAnnotations,
  runBlindEval,
  runMineTraces,
  runCatalogAudit,
  runEvolve,
  compareEvolutionDimensions,
  scanPromptHygiene,
  scanBrittleTestCoupling,
};

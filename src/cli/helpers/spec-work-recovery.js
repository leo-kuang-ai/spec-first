'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { validateAgainstSchema } = require('../../contracts/schema-validator');
const {
  readSpecWorkRunArtifact,
  readSpecWorkRunState,
  isSafeId,
} = require('./spec-work-run-artifact');
const { readDecisionLedger } = require('./spec-work-decision-log');
const { resolveTargetRepoRoot } = require('./target-repo');
const { computeWorkingTreeFingerprint } = require('../../../skills/spec-work/scripts/working-tree-fingerprint.cjs');

const SCHEMA_VERSION = 'spec-work-recovery-reconciliation/v1';
const SCHEMA_PATH = path.join(
  __dirname, '..', '..', '..', 'docs', 'contracts', 'workflows',
  'spec-work-recovery-reconciliation.schema.json',
);
const WORKFLOW = 'spec-work';
const LEDGER_FILENAME = 'decisions.jsonl';
const FINGERPRINT_PREFIX = 'sha256:';
const STATIC_LIMITATIONS = [
  'read-only reconciliation over the latest valid run-state snapshot; live in-flight processes and external side effects are not observed',
  'decision ledger is supplementary review evidence and does not prove completion',
  'verification evidence is current only when the worktree identity matches the last snapshot',
];

let cachedSchema = null;

function runCli(argv) {
  const args = Array.isArray(argv) ? [...argv] : [];
  const command = args.shift();
  if (command === 'reconcile') {
    const parsed = parseArgs(args);
    if (parsed.errors.length > 0) return emitResult(rejected('invalid-arguments', parsed.errors, 2));
    return emitResult(reconcileSpecWorkRun(parsed));
  }
  return emitResult(rejected(
    'invalid-command',
    ['Usage: spec-work-recovery reconcile --target-repo <repo-root> [--workspace-slug <slug> --run-id <run-id>]'],
    2,
  ));
}

function parseArgs(args) {
  const parsed = { targetRepo: '', workspaceSlug: '', runId: '', errors: [] };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!['--target-repo', '--workspace-slug', '--run-id'].includes(arg)) {
      parsed.errors.push(`unknown argument: ${arg}`);
      continue;
    }
    const value = args[index + 1];
    if (value === undefined || value === '' || value.startsWith('--')) {
      parsed.errors.push(`${arg} requires a value`);
      continue;
    }
    index += 1;
    if (arg === '--target-repo') parsed.targetRepo = value;
    else if (arg === '--workspace-slug') parsed.workspaceSlug = value;
    else parsed.runId = value;
  }
  if (!parsed.targetRepo) parsed.errors.push('--target-repo is required');
  if (Boolean(parsed.workspaceSlug) !== Boolean(parsed.runId)) {
    parsed.errors.push('--workspace-slug and --run-id must be provided together');
  }
  if (parsed.workspaceSlug && !isSafeId(parsed.workspaceSlug)) {
    parsed.errors.push('workspace slug must be a stable safe identifier');
  }
  if (parsed.runId && !isSafeId(parsed.runId)) {
    parsed.errors.push('run id must be a stable safe identifier');
  }
  return parsed;
}

function reconcileSpecWorkRun({ targetRepo, workspaceSlug = '', runId = '' }) {
  const explicit = Boolean(workspaceSlug || runId);
  const target = resolveTargetRepoRoot(targetRepo);
  if (!target.ok) return rejected('target-repo-not-found', target.errors, 1);
  const targetRepoRoot = target.root;

  const runRead = readSpecWorkRunArtifact(
    explicit ? { targetRepo: targetRepoRoot, workspaceSlug, runId } : { targetRepo: targetRepoRoot },
  );
  if (runRead.exitCode !== 0 || runRead.output.status !== 'read') {
    const output = runRead.output || {};
    return rejected(
      output.reason_code || 'run-artifact-unavailable',
      output.errors || [`run artifact is ${output.status || 'unavailable'}`],
      runRead.exitCode || 1,
    );
  }
  const artifactPath = runRead.output.artifact_path;
  const selection = parseRunArtifactSelection(artifactPath);
  if (!selection) {
    return rejected('artifact-path-invalid', ['run artifact path does not match the managed layout'], 1);
  }
  if (explicit && (selection.workspaceSlug !== workspaceSlug || selection.runId !== runId)) {
    return rejected('artifact-path-invalid', ['run artifact path does not match the requested selectors'], 1);
  }
  const artifact = runRead.output.artifact;
  if (artifact.run_id !== selection.runId || artifact.workspace_slug !== selection.workspaceSlug) {
    return rejected('artifact-identity-mismatch', ['run artifact identity fields do not match its managed path'], 1);
  }

  const stateRead = readSpecWorkRunState({
    targetRepo: targetRepoRoot,
    workspaceSlug: selection.workspaceSlug,
    runId: selection.runId,
  });
  if (stateRead.exitCode !== 0) {
    const output = stateRead.output || {};
    return rejected(
      output.reason_code || 'run-state-unavailable',
      output.errors || [`run state is ${output.status || 'unavailable'}`],
      stateRead.exitCode || 1,
    );
  }

  const ledger = reconcileLedger(targetRepoRoot, selection);
  const stateOutput = stateRead.output;
  const snapshot = stateOutput.state || null;
  const baseline = snapshot ? snapshot.worktree_identity : null;
  const current = readCurrentWorktreeIdentity(targetRepoRoot);
  const identity = compareWorktreeIdentity(baseline, current.identity, current.errors);
  const unitReports = (snapshot && Array.isArray(snapshot.units) ? snapshot.units : [])
    .map((unit) => classifyUnitRecovery(unit, identity.status));
  const summary = summarizeUnits(unitReports, identity.status);
  const limitations = buildLimitations({
    generation: stateOutput.generation,
    baseline,
    currentAvailable: Boolean(current.identity),
    ledgerStatus: ledger.status,
    stateWarnings: stateOutput.warnings || [],
    workflowsIgnored: workflowsPathIgnored(targetRepoRoot),
  });
  const nextAction = chooseNextAction(identity.status, stateOutput.generation, summary);

  const output = {
    schema_version: SCHEMA_VERSION,
    status: 'ok',
    advisory_only: true,
    read_only: true,
    selection: {
      target_repo_root: targetRepoRoot,
      workspace_slug: selection.workspaceSlug,
      run_id: selection.runId,
      selected_by: explicit ? 'explicit' : 'latest',
      run_artifact_path: artifactPath,
    },
    run: {
      schema_version: artifact.schema_version,
      generated_at: artifact.generated_at,
      workflow_integrated: Boolean(artifact.producer && artifact.producer.workflow_integrated === true),
      plan_path: artifact.plan_path === undefined ? null : artifact.plan_path,
      task_pack_path: artifact.task_pack_path === undefined ? null : artifact.task_pack_path,
    },
    state: {
      status: stateOutput.status,
      reason_code: stateOutput.reason_code,
      generation: stateOutput.generation,
      snapshot_sha256: stateOutput.snapshot_sha256,
      captured_at: snapshot ? snapshot.captured_at : null,
      warnings: Array.isArray(stateOutput.warnings) ? stateOutput.warnings : [],
    },
    ledger,
    identity,
    units: unitReports,
    summary,
    next_action: nextAction,
    limitations,
  };
  const schemaValidation = validateAgainstSchema(getSchema(), output);
  if (!schemaValidation.valid) {
    return rejected('reconciliation-schema-invalid', schemaValidation.errors, 1);
  }
  return { exitCode: 0, output };
}

function parseRunArtifactSelection(artifactPath) {
  const parts = String(artifactPath || '').split('/');
  if (parts.length !== 6
    || parts[0] !== '.spec-first'
    || parts[1] !== 'workflows'
    || parts[2] !== WORKFLOW
    || parts[5] !== 'run.json') {
    return null;
  }
  if (!isSafeId(parts[3]) || !isSafeId(parts[4])) return null;
  return { workspaceSlug: parts[3], runId: parts[4] };
}

function reconcileLedger(targetRepoRoot, selection) {
  const relativePath = path.posix.join(
    '.spec-first', 'workflows', WORKFLOW, selection.workspaceSlug, selection.runId, LEDGER_FILENAME,
  );
  const result = readDecisionLedger({
    targetRepo: targetRepoRoot,
    workspaceSlug: selection.workspaceSlug,
    runId: selection.runId,
  });
  if (result.exitCode !== 0) {
    const output = result.output || {};
    return {
      status: 'invalid',
      ledger_path: relativePath,
      sequence: null,
      last_record_sha256: null,
      ledger_sha256: null,
      last_entry: null,
      errors: Array.isArray(output.errors) && output.errors.length > 0
        ? output.errors
        : [`decision ledger read failed: ${output.reason_code || 'unknown'}`],
    };
  }
  const output = result.output;
  const records = Array.isArray(output.records) ? output.records : [];
  const last = records.length > 0 ? records[records.length - 1] : null;
  return {
    status: output.sequence === 0 ? 'empty' : 'ok',
    ledger_path: relativePath,
    sequence: output.sequence,
    last_record_sha256: output.last_record_sha256,
    ledger_sha256: output.ledger_sha256,
    last_entry: last ? {
      sequence: last.sequence,
      recorded_at: last.recorded_at,
      phase: last.phase,
      decision: last.decision,
      result: last.result,
    } : null,
    errors: [],
  };
}

function readCurrentWorktreeIdentity(targetRepoRoot) {
  try {
    const fingerprint = computeWorkingTreeFingerprint(targetRepoRoot);
    const digest = String(fingerprint.fingerprint || '');
    const dirtyFingerprint = digest.startsWith(FINGERPRINT_PREFIX)
      ? digest.slice(FINGERPRINT_PREFIX.length)
      : digest;
    if (!/^[a-f0-9]{64}$/.test(dirtyFingerprint) || !/^[a-f0-9]{40}$/.test(String(fingerprint.head_sha || ''))) {
      throw new Error('working-tree fingerprint helper returned an unexpected digest shape');
    }
    return {
      identity: {
        repo_root: fingerprint.repo_root,
        git_head: fingerprint.head_sha,
        dirty_fingerprint: dirtyFingerprint,
      },
      errors: [],
    };
  } catch (error) {
    return { identity: null, errors: [error && error.message ? error.message : String(error)] };
  }
}

function canonicalPath(value) {
  const resolved = path.resolve(String(value || ''));
  try { return fs.realpathSync(resolved); }
  catch (_error) { return resolved; }
}

function compareWorktreeIdentity(baseline, current, errors = []) {
  if (!baseline) {
    return {
      status: 'no-baseline',
      reason_code: 'no-state-snapshot',
      baseline: null,
      current: current || null,
      comparison: {
        repo_root_match: null,
        head_match: null,
        worktree_fingerprint_match: null,
        drift_reasons: [],
      },
      errors: [],
    };
  }
  if (!current) {
    return {
      status: 'unavailable',
      reason_code: 'worktree-identity-unavailable',
      baseline,
      current: null,
      comparison: {
        repo_root_match: null,
        head_match: null,
        worktree_fingerprint_match: null,
        drift_reasons: [],
      },
      errors: errors.length > 0 ? errors : ['current worktree identity could not be computed'],
    };
  }
  const repoRootMatch = canonicalPath(baseline.repo_root) === canonicalPath(current.repo_root);
  const headMatch = baseline.git_head === null ? null : baseline.git_head === current.git_head;
  const fingerprintMatch = baseline.dirty_fingerprint === current.dirty_fingerprint;
  const driftReasons = [];
  if (!repoRootMatch) driftReasons.push('repo-root-changed');
  if (headMatch === false) driftReasons.push('head-changed');
  if (!fingerprintMatch) driftReasons.push('worktree-changed');
  const drifted = driftReasons.length > 0;
  return {
    status: drifted ? 'drifted' : 'match',
    reason_code: drifted ? 'identity-drifted' : 'identity-match',
    baseline,
    current,
    comparison: {
      repo_root_match: repoRootMatch,
      head_match: headMatch,
      worktree_fingerprint_match: fingerprintMatch,
      drift_reasons: driftReasons,
    },
    errors: [],
  };
}

function classifyUnitRecovery(unit, identityStatus) {
  const status = unit.status;
  const verification = unit.verification || {};
  const verificationStatus = verification.status;
  const confirmed = verification.status === 'passed' && verification.confirmed === true;
  const base = {
    unit_id: unit.unit_id,
    status,
    verification_status: verificationStatus,
    verification_confirmed: verification.confirmed === true,
  };
  if (status === 'passed') {
    if (!confirmed) {
      return {
        ...base,
        evidence_currency: 'unknown',
        recommended_action: 'reverify',
        reason_code: 'passed-unverified',
      };
    }
    if (identityStatus === 'match') {
      return {
        ...base,
        evidence_currency: 'current',
        recommended_action: 'complete',
        reason_code: 'passed-verified-current',
      };
    }
    if (identityStatus === 'drifted') {
      return {
        ...base,
        evidence_currency: 'stale',
        recommended_action: 'reverify',
        reason_code: 'passed-verified-stale',
      };
    }
    return {
      ...base,
      evidence_currency: 'unknown',
      recommended_action: 'reverify',
      reason_code: 'passed-verified-unbound',
    };
  }
  if (status === 'pending') {
    if (verificationStatus === 'not-started') {
      return {
        ...base,
        evidence_currency: 'not-applicable',
        recommended_action: 'resume',
        reason_code: 'pending-not-started',
      };
    }
    return {
      ...base,
      evidence_currency: 'unknown',
      recommended_action: 'reconcile-before-retry',
      reason_code: 'pending-verification-inconsistent',
    };
  }
  const reasons = {
    running: 'running-may-have-side-effects',
    failed: 'failed-partial-effects-possible',
    blocked: 'blocked-inspect-preconditions',
    unknown: 'unknown-inspect-first',
  };
  return {
    ...base,
    evidence_currency: 'unknown',
    recommended_action: 'reconcile-before-retry',
    reason_code: reasons[status] || 'unknown-inspect-first',
  };
}

function summarizeUnits(unitReports, identityStatus) {
  const summary = {
    units_total: unitReports.length,
    complete: 0,
    reverify: 0,
    resume: 0,
    reconcile_before_retry: 0,
    requires_inspection: false,
  };
  for (const unit of unitReports) {
    if (unit.recommended_action === 'complete') summary.complete += 1;
    else if (unit.recommended_action === 'reverify') summary.reverify += 1;
    else if (unit.recommended_action === 'resume') summary.resume += 1;
    else summary.reconcile_before_retry += 1;
  }
  summary.requires_inspection = identityStatus !== 'match'
    || summary.units_total === 0
    || summary.reconcile_before_retry > 0
    || summary.reverify > 0;
  return summary;
}

function chooseNextAction(identityStatus, generation, summary) {
  if (generation === 0) {
    return {
      code: 'no-recorded-state',
      summary: 'No append-only run-state snapshot exists yet; inspect the run artifact and current worktree before continuing.',
    };
  }
  if (identityStatus === 'unavailable') {
    return {
      code: 'inspect-worktree-state',
      summary: 'Current worktree identity could not be computed; inspect git state before continuing.',
    };
  }
  if (identityStatus === 'drifted') {
    return {
      code: 'inspect-drift',
      summary: 'Current worktree identity differs from the last snapshot; inspect the diff before trusting recorded verification or retrying work.',
    };
  }
  if (summary.units_total === 0) {
    return {
      code: 'no-units',
      summary: 'The latest state snapshot records no units; inspect the run before continuing.',
    };
  }
  if (summary.reconcile_before_retry > 0) {
    return {
      code: 'reconcile-units',
      summary: 'Classify running, failed, blocked or unknown units as done, partial or in-flight before retrying any side effect.',
    };
  }
  if (summary.reverify > 0) {
    return {
      code: 'reverify',
      summary: 'Re-run applicable verification for units whose evidence is stale or unbound; do not reuse earlier verification refs.',
    };
  }
  if (summary.resume > 0) {
    return {
      code: 'continue',
      summary: 'Resume pending units within the existing authorization.',
    };
  }
  return {
    code: 'none',
    summary: 'All recorded units are complete for the recorded worktree identity; no automatic action is taken.',
  };
}

function workflowsPathIgnored(targetRepoRoot) {
  const result = spawnSync('git', ['check-ignore', '-q', '--', '.spec-first/workflows'], {
    cwd: targetRepoRoot,
    windowsHide: true,
  });
  if (result.error) return null;
  if (result.status === 0) return true;
  if (result.status === 1) return false;
  return null;
}

function buildLimitations({
  generation,
  baseline,
  currentAvailable,
  ledgerStatus,
  stateWarnings,
  workflowsIgnored,
}) {
  const limitations = [...STATIC_LIMITATIONS];
  if (generation === 0) limitations.push('no-state-snapshot');
  if (baseline && baseline.git_head === null) limitations.push('baseline-head-unrecorded');
  if (!currentAvailable) limitations.push('worktree-identity-unavailable');
  if (ledgerStatus === 'invalid') limitations.push('decision-ledger-invalid');
  if (Array.isArray(stateWarnings) && stateWarnings.length > 0) limitations.push('state-read-warnings-present');
  if (workflowsIgnored === false) limitations.push('workflows-artifacts-not-ignored');
  return limitations;
}

function getSchema() {
  if (!cachedSchema) cachedSchema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
  return cachedSchema;
}

function rejected(reasonCode, errors, exitCode) {
  return {
    exitCode,
    output: {
      schema_version: SCHEMA_VERSION,
      status: 'rejected',
      advisory_only: true,
      read_only: true,
      reason_code: reasonCode,
      errors,
    },
  };
}

function emitResult(result) {
  process.stdout.write(`${JSON.stringify(result.output, null, 2)}\n`);
  return result.exitCode;
}

module.exports = {
  SCHEMA_VERSION,
  canonicalPath,
  chooseNextAction,
  classifyUnitRecovery,
  compareWorktreeIdentity,
  parseArgs,
  reconcileSpecWorkRun,
  runCli,
  summarizeUnits,
};

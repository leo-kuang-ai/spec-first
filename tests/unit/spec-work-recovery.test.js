'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const { runInternal } = require('../../src/cli/commands/internal');
const { validateAgainstSchema } = require('../../src/contracts/schema-validator');
const { appendDecision } = require('../../src/cli/helpers/spec-work-decision-log');
const {
  readSpecWorkRunState,
  writeSpecWorkRunState,
} = require('../../src/cli/helpers/spec-work-run-artifact');
const {
  chooseNextAction,
  classifyUnitRecovery,
  compareWorktreeIdentity,
  parseArgs,
  reconcileSpecWorkRun,
  summarizeUnits,
} = require('../../src/cli/helpers/spec-work-recovery');
const { computeWorkingTreeFingerprint } = require('../../skills/spec-work/scripts/working-tree-fingerprint.cjs');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA = JSON.parse(fs.readFileSync(
  path.join(REPO_ROOT, 'docs', 'contracts', 'workflows', 'spec-work-recovery-reconciliation.schema.json'),
  'utf8',
));
const WORKSPACE_SLUG = 'fixture';
const RUN_ID = 'run-1';
let inputCounter = 0;

function git(repo, args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
}

function makeContext({ ignoreWorkflows = true, commit = true } = {}) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-work-recovery-'));
  const repo = path.join(parent, WORKSPACE_SLUG);
  fs.mkdirSync(repo);
  const inputs = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-work-recovery-input-'));
  git(repo, ['init', '-q']);
  git(repo, ['config', 'user.name', 'Spec First Test']);
  git(repo, ['config', 'user.email', 'spec-first-test@example.invalid']);
  git(repo, ['config', 'core.hooksPath', '/dev/null']);
  git(repo, ['config', 'commit.gpgsign', 'false']);
  if (commit) {
    if (ignoreWorkflows) {
      fs.writeFileSync(path.join(repo, '.gitignore'), '.spec-first/workflows/\n');
    }
    fs.writeFileSync(path.join(repo, 'tracked.txt'), 'base\n');
    git(repo, ['add', '.']);
    git(repo, ['commit', '-q', '-m', 'init']);
  }
  return {
    repo,
    inputs,
    cleanup() {
      fs.rmSync(parent, { recursive: true, force: true });
      fs.rmSync(inputs, { recursive: true, force: true });
    },
  };
}

function buildArtifact(workspaceSlug, runId) {
  return {
    schema_version: 'spec-work-run-artifact/v2',
    generated_at: '2027-01-01T00:00:00.000Z',
    workflow: 'spec-work',
    run_id: runId,
    mode: 'interactive',
    workspace_slug: workspaceSlug,
    producer: { producer_available: true, workflow_integrated: false, reason_code: 'producer-write-side-only' },
    plan_path: 'docs/plans/example-plan.md',
    plan_source: 'explicit',
    task_pack_path: null,
    source_refs: ['skills/spec-work/SKILL.md'],
    script_confirmed: {
      validation: {
        status: 'not-run',
        reason_code: 'fixture',
        run_summary_ref: `.spec-first/workflows/spec-work/${workspaceSlug}/${runId}/verification-run-summary.json`,
      },
      changed_files: [],
      artifact_refs: [],
      raw_log_ref: {
        kind: 'none',
        display_ref: '',
        secret_stripped: true,
        redaction_status: 'none-required',
        retention_status: 'lifecycle-deferred',
        access_boundary: 'none',
        reason_code: 'fixture',
      },
      resume_evidence: { status: 'not-run', reason_code: 'fixture' },
    },
    llm_asserted: {
      summary: 'fixture',
      read_artifacts: ['skills/spec-work/SKILL.md'],
      key_decisions: [],
      deferred_follow_up: [],
      next_action: 'fixture',
    },
    provider_untrusted: { readiness_status: 'not-run', summaries: [] },
    retention: {
      retention_status: 'lifecycle-deferred',
      artifact_category: 'spec-work-run-evidence',
      raw_log_retention_impact: 'none',
      redaction_status: 'none-required',
      owner: 'spec-work',
      expires_at: '2027-02-01T00:00:00.000Z',
    },
    artifact_path: `.spec-first/workflows/spec-work/${workspaceSlug}/${runId}/run.json`,
    warnings: [],
  };
}

function seedRun(ctx, { workspaceSlug = WORKSPACE_SLUG, runId = RUN_ID } = {}) {
  const runDir = path.join(ctx.repo, '.spec-first', 'workflows', 'spec-work', workspaceSlug, runId);
  fs.mkdirSync(runDir, { recursive: true });
  const runPath = path.join(runDir, 'run.json');
  fs.writeFileSync(runPath, `${JSON.stringify(buildArtifact(workspaceSlug, runId), null, 2)}\n`);
  return { runDir, runPath };
}

function identityOf(repo) {
  const fingerprint = computeWorkingTreeFingerprint(repo);
  return {
    repo_root: fingerprint.repo_root,
    git_head: fingerprint.head_sha,
    dirty_fingerprint: fingerprint.fingerprint.slice('sha256:'.length),
  };
}

function unit(unitId, status, verification = {}) {
  return {
    unit_id: unitId,
    status,
    requested_engine: 'inline',
    actual_engine: 'inline',
    authorization: { status: 'authorized' },
    collision: { status: 'none' },
    recovery: { status: 'not-needed' },
    verification: {
      status: 'not-started',
      confirmed: false,
      evidence_refs: [],
      reason_code: 'fixture',
      ...verification,
    },
  };
}

function writeState(ctx, identity, units, { workspaceSlug = WORKSPACE_SLUG, runId = RUN_ID } = {}) {
  const initial = readSpecWorkRunState({ targetRepo: ctx.repo, workspaceSlug, runId });
  expect(initial.exitCode).toBe(0);
  const payload = {
    run_id: runId,
    worktree_identity: identity,
    units,
    authorization: {},
    collision: { status: 'none', reason_code: 'none' },
    recovery: { status: 'not-needed', reason_code: 'not-needed' },
    limitations: [],
  };
  inputCounter += 1;
  const inputPath = path.join(ctx.inputs, `state-${inputCounter}.json`);
  fs.writeFileSync(inputPath, `${JSON.stringify(payload, null, 2)}\n`);
  const written = writeSpecWorkRunState({
    inputPath,
    runId,
    targetRepo: ctx.repo,
    expectedGeneration: initial.output.generation,
    expectedSha256: initial.output.snapshot_sha256,
  });
  expect(written.exitCode).toBe(0);
  return written;
}

function append(ctx, input, expectedSequence, expectedSha256 = '', { workspaceSlug = WORKSPACE_SLUG, runId = RUN_ID } = {}) {
  inputCounter += 1;
  const inputPath = path.join(ctx.inputs, `decision-${inputCounter}.json`);
  fs.writeFileSync(inputPath, JSON.stringify(input));
  return appendDecision({
    targetRepo: ctx.repo,
    workspaceSlug,
    runId,
    inputPath,
    expectedSequence,
    expectedSha256,
  });
}

function snapshotTree(root) {
  const entries = [];
  const walk = (directory) => {
    for (const name of fs.readdirSync(directory).sort()) {
      const absolute = path.join(directory, name);
      const stat = fs.lstatSync(absolute);
      if (stat.isDirectory()) walk(absolute);
      else {
        entries.push({
          path: path.relative(root, absolute).split(path.sep).join('/'),
          sha256: crypto.createHash('sha256').update(fs.readFileSync(absolute)).digest('hex'),
        });
      }
    }
  };
  if (fs.existsSync(root)) walk(root);
  return entries;
}

function captureStdout(callback) {
  const original = process.stdout.write;
  let stdout = '';
  process.stdout.write = (chunk) => {
    stdout += String(chunk);
    return true;
  };
  try {
    return { code: callback(), stdout };
  } finally {
    process.stdout.write = original;
  }
}

describe('spec-work recovery reconciliation', () => {
  test('matches current identity, validates the schema, and classifies per-unit recovery actions', () => {
    const ctx = makeContext();
    try {
      seedRun(ctx);
      const identity = identityOf(ctx.repo);
      writeState(ctx, identity, [
        unit('U1', 'passed', { status: 'passed', confirmed: true, evidence_refs: ['verification-run-summary.json'], reason_code: 'confirmed-exit-zero' }),
        unit('U2', 'pending'),
        unit('U3', 'running', { status: 'started', confirmed: false, reason_code: 'verification-started' }),
        unit('U4', 'failed', { status: 'failed', confirmed: false, reason_code: 'check-failed' }),
        unit('U5', 'passed', { status: 'started', confirmed: false, reason_code: 'verification-started' }),
        unit('U6', 'pending', { status: 'started', confirmed: false, reason_code: 'verification-started' }),
      ]);
      const workflowsRoot = path.join(ctx.repo, '.spec-first', 'workflows');
      const beforeFiles = snapshotTree(workflowsRoot);
      const beforeStatus = git(ctx.repo, ['status', '--porcelain']);

      const result = reconcileSpecWorkRun({ targetRepo: ctx.repo });
      expect(result.exitCode).toBe(0);
      const output = result.output;
      expect(validateAgainstSchema(SCHEMA, output).errors).toEqual([]);
      expect(output).toMatchObject({
        schema_version: 'spec-work-recovery-reconciliation/v1',
        status: 'ok',
        advisory_only: true,
        read_only: true,
      });
      expect(output.selection).toMatchObject({
        workspace_slug: WORKSPACE_SLUG,
        run_id: RUN_ID,
        selected_by: 'latest',
        run_artifact_path: `.spec-first/workflows/spec-work/${WORKSPACE_SLUG}/${RUN_ID}/run.json`,
      });
      expect(output.run).toMatchObject({
        schema_version: 'spec-work-run-artifact/v2',
        plan_path: 'docs/plans/example-plan.md',
        task_pack_path: null,
        workflow_integrated: false,
      });
      expect(output.state).toMatchObject({
        status: 'read',
        reason_code: 'read',
        generation: 1,
        warnings: [],
      });
      expect(output.state.captured_at).toEqual(expect.any(String));
      expect(output.identity.status).toBe('match');
      expect(output.identity.reason_code).toBe('identity-match');
      expect(output.identity.comparison).toEqual({
        repo_root_match: true,
        head_match: true,
        worktree_fingerprint_match: true,
        drift_reasons: [],
      });
      expect(output.units).toEqual([
        expect.objectContaining({ unit_id: 'U1', evidence_currency: 'current', recommended_action: 'complete', reason_code: 'passed-verified-current' }),
        expect.objectContaining({ unit_id: 'U2', evidence_currency: 'not-applicable', recommended_action: 'resume', reason_code: 'pending-not-started' }),
        expect.objectContaining({ unit_id: 'U3', evidence_currency: 'unknown', recommended_action: 'reconcile-before-retry', reason_code: 'running-may-have-side-effects' }),
        expect.objectContaining({ unit_id: 'U4', evidence_currency: 'unknown', recommended_action: 'reconcile-before-retry', reason_code: 'failed-partial-effects-possible' }),
        expect.objectContaining({ unit_id: 'U5', evidence_currency: 'unknown', recommended_action: 'reverify', reason_code: 'passed-unverified' }),
        expect.objectContaining({ unit_id: 'U6', evidence_currency: 'unknown', recommended_action: 'reconcile-before-retry', reason_code: 'pending-verification-inconsistent' }),
      ]);
      expect(output.summary).toEqual({
        units_total: 6,
        complete: 1,
        reverify: 1,
        resume: 1,
        reconcile_before_retry: 3,
        requires_inspection: true,
      });
      expect(output.next_action.code).toBe('reconcile-units');
      expect(output.ledger).toMatchObject({
        status: 'empty',
        ledger_path: `.spec-first/workflows/spec-work/${WORKSPACE_SLUG}/${RUN_ID}/decisions.jsonl`,
        sequence: 0,
        last_entry: null,
        errors: [],
      });
      expect(output.limitations).not.toContain('workflows-artifacts-not-ignored');
      expect(output.limitations).not.toContain('no-state-snapshot');
      expect(snapshotTree(workflowsRoot)).toEqual(beforeFiles);
      expect(git(ctx.repo, ['status', '--porcelain'])).toBe(beforeStatus);
    } finally {
      ctx.cleanup();
    }
  });

  test('detects committed drift and marks previously confirmed verification stale', () => {
    const ctx = makeContext();
    try {
      seedRun(ctx);
      writeState(ctx, identityOf(ctx.repo), [
        unit('U1', 'passed', { status: 'passed', confirmed: true, evidence_refs: ['verification-run-summary.json'], reason_code: 'confirmed-exit-zero' }),
        unit('U2', 'pending'),
      ]);
      fs.writeFileSync(path.join(ctx.repo, 'tracked.txt'), 'changed\n');
      git(ctx.repo, ['add', 'tracked.txt']);
      git(ctx.repo, ['commit', '-q', '-m', 'change']);

      const result = reconcileSpecWorkRun({ targetRepo: ctx.repo });
      expect(result.exitCode).toBe(0);
      const output = result.output;
      expect(validateAgainstSchema(SCHEMA, output).errors).toEqual([]);
      expect(output.identity.status).toBe('drifted');
      expect(output.identity.reason_code).toBe('identity-drifted');
      expect(output.identity.comparison).toMatchObject({
        repo_root_match: true,
        head_match: false,
        worktree_fingerprint_match: false,
        drift_reasons: ['head-changed', 'worktree-changed'],
      });
      expect(output.units[0]).toMatchObject({
        unit_id: 'U1',
        evidence_currency: 'stale',
        recommended_action: 'reverify',
        reason_code: 'passed-verified-stale',
      });
      expect(output.units[1]).toMatchObject({
        unit_id: 'U2',
        evidence_currency: 'not-applicable',
        recommended_action: 'resume',
      });
      expect(output.summary).toMatchObject({
        units_total: 2,
        complete: 0,
        reverify: 1,
        resume: 1,
        reconcile_before_retry: 0,
        requires_inspection: true,
      });
      expect(output.next_action.code).toBe('inspect-drift');
    } finally {
      ctx.cleanup();
    }
  });

  test('detects dirty-only drift without a commit', () => {
    const ctx = makeContext();
    try {
      seedRun(ctx);
      writeState(ctx, identityOf(ctx.repo), [
        unit('U1', 'passed', { status: 'passed', confirmed: true, evidence_refs: ['verification-run-summary.json'], reason_code: 'confirmed-exit-zero' }),
      ]);
      fs.writeFileSync(path.join(ctx.repo, 'untracked-note.txt'), 'local edit\n');

      const output = reconcileSpecWorkRun({ targetRepo: ctx.repo }).output;
      expect(output.identity.status).toBe('drifted');
      expect(output.identity.comparison).toEqual({
        repo_root_match: true,
        head_match: true,
        worktree_fingerprint_match: false,
        drift_reasons: ['worktree-changed'],
      });
      expect(output.units[0]).toMatchObject({
        evidence_currency: 'stale',
        recommended_action: 'reverify',
        reason_code: 'passed-verified-stale',
      });
      expect(output.next_action.code).toBe('inspect-drift');
      expect(validateAgainstSchema(SCHEMA, output).errors).toEqual([]);
    } finally {
      ctx.cleanup();
    }
  });

  test('reports no baseline when only the immutable run artifact exists', () => {
    const ctx = makeContext();
    try {
      const { runPath } = seedRun(ctx);
      const output = reconcileSpecWorkRun({ targetRepo: ctx.repo }).output;
      expect(validateAgainstSchema(SCHEMA, output).errors).toEqual([]);
      expect(output.state).toMatchObject({
        status: 'read',
        reason_code: 'legacy-generation-zero',
        generation: 0,
        captured_at: null,
        warnings: [],
      });
      expect(output.state.snapshot_sha256).toBe(
        crypto.createHash('sha256').update(fs.readFileSync(runPath)).digest('hex'),
      );
      expect(output.identity.status).toBe('no-baseline');
      expect(output.identity.reason_code).toBe('no-state-snapshot');
      expect(output.identity.baseline).toBeNull();
      expect(output.identity.current).not.toBeNull();
      expect(output.identity.comparison).toEqual({
        repo_root_match: null,
        head_match: null,
        worktree_fingerprint_match: null,
        drift_reasons: [],
      });
      expect(output.units).toEqual([]);
      expect(output.summary).toEqual({
        units_total: 0,
        complete: 0,
        reverify: 0,
        resume: 0,
        reconcile_before_retry: 0,
        requires_inspection: true,
      });
      expect(output.next_action.code).toBe('no-recorded-state');
      expect(output.limitations).toContain('no-state-snapshot');
      expect(output.limitations).not.toContain('worktree-identity-unavailable');
    } finally {
      ctx.cleanup();
    }
  });

  test('summarizes a valid decision ledger and degrades on a broken chain', () => {
    const ctx = makeContext();
    try {
      seedRun(ctx);
      writeState(ctx, identityOf(ctx.repo), [unit('U1', 'pending')]);
      const first = append(ctx, {
        run_id: RUN_ID,
        phase: 'frame',
        decision: 'kept the run state as the status authority',
        why: 'recovery needs one status source',
        evidence: ['skills/spec-work/references/parallel-and-recovery-details.md'],
        result: 'accepted',
      }, 0);
      expect(first.exitCode).toBe(0);
      const second = append(ctx, {
        run_id: RUN_ID,
        phase: 'verify',
        decision: 'deferred the check until the tree is inspected',
        why: 'the previous session was interrupted mid-check',
        evidence: ['tests/unit/spec-work-recovery.test.js'],
        result: 'open',
      }, first.output.sequence, first.output.record_sha256);
      expect(second.exitCode).toBe(0);

      const healthy = reconcileSpecWorkRun({ targetRepo: ctx.repo }).output;
      expect(validateAgainstSchema(SCHEMA, healthy).errors).toEqual([]);
      expect(healthy.ledger).toMatchObject({
        status: 'ok',
        sequence: 2,
        last_record_sha256: second.output.record_sha256,
        errors: [],
      });
      expect(healthy.ledger.ledger_sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(healthy.ledger.last_entry).toMatchObject({
        sequence: 2,
        phase: 'verify',
        decision: 'deferred the check until the tree is inspected',
        result: 'open',
      });
      expect(healthy.ledger.last_entry.recorded_at).toEqual(expect.any(String));

      const ledgerPath = path.join(
        ctx.repo, '.spec-first', 'workflows', 'spec-work', WORKSPACE_SLUG, RUN_ID, 'decisions.jsonl',
      );
      const lines = fs.readFileSync(ledgerPath, 'utf8').trim().split('\n');
      const tampered = JSON.parse(lines[1]);
      tampered.decision = 'rewritten after the fact';
      fs.writeFileSync(ledgerPath, `${lines[0]}\n${JSON.stringify(tampered)}\n`);

      const degraded = reconcileSpecWorkRun({ targetRepo: ctx.repo });
      expect(degraded.exitCode).toBe(0);
      expect(validateAgainstSchema(SCHEMA, degraded.output).errors).toEqual([]);
      expect(degraded.output.ledger).toMatchObject({
        status: 'invalid',
        sequence: null,
        last_entry: null,
        last_record_sha256: null,
        ledger_sha256: null,
      });
      expect(degraded.output.ledger.errors.length).toBeGreaterThan(0);
      expect(degraded.output.limitations).toContain('decision-ledger-invalid');
      expect(degraded.output.units).toHaveLength(1);
      expect(degraded.output.identity.status).toBe('match');
    } finally {
      ctx.cleanup();
    }
  });

  test('selects the latest run artifact by default and honors explicit selectors', () => {
    const ctx = makeContext();
    try {
      const oldRun = seedRun(ctx, { runId: 'run-old' });
      const newRun = seedRun(ctx, { runId: 'run-new' });
      fs.utimesSync(oldRun.runPath, new Date('2027-01-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z'));
      fs.utimesSync(newRun.runPath, new Date('2027-01-02T00:00:00Z'), new Date('2027-01-02T00:00:00Z'));

      const latest = reconcileSpecWorkRun({ targetRepo: ctx.repo });
      expect(latest.exitCode).toBe(0);
      expect(latest.output.selection).toMatchObject({
        selected_by: 'latest',
        workspace_slug: WORKSPACE_SLUG,
        run_id: 'run-new',
      });
      expect(validateAgainstSchema(SCHEMA, latest.output).errors).toEqual([]);

      const explicit = reconcileSpecWorkRun({
        targetRepo: ctx.repo,
        workspaceSlug: WORKSPACE_SLUG,
        runId: 'run-old',
      });
      expect(explicit.exitCode).toBe(0);
      expect(explicit.output.selection).toMatchObject({ selected_by: 'explicit', run_id: 'run-old' });

      expect(parseArgs(['--target-repo', ctx.repo, '--run-id', 'run-old']).errors)
        .toContain('--workspace-slug and --run-id must be provided together');
      const selectorError = captureStdout(() => runInternal([
        'spec-work-recovery', 'reconcile', '--target-repo', ctx.repo, '--run-id', 'run-old',
      ]));
      expect(selectorError.code).toBe(2);
      expect(JSON.parse(selectorError.stdout)).toMatchObject({
        status: 'rejected',
        reason_code: 'invalid-arguments',
      });

      const missing = reconcileSpecWorkRun({
        targetRepo: ctx.repo,
        workspaceSlug: WORKSPACE_SLUG,
        runId: 'missing-run',
      });
      expect(missing.exitCode).toBe(1);
      expect(missing.output).toMatchObject({ status: 'rejected' });
      expect(missing.output.reason_code).toBeTruthy();
      expect(Array.isArray(missing.output.errors)).toBe(true);
    } finally {
      ctx.cleanup();
    }
  });

  test('reports unavailable current identity instead of failing on an unreadable worktree', () => {
    const ctx = makeContext({ commit: false });
    try {
      seedRun(ctx);
      writeState(ctx, {
        repo_root: fs.realpathSync(ctx.repo),
        git_head: null,
        dirty_fingerprint: 'a'.repeat(64),
      }, [unit('U1', 'passed', { status: 'passed', confirmed: true, evidence_refs: ['verification-run-summary.json'], reason_code: 'confirmed-exit-zero' })]);

      const result = reconcileSpecWorkRun({ targetRepo: ctx.repo });
      expect(result.exitCode).toBe(0);
      const output = result.output;
      expect(validateAgainstSchema(SCHEMA, output).errors).toEqual([]);
      expect(output.identity.status).toBe('unavailable');
      expect(output.identity.reason_code).toBe('worktree-identity-unavailable');
      expect(output.identity.baseline).not.toBeNull();
      expect(output.identity.current).toBeNull();
      expect(output.identity.errors.length).toBeGreaterThan(0);
      expect(output.identity.comparison).toEqual({
        repo_root_match: null,
        head_match: null,
        worktree_fingerprint_match: null,
        drift_reasons: [],
      });
      expect(output.units[0]).toMatchObject({
        evidence_currency: 'unknown',
        recommended_action: 'reverify',
        reason_code: 'passed-verified-unbound',
      });
      expect(output.next_action.code).toBe('inspect-worktree-state');
      expect(output.limitations).toEqual(expect.arrayContaining([
        'worktree-identity-unavailable',
        'baseline-head-unrecorded',
      ]));
    } finally {
      ctx.cleanup();
    }
  });

  test('flags unignored workflow artifacts when state writes change the fingerprint', () => {
    const ctx = makeContext({ ignoreWorkflows: false });
    try {
      seedRun(ctx);
      writeState(ctx, identityOf(ctx.repo), [unit('U1', 'pending')]);

      const output = reconcileSpecWorkRun({ targetRepo: ctx.repo }).output;
      expect(validateAgainstSchema(SCHEMA, output).errors).toEqual([]);
      expect(output.identity.status).toBe('drifted');
      expect(output.identity.comparison.drift_reasons).toEqual(['worktree-changed']);
      expect(output.limitations).toContain('workflows-artifacts-not-ignored');
    } finally {
      ctx.cleanup();
    }
  });

  test('is reachable through the internal CLI boundary, is read-only, and spawns cleanly', () => {
    const ctx = makeContext();
    try {
      seedRun(ctx);
      writeState(ctx, identityOf(ctx.repo), [
        unit('U1', 'passed', { status: 'passed', confirmed: true, evidence_refs: ['verification-run-summary.json'], reason_code: 'confirmed-exit-zero' }),
      ]);
      const workflowsRoot = path.join(ctx.repo, '.spec-first', 'workflows');
      const beforeFiles = snapshotTree(workflowsRoot);
      const beforeStatus = git(ctx.repo, ['status', '--porcelain']);

      const cli = captureStdout(() => runInternal([
        'spec-work-recovery', 'reconcile', '--target-repo', ctx.repo,
      ]));
      expect(cli.code).toBe(0);
      const output = JSON.parse(cli.stdout);
      expect(output).toMatchObject({
        schema_version: 'spec-work-recovery-reconciliation/v1',
        status: 'ok',
        advisory_only: true,
        read_only: true,
      });
      expect(output.summary).toEqual({
        units_total: 1,
        complete: 1,
        reverify: 0,
        resume: 0,
        reconcile_before_retry: 0,
        requires_inspection: false,
      });
      expect(output.next_action.code).toBe('none');
      expect(validateAgainstSchema(SCHEMA, output).errors).toEqual([]);
      expect(snapshotTree(workflowsRoot)).toEqual(beforeFiles);
      expect(git(ctx.repo, ['status', '--porcelain'])).toBe(beforeStatus);

      const invalidCommand = captureStdout(() => runInternal(['spec-work-recovery']));
      expect(invalidCommand.code).toBe(2);
      expect(JSON.parse(invalidCommand.stdout)).toMatchObject({
        status: 'rejected',
        reason_code: 'invalid-command',
      });

      const spawned = spawnSync(process.execPath, [
        path.join(REPO_ROOT, 'bin', 'spec-first.js'),
        'internal', 'spec-work-recovery', 'reconcile', '--target-repo', ctx.repo,
      ], { encoding: 'utf8' });
      expect(spawned.status).toBe(0);
      expect(JSON.parse(spawned.stdout)).toMatchObject({
        status: 'ok',
        selection: { selected_by: 'latest', run_id: RUN_ID },
      });
    } finally {
      ctx.cleanup();
    }
  });

  test('chooses advisory next actions deterministically from identity and unit summaries', () => {
    const clean = summarizeUnits([], 'match');
    expect(chooseNextAction('no-baseline', 0, clean).code).toBe('no-recorded-state');
    expect(chooseNextAction('unavailable', 1, clean).code).toBe('inspect-worktree-state');
    expect(chooseNextAction('drifted', 1, clean).code).toBe('inspect-drift');
    expect(chooseNextAction('match', 1, clean).code).toBe('no-units');
    const withReconcile = summarizeUnits([{ recommended_action: 'reconcile-before-retry' }], 'match');
    expect(chooseNextAction('match', 1, withReconcile).code).toBe('reconcile-units');
    const withReverify = summarizeUnits([{ recommended_action: 'reverify' }], 'match');
    expect(chooseNextAction('match', 1, withReverify).code).toBe('reverify');
    const withResume = summarizeUnits([{ recommended_action: 'resume' }], 'match');
    expect(chooseNextAction('match', 1, withResume).code).toBe('continue');
    const allComplete = summarizeUnits([{ recommended_action: 'complete' }], 'match');
    expect(allComplete.requires_inspection).toBe(false);
    expect(chooseNextAction('match', 1, allComplete).code).toBe('none');
  });

  test('classifies unit recovery actions and worktree identity boundaries directly', () => {
    expect(classifyUnitRecovery(unit('U1', 'passed', { status: 'passed', confirmed: true }), 'match'))
      .toMatchObject({ recommended_action: 'complete', evidence_currency: 'current' });
    expect(classifyUnitRecovery(unit('U2', 'passed', { status: 'passed', confirmed: true }), 'drifted'))
      .toMatchObject({ recommended_action: 'reverify', evidence_currency: 'stale' });
    expect(classifyUnitRecovery(unit('U3', 'passed', { status: 'passed', confirmed: true }), 'no-baseline'))
      .toMatchObject({ recommended_action: 'reverify', evidence_currency: 'unknown', reason_code: 'passed-verified-unbound' });

    const baseline = { repo_root: '/tmp/a', git_head: 'a'.repeat(40), dirty_fingerprint: 'b'.repeat(64) };
    expect(compareWorktreeIdentity(null, baseline).status).toBe('no-baseline');
    expect(compareWorktreeIdentity(baseline, null, ['missing'])).toMatchObject({
      status: 'unavailable',
      errors: ['missing'],
    });
    const otherRoot = { ...baseline, repo_root: '/tmp/b' };
    expect(compareWorktreeIdentity(baseline, otherRoot).comparison.drift_reasons)
      .toEqual(['repo-root-changed']);
  });
});

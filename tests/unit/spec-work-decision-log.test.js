'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const {
  appendDecision,
  readDecisionLedger,
  validateDecisionInput,
} = require('../../src/cli/helpers/spec-work-decision-log');
const { runInternal } = require('../../src/cli/commands/internal');

function makeRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-work-decision-log-'));
  execFileSync('git', ['init', '-q', root]);
  const workspaceSlug = 'fixture';
  const runId = 'run-1';
  const runDir = path.join(root, '.spec-first', 'workflows', 'spec-work', workspaceSlug, runId);
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(path.join(runDir, 'run.json'), JSON.stringify({
    schema_version: 'spec-work-run-artifact/v2',
    generated_at: '2027-01-01T00:00:00.000Z',
    workflow: 'spec-work',
    run_id: runId,
    mode: 'interactive',
    workspace_slug: workspaceSlug,
    producer: { producer_available: true, workflow_integrated: false, reason_code: 'producer-write-side-only' },
    plan_path: null,
    plan_source: 'missing',
    task_pack_path: null,
    source_refs: ['skills/spec-work/SKILL.md'],
    script_confirmed: {
      validation: {
        status: 'not-run',
        reason_code: 'fixture',
        run_summary_ref: '.spec-first/workflows/spec-work/' + workspaceSlug + '/' + runId + '/verification-run-summary.json',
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
    artifact_path: '.spec-first/workflows/spec-work/' + workspaceSlug + '/' + runId + '/run.json',
    warnings: [],
  }, null, 2));
  return { root, workspaceSlug, runId, runDir };
}

function inputFile(repo, payload) {
  const file = path.join(repo.root, 'decision-input.json');
  fs.writeFileSync(file, JSON.stringify(payload));
  return file;
}

function captureStdout(callback) {
  const original = process.stdout.write;
  let stdout = '';
  process.stdout.write = (chunk, ...args) => {
    stdout += String(chunk);
    return true;
  };
  try {
    return { code: callback(), stdout };
  } finally {
    process.stdout.write = original;
  }
}

describe('spec-work decision ledger', () => {
  test('appends hash-chained decisions and reads them back', () => {
    const repo = makeRepo();
    const first = appendDecision({
      targetRepo: repo.root,
      workspaceSlug: repo.workspaceSlug,
      runId: repo.runId,
      inputPath: inputFile(repo, {
        run_id: repo.runId,
        phase: 'frame',
        decision: 'kept the existing run state as the status source',
        why: 'a second mutable state machine would split recovery truth',
        evidence: ['docs/pstack/PStack与Spec-First能力融合提升方案.md'],
        result: 'accepted',
      }),
      expectedSequence: 0,
      expectedSha256: '',
    });

    expect(first.exitCode).toBe(0);
    expect(first.output.sequence).toBe(1);
    const read = readDecisionLedger({
      targetRepo: repo.root,
      workspaceSlug: repo.workspaceSlug,
      runId: repo.runId,
    });
    expect(read.exitCode).toBe(0);
    expect(read.output.records).toHaveLength(1);
    expect(read.output.records[0].previous_record_sha256).toBe('0'.repeat(64));
    expect(read.output.last_record_sha256).toBe(first.output.record_sha256);
  });

  test('rejects a stale append without changing the ledger', () => {
    const repo = makeRepo();
    const payload = {
      run_id: repo.runId,
      phase: 'verify',
      decision: 'recorded the check result',
      why: 'the result must be recoverable after interruption',
      evidence: ['tests/unit/spec-work-decision-log.test.js'],
      result: 'open',
    };
    const first = appendDecision({
      targetRepo: repo.root, workspaceSlug: repo.workspaceSlug, runId: repo.runId,
      inputPath: inputFile(repo, payload), expectedSequence: 0, expectedSha256: '',
    });
    const stale = appendDecision({
      targetRepo: repo.root, workspaceSlug: repo.workspaceSlug, runId: repo.runId,
      inputPath: inputFile(repo, payload), expectedSequence: 0, expectedSha256: '',
    });
    expect(first.exitCode).toBe(0);
    expect(stale.output.reason_code).toBe('ledger-conflict');
    const read = readDecisionLedger({ targetRepo: repo.root, workspaceSlug: repo.workspaceSlug, runId: repo.runId });
    expect(read.output.sequence).toBe(1);
  });

  test('fails closed on tampering and unsafe decision text', () => {
    const repo = makeRepo();
    const file = path.join(repo.runDir, 'decisions.jsonl');
    fs.writeFileSync(file, '{"schema_version":"spec-work-decision-ledger/v1"}\n');
    const read = readDecisionLedger({ targetRepo: repo.root, workspaceSlug: repo.workspaceSlug, runId: repo.runId });
    expect(read.exitCode).toBe(1);
    expect(read.output.reason_code).toBe('ledger-invalid');
    expect(validateDecisionInput({
      run_id: repo.runId, phase: 'x', decision: 'x', why: 'x', evidence: ['https://example.test/?token=secret'], result: 'x',
    }, repo.runId).some((error) => error.includes('credential'))).toBe(true);
    expect(validateDecisionInput({
      run_id: repo.runId, phase: 'x\ny', decision: 'x', why: 'x', evidence: [], result: 'x',
    }, repo.runId).some((error) => error.includes('single-line'))).toBe(true);
    expect(validateDecisionInput({
      run_id: repo.runId, phase: 'x', decision: '..\\secret', why: 'x', evidence: [], result: 'x',
    }, repo.runId).some((error) => error.includes('path traversal'))).toBe(true);
    expect(validateDecisionInput({
      run_id: repo.runId, phase: 'x'.repeat(101), decision: 'x', why: 'x', evidence: [], result: 'x',
    }, repo.runId).some((error) => error.includes('phase must be <= 100 chars'))).toBe(true);
  });

  test('fails closed on non-canonical timestamps in a ledger record', () => {
    const repo = makeRepo();
    const input = {
      run_id: repo.runId, phase: 'frame', decision: 'recorded a checkpoint',
      why: 'the checkpoint must survive interruption', evidence: [], result: 'accepted',
    };
    const first = appendDecision({
      targetRepo: repo.root, workspaceSlug: repo.workspaceSlug, runId: repo.runId,
      inputPath: inputFile(repo, input), expectedSequence: 0, expectedSha256: '',
    });
    expect(first.exitCode).toBe(0);
    const ledgerPath = path.join(repo.runDir, 'decisions.jsonl');
    const record = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    record.recorded_at = '1';
    record.record_sha256 = require('../../src/cli/helpers/spec-work-decision-log').hashRecord(record);
    fs.writeFileSync(ledgerPath, JSON.stringify(record) + '\n');
    const read = readDecisionLedger({ targetRepo: repo.root, workspaceSlug: repo.workspaceSlug, runId: repo.runId });
    expect(read.exitCode).toBe(1);
    expect(read.output.reason_code).toBe('ledger-invalid');
    expect(read.output.errors.join(' ')).toContain('recorded_at must be an ISO timestamp');
  });

  test('recovers a stale writer lock before appending', () => {
    const repo = makeRepo();
    const lockPath = path.join(repo.runDir, 'decisions.jsonl.lock');
    fs.writeFileSync(lockPath, 'stale');
    const old = new Date(Date.now() - 11 * 60 * 1000);
    fs.utimesSync(lockPath, old, old);
    const result = appendDecision({
      targetRepo: repo.root,
      workspaceSlug: repo.workspaceSlug,
      runId: repo.runId,
      inputPath: inputFile(repo, {
        run_id: repo.runId,
        phase: 'resume',
        decision: 'recovered the abandoned ledger lock',
        why: 'the previous writer is older than the bounded lock lease',
        evidence: ['src/cli/helpers/spec-work-decision-log.js'],
        result: 'appended',
      }),
      expectedSequence: 0,
      expectedSha256: '',
    });
    expect(result.exitCode).toBe(0);
    expect(fs.existsSync(lockPath)).toBe(false);
  });

  test('is reachable through the internal CLI boundary', () => {
    const repo = makeRepo();
    const result = captureStdout(() => runInternal([
      'spec-work-decision-log',
      'read',
      '--target-repo', repo.root,
      '--workspace-slug', repo.workspaceSlug,
      '--run-id', repo.runId,
    ]));
    expect(result.code).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ status: 'read', sequence: 0 });
  });
});

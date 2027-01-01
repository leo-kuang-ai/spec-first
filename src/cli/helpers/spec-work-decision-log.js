'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {
  readSpecWorkRunArtifact,
  isSafeId,
} = require('./spec-work-run-artifact');
const { resolveTargetRepoRoot, validateOutputContainment } = require('./target-repo');

const SCHEMA_VERSION = 'spec-work-decision-ledger/v1';
const WORKFLOW = 'spec-work';
const MAX_PHASE_LENGTH = 100;
const MAX_TEXT_LENGTH = 1000;
const MAX_EVIDENCE_ITEMS = 20;
const LEDGER_FILENAME = 'decisions.jsonl';
const LOCK_FILENAME = 'decisions.jsonl.lock';
const GENESIS_SHA256 = '0'.repeat(64);
const STALE_LOCK_MS = 10 * 60 * 1000;

function runCli(argv) {
  const args = Array.isArray(argv) ? [...argv] : [];
  const command = args.shift();
  if (command === 'append') {
    const parsed = parseAppendArgs(args);
    if (parsed.errors.length) return emitResult(rejected('invalid-arguments', parsed.errors));
    return emitResult(appendDecision(parsed));
  }
  if (command === 'read') {
    const parsed = parseReadArgs(args);
    if (parsed.errors.length) return emitResult(rejected('invalid-arguments', parsed.errors));
    return emitResult(readDecisionLedger(parsed));
  }
  return emitResult(rejected('invalid-command', ['Usage: spec-work-decision-log <append|read> ...']));
}

function parseCommonArgs(args, ignoredArgs = new Set()) {
  const parsed = { targetRepo: '', workspaceSlug: '', runId: '', errors: [] };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const value = args[index + 1] || '';
    if (arg === '--target-repo') parsed.targetRepo = value;
    else if (arg === '--workspace-slug') parsed.workspaceSlug = value;
    else if (arg === '--run-id') parsed.runId = value;
    else if (!ignoredArgs.has(arg)) parsed.errors.push(`unknown argument: ${arg}`);
    if (arg === '--target-repo' || arg === '--workspace-slug' || arg === '--run-id'
      || ignoredArgs.has(arg)) index += 1;
  }
  if (!parsed.targetRepo) parsed.errors.push('--target-repo is required');
  if (!isSafeId(parsed.workspaceSlug)) parsed.errors.push('--workspace-slug must be a stable safe identifier');
  if (!isSafeId(parsed.runId)) parsed.errors.push('--run-id must be a stable safe identifier');
  return parsed;
}

function parseAppendArgs(args) {
  const parsed = parseCommonArgs(args, new Set(['--input', '--expected-sequence', '--expected-sha256']));
  parsed.inputPath = '';
  parsed.expectedSequence = null;
  parsed.expectedSha256 = '';
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const value = args[index + 1] || '';
    if (arg === '--input') { parsed.inputPath = value; index += 1; continue; }
    if (arg === '--expected-sequence') {
      if (/^\d+$/.test(value)) parsed.expectedSequence = Number(value);
      else parsed.errors.push('--expected-sequence must be a non-negative integer');
      index += 1;
      continue;
    }
    if (arg === '--expected-sha256') { parsed.expectedSha256 = value; index += 1; continue; }
  }
  if (!parsed.inputPath) parsed.errors.push('--input is required');
  if (parsed.expectedSequence === null) parsed.errors.push('--expected-sequence is required');
  if (parsed.expectedSha256 && !/^[a-f0-9]{64}$/.test(parsed.expectedSha256)) {
    parsed.errors.push('--expected-sha256 must be a lowercase SHA-256 digest');
  }
  return parsed;
}

function parseReadArgs(args) {
  return parseCommonArgs(args);
}

function appendDecision({ targetRepo, workspaceSlug, runId, inputPath, expectedSequence, expectedSha256 }) {
  const context = resolveRunContext({ targetRepo, workspaceSlug, runId });
  if (!context.ok) return rejected(context.reason_code, context.errors);

  let input;
  try {
    input = JSON.parse(fs.readFileSync(path.resolve(inputPath), 'utf8'));
  } catch (error) {
    return rejected('input-json-invalid', [error.message]);
  }
  const inputErrors = validateDecisionInput(input, runId);
  if (inputErrors.length) return rejected('decision-schema-invalid', inputErrors);

  const lockPath = path.join(context.runDir, LOCK_FILENAME);
  let lockHandle;
  try {
    lockHandle = fs.openSync(lockPath, 'wx', 0o600);
  } catch (error) {
    if (error && error.code === 'EEXIST') {
      try {
        const lockStat = fs.lstatSync(lockPath);
        if (Date.now() - lockStat.mtimeMs <= STALE_LOCK_MS) {
          return rejected('ledger-lock-exists', ['decision ledger is busy or has a stale lock']);
        }
        fs.unlinkSync(lockPath);
        lockHandle = fs.openSync(lockPath, 'wx', 0o600);
      } catch (retryError) {
        return rejected('ledger-lock-failed', [retryError.message]);
      }
    } else {
      return rejected('ledger-lock-failed', [error.message]);
    }
  }

  try {
    const ledger = readLedgerFile(context.ledgerPath, runId);
    if (!ledger.ok) return rejected('ledger-invalid', ledger.errors);
    if (ledger.sequence !== expectedSequence) {
      return {
        exitCode: 1,
        output: {
          status: 'not-written',
          reason_code: 'ledger-conflict',
          ledger_path: context.relativeLedgerPath,
          expected_sequence: expectedSequence,
          actual_sequence: ledger.sequence,
          expected_sha256: expectedSha256 || null,
          actual_sha256: ledger.lastRecordSha256,
          errors: ['decision ledger changed after the caller read it'],
        },
      };
    }
    if (expectedSha256 && expectedSha256 !== ledger.lastRecordSha256) {
      return {
        exitCode: 1,
        output: {
          status: 'not-written',
          reason_code: 'ledger-conflict',
          ledger_path: context.relativeLedgerPath,
          expected_sequence: expectedSequence,
          actual_sequence: ledger.sequence,
          expected_sha256: expectedSha256,
          actual_sha256: ledger.lastRecordSha256,
          errors: ['decision ledger digest changed after the caller read it'],
        },
      };
    }

    const record = buildRecord(input, {
      runId,
      sequence: ledger.sequence + 1,
      previousRecordSha256: ledger.lastRecordSha256,
    });
    // JSON Lines accepts a final line without a newline terminator. When an
    // existing valid ledger ends that way, inserting a separator keeps the new
    // record on its own line instead of concatenating it into the last record.
    const separator = ledger.needsRecordSeparator ? '\n' : '';
    const serialized = `${separator}${JSON.stringify(record)}\n`;
    fs.mkdirSync(context.runDir, { recursive: true });
    const handle = fs.openSync(context.ledgerPath, 'a', 0o600);
    try {
      fs.writeSync(handle, serialized, null, 'utf8');
      fs.fsyncSync(handle);
    } finally {
      fs.closeSync(handle);
    }
    try { fs.chmodSync(context.ledgerPath, 0o600); } catch (_error) { /* best effort on platforms without POSIX modes */ }
    return {
      exitCode: 0,
      output: {
        status: 'written',
        reason_code: 'written',
        ledger_path: context.relativeLedgerPath,
        sequence: record.sequence,
        record_sha256: record.record_sha256,
      },
    };
  } finally {
    try { fs.closeSync(lockHandle); } catch (_error) { /* already closed */ }
    try { fs.unlinkSync(lockPath); } catch (_error) { /* preserve the primary result */ }
  }
}

function readDecisionLedger({ targetRepo, workspaceSlug, runId }) {
  const context = resolveRunContext({ targetRepo, workspaceSlug, runId });
  if (!context.ok) return rejected(context.reason_code, context.errors);
  const ledger = readLedgerFile(context.ledgerPath, runId);
  if (!ledger.ok) return rejected('ledger-invalid', ledger.errors);
  return {
    exitCode: 0,
    output: {
      status: 'read',
      reason_code: ledger.sequence === 0 ? 'ledger-empty' : 'read',
      schema_version: SCHEMA_VERSION,
      ledger_path: context.relativeLedgerPath,
      sequence: ledger.sequence,
      last_record_sha256: ledger.lastRecordSha256,
      ledger_sha256: ledger.ledgerSha256,
      records: ledger.records,
    },
  };
}

function resolveRunContext({ targetRepo, workspaceSlug, runId }) {
  const target = resolveTargetRepoRoot(targetRepo);
  if (!target.ok) return { ok: false, reason_code: 'target-repo-not-found', errors: target.errors };
  const targetRepoRoot = target.root;
  const runDir = path.join(targetRepoRoot, '.spec-first', 'workflows', WORKFLOW, workspaceSlug, runId);
  const containment = validateOutputContainment(targetRepoRoot, path.join(runDir, LEDGER_FILENAME));
  if (containment.errors.length) return { ok: false, reason_code: 'artifact-path-escape', errors: containment.errors };
  const run = readSpecWorkRunArtifact({ targetRepo, workspaceSlug, runId });
  if (run.exitCode !== 0 || run.output.status !== 'read') {
    return { ok: false, reason_code: 'run-artifact-unavailable', errors: run.output.errors || [`run artifact is ${run.output.status}`] };
  }
  let stat;
  try {
    stat = fs.lstatSync(runDir);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('run directory is not a regular directory');
  } catch (error) {
    return { ok: false, reason_code: 'run-directory-unavailable', errors: [error.message] };
  }
  return {
    ok: true,
    runDir,
    ledgerPath: path.join(runDir, LEDGER_FILENAME),
    relativeLedgerPath: path.posix.join('.spec-first', 'workflows', WORKFLOW, workspaceSlug, runId, LEDGER_FILENAME),
  };
}

function readLedgerFile(ledgerPath, expectedRunId = '') {
  let raw = '';
  try {
    const stat = fs.lstatSync(ledgerPath);
    if (!stat.isFile() || stat.isSymbolicLink()) return { ok: false, errors: ['decision ledger is not a regular file'] };
  } catch (error) {
    if (error && error.code !== 'ENOENT') return { ok: false, errors: [error.message] };
  }
  try { raw = fs.readFileSync(ledgerPath, 'utf8'); }
  catch (error) {
    if (error && error.code === 'ENOENT') {
      return {
        ok: true,
        sequence: 0,
        lastRecordSha256: GENESIS_SHA256,
        ledgerSha256: sha256(''),
        needsRecordSeparator: false,
        records: [],
      };
    }
    return { ok: false, errors: [error.message] };
  }
  const records = [];
  let previous = GENESIS_SHA256;
  const lines = raw.split(/\r?\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  for (let index = 0; index < lines.length; index += 1) {
    let record;
    try { record = JSON.parse(lines[index]); } catch (error) { return { ok: false, errors: [`line ${index + 1}: invalid JSON: ${error.message}`] }; }
    const errors = validateRecord(record, {
      sequence: index + 1,
      previousRecordSha256: previous,
      runId: expectedRunId,
    });
    if (errors.length) return { ok: false, errors: errors.map((error) => `line ${index + 1}: ${error}`) };
    records.push(record);
    previous = record.record_sha256;
  }
  return {
    ok: true,
    sequence: records.length,
    lastRecordSha256: previous,
    ledgerSha256: sha256(raw),
    needsRecordSeparator: raw.length > 0 && !raw.endsWith('\n'),
    records,
  };
}

function validateDecisionInput(input, runId) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['input must be an object'];
  const allowed = new Set(['run_id', 'phase', 'decision', 'why', 'evidence', 'result']);
  for (const key of Object.keys(input)) if (!allowed.has(key)) errors.push(`unknown decision field: ${key}`);
  if (input.run_id !== runId) errors.push('run_id does not match the selected run');
  validateText(input.phase, 'phase', errors, MAX_PHASE_LENGTH);
  for (const field of ['decision', 'why', 'result']) validateText(input[field], field, errors);
  if (!Array.isArray(input.evidence) || input.evidence.length > MAX_EVIDENCE_ITEMS) errors.push('evidence must be an array with at most 20 items');
  else input.evidence.forEach((value) => validateText(value, 'evidence entry', errors, 500));
  return errors;
}

function validateRecord(record, expected) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) return ['record must be an object'];
  const allowed = new Set([
    'schema_version', 'sequence', 'recorded_at', 'run_id', 'phase', 'decision',
    'why', 'evidence', 'result', 'previous_record_sha256', 'record_sha256',
  ]);
  for (const key of Object.keys(record)) if (!allowed.has(key)) errors.push('unknown record field: ' + key);
  if (record.schema_version !== SCHEMA_VERSION) errors.push('unsupported schema_version');
  if (record.sequence !== expected.sequence) errors.push('sequence is not contiguous');
  if (record.previous_record_sha256 !== expected.previousRecordSha256) errors.push('previous_record_sha256 does not match the preceding record');
  if (expected.runId && record.run_id !== expected.runId) errors.push('run_id does not match the selected run');
  if (!isIsoTimestamp(record.recorded_at)) errors.push('recorded_at must be an ISO timestamp');
  validateText(record.run_id, 'run_id', errors);
  validateText(record.phase, 'phase', errors, MAX_PHASE_LENGTH);
  for (const field of ['decision', 'why', 'result']) validateText(record[field], field, errors);
  if (!Array.isArray(record.evidence) || record.evidence.length > MAX_EVIDENCE_ITEMS) errors.push('evidence must be an array with at most 20 items');
  else record.evidence.forEach((value) => validateText(value, 'evidence entry', errors, 500));
  const expectedHash = hashRecord({ ...record, record_sha256: undefined });
  if (record.record_sha256 !== expectedHash) errors.push('record_sha256 does not match the record content');
  return errors;
}

function validateText(value, field, errors, maxLength = MAX_TEXT_LENGTH) {
  if (typeof value !== 'string' || value.trim() === '') { errors.push(`${field} must be a non-empty string`); return; }
  if (value.length > maxLength) errors.push(`${field} must be <= ${maxLength} chars`);
  if (/\r|\n|\t/.test(value)) errors.push(field + ' must be single-line');
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) errors.push(field + ' contains a control character');
  if (path.isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value)) errors.push(field + ' must not contain an absolute path');
  if (/(^|[\\/])\.\.?($|[\\/])/.test(value)) errors.push(field + ' must not contain path traversal');
  if (/https?:\/\/\S*[?&](?:token|access_token|api_key|key|secret|password)=/i.test(value)) errors.push(`${field} contains a credential query parameter`);
  if (/https?:\/\/[^/\s]+:[^@\s]+@/i.test(value)) errors.push(`${field} contains a credential-bearing URL`);
}

function isIsoTimestamp(value) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) return false;
  try { return new Date(value).toISOString() === value; }
  catch (_error) { return false; }
}

function buildRecord(input, { runId, sequence, previousRecordSha256 }) {
  const record = {
    schema_version: SCHEMA_VERSION,
    sequence,
    recorded_at: new Date().toISOString(),
    run_id: runId,
    phase: input.phase,
    decision: input.decision,
    why: input.why,
    evidence: input.evidence,
    result: input.result,
    previous_record_sha256: previousRecordSha256 || GENESIS_SHA256,
  };
  return { ...record, record_sha256: hashRecord(record) };
}

function hashRecord(record) {
  const copy = { ...record };
  delete copy.record_sha256;
  return sha256(JSON.stringify(copy));
}

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function rejected(reasonCode, errors) {
  return {
    exitCode: 1,
    output: {
      status: 'rejected',
      reason_code: reasonCode,
      schema_version: SCHEMA_VERSION,
      ledger_path: null,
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
  appendDecision,
  buildRecord,
  hashRecord,
  readDecisionLedger,
  readLedgerFile,
  runCli,
  validateDecisionInput,
  validateRecord,
};

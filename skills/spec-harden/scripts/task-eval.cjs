#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { sanitizeMetrics } = require('./probe-results.cjs');
const { normalizeModelProfile } = require('./harden-ir.cjs');

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const fail = (error) => {
  console.error(JSON.stringify({ schema_version: 'harden-task-eval.v1', status: 'rejected', error }, null, 2));
  process.exitCode = 2;
};

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i += 1) {
    const key = argv[i];
    if (!key.startsWith('--')) return fail('invalid_arguments: unexpected argument ' + key);
    if (key === '--help') {
      console.log('Usage: node skills/spec-harden/scripts/task-eval.cjs --orig <file> --cand <file> --cases <json> --execution-cmd <trusted-command> [--profile <json>] [--evaluation-split development|holdout] [--cases-sha256 <digest>] [--timeout-ms <ms>] [--out-dir <empty-directory>]');
      return;
    }
    const name = key.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    if (!['orig', 'cand', 'cases', 'executionCmd', 'profile', 'evaluationSplit', 'casesSha256', 'timeoutMs', 'outDir'].includes(name)) return fail('invalid_arguments: unknown option ' + key);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) return fail('invalid_arguments: ' + key + ' requires a value');
    out[name] = value;
    i += 1;
  }
  return out;
}

function main() {
  const opts = parseArgs(process.argv);
  if (!opts) return;
  for (const key of ['orig', 'cand', 'cases', 'executionCmd']) {
    if (!opts[key]) return fail('invalid_arguments: --' + key.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()) + ' is required');
  }
  const timeoutMs = Number(opts.timeoutMs || 1800000);
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) return fail('invalid_arguments: --timeout-ms must be a positive integer');
  const split = opts.evaluationSplit || 'development';
  if (!['development', 'holdout'].includes(split)) return fail('invalid_arguments: --evaluation-split must be development or holdout');
  const files = [opts.orig, opts.cand, opts.cases].map((p) => path.resolve(p));
  if (files.some((p) => !fs.existsSync(p))) return fail('file_not_found: --orig, --cand, and --cases must exist');
  const casesBytes = fs.readFileSync(files[2]);
  const casesDigest = sha256(casesBytes);
  if (opts.casesSha256 && opts.casesSha256 !== casesDigest) return fail('cases_digest_mismatch: supplied --cases-sha256 does not match cases file');
  let doc;
  try { doc = JSON.parse(casesBytes); } catch (err) { return fail('invalid_cases_json: ' + err.message); }
  const cases = Array.isArray(doc) ? doc : doc && Array.isArray(doc.cases) ? doc.cases : null;
  if (!cases || cases.length === 0) return fail('invalid_cases_json: expected a non-empty array or { cases: [...] }');
  const caseIds = cases.map((c, i) => String(c && c.id || ('case-' + (i + 1))));
  if (cases.some((c) => !c || typeof c !== 'object' || Array.isArray(c)) || new Set(caseIds).size !== caseIds.length) return fail('invalid_cases_json: cases must be objects with unique IDs');
  const armHashes = files.slice(0, 2).map((file) => sha256(fs.readFileSync(file)));
  const outDir = opts.outDir ? path.resolve(opts.outDir) : fs.mkdtempSync(path.join(os.tmpdir(), 'harden-task-eval-'));
  if (fs.existsSync(outDir) && fs.readdirSync(outDir).length) return fail('output_directory_not_empty: choose a fresh directory');
  fs.mkdirSync(outDir, { recursive: true });
  let profile = null;
  if (opts.profile) {
    try { profile = normalizeModelProfile(JSON.parse(fs.readFileSync(path.resolve(opts.profile), 'utf8'))); } catch (err) { return fail('invalid_model_profile: ' + err.message); }
  }
  const arms = [{ name: 'arm_a', file: files[0] }, { name: 'arm_b', file: files[1] }];
  const results = [];
  for (const arm of arms) {
    for (let i = 0; i < cases.length; i += 1) {
      const c = cases[i] || {};
      const caseId = String(c.id || ('case-' + (i + 1)));
      const caseFile = path.join(outDir, 'case-' + (i + 1) + '-' + arm.name + '.json');
      const resultFile = path.join(outDir, 'result-' + (i + 1) + '-' + arm.name + '.json');
      fs.writeFileSync(caseFile, json({ ...c, id: caseId, evaluation_split: split }));
      fs.rmSync(resultFile, { force: true });
      const run = spawnSync(opts.executionCmd, {
        shell: true, encoding: 'utf8', timeout: timeoutMs,
        env: {
          ...process.env, HARDEN_TASK_CASE_FILE: caseFile, HARDEN_TASK_ARM_FILE: arm.file,
          HARDEN_TASK_ARM: arm.name, HARDEN_TASK_RESULT: resultFile, HARDEN_CASE_ID: caseId,
          HARDEN_EVALUATION_SPLIT: split,
          HARDEN_MODEL_PROFILE_JSON: profile ? JSON.stringify(profile) : '',
          HARDEN_MODEL_PROFILE_SHA256: profile ? sha256(JSON.stringify(profile)) : '',
        },
      });
      let parsed = null;
      if (fs.existsSync(resultFile)) {
        try { parsed = JSON.parse(fs.readFileSync(resultFile, 'utf8')); } catch {}
      }
      const metrics = sanitizeMetrics(parsed && parsed.metrics);
      const error = run.error ? run.error.code || 'runner_error'
        : run.status !== 0 ? 'runner_failed'
        : !fs.existsSync(resultFile) ? 'result_missing'
        : !parsed ? 'result_invalid_json'
        : typeof parsed.passed !== 'boolean' || typeof parsed.output !== 'string' ? 'result_invalid_schema'
        : Object.hasOwn(parsed, 'metrics') && !metrics ? 'metrics_invalid' : null;
      results.push({
        case_id: caseId, arm: arm.name, passed: !error && parsed.passed === true, error, exit_code: run.status, signal: run.signal,
        timed_out: Boolean(run.error && run.error.code === 'ETIMEDOUT'), result_present: Boolean(parsed), metrics,
        output_sha256: parsed && typeof parsed.output === 'string' ? sha256(Buffer.from(parsed.output)) : null,
      });
    }
  }
  const armSummary = (name) => {
    const rows = results.filter((r) => r.arm === name);
    return { cases: rows.length, passed: rows.filter((r) => r.passed).length, failed: rows.filter((r) => !r.passed).length };
  };
  const output = {
    schema_version: 'harden-task-eval.v1', mode: 'task-eval', evidence_kind: 'behavior_execution',
    evaluation_split: split, generalization_status: split === 'holdout' ? 'holdout_executed' : 'holdout_not_run',
    cases_sha256: casesDigest,
    arm_a: { path: files[0], sha256: armHashes[0], ...armSummary('arm_a') },
    arm_b: { path: files[1], sha256: armHashes[1], ...armSummary('arm_b') },
    model_profile: profile, results, out_dir: outDir,
    execution_isolation: 'runner_owned', oracle_source: 'runner_reported',
    inputs_unchanged: files.slice(0, 2).every((file, i) => sha256(fs.readFileSync(file)) === armHashes[i]) && sha256(fs.readFileSync(files[2])) === casesDigest,
  };
  fs.writeFileSync(path.join(outDir, 'task-eval-receipt.json'), json(output));
  console.log(JSON.stringify(output, null, 2));
  process.exitCode = output.arm_a.failed || output.arm_b.failed || !output.inputs_unchanged ? 1 : 0;
}

try { main(); } catch (err) { fail(err.message); }

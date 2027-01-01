#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const SCHEMA_VERSION = 'spec-first-patch-equivalence/v1';
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

function runCli(argv) {
  const parsed = parseArgs(argv);
  if (parsed.errors.length) return emit({ status: 'error', reason_code: 'invalid-arguments', errors: parsed.errors }, 2);
  const result = assessPatchEquivalence(parsed);
  return emit(result.output, result.exitCode);
}

function parseArgs(argv) {
  const parsed = { repo: '', base: '', verifiedBase: '', currentBase: '', verifiedHead: '', currentHead: '', errors: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const value = argv[index + 1] || '';
    if (arg === '--repo') parsed.repo = value;
    else if (arg === '--base') parsed.base = value;
    else if (arg === '--verified-base') parsed.verifiedBase = value;
    else if (arg === '--current-base') parsed.currentBase = value;
    else if (arg === '--verified-head') parsed.verifiedHead = value;
    else if (arg === '--current-head') parsed.currentHead = value;
    else parsed.errors.push('unknown argument: ' + arg);
    if (['--repo', '--base', '--verified-base', '--current-base', '--verified-head', '--current-head'].includes(arg)) index += 1;
  }
  for (const field of ['repo', 'verifiedHead', 'currentHead']) if (!parsed[field]) parsed.errors.push('--' + field.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()) + ' is required');
  if (parsed.base && (parsed.verifiedBase || parsed.currentBase)) {
    parsed.errors.push('--base cannot be combined with --verified-base or --current-base');
  }
  if (!parsed.base && (!parsed.verifiedBase || !parsed.currentBase)) parsed.errors.push('--base or both --verified-base and --current-base are required');
  if (parsed.base) {
    parsed.verifiedBase = parsed.base;
    parsed.currentBase = parsed.base;
  }
  return parsed;
}

function assessPatchEquivalence({ repo, base, verifiedBase, currentBase, verifiedHead, currentHead }) {
  verifiedBase = verifiedBase || base;
  currentBase = currentBase || base;
  let repoRoot;
  try {
    repoRoot = fs.realpathSync(repo);
    if (runGit(repoRoot, ['rev-parse', '--is-inside-work-tree']).trim() !== 'true') throw new Error('not a Git worktree');
  } catch (error) {
    return failure('repo-unavailable', [error.message]);
  }
  let refs;
  try {
    refs = {
      verified_base: resolveCommit(repoRoot, verifiedBase),
      current_base: resolveCommit(repoRoot, currentBase),
      verified_head: resolveCommit(repoRoot, verifiedHead),
      current_head: resolveCommit(repoRoot, currentHead),
    };
  } catch (error) {
    return failure('ref-unavailable', [error.message]);
  }
  try {
    const verifiedTree = runGit(repoRoot, ['rev-parse', refs.verified_head + '^{tree}']).trim();
    const currentTree = runGit(repoRoot, ['rev-parse', refs.current_head + '^{tree}']).trim();
    const verifiedPaths = listChangedPaths(repoRoot, refs.verified_base, refs.verified_head);
    const currentPaths = listChangedPaths(repoRoot, refs.current_base, refs.current_head);
    const candidatePaths = [...new Set([...verifiedPaths, ...currentPaths])].sort();
    const verifiedPatchId = patchId(repoRoot, refs.verified_base, refs.verified_head);
    const currentPatchId = patchId(repoRoot, refs.current_base, refs.current_head);
    if (verifiedTree === currentTree) {
      return success({
        status: 'equivalent',
        reason_code: 'tree-identical',
        patch_identity_match: true,
        repo_root: repoRoot,
        refs,
        verified_patch_id: verifiedPatchId,
        current_patch_id: currentPatchId,
        changed_paths: [],
        allowed_path_drift: [],
        behavior_path_drift: [],
      });
    }
    if (verifiedPatchId && currentPatchId && verifiedPatchId === currentPatchId) {
      return success({
        status: 'equivalent',
        reason_code: 'stable-patch-id',
        patch_identity_match: true,
        repo_root: repoRoot,
        refs,
        verified_patch_id: verifiedPatchId,
        current_patch_id: currentPatchId,
        changed_paths: [],
        allowed_path_drift: [],
        behavior_path_drift: [],
      });
    }
    const changedPaths = candidatePaths.filter((file) => (
      filePatchFingerprint(repoRoot, refs.verified_base, refs.verified_head, file)
      !== filePatchFingerprint(repoRoot, refs.current_base, refs.current_head, file)
    ));
    const allowedPathDrift = changedPaths.filter(isAllowedNonBehaviorPath);
    const behaviorPathDrift = changedPaths.filter((file) => !isAllowedNonBehaviorPath(file));
    return success({
      status: behaviorPathDrift.length === 0 ? 'needs-recheck' : 'invalidated',
      reason_code: behaviorPathDrift.length === 0 ? 'allowed-path-drift' : 'behavior-path-drift',
      patch_identity_match: false,
      repo_root: repoRoot,
      refs,
      verified_patch_id: verifiedPatchId,
      current_patch_id: currentPatchId,
      changed_paths: changedPaths,
      allowed_path_drift: allowedPathDrift,
      behavior_path_drift: behaviorPathDrift,
    });
  } catch (error) {
    return failure('git-query-failed', [error.message]);
  }
}

function resolveCommit(repoRoot, ref) {
  const resolved = runGit(repoRoot, ['rev-parse', '--verify', ref + '^{commit}']).trim();
  if (!/^[a-f0-9]{40}$/.test(resolved)) throw new Error('ref did not resolve to a commit: ' + ref);
  return resolved;
}

function listChangedPaths(repoRoot, from, to) {
  // `-z` disables Git path quoting and uses NUL delimiters, preserving non-ASCII,
  // leading/trailing spaces, and newline characters in behavior paths. Trimming
  // or line-splitting here would turn such paths into a wrong file name, letting
  // per-file fingerprint queries miss real drift.
  const output = runGitBuffer(repoRoot, ['diff', '--name-only', '-z', from, to]);
  return output
    .toString('utf8')
    .split('\0')
    .filter((value) => value.length > 0);
}

function patchId(repoRoot, base, head) {
  const diff = runGitBuffer(repoRoot, ['diff', '--binary', base, head]);
  if (diff.length === 0) return null;
  const result = spawnSync('git', ['patch-id', '--stable'], {
    cwd: repoRoot,
    input: diff,
    encoding: 'utf8',
    maxBuffer: MAX_OUTPUT_BYTES,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error((result.stderr || '').trim() || 'git patch-id failed');
  return String(result.stdout || '').trim().split(/\s+/)[0] || null;
}

function filePatchFingerprint(repoRoot, base, head, file) {
  const diff = runGitBuffer(repoRoot, ['diff', '--binary', base, head, '--', file]);
  if (diff.length === 0) return null;
  const result = spawnSync('git', ['patch-id', '--stable'], {
    cwd: repoRoot,
    input: diff,
    encoding: 'utf8',
    maxBuffer: MAX_OUTPUT_BYTES,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error((result.stderr || '').trim() || 'git patch-id failed');
  return String(result.stdout || '').trim().split(/\s+/)[0] || null;
}

function isAllowedNonBehaviorPath(file) {
  return file.startsWith('docs/')
    || file.startsWith('test/')
    || file.startsWith('tests/')
    || ['CHANGELOG.md', 'README.md', 'README.en.md', 'README.zh-CN.md'].includes(file)
    || file === '.editorconfig'
    || /^eslint\.config\./.test(file)
    || /^\.eslintrc(?:\.|$)/.test(file)
    || /^\.prettierrc(?:\.|$)/.test(file)
    || /^biome\.json(?:c)?$/.test(file)
    || /^lint-staged\.config\./.test(file);
}

function runGit(repoRoot, args) {
  return runGitBuffer(repoRoot, args).toString('utf8');
}

function runGitBuffer(repoRoot, args) {
  const result = spawnSync('git', args, { cwd: repoRoot, encoding: null, maxBuffer: MAX_OUTPUT_BYTES, windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const stderr = Buffer.isBuffer(result.stderr) ? result.stderr.toString('utf8').trim() : '';
    throw new Error(stderr || ('git ' + args.join(' ') + ' failed with status ' + result.status));
  }
  return Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(result.stdout || '', 'utf8');
}

function success(fields) {
  return { exitCode: 0, output: { schema_version: SCHEMA_VERSION, ...fields } };
}

function failure(reasonCode, errors) {
  return { exitCode: 1, output: { schema_version: SCHEMA_VERSION, status: 'error', reason_code: reasonCode, patch_identity_match: false, errors } };
}

function emit(output, exitCode) {
  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
  return exitCode;
}

if (require.main === module) process.exitCode = runCli(process.argv.slice(2));

module.exports = {
  SCHEMA_VERSION,
  assessPatchEquivalence,
  isAllowedNonBehaviorPath,
  listChangedPaths,
  parseArgs,
  patchId,
  resolveCommit,
  runCli,
};

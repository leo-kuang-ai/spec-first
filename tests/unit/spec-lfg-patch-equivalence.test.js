'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { assessPatchEquivalence, parseArgs } = require('../../skills/spec-lfg/scripts/patch-equivalence.cjs');

function git(repo, args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
}

function commit(repo, message) {
  git(repo, ['add', '.']);
  git(repo, ['-c', 'user.name=fixture', '-c', 'user.email=fixture@example.test', 'commit', '-m', message]);
  return git(repo, ['rev-parse', 'HEAD']);
}

function makeHistory() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-patch-equivalence-'));
  git(repo, ['init', '-q']);
  fs.writeFileSync(path.join(repo, 'src.js'), 'one\n');
  const base = commit(repo, 'base');
  fs.writeFileSync(path.join(repo, 'src.js'), 'two\n');
  const verified = commit(repo, 'verified behavior');
  git(repo, ['checkout', '-q', '-b', 'allowed']);
  fs.mkdirSync(path.join(repo, 'docs'));
  fs.writeFileSync(path.join(repo, 'docs', 'readme.md'), 'documentation\n');
  const allowed = commit(repo, 'docs drift');
  git(repo, ['checkout', '-q', '-b', 'behavior', verified]);
  fs.writeFileSync(path.join(repo, 'src.js'), 'three\n');
  const behavior = commit(repo, 'behavior drift');
  git(repo, ['checkout', '-q', '-b', 'new-base', base]);
  fs.writeFileSync(path.join(repo, 'base.txt'), 'base moved\n');
  const currentBase = commit(repo, 'base moved');
  git(repo, ['checkout', '-q', '-b', 'rebased', currentBase]);
  fs.writeFileSync(path.join(repo, 'src.js'), 'two\n');
  const rebased = commit(repo, 'same behavior on new base');
  return { repo, base, currentBase, verified, allowed, behavior, rebased };
}

describe('patch-equivalence probe', () => {
  test('rejects ambiguous base arguments instead of silently choosing one', () => {
    const parsed = parseArgs([
      '--repo', '/tmp/repo', '--base', 'base', '--verified-base', 'old',
      '--current-base', 'new', '--verified-head', 'head-a', '--current-head', 'head-b',
    ]);
    expect(parsed.errors).toContain('--base cannot be combined with --verified-base or --current-base');
  });

  test('accepts an identical tree and stable patch-id', () => {
    const history = makeHistory();
    const result = assessPatchEquivalence({
      repo: history.repo,
      base: history.base,
      verifiedHead: history.verified,
      currentHead: history.verified,
    });
    expect(result.exitCode).toBe(0);
    expect(result.output.status).toBe('equivalent');
    expect(result.output.patch_identity_match).toBe(true);
    expect(result.output.reason_code).toBe('tree-identical');
  });

  test('requires a recheck when only an allowed path changed', () => {
    const history = makeHistory();
    const result = assessPatchEquivalence({
      repo: history.repo,
      base: history.base,
      verifiedHead: history.verified,
      currentHead: history.allowed,
    });
    expect(result.output.status).toBe('needs-recheck');
    expect(result.output.patch_identity_match).toBe(false);
    expect(result.output.allowed_path_drift).toEqual(['docs/readme.md']);
    expect(result.output.behavior_path_drift).toEqual([]);
  });

  test('keeps evidence equivalent when the base moved but the patch-id stayed stable', () => {
    const history = makeHistory();
    const result = assessPatchEquivalence({
      repo: history.repo,
      verifiedBase: history.base,
      currentBase: history.currentBase,
      verifiedHead: history.verified,
      currentHead: history.rebased,
    });
    expect(result.output.status).toBe('equivalent');
    expect(result.output.reason_code).toBe('stable-patch-id');
    expect(result.output.patch_identity_match).toBe(true);
  });

  test('invalidates evidence when a behavior path changed', () => {
    const history = makeHistory();
    const result = assessPatchEquivalence({
      repo: history.repo,
      base: history.base,
      verifiedHead: history.verified,
      currentHead: history.behavior,
    });
    expect(result.output.status).toBe('invalidated');
    expect(result.output.patch_identity_match).toBe(false);
    expect(result.output.reason_code).toBe('behavior-path-drift');
    expect(result.output.behavior_path_drift).toEqual(['src.js']);
  });

  test('returns structured failure for an invalid ref', () => {
    const history = makeHistory();
    const result = assessPatchEquivalence({
      repo: history.repo,
      base: history.base,
      verifiedHead: 'missing-ref',
      currentHead: history.verified,
    });
    expect(result.exitCode).toBe(1);
    expect(result.output.status).toBe('error');
    expect(result.output.patch_identity_match).toBe(false);
    expect(result.output.reason_code).toBe('ref-unavailable');
  });

  test('classifies root documentation drift as needs-recheck', () => {
    const history = makeHistory();
    git(history.repo, ['checkout', '-q', '-b', 'root-docs', history.verified]);
    fs.writeFileSync(path.join(history.repo, 'README.md'), 'documentation\\n');
    const rootDocs = commit(history.repo, 'root docs drift');
    const result = assessPatchEquivalence({
      repo: history.repo,
      base: history.base,
      verifiedHead: history.verified,
      currentHead: rootDocs,
    });
    expect(result.output.status).toBe('needs-recheck');
    expect(result.output.allowed_path_drift).toEqual(['README.md']);
    expect(result.output.behavior_path_drift).toEqual([]);
  });

  test('handles rename and binary patch changes as behavior drift', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-patch-edge-'));
    git(repo, ['init', '-q']);
    fs.writeFileSync(path.join(repo, 'source.txt'), 'hello\\n');
    const base = commit(repo, 'base');
    git(repo, ['checkout', '-q', '-b', 'verified']);
    git(repo, ['mv', 'source.txt', 'verified.txt']);
    const verified = commit(repo, 'verified rename');
    git(repo, ['checkout', '-q', '-b', 'current', base]);
    git(repo, ['mv', 'source.txt', 'current.txt']);
    const current = commit(repo, 'current rename');
    const result = assessPatchEquivalence({
      repo,
      base,
      verifiedHead: verified,
      currentHead: current,
    });
    expect(result.output.status).toBe('invalidated');
    expect(result.output.behavior_path_drift).toEqual(['current.txt', 'verified.txt']);
  });

  test('treats an empty patch and a non-Git directory deterministically', () => {
    const history = makeHistory();
    const empty = assessPatchEquivalence({
      repo: history.repo,
      base: history.base,
      verifiedHead: history.base,
      currentHead: history.base,
    });
    expect(empty.output.status).toBe('equivalent');
    expect(empty.output.verified_patch_id).toBeNull();
    const nonGit = assessPatchEquivalence({
      repo: fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-not-git-')),
      base: 'HEAD',
      verifiedHead: 'HEAD',
      currentHead: 'HEAD',
    });
    expect(nonGit.output.reason_code).toBe('repo-unavailable');
  });
});

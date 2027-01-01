#!/usr/bin/env node
'use strict';

// Read-only git worktree cleanup audit. Classifies every linked worktree by
// merge state, uncommitted work, remote/PR state, and size, then suggests a
// bucket. It never deletes worktrees or branches; deletion stays a separate,
// human-gated step. Adapted from PStack worktree-audit.sh (MIT, Copyright (c)
// 2026 Lauren Tan); see pstack-worktree-audit-NOTICE.md beside this file for
// the upstream baseline and the local differences.

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCHEMA_VERSION = 'spec-worktree-audit.v1';
const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;
const LIMITATIONS = [
  'Advisory only: buckets suggest review order; this script never deletes worktrees or branches.',
  'Only entries from git worktree list --porcelain are classified; hand-typed paths are not.',
  'Live chat/session or process usage is not observable here; confirm nothing is active in a worktree before removal.',
  'Untracked files always land in review, never safe, so disposable scratch is confirmed by a human.',
  'PR lookup is GitHub-only via gh; unavailable PR data never promotes an unmerged worktree to safe.',
  'Without --fetch, MERGED is checked against existing refs and may be stale.',
  'Squash-merged branches are not ancestors of base; merged PR state is the signal used instead.',
];

const HELP_TEXT = `Usage: worktree-audit.cjs [options]

Read-only worktree cleanup audit. Prints JSON by default; --pretty prints a table.
Never deletes anything.

Options:
  --repo <path>   repository path (default: current directory)
  -b, --base <ref>  ref MERGED checks against (default: origin/HEAD, origin/main,
                    origin/master, main, master - first that resolves)
  --fetch         best-effort fetch of origin/<base> before the merge check
  --pretty        render a tab-separated table instead of JSON
  -h, --help      show this help
`;

function firstLine(value) {
  return String(value || '').trim().split(/\r?\n/, 1)[0].slice(0, 240);
}

function git(cwd, args, options = {}) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: MAX_OUTPUT_BYTES,
    timeout: options.timeoutMs ?? 30000,
    windowsHide: true,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...(options.env || {}) },
  });
  return {
    ok: !result.error && result.status === 0,
    status: result.status,
    stdout: result.stdout || '',
    stderr: result.stderr || (result.error ? result.error.message : ''),
  };
}

function parseRemoteRef(repoRoot, env) {
  const sym = git(repoRoot, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD'], { env });
  return sym.ok && sym.stdout.trim() ? sym.stdout.trim() : null;
}

function verifyCommit(repoRoot, ref, env) {
  const result = git(repoRoot, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { env });
  if (!result.ok) return null;
  const sha = result.stdout.trim();
  return /^[a-f0-9]{40,64}$/.test(sha) ? sha : null;
}

function resolveBase(repoRoot, explicitBase, env) {
  if (explicitBase) {
    const sha = verifyCommit(repoRoot, explicitBase, env);
    return sha ? { baseRef: explicitBase, baseSource: 'explicit', sha } : null;
  }
  const candidates = [];
  const originHead = parseRemoteRef(repoRoot, env);
  if (originHead) candidates.push({ ref: originHead, source: 'origin/head' });
  for (const [ref, source] of [
    ['origin/main', 'origin/main'],
    ['origin/master', 'origin/master'],
    ['main', 'local/main'],
    ['master', 'local/master'],
  ]) candidates.push({ ref, source });
  for (const candidate of candidates) {
    const sha = verifyCommit(repoRoot, candidate.ref, env);
    if (sha) return { baseRef: candidate.ref, baseSource: candidate.source, sha };
  }
  return null;
}

function fetchBase(repoRoot, baseRef, env) {
  if (!baseRef.startsWith('origin/')) return { fetched: false, warning: null };
  const branch = baseRef.slice('origin/'.length);
  const result = git(repoRoot, ['fetch', 'origin', `+refs/heads/${branch}:refs/remotes/origin/${branch}`, '--quiet'], {
    env,
    timeoutMs: 30000,
  });
  if (result.ok) return { fetched: true, warning: null };
  return {
    fetched: false,
    warning: `could not fetch ${baseRef}; merged may be stale${result.stderr.trim() ? ` (${firstLine(result.stderr)})` : ''}`,
  };
}

function parseWorktreePorcelain(text) {
  const blocks = [];
  let current = null;
  const push = () => {
    if (current) blocks.push(current);
    current = null;
  };
  for (const line of text.split(/\r?\n/)) {
    if (line === '') {
      push();
      continue;
    }
    if (line.startsWith('worktree ')) {
      push();
      current = {
        path: line.slice('worktree '.length),
        head: null,
        branch: null,
        detached: false,
        bare: false,
        prunable: false,
        locked: false,
      };
      continue;
    }
    if (!current) continue;
    if (line.startsWith('HEAD ')) current.head = line.slice('HEAD '.length);
    else if (line.startsWith('branch ')) current.branch = line.slice('branch '.length).replace(/^refs\/heads\//, '');
    else if (line === 'detached') current.detached = true;
    else if (line === 'bare') current.bare = true;
    else if (line === 'prunable' || line.startsWith('prunable ')) current.prunable = true;
    else if (line === 'locked' || line.startsWith('locked ')) current.locked = true;
  }
  push();
  return blocks;
}

function parseWorktreePorcelainZ(text) {
  const tokens = text.split('\0');
  if (tokens.length > 0 && tokens[tokens.length - 1] === '') tokens.pop();
  const blocks = [];
  let current = null;
  const push = () => {
    if (current) blocks.push(current);
    current = null;
  };
  for (const token of tokens) {
    if (token === '') {
      push();
      continue;
    }
    if (token.startsWith('worktree ')) {
      push();
      current = {
        path: token.slice('worktree '.length),
        head: null,
        branch: null,
        detached: false,
        bare: false,
        prunable: false,
        locked: false,
      };
      continue;
    }
    if (!current) continue;
    if (token.startsWith('HEAD ')) current.head = token.slice('HEAD '.length);
    else if (token.startsWith('branch ')) current.branch = token.slice('branch '.length).replace(/^refs\/heads\//, '');
    else if (token === 'detached') current.detached = true;
    else if (token === 'bare') current.bare = true;
    else if (token === 'prunable' || token.startsWith('prunable ')) current.prunable = true;
    else if (token === 'locked' || token.startsWith('locked ')) current.locked = true;
  }
  push();
  return blocks;
}

function loadPrIndex(repoRoot, env) {
  const result = spawnSync(
    'gh',
    ['pr', 'list', '--state', 'all', '--limit', '300', '--json', 'number,state,headRefName,url'],
    {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: 15000,
      windowsHide: true,
      maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, ...(env || {}) },
    },
  );
  if (result.error) return { status: 'unavailable', detail: result.error.message, byHead: new Map() };
  if (result.status !== 0) {
    return {
      status: 'unavailable',
      detail: firstLine(result.stderr) || `gh pr list exited ${result.status}`,
      byHead: new Map(),
    };
  }
  try {
    const parsed = JSON.parse(result.stdout);
    if (!Array.isArray(parsed)) {
      return { status: 'unavailable', detail: 'gh pr list returned non-array JSON', byHead: new Map() };
    }
    const byHead = new Map();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      if (typeof item.headRefName !== 'string' || typeof item.number !== 'number' || typeof item.state !== 'string') continue;
      const entry = {
        number: item.number,
        state: item.state.toLowerCase(),
        url: typeof item.url === 'string' ? item.url : null,
      };
      const list = byHead.get(item.headRefName) || [];
      list.push(entry);
      byHead.set(item.headRefName, list);
    }
    return { status: 'gh', detail: null, byHead };
  } catch (error) {
    return {
      status: 'unavailable',
      detail: `gh pr list JSON parse failed: ${error instanceof Error ? error.message : String(error)}`,
      byHead: new Map(),
    };
  }
}

function pickPr(byHead, branch) {
  if (!branch) return null;
  const matches = byHead.get(branch);
  if (!matches || matches.length === 0) return null;
  const rank = { open: 0, merged: 1, closed: 2 };
  return [...matches].sort((a, b) => (
    (rank[a.state] ?? 3) - (rank[b.state] ?? 3) || b.number - a.number
  ))[0];
}

function dirSizeKb(target, env) {
  const result = spawnSync('du', ['-sk', target], {
    encoding: 'utf8',
    timeout: 15000,
    windowsHide: true,
    env: { ...process.env, ...(env || {}) },
  });
  if (result.error || result.status !== 0) return null;
  const kb = Number(String(result.stdout || '').trim().split(/\s+/)[0]);
  return Number.isFinite(kb) && kb >= 0 ? kb : null;
}

function readDirtyState(worktreePath, env) {
  const result = git(worktreePath, ['status', '--porcelain', '--untracked-files=normal'], { env });
  if (!result.ok) return { dirty_state: 'unknown', tracked_changes: null, untracked_files: null };
  const lines = result.stdout.split(/\r?\n/).filter((line) => line.length > 0);
  const trackedChanges = lines.filter((line) => !line.startsWith('??')).length;
  const untrackedFiles = lines.length - trackedChanges;
  return {
    dirty_state: trackedChanges > 0 ? 'wip' : untrackedFiles > 0 ? 'scratch' : 'clean',
    tracked_changes: trackedChanges,
    untracked_files: untrackedFiles,
  };
}

function readRemoteState(worktreePath, branch, head, env) {
  if (!branch) return { state: 'detached', ahead: null, behind: null };
  const remoteRef = `refs/remotes/origin/${branch}`;
  const remoteSha = git(worktreePath, ['rev-parse', '--verify', '--quiet', remoteRef], { env });
  if (!remoteSha.ok || !remoteSha.stdout.trim()) return { state: 'no_remote', ahead: null, behind: null };
  if (remoteSha.stdout.trim() === head) return { state: 'pushed', ahead: 0, behind: 0 };
  const aheadResult = git(worktreePath, ['rev-list', '--count', `${remoteRef}..HEAD`], { env });
  const behindResult = git(worktreePath, ['rev-list', '--count', `HEAD..${remoteRef}`], { env });
  if (!aheadResult.ok || !behindResult.ok) return { state: 'unknown', ahead: null, behind: null };
  const ahead = Number(aheadResult.stdout.trim());
  const behind = Number(behindResult.stdout.trim());
  if (!Number.isFinite(ahead) || !Number.isFinite(behind)) return { state: 'unknown', ahead: null, behind: null };
  const state = ahead > 0 && behind > 0 ? 'diverged' : ahead > 0 ? 'ahead' : behind > 0 ? 'behind' : 'pushed';
  return { state, ahead, behind };
}

function classifyBucket(facts) {
  if (!facts.exists) return { bucket: 'review', reasons: ['worktree-missing'] };
  if (facts.dirty_state === 'unknown') return { bucket: 'review', reasons: ['dirty-state-unknown'] };
  if (facts.tracked_changes > 0) return { bucket: 'hold-wip', reasons: ['tracked-uncommitted-changes'] };
  if (facts.locked) return { bucket: 'hold-locked', reasons: ['worktree-locked'] };
  if (facts.pr && facts.pr.state === 'open') return { bucket: 'hold-open-pr', reasons: ['open-pr'] };
  if (facts.dirty_state === 'scratch') return { bucket: 'review', reasons: ['untracked-files'] };
  if (facts.merged === true) return { bucket: 'safe', reasons: ['merged-into-base'] };
  if (facts.pr && facts.pr.state === 'merged') return { bucket: 'safe', reasons: ['merged-pr'] };
  const reasons = [];
  if (facts.merged === null) reasons.push('merge-state-unknown');
  else if (facts.merged === false) reasons.push('not-merged-into-base');
  if (!facts.pr) {
    reasons.push(facts.pr_lookup === 'unavailable' ? 'pr-lookup-unavailable' : 'no-pr');
  } else {
    reasons.push(`pr-${facts.pr.state || 'unknown'}`);
  }
  return { bucket: 'review', reasons };
}

function failure(reasonCode, errors, exitCode) {
  return {
    exitCode,
    output: {
      schema_version: SCHEMA_VERSION,
      status: 'error',
      reason_code: reasonCode,
      errors,
    },
  };
}

function auditWorktrees(options = {}) {
  const { repo = process.cwd(), base = null, fetch = false, nowMs = Date.now(), env = {} } = options;
  let repoRoot;
  try {
    const resolved = fs.realpathSync(repo);
    const top = git(resolved, ['rev-parse', '--show-toplevel'], { env });
    if (!top.ok) {
      return failure('not-git-repo', [firstLine(top.stderr) || `not a git repository: ${repo}`], 1);
    }
    repoRoot = fs.realpathSync(top.stdout.trim());
  } catch (error) {
    return failure('repo-unavailable', [error instanceof Error ? error.message : String(error)], 1);
  }

  let fetched = false;
  let fetchWarning = null;
  if (fetch && base && base.startsWith('origin/')) {
    const pre = fetchBase(repoRoot, base, env);
    fetched = pre.fetched;
    fetchWarning = pre.warning;
  }
  let resolvedBase = resolveBase(repoRoot, base, env);
  if (!resolvedBase) {
    return failure(
      base ? 'base-ref-unavailable' : 'base-ref-unresolved',
      [base
        ? `base ref not found: ${base}`
        : 'no base ref found (origin/HEAD, origin/main, origin/master, main, master); pass --base <ref>'],
      1,
    );
  }
  if (fetch && !fetched && resolvedBase.baseRef.startsWith('origin/')) {
    const post = fetchBase(repoRoot, resolvedBase.baseRef, env);
    fetched = post.fetched;
    fetchWarning = post.warning;
  }
  if (fetch && fetched) {
    const refreshedSha = verifyCommit(repoRoot, resolvedBase.baseRef, env);
    if (refreshedSha) resolvedBase = { ...resolvedBase, sha: refreshedSha };
  }

  // `-z` preserves paths containing newlines and other special characters.
  // Older Git versions that reject `-z` fall back to the line-oriented parser.
  const listing = git(repoRoot, ['worktree', 'list', '--porcelain', '-z'], { env });
  let blocks;
  if (listing.ok && listing.stdout.includes('\0')) {
    blocks = parseWorktreePorcelainZ(listing.stdout);
  } else {
    const fallbackListing = listing.ok
      ? listing
      : git(repoRoot, ['worktree', 'list', '--porcelain'], { env });
    if (!fallbackListing.ok) {
      return failure('git-query-failed', [firstLine(fallbackListing.stderr) || 'git worktree list failed'], 1);
    }
    blocks = parseWorktreePorcelain(fallbackListing.stdout);
  }
  const mainPath = blocks[0]?.path ? path.resolve(blocks[0].path) : null;
  const prIndex = loadPrIndex(repoRoot, env);
  const mainReal = mainPath && fs.existsSync(mainPath) ? fs.realpathSync(mainPath) : mainPath;

  const worktrees = [];
  for (const block of blocks) {
    const resolvedPath = path.resolve(block.path);
    let realPath = resolvedPath;
    try {
      realPath = fs.realpathSync(resolvedPath);
    } catch {
      // missing paths stay unresolved and classify as review
    }
    if (resolvedPath === mainPath || realPath === mainReal) continue;
    const pathExists = fs.existsSync(resolvedPath);
    const head = block.head;
    let merged = null;
    if (pathExists && head) {
      const ancestor = git(repoRoot, ['merge-base', '--is-ancestor', head, resolvedBase.sha], { env });
      if (ancestor.ok) merged = true;
      else if (ancestor.status === 1) merged = false;
    }
    const dirty = pathExists
      ? readDirtyState(resolvedPath, env)
      : { dirty_state: 'unknown', tracked_changes: null, untracked_files: null };
    const remote = pathExists
      ? readRemoteState(resolvedPath, block.branch, head, env)
      : { state: 'unknown', ahead: null, behind: null };
    let headCommittedAt = null;
    let ageDays = null;
    if (pathExists) {
      const logResult = git(resolvedPath, ['log', '-1', '--format=%ct', 'HEAD'], { env });
      if (logResult.ok) {
        const seconds = Number(logResult.stdout.trim());
        if (Number.isFinite(seconds) && seconds > 0) {
          headCommittedAt = new Date(seconds * 1000).toISOString();
          ageDays = Math.max(0, Math.floor((nowMs - seconds * 1000) / 86400000));
        }
      }
    }
    const pr = pickPr(prIndex.byHead, block.branch);
    const facts = {
      exists: pathExists,
      locked: block.locked,
      dirty_state: dirty.dirty_state,
      tracked_changes: dirty.tracked_changes,
      untracked_files: dirty.untracked_files,
      merged,
      pr,
      pr_lookup: prIndex.status,
    };
    const classified = classifyBucket(facts);
    worktrees.push({
      path: resolvedPath,
      branch: block.branch,
      head,
      head_committed_at: headCommittedAt,
      age_days: ageDays,
      size_kb: pathExists ? dirSizeKb(resolvedPath, env) : null,
      merged,
      dirty_state: dirty.dirty_state,
      tracked_changes: dirty.tracked_changes,
      untracked_files: dirty.untracked_files,
      remote,
      pr,
      locked: block.locked,
      prunable: block.prunable,
      detached: block.detached,
      bucket: classified.bucket,
      reasons: classified.reasons,
    });
  }
  worktrees.sort((a, b) => (
    (b.size_kb ?? -1) - (a.size_kb ?? -1) || a.path.localeCompare(b.path)
  ));

  return {
    exitCode: 0,
    output: {
      schema_version: SCHEMA_VERSION,
      status: 'ok',
      repo_root: repoRoot,
      main_worktree_root: mainPath,
      base_ref: resolvedBase.baseRef,
      base_resolved_sha: resolvedBase.sha,
      base_source: resolvedBase.baseSource,
      fetched,
      fetch_warning: fetchWarning,
      pr_lookup: prIndex.status,
      pr_lookup_error: prIndex.detail,
      advisory_only: true,
      limitations: LIMITATIONS,
      worktrees,
    },
  };
}

function humanSize(kb) {
  if (kb === null || kb === undefined) return '?';
  if (kb >= 1024 * 1024) return `${(kb / 1024 / 1024).toFixed(1)}G`;
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)}M`;
  return `${kb}K`;
}

function renderPretty(output) {
  const lines = [
    `# base: ${output.base_ref} (${output.base_resolved_sha}); advisory only, nothing deleted`,
    ['BUCKET', 'SIZE', 'AGE', 'MERGED', 'DIRTY', 'REMOTE', 'PR', 'BRANCH', 'WORKTREE'].join('\t'),
  ];
  for (const row of output.worktrees) {
    const dirty = row.dirty_state === 'wip'
      ? `wip:${row.tracked_changes}`
      : row.dirty_state === 'scratch' ? `scratch:${row.untracked_files}` : row.dirty_state;
    const remote = row.remote.state === 'ahead' || row.remote.state === 'diverged'
      ? `${row.remote.state}+${row.remote.ahead ?? '?'}`
      : row.remote.state === 'behind'
        ? `behind-${row.remote.behind ?? '?'}`
        : row.remote.state;
    lines.push([
      row.bucket,
      humanSize(row.size_kb),
      row.age_days === null ? '?' : `${row.age_days}d`,
      row.merged === null ? '?' : row.merged ? 'YES' : 'no',
      dirty,
      remote,
      row.pr ? `#${row.pr.number}/${row.pr.state}` : '-',
      row.branch || '(detached)',
      row.path,
    ].join('\t'));
  }
  return `${lines.join('\n')}\n`;
}

function parseArgs(argv) {
  const parsed = { repo: '', base: '', fetch: false, pretty: false, help: false, errors: [] };
  const valueOptions = { '--repo': 'repo', '--base': 'base', '-b': 'base' };
  for (let index = 0; index < argv.length; index += 1) {
    let token = argv[index];
    if (token === '-h' || token === '--help') {
      parsed.help = true;
      continue;
    }
    if (token === '--fetch') {
      parsed.fetch = true;
      continue;
    }
    if (token === '--pretty') {
      parsed.pretty = true;
      continue;
    }
    let value;
    const split = token.startsWith('--') ? token.indexOf('=') : -1;
    if (split > 0) {
      value = token.slice(split + 1);
      token = token.slice(0, split);
    }
    if (Object.prototype.hasOwnProperty.call(valueOptions, token)) {
      if (value === undefined) {
        if (index + 1 >= argv.length) {
          parsed.errors.push(`${token} is missing a value`);
          continue;
        }
        index += 1;
        value = argv[index];
      }
      if (!value || value.startsWith('-')) {
        parsed.errors.push(`${token} is missing a value`);
        continue;
      }
      parsed[valueOptions[token]] = value;
      continue;
    }
    parsed.errors.push(`unknown argument: ${token}`);
  }
  return parsed;
}

function runCli(argv) {
  const parsed = parseArgs(argv);
  if (parsed.help) {
    process.stdout.write(HELP_TEXT);
    return 0;
  }
  if (parsed.errors.length > 0) {
    process.stdout.write(`${JSON.stringify(failure('invalid-arguments', parsed.errors, 2).output, null, 2)}\n`);
    return 2;
  }
  const result = auditWorktrees({
    repo: parsed.repo || process.cwd(),
    base: parsed.base || null,
    fetch: parsed.fetch,
  });
  if (parsed.pretty && result.exitCode === 0) process.stdout.write(renderPretty(result.output));
  else process.stdout.write(`${JSON.stringify(result.output, null, 2)}\n`);
  return result.exitCode;
}

if (require.main === module) process.exitCode = runCli(process.argv.slice(2));

module.exports = {
  SCHEMA_VERSION,
  auditWorktrees,
  classifyBucket,
  loadPrIndex,
  parseArgs,
  parseWorktreePorcelain,
  parseWorktreePorcelainZ,
  renderPretty,
  runCli,
};

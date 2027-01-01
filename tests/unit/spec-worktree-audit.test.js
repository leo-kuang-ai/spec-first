'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '..', '..');
const managerPath = path.join(repoRoot, 'skills/spec-worktree/scripts/worktree-manager.sh');
const auditPath = path.join(repoRoot, 'skills/spec-worktree/scripts/worktree-audit.cjs');
const { SCHEMA_VERSION, auditWorktrees, classifyBucket, parseArgs, parseWorktreePorcelain, renderPretty } = require(auditPath);

const describePosix = process.platform === 'win32' ? describe.skip : describe;

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: options.cwd,
    env: { ...process.env, ...(options.env || {}) },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function git(cwd, ...args) {
  return run('git', args, { cwd }).trim();
}

function initRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-worktree-audit-'));
  git(dir, 'init', '-b', 'main');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'Spec Test');
  fs.writeFileSync(path.join(dir, 'README.md'), '# Test\n');
  git(dir, 'add', 'README.md');
  git(dir, 'commit', '-m', 'init');
  return dir;
}

function addWorktree(dir, name, branch, from = 'main') {
  const wt = path.join(dir, '.worktrees', name);
  fs.mkdirSync(path.dirname(wt), { recursive: true });
  git(dir, 'worktree', 'add', '-q', '-b', branch, wt, from);
  return wt;
}

function addDetachedWorktree(dir, name, ref = 'main') {
  const wt = path.join(dir, '.worktrees', name);
  fs.mkdirSync(path.dirname(wt), { recursive: true });
  git(dir, 'worktree', 'add', '-q', '--detach', wt, ref);
  return wt;
}

function makeFakeGh(body) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-worktree-fake-gh-'));
  const gh = path.join(dir, 'gh');
  fs.writeFileSync(gh, `#!/bin/sh\n${body}\n`);
  fs.chmodSync(gh, 0o755);
  return dir;
}

function envWithPathPrefix(prefix) {
  return { PATH: `${prefix}${path.delimiter}${process.env.PATH || ''}` };
}

const ghUnavailableDir = () => makeFakeGh('echo "gh: not available in test" >&2\nexit 1');

function findRow(output, branch) {
  return output.worktrees.find((row) => row.branch === branch);
}

describe('spec-worktree-audit bucket classification (pure)', () => {
  const base = {
    exists: true,
    locked: false,
    dirty_state: 'clean',
    tracked_changes: 0,
    untracked_files: 0,
    merged: false,
    pr: null,
    pr_lookup: 'unavailable',
  };

  test('missing worktree is review, never safe', () => {
    expect(classifyBucket({ ...base, exists: false, merged: true })).toEqual({
      bucket: 'review',
      reasons: ['worktree-missing'],
    });
  });

  test('unknown dirty state is review', () => {
    expect(classifyBucket({ ...base, dirty_state: 'unknown', tracked_changes: null, untracked_files: null, merged: true })).toEqual({
      bucket: 'review',
      reasons: ['dirty-state-unknown'],
    });
  });

  test('tracked changes win over open PR and lock', () => {
    expect(
      classifyBucket({
        ...base,
        dirty_state: 'wip',
        tracked_changes: 2,
        locked: true,
        pr: { number: 9, state: 'open' },
      }),
    ).toEqual({ bucket: 'hold-wip', reasons: ['tracked-uncommitted-changes'] });
  });

  test('locked clean worktree is hold-locked even when merged', () => {
    expect(classifyBucket({ ...base, locked: true, merged: true })).toEqual({
      bucket: 'hold-locked',
      reasons: ['worktree-locked'],
    });
  });

  test('open PR is hold-open-pr even when branch is also merged locally', () => {
    expect(classifyBucket({ ...base, merged: true, pr: { number: 4, state: 'open' } })).toEqual({
      bucket: 'hold-open-pr',
      reasons: ['open-pr'],
    });
  });

  test('untracked scratch files are review even when merged', () => {
    expect(
      classifyBucket({ ...base, dirty_state: 'scratch', untracked_files: 1, merged: true }),
    ).toEqual({ bucket: 'review', reasons: ['untracked-files'] });
  });

  test('clean worktree merged into base is safe', () => {
    expect(classifyBucket({ ...base, merged: true })).toEqual({
      bucket: 'safe',
      reasons: ['merged-into-base'],
    });
  });

  test('clean worktree of a merged PR is safe even without local ancestry (squash merge)', () => {
    expect(classifyBucket({ ...base, merged: false, pr: { number: 8, state: 'merged' } })).toEqual({
      bucket: 'safe',
      reasons: ['merged-pr'],
    });
  });

  test.each([
    [{ merged: false, pr: null, pr_lookup: 'unavailable' }, ['not-merged-into-base', 'pr-lookup-unavailable']],
    [{ merged: false, pr: null, pr_lookup: 'gh' }, ['not-merged-into-base', 'no-pr']],
    [{ merged: false, pr: { number: 3, state: 'closed' }, pr_lookup: 'gh' }, ['not-merged-into-base', 'pr-closed']],
    [{ merged: null, pr: null, pr_lookup: 'gh' }, ['merge-state-unknown', 'no-pr']],
    [{ merged: false, pr: { number: 5, state: 'draft' }, pr_lookup: 'gh' }, ['not-merged-into-base', 'pr-draft']],
  ])('unmerged clean worktree stays review (%j)', (overrides, reasons) => {
    expect(classifyBucket({ ...base, ...overrides })).toEqual({ bucket: 'review', reasons });
  });
});

describe('spec-worktree-audit porcelain parsing', () => {
  test('parses worktree blocks with branch, detached, locked, and prunable flags', () => {
    const blocks = parseWorktreePorcelain(
      [
        'worktree /repo',
        'HEAD aaaa',
        'branch refs/heads/main',
        '',
        'worktree /repo/.worktrees/x',
        'HEAD bbbb',
        'branch refs/heads/feature/x',
        'locked pinned by user',
        '',
        'worktree /repo/.worktrees/y',
        'HEAD cccc',
        'detached',
        'prunable gitdir file points to non-existent location',
        '',
      ].join('\n'),
    );
    expect(blocks).toEqual([
      { path: '/repo', head: 'aaaa', branch: 'main', detached: false, bare: false, prunable: false, locked: false },
      { path: '/repo/.worktrees/x', head: 'bbbb', branch: 'feature/x', detached: false, bare: false, prunable: false, locked: true },
      { path: '/repo/.worktrees/y', head: 'cccc', branch: null, detached: true, bare: false, prunable: true, locked: false },
    ]);
  });
});

describe('spec-worktree-audit argument parsing', () => {
  test('parses repo, base/-b, fetch, and pretty', () => {
    expect(parseArgs(['--repo', '/tmp/x', '--base', 'origin/main', '--fetch', '--pretty'])).toEqual({
      repo: '/tmp/x',
      base: 'origin/main',
      fetch: true,
      pretty: true,
      help: false,
      errors: [],
    });
    expect(parseArgs(['--repo=/tmp/x', '-b', 'main']).repo).toBe('/tmp/x');
  });

  test('records errors for unknown flags and missing values', () => {
    expect(parseArgs(['--nope']).errors).toEqual(['unknown argument: --nope']);
    expect(parseArgs(['--base']).errors).toEqual(['--base is missing a value']);
    expect(parseArgs(['--base', '--pretty']).errors).toEqual(['--base is missing a value']);
  });
});

describePosix('spec-worktree-audit against real git worktrees', () => {
  let repo;
  let ghFailDir;

  beforeAll(() => {
    ghFailDir = ghUnavailableDir();
    repo = initRepo();
    const merged = addWorktree(repo, 'merged', 'merged-branch');
    expect(merged).toBeTruthy();

    const wip = addWorktree(repo, 'wip', 'wip-branch');
    fs.writeFileSync(path.join(wip, 'README.md'), '# changed\n');

    const scratch = addWorktree(repo, 'scratch', 'scratch-branch');
    fs.writeFileSync(path.join(scratch, 'notes.txt'), 'temporary\n');

    const ahead = addWorktree(repo, 'ahead', 'ahead-branch');
    fs.writeFileSync(path.join(ahead, 'feature.txt'), 'work\n');
    git(ahead, 'add', 'feature.txt');
    git(ahead, 'commit', '-m', 'feature commit');

    const locked = addWorktree(repo, 'locked', 'locked-branch');
    git(repo, 'worktree', 'lock', locked);

    addDetachedWorktree(repo, 'detached');
  });

  afterAll(() => {
    if (repo) {
      for (const wt of [repo]) fs.rmSync(wt, { recursive: true, force: true });
    }
    if (ghFailDir) fs.rmSync(ghFailDir, { recursive: true, force: true });
  });

  test('classifies every linked worktree and excludes the main checkout', () => {
    const env = envWithPathPrefix(ghFailDir);
    const beforeList = git(repo, 'worktree', 'list', '--porcelain');
    const beforeBranches = git(repo, 'branch', '--format=%(refname:short)');
    const result = auditWorktrees({ repo, env });
    expect(result.exitCode).toBe(0);
    const output = result.output;
    expect(output.schema_version).toBe(SCHEMA_VERSION);
    expect(output.status).toBe('ok');
    expect(output.advisory_only).toBe(true);
    expect(output.base_ref).toBe('main');
    expect(output.base_source).toBe('local/main');
    expect(output.base_resolved_sha).toMatch(/^[a-f0-9]{40}$/);
    expect(output.pr_lookup).toBe('unavailable');
    expect(typeof output.pr_lookup_error).toBe('string');
    expect(output.limitations.length).toBeGreaterThan(0);
    expect(output.worktrees).toHaveLength(6);
    expect(output.worktrees.some((row) => path.resolve(row.path) === fs.realpathSync(repo))).toBe(false);

    expect(findRow(output, 'merged-branch')).toMatchObject({
      bucket: 'safe',
      reasons: ['merged-into-base'],
      merged: true,
      dirty_state: 'clean',
      tracked_changes: 0,
      untracked_files: 0,
      remote: { state: 'no_remote', ahead: null, behind: null },
      pr: null,
      locked: false,
    });
    expect(findRow(output, 'wip-branch')).toMatchObject({
      bucket: 'hold-wip',
      reasons: ['tracked-uncommitted-changes'],
      dirty_state: 'wip',
      tracked_changes: 1,
      untracked_files: 0,
    });
    expect(findRow(output, 'scratch-branch')).toMatchObject({
      bucket: 'review',
      reasons: ['untracked-files'],
      dirty_state: 'scratch',
      tracked_changes: 0,
      untracked_files: 1,
    });
    expect(findRow(output, 'ahead-branch')).toMatchObject({
      bucket: 'review',
      merged: false,
      dirty_state: 'clean',
      reasons: ['not-merged-into-base', 'pr-lookup-unavailable'],
    });
    expect(findRow(output, 'locked-branch')).toMatchObject({
      bucket: 'hold-locked',
      reasons: ['worktree-locked'],
      locked: true,
    });
    const detached = output.worktrees.find((row) => row.branch === null);
    expect(detached).toMatchObject({
      bucket: 'safe',
      merged: true,
      detached: true,
      remote: { state: 'detached', ahead: null, behind: null },
    });

    for (const row of output.worktrees) {
      expect(row.size_kb === null || row.size_kb >= 0).toBe(true);
      expect(row.age_days === null || row.age_days >= 0).toBe(true);
      expect(row.head_committed_at === null || !Number.isNaN(Date.parse(row.head_committed_at))).toBe(true);
      expect(row.head).toMatch(/^[a-f0-9]{40}$/);
    }
    const sizes = output.worktrees.map((row) => row.size_kb ?? -1);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));

    // Read-only proof: audit left worktrees, branches, and working files untouched.
    expect(git(repo, 'worktree', 'list', '--porcelain')).toBe(beforeList);
    expect(git(repo, 'branch', '--format=%(refname:short)')).toBe(beforeBranches);
    expect(fs.readFileSync(path.join(repo, '.worktrees/wip/README.md'), 'utf8')).toBe('# changed\n');
    expect(fs.existsSync(path.join(repo, '.worktrees/scratch/notes.txt'))).toBe(true);
  });

  test('auto-detects origin/HEAD, resolves ahead/behind/diverged/pushed, and honors explicit --base', () => {
    const local = initRepo();
    try {
      const m0 = git(local, 'rev-parse', 'HEAD');
      git(local, 'update-ref', 'refs/remotes/origin/main', m0);
      git(local, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');

      const pushed = addWorktree(local, 'pushed', 'pushed-branch');
      git(pushed, 'commit', '--allow-empty', '-m', 'pushed commit');
      git(local, 'update-ref', 'refs/remotes/origin/pushed-branch', git(pushed, 'rev-parse', 'HEAD'));

      const ahead = addWorktree(local, 'ahead', 'ahead-branch');
      git(ahead, 'commit', '--allow-empty', '-m', 'ahead commit');
      git(local, 'update-ref', 'refs/remotes/origin/ahead-branch', m0);

      addWorktree(local, 'behind', 'behind-branch');
      const future = git(local, 'commit-tree', 'HEAD^{tree}', '-p', m0, '-m', 'remote only');
      git(local, 'update-ref', 'refs/remotes/origin/behind-branch', future);

      const diverged = addWorktree(local, 'diverged', 'diverged-branch');
      git(diverged, 'commit', '--allow-empty', '-m', 'local side');
      const remoteSide = git(local, 'commit-tree', 'HEAD^{tree}', '-p', m0, '-m', 'remote side');
      git(local, 'update-ref', 'refs/remotes/origin/diverged-branch', remoteSide);

      const env = envWithPathPrefix(ghUnavailableDir());
      const auto = auditWorktrees({ repo: local, env });
      expect(auto.exitCode).toBe(0);
      expect(auto.output.base_ref).toBe('origin/main');
      expect(auto.output.base_source).toBe('origin/head');
      expect(auto.output.base_resolved_sha).toBe(m0);
      expect(findRow(auto.output, 'pushed-branch').remote).toEqual({ state: 'pushed', ahead: 0, behind: 0 });
      expect(findRow(auto.output, 'ahead-branch').remote).toEqual({ state: 'ahead', ahead: 1, behind: 0 });
      expect(findRow(auto.output, 'behind-branch').remote).toEqual({ state: 'behind', ahead: 0, behind: 1 });
      expect(findRow(auto.output, 'diverged-branch').remote).toEqual({ state: 'diverged', ahead: 1, behind: 1 });

      const explicit = auditWorktrees({ repo: local, base: 'main', env });
      expect(explicit.exitCode).toBe(0);
      expect(explicit.output.base_ref).toBe('main');
      expect(explicit.output.base_source).toBe('explicit');

      const missing = auditWorktrees({ repo: local, base: 'does-not-exist', env });
      expect(missing.exitCode).toBe(1);
      expect(missing.output).toMatchObject({
        schema_version: SCHEMA_VERSION,
        status: 'error',
        reason_code: 'base-ref-unavailable',
      });
      expect(missing.output.errors.join('\n')).toContain('does-not-exist');
    } finally {
      fs.rmSync(local, { recursive: true, force: true });
    }
  });

  test('uses gh pr list once, prefers an open PR, and classifies open/merged/closed PRs', () => {
    const local = initRepo();
    const ghLog = path.join(local, '.gh-calls.log');
    const ghDir = makeFakeGh(
      [
        `printf '%s\\n' "$*" >> "${ghLog}"`,
        'cat <<\'JSON\'',
        JSON.stringify([
          { number: 11, state: 'OPEN', headRefName: 'pr-open', url: 'https://example.test/pr/11' },
          { number: 12, state: 'MERGED', headRefName: 'pr-merged', url: 'https://example.test/pr/12' },
          { number: 13, state: 'CLOSED', headRefName: 'pr-closed', url: 'https://example.test/pr/13' },
          { number: 2, state: 'MERGED', headRefName: 'pr-open', url: 'https://example.test/pr/2' },
        ]),
        'JSON',
      ].join('\n'),
    );
    try {
      const openDir = addWorktree(local, 'pr-open', 'pr-open');
      git(openDir, 'commit', '--allow-empty', '-m', 'open work');
      const mergedDir = addWorktree(local, 'pr-merged', 'pr-merged');
      git(mergedDir, 'commit', '--allow-empty', '-m', 'squash-merged work');
      const closedDir = addWorktree(local, 'pr-closed', 'pr-closed');
      git(closedDir, 'commit', '--allow-empty', '-m', 'closed work');
      const wipDir = addWorktree(local, 'pr-wip', 'pr-wip');
      git(wipDir, 'commit', '--allow-empty', '-m', 'open wip');

      const env = envWithPathPrefix(ghDir);
      const result = auditWorktrees({ repo: local, env });
      expect(result.exitCode).toBe(0);
      const output = result.output;
      expect(output.pr_lookup).toBe('gh');
      expect(output.pr_lookup_error).toBeNull();
      expect(findRow(output, 'pr-open')).toMatchObject({
        bucket: 'hold-open-pr',
        reasons: ['open-pr'],
        pr: { number: 11, state: 'open', url: 'https://example.test/pr/11' },
      });
      expect(findRow(output, 'pr-merged')).toMatchObject({
        bucket: 'safe',
        reasons: ['merged-pr'],
        merged: false,
        pr: { number: 12, state: 'merged' },
      });
      expect(findRow(output, 'pr-closed')).toMatchObject({
        bucket: 'review',
        reasons: ['not-merged-into-base', 'pr-closed'],
        pr: { number: 13, state: 'closed' },
      });
      const lines = fs.readFileSync(ghLog, 'utf8').trim().split('\n');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain('pr list --state all --limit 300');
    } finally {
      fs.rmSync(local, { recursive: true, force: true });
      fs.rmSync(ghDir, { recursive: true, force: true });
    }
  });

  test('gh failures and malformed JSON degrade to unavailable and never promote unmerged work', () => {
    const local = initRepo();
    const malformedDir = makeFakeGh('echo "not json"');
    const failDir = ghUnavailableDir();
    try {
      const ahead = addWorktree(local, 'ahead', 'ahead-branch');
      git(ahead, 'commit', '--allow-empty', '-m', 'unmerged work');
      addWorktree(local, 'merged', 'merged-branch');

      const failed = auditWorktrees({ repo: local, env: envWithPathPrefix(failDir) });
      expect(failed.exitCode).toBe(0);
      expect(failed.output.pr_lookup).toBe('unavailable');
      expect(failed.output.pr_lookup_error).toContain('gh: not available in test');
      expect(findRow(failed.output, 'ahead-branch')).toMatchObject({
        bucket: 'review',
        reasons: ['not-merged-into-base', 'pr-lookup-unavailable'],
      });
      expect(findRow(failed.output, 'merged-branch')).toMatchObject({
        bucket: 'safe',
        reasons: ['merged-into-base'],
      });

      const malformed = auditWorktrees({ repo: local, env: envWithPathPrefix(malformedDir) });
      expect(malformed.output.pr_lookup).toBe('unavailable');
      expect(malformed.output.pr_lookup_error).toContain('JSON parse failed');
      expect(findRow(malformed.output, 'ahead-branch').bucket).toBe('review');
    } finally {
      fs.rmSync(local, { recursive: true, force: true });
      fs.rmSync(malformedDir, { recursive: true, force: true });
      fs.rmSync(failDir, { recursive: true, force: true });
    }
  });

  test('--fetch refreshes origin/<base> before the merge check and reports fetch failures', () => {
    const origin = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-worktree-origin-'));
    const seed = initRepo();
    const pusherDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-worktree-pusher-'));
    const broken = initRepo();
    try {
      git(origin, 'init', '--bare', '-b', 'main');
      git(seed, 'remote', 'add', 'origin', origin);
      git(seed, 'push', '-q', 'origin', 'main');
      git(seed, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');

      git(pusherDir, 'clone', '-q', origin, '.');
      git(pusherDir, 'config', 'user.email', 'test@example.com');
      git(pusherDir, 'config', 'user.name', 'Spec Test');
      git(pusherDir, 'commit', '--allow-empty', '-m', 'remote advance');
      git(pusherDir, 'push', '-q', 'origin', 'main');
      const advancedSha = git(pusherDir, 'rev-parse', 'HEAD');

      // Seed still sees origin/main at the old commit; fetch the new tip into a local branch
      // without updating origin/main, then point a worktree at it.
      git(seed, 'fetch', '-q', pusherDir, 'refs/heads/main:refs/heads/local-advance');
      expect(git(seed, 'rev-parse', 'origin/main')).not.toBe(advancedSha);
      addWorktree(seed, 'behind', 'behind-branch', 'local-advance');

      const env = envWithPathPrefix(ghUnavailableDir());
      const stale = auditWorktrees({ repo: seed, env });
      expect(stale.exitCode).toBe(0);
      expect(stale.output.fetched).toBe(false);
      expect(stale.output.base_resolved_sha).not.toBe(advancedSha);
      expect(findRow(stale.output, 'behind-branch')).toMatchObject({ merged: false, bucket: 'review' });

      const fresh = auditWorktrees({ repo: seed, fetch: true, env });
      expect(fresh.exitCode).toBe(0);
      expect(fresh.output.fetched).toBe(true);
      expect(fresh.output.fetch_warning).toBeNull();
      expect(fresh.output.base_resolved_sha).toBe(advancedSha);
      expect(findRow(fresh.output, 'behind-branch')).toMatchObject({
        merged: true,
        bucket: 'safe',
        reasons: ['merged-into-base'],
      });

      git(broken, 'update-ref', 'refs/remotes/origin/main', git(broken, 'rev-parse', 'HEAD'));
      git(broken, 'remote', 'add', 'origin', path.join(os.tmpdir(), 'definitely-missing-origin-for-audit-test'));
      addWorktree(broken, 'merged', 'merged-branch');
      const degraded = auditWorktrees({ repo: broken, base: 'origin/main', fetch: true, env });
      expect(degraded.exitCode).toBe(0);
      expect(degraded.output.fetched).toBe(false);
      expect(typeof degraded.output.fetch_warning).toBe('string');
      expect(degraded.output.fetch_warning).toContain('could not fetch origin/main');
      expect(findRow(degraded.output, 'merged-branch').bucket).toBe('safe');
    } finally {
      for (const dir of [origin, seed, pusherDir, broken]) {
        if (dir) fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  test('rejects non-repository paths with a structured error', () => {
    const notRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-worktree-not-repo-'));
    try {
      const result = auditWorktrees({ repo: notRepo });
      expect(result.exitCode).toBe(1);
      expect(result.output).toMatchObject({
        schema_version: SCHEMA_VERSION,
        status: 'error',
        reason_code: 'not-git-repo',
      });
      const missing = auditWorktrees({ repo: path.join(notRepo, 'missing') });
      expect(missing.exitCode).toBe(1);
      expect(missing.output.reason_code).toBe('repo-unavailable');
    } finally {
      fs.rmSync(notRepo, { recursive: true, force: true });
    }
  });

  test('renders a pretty table with base header and advisory notice', () => {
    const rendered = renderPretty({
      base_ref: 'main',
      base_resolved_sha: 'a'.repeat(40),
      worktrees: [
        {
          bucket: 'hold-wip',
          size_kb: 2048,
          age_days: 3,
          merged: false,
          dirty_state: 'wip',
          tracked_changes: 2,
          untracked_files: 0,
          remote: { state: 'ahead', ahead: 1, behind: 0 },
          pr: { number: 7, state: 'open' },
          branch: 'feature/x',
          path: '/repo/.worktrees/x',
        },
      ],
    });
    expect(rendered).toContain('# base: main (');
    expect(rendered).toContain('advisory only, nothing deleted');
    expect(rendered).toContain('BUCKET\tSIZE\tAGE\tMERGED\tDIRTY\tREMOTE\tPR\tBRANCH\tWORKTREE');
    expect(rendered).toContain('hold-wip\t2.0M\t3d\tno\twip:2\tahead+1\t#7/open\tfeature/x\t/repo/.worktrees/x');
  });
});

describePosix('worktree-manager.sh audit entrypoint', () => {
  let repo;
  let ghFailDir;

  beforeAll(() => {
    ghFailDir = ghUnavailableDir();
    repo = initRepo();
    addWorktree(repo, 'merged', 'merged-branch');
    const ahead = addWorktree(repo, 'ahead', 'ahead-branch');
    git(ahead, 'commit', '--allow-empty', '-m', 'work');
  });

  afterAll(() => {
    if (repo) fs.rmSync(repo, { recursive: true, force: true });
    if (ghFailDir) fs.rmSync(ghFailDir, { recursive: true, force: true });
  });

  function runManager(args) {
    return spawnSync('bash', [managerPath, ...args], {
      encoding: 'utf8',
      env: { ...process.env, ...envWithPathPrefix(ghFailDir) },
    });
  }

  test('audit subcommand emits JSON by default and a table with --pretty', () => {
    const json = runManager(['audit', '--repo', repo, '--base', 'main']);
    expect(json.status).toBe(0);
    const parsed = JSON.parse(json.stdout);
    expect(parsed.schema_version).toBe('spec-worktree-audit.v1');
    expect(parsed.status).toBe('ok');
    expect(findRow(parsed, 'merged-branch').bucket).toBe('safe');
    expect(findRow(parsed, 'ahead-branch').bucket).toBe('review');

    const table = runManager(['audit', '--repo', repo, '--base', 'main', '--pretty']);
    expect(table.status).toBe(0);
    expect(table.stdout).toContain('BUCKET\tSIZE');
    expect(table.stdout).toContain('merged-branch');
    expect(table.stdout).toContain('advisory only, nothing deleted');
  });

  test('audit subcommand surfaces usage and repository errors with matching exit codes', () => {
    const badFlag = runManager(['audit', '--nope']);
    expect(badFlag.status).toBe(2);
    expect(JSON.parse(badFlag.stdout)).toMatchObject({
      status: 'error',
      reason_code: 'invalid-arguments',
      errors: ['unknown argument: --nope'],
    });

    const missingValue = runManager(['audit', '--base']);
    expect(missingValue.status).toBe(2);
    expect(JSON.parse(missingValue.stdout).errors).toEqual(['--base is missing a value']);

    const notRepoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-worktree-not-repo-'));
    try {
      const notRepo = runManager(['audit', '--repo', notRepoDir]);
      expect(notRepo.status).toBe(1);
      expect(JSON.parse(notRepo.stdout)).toMatchObject({
        status: 'error',
        reason_code: 'not-git-repo',
      });
    } finally {
      fs.rmSync(notRepoDir, { recursive: true, force: true });
    }
  });

  test('--help exits 0 and documents the read-only contract', () => {
    const help = spawnSync('node', [auditPath, '--help'], { encoding: 'utf8' });
    expect(help.status).toBe(0);
    expect(help.stdout).toContain('--pretty');
    expect(help.stdout).toContain('Never deletes anything.');
  });
});

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const { assessPatchEquivalence } = require('../../skills/spec-lfg/scripts/patch-equivalence.cjs');
const {
  appendDecision,
  readDecisionLedger,
} = require('../../src/cli/helpers/spec-work-decision-log');
const { readSpecWorkRunState } = require('../../src/cli/helpers/spec-work-run-artifact');
const watcher = require('../../skills/spec-lfg/scripts/pr-queue-watch.cjs');
const audit = require('../../skills/spec-worktree/scripts/worktree-audit.cjs');

const prWatchScript = path.resolve(__dirname, '../../skills/spec-lfg/scripts/pr-queue-watch.cjs');
const describePosix = process.platform === 'win32' ? describe.skip : describe;

function git(repo, args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
}

function commitAll(repo, message) {
  git(repo, ['add', '-A']);
  git(repo, [
    '-c', 'user.name=fixture',
    '-c', 'user.email=fixture@example.test',
    'commit', '-q', '-m', message,
  ]);
  return git(repo, ['rev-parse', 'HEAD']);
}

function writeFiles(repo, files) {
  for (const [relativePath, content] of Object.entries(files)) {
    const absolute = path.join(repo, relativePath);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, content);
  }
}

function validRunArtifact(workspaceSlug, runId) {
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

function makeRunRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adversarial-run-'));
  execFileSync('git', ['init', '-q', root]);
  const workspaceSlug = 'fixture';
  const runId = 'run-1';
  const runDir = path.join(root, '.spec-first', 'workflows', 'spec-work', workspaceSlug, runId);
  fs.mkdirSync(runDir, { recursive: true });
  return { root, workspaceSlug, runId, runDir };
}

function decisionInput(repo, name = 'decision-input.json') {
  const file = path.join(repo.root, name);
  fs.writeFileSync(file, JSON.stringify({
    run_id: repo.runId,
    phase: 'verify',
    decision: 'recorded an adversarial ledger check',
    why: 'ledger chain integrity must survive edge-case writers',
    evidence: ['tests/unit/pstack-adversarial.test.js'],
    result: 'accepted',
  }));
  return file;
}

describe('adversarial: patch-equivalence path handling', () => {
  test('invalidates a non-ASCII behavior path change instead of reporting empty allowed drift', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-unicode-'));
    try {
      git(repo, ['init', '-q']);
      writeFiles(repo, { 'src/中文.js': 'one\n' });
      const base = commitAll(repo, 'base');
      git(repo, ['checkout', '-q', '-b', 'verified']);
      writeFiles(repo, { 'src/中文.js': 'verified\n' });
      const verified = commitAll(repo, 'verified');
      git(repo, ['checkout', '-q', '-b', 'current', base]);
      writeFiles(repo, { 'src/中文.js': 'current\n' });
      const current = commitAll(repo, 'current');

      const result = assessPatchEquivalence({ repo, base, verifiedHead: verified, currentHead: current });
      expect(result.exitCode).toBe(0);
      expect(result.output.status).toBe('invalidated');
      expect(result.output.reason_code).toBe('behavior-path-drift');
      expect(result.output.changed_paths).toEqual(['src/中文.js']);
      expect(result.output.behavior_path_drift).toEqual(['src/中文.js']);
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });

  test('preserves leading and trailing spaces in behavior path names', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-spaces-'));
    try {
      git(repo, ['init', '-q']);
      writeFiles(repo, { ' lead.txt ': 'one\n' });
      const base = commitAll(repo, 'base');
      git(repo, ['checkout', '-q', '-b', 'verified']);
      writeFiles(repo, { ' lead.txt ': 'verified\n' });
      const verified = commitAll(repo, 'verified');
      git(repo, ['checkout', '-q', '-b', 'current', base]);
      writeFiles(repo, { ' lead.txt ': 'current\n' });
      const current = commitAll(repo, 'current');

      const result = assessPatchEquivalence({ repo, base, verifiedHead: verified, currentHead: current });
      expect(result.output.status).toBe('invalidated');
      expect(result.output.behavior_path_drift).toEqual([' lead.txt ']);
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });

  test('invalidates a non-ASCII rename drift', () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-rename-'));
    try {
      git(repo, ['init', '-q']);
      writeFiles(repo, { '旧名.txt': 'hello\n' });
      const base = commitAll(repo, 'base');
      git(repo, ['checkout', '-q', '-b', 'verified']);
      git(repo, ['mv', '旧名.txt', '验证名.txt']);
      const verified = commitAll(repo, 'verified rename');
      git(repo, ['checkout', '-q', '-b', 'current', base]);
      git(repo, ['mv', '旧名.txt', '当前名.txt']);
      const current = commitAll(repo, 'current rename');

      const result = assessPatchEquivalence({ repo, base, verifiedHead: verified, currentHead: current });
      expect(result.output.status).toBe('invalidated');
      expect([...result.output.behavior_path_drift].sort()).toEqual(['当前名.txt', '验证名.txt'].sort());
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });

  test('handles a behavior path containing a newline on POSIX filesystems', () => {
    if (process.platform === 'win32') return;
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-newline-'));
    try {
      git(repo, ['init', '-q']);
      writeFiles(repo, { 'dir/line\nbreak.txt': 'one\n' });
      const base = commitAll(repo, 'base');
      git(repo, ['checkout', '-q', '-b', 'verified']);
      writeFiles(repo, { 'dir/line\nbreak.txt': 'verified\n' });
      const verified = commitAll(repo, 'verified');
      git(repo, ['checkout', '-q', '-b', 'current', base]);
      writeFiles(repo, { 'dir/line\nbreak.txt': 'current\n' });
      const current = commitAll(repo, 'current');

      const result = assessPatchEquivalence({ repo, base, verifiedHead: verified, currentHead: current });
      expect(result.output.status).toBe('invalidated');
      expect(result.output.behavior_path_drift).toEqual(['dir/line\nbreak.txt']);
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
    }
  });
});

describe('adversarial: decision ledger integrity', () => {
  test('appending to a valid ledger without a final newline keeps the hash chain readable', () => {
    const repo = makeRunRepo();
    try {
      fs.writeFileSync(
        path.join(repo.runDir, 'run.json'),
        `${JSON.stringify(validRunArtifact(repo.workspaceSlug, repo.runId), null, 2)}\n`,
      );
      const inputPath = decisionInput(repo);
      const first = appendDecision({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
        inputPath,
        expectedSequence: 0,
        expectedSha256: '',
      });
      expect(first.exitCode).toBe(0);

      const ledgerPath = path.join(repo.runDir, 'decisions.jsonl');
      const original = fs.readFileSync(ledgerPath, 'utf8');
      expect(original.endsWith('\n')).toBe(true);
      fs.writeFileSync(ledgerPath, original.replace(/\n$/, ''));
      expect(fs.readFileSync(ledgerPath, 'utf8').endsWith('\n')).toBe(false);

      const readBefore = readDecisionLedger({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
      });
      expect(readBefore.exitCode).toBe(0);
      expect(readBefore.output.sequence).toBe(1);

      const second = appendDecision({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
        inputPath,
        expectedSequence: 1,
        expectedSha256: readBefore.output.last_record_sha256,
      });
      expect(second.exitCode).toBe(0);
      expect(second.output.sequence).toBe(2);

      const readAfter = readDecisionLedger({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
      });
      expect(readAfter.exitCode).toBe(0);
      expect(readAfter.output.records.map((record) => record.sequence)).toEqual([1, 2]);
      expect(readAfter.output.records[1].previous_record_sha256).toBe(first.output.record_sha256);
      const lines = fs.readFileSync(ledgerPath, 'utf8').split('\n').filter(Boolean);
      expect(lines).toHaveLength(2);
    } finally {
      fs.rmSync(repo.root, { recursive: true, force: true });
    }
  });

  test('rejects a symlinked ledger and leaves the outside target untouched', () => {
    if (process.platform === 'win32') return;
    const repo = makeRunRepo();
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-ledger-outside-'));
    try {
      fs.writeFileSync(
        path.join(repo.runDir, 'run.json'),
        `${JSON.stringify(validRunArtifact(repo.workspaceSlug, repo.runId), null, 2)}\n`,
      );
      const outsideLedger = path.join(outside, 'ledger.jsonl');
      fs.writeFileSync(outsideLedger, '');
      fs.symlinkSync(outsideLedger, path.join(repo.runDir, 'decisions.jsonl'));

      const read = readDecisionLedger({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
      });
      expect(read.exitCode).toBe(1);
      expect(read.output.reason_code).toBe('ledger-invalid');
      expect(read.output.errors.join(' ')).toContain('not a regular file');

      const write = appendDecision({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
        inputPath: decisionInput(repo),
        expectedSequence: 0,
        expectedSha256: '',
      });
      expect(write.exitCode).toBe(1);
      expect(write.output.reason_code).toBe('ledger-invalid');
      expect(fs.readFileSync(outsideLedger, 'utf8')).toBe('');
      expect(fs.existsSync(path.join(repo.runDir, 'decisions.jsonl.lock'))).toBe(false);
    } finally {
      fs.rmSync(repo.root, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });
});

describe('adversarial: pr-queue-watch isolation', () => {
  const context = { owner: 'owner', repo: 'repo', number: 1 };

  test('orderStack terminates on base cycles and never duplicates a PR', () => {
    const cycle = [
      { number: 1, headRefName: 'a', baseRefName: 'b', isCrossRepository: false },
      { number: 2, headRefName: 'b', baseRefName: 'a', isCrossRepository: false },
    ];
    expect(watcher.orderStack(context, cycle).map((pr) => pr.number)).toEqual([2, 1]);
    const selfCycle = [{ number: 3, headRefName: 'x', baseRefName: 'x', isCrossRepository: false }];
    expect(watcher.orderStack({ ...context, number: 3 }, selfCycle).map((pr) => pr.number)).toEqual([3]);
  });

  test('review thread pagination rejects a repeated cursor instead of looping forever', async () => {
    const reader = {
      async reviewThreadPage() {
        return { threads: [], endCursor: 'same-cursor' };
      },
    };
    await expect(watcher.resolveReviewThreads(reader, context)).rejects.toMatchObject({
      name: 'WatcherQueryError',
      failure: { kind: 'pagination-cycle', retryable: true },
    });
  });

  test('check rollup pagination rejects a repeated cursor instead of looping forever', async () => {
    const reader = {
      async checksFastPath() {
        return { kind: 'unusable', exitCode: 1, stderr: '' };
      },
      async checkRollupPage() {
        return { checks: [], endCursor: 'same-cursor' };
      },
    };
    await expect(watcher.resolveChecks(reader, context)).rejects.toMatchObject({
      name: 'WatcherQueryError',
      failure: { kind: 'pagination-cycle', retryable: true },
    });
  });

  test('pagination stops at the configured page cap even with unique cursors', async () => {
    let calls = 0;
    const reader = {
      async reviewThreadPage() {
        calls += 1;
        return { threads: [], endCursor: `cursor-${calls}` };
      },
    };
    await expect(watcher.resolveReviewThreads(reader, context)).rejects.toMatchObject({
      name: 'WatcherQueryError',
      failure: { kind: 'pagination-limit', retryable: true },
    });
    expect(calls).toBe(watcher.MAX_PAGINATION_PAGES);
  });

  test('GitHub reader bounds commands by default and accepts a tighter timeout', () => {
    const reader = new watcher.GhGitHubReader();
    expect(watcher.DEFAULT_COMMAND_TIMEOUT_MS).toBe(30000);
    expect(reader.commandTimeoutMs).toBe(watcher.DEFAULT_COMMAND_TIMEOUT_MS);
    expect(reader.setCommandTimeoutMs(250)).toBe(250);
    expect(reader.setCommandTimeoutMs(-1)).toBe(250);
  });

  test('command output is bounded to avoid unbounded memory growth', async () => {
    const result = await watcher.run(
      [process.execPath, '-e', "process.stdout.write('x'.repeat(65536))"],
      { maxOutputBytes: 1024, timeoutMs: 5000 },
    );
    expect(result.outputExceeded).toBe(true);
    expect(result.code).toBe(-1);
  });

  test('--timeout bounds a hung gh command and reports a retryable command-timeout', () => {
    if (process.platform === 'win32') return;
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-hang-'));
    try {
      fs.writeFileSync(path.join(directory, 'gh'), '#!/bin/sh\nexec sleep 20\n', { mode: 0o755 });
      const started = Date.now();
      const child = spawnSync(process.execPath, [
        prWatchScript,
        '--owner', 'owner',
        '--repo', 'repo',
        '--pr', '1',
        '--timeout', '0.3',
        '--interval', '1',
        '--max-query-errors', '1',
      ], {
        encoding: 'utf8',
        timeout: 5000,
        env: {
          ...process.env,
          PATH: `${directory}${path.delimiter}${process.env.PATH || ''}`,
        },
      });
      expect(child.error).toBeUndefined();
      expect(child.status).toBe(7);
      expect(Date.now() - started).toBeLessThan(4000);
      const verdict = JSON.parse(child.stdout.trim().split('\n').pop());
      expect(verdict).toMatchObject({
        kind: 'BLOCKER',
        exitCode: 7,
        blocker: {
          kind: 'status-query',
          failure: { kind: 'command-timeout', retryable: true },
        },
      });
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  test('pretty failing-check output sanitizes ANSI, carriage returns, and injected lines', () => {
    const rendered = watcher.renderPretty({
      schemaVersion: 1,
      sequence: 1,
      observedAt: '2026-07-26T00:00:00.000Z',
      mode: 'single',
      kind: 'BLOCKER',
      terminal: true,
      exitCode: 4,
      blocker: {
        kind: 'failing-checks',
        pr: context,
        ci: {
          kind: 'ci-failing',
          github: { mergeStateStatus: 'CLEAN', headRollupState: 'FAILURE' },
          failed: [{
            name: 'evil\x1b[2J\x1b[31mcheck\x1b[0m\nFORGED',
            reportedState: 'FAILURE\r\x1b[0m',
            description: 'desc\x1b]0;title\x07\r\nFORGED2',
            link: 'https://example.test/\x1b[31mlink',
          }],
          pending: [],
        },
      },
    });
    expect(rendered).toContain('BLOCKER: failing-checks');
    expect(rendered).not.toContain('\x1b');
    expect(rendered).not.toContain('\r');
    expect(rendered).not.toContain('\x07');
    expect(rendered.split('\n')).not.toContain('FORGED');
    expect(rendered.split('\n')).not.toContain('FORGED2');
  });

  test('pretty status-query, retry, and thread-id output sanitizes control characters', () => {
    const failure = {
      kind: 'command-exit',
      retryable: true,
      code: 1,
      detail: 'boom\x1b[31m\r\nFORGED',
    };
    const statusQuery = watcher.renderPretty({
      schemaVersion: 1,
      sequence: 1,
      observedAt: '2026-07-26T00:00:00.000Z',
      mode: 'single',
      kind: 'BLOCKER',
      terminal: true,
      exitCode: 7,
      blocker: { kind: 'status-query', failures: 1, failure },
    });
    const retry = watcher.renderPretty({
      schemaVersion: 1,
      sequence: 1,
      observedAt: '2026-07-26T00:00:00.000Z',
      mode: 'single',
      kind: 'RETRY',
      terminal: false,
      failure,
      retryInSeconds: 2,
    });
    const thread = watcher.renderPretty({
      schemaVersion: 1,
      sequence: 1,
      observedAt: '2026-07-26T00:00:00.000Z',
      mode: 'single',
      kind: 'BLOCKER',
      terminal: true,
      exitCode: 3,
      blocker: {
        kind: 'review-threads',
        pr: context,
        threads: [{
          id: 'thread_\x1b[31m1\x1b[0m\r\nFORGED',
          isBugbot: false,
          bugbotReviewPasses: 0,
          firstComment: {
            authorLogin: 'user',
            body: 'ok',
            createdAt: '2026-07-26T00:00:00.000Z',
            path: 'src/a.ts',
            line: 1,
          },
        }],
      },
    });
    for (const rendered of [statusQuery, retry, thread]) {
      expect(rendered).not.toContain('\x1b');
      expect(rendered).not.toContain('\r');
      expect(rendered.split('\n')).not.toContain('FORGED');
    }
    expect(statusQuery).toContain('boom');
    expect(thread).toContain('thread_1');
  });
});

describe('adversarial: run state path containment', () => {
  test('readSpecWorkRunState rejects a run.json symlink that escapes the target repo', () => {
    if (process.platform === 'win32') return;
    const repo = makeRunRepo();
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-run-outside-'));
    try {
      const outsideArtifact = path.join(outside, 'run.json');
      fs.writeFileSync(outsideArtifact, `${JSON.stringify(validRunArtifact(repo.workspaceSlug, repo.runId), null, 2)}\n`);
      fs.symlinkSync(outsideArtifact, path.join(repo.runDir, 'run.json'));

      const read = readSpecWorkRunState({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
      });
      expect(read.exitCode).toBe(1);
      expect(read.output.status).toBe('rejected');
      expect(read.output.reason_code).toBe('artifact-path-escape');
      expect(read.output.errors.join(' ')).toContain('symlink');
      expect(fs.readFileSync(outsideArtifact, 'utf8')).toContain('"run_id"');
    } finally {
      fs.rmSync(repo.root, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  test('rejects a dangling state directory symlink instead of silently treating state as absent', () => {
    if (process.platform === 'win32') return;
    const repo = makeRunRepo();
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-state-outside-'));
    try {
      fs.writeFileSync(
        path.join(repo.runDir, 'run.json'),
        `${JSON.stringify(validRunArtifact(repo.workspaceSlug, repo.runId), null, 2)}\n`,
      );
      fs.symlinkSync(path.join(outside, 'missing-state'), path.join(repo.runDir, 'state'));

      const read = readSpecWorkRunState({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
      });
      expect(read.exitCode).toBe(1);
      expect(read.output.status).toBe('rejected');
      expect(['artifact-path-escape', 'run-state-unreadable']).toContain(read.output.reason_code);
    } finally {
      fs.rmSync(repo.root, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  test('rejects a non-directory state path', () => {
    const repo = makeRunRepo();
    try {
      fs.writeFileSync(
        path.join(repo.runDir, 'run.json'),
        `${JSON.stringify(validRunArtifact(repo.workspaceSlug, repo.runId), null, 2)}\n`,
      );
      fs.writeFileSync(path.join(repo.runDir, 'state'), 'not a directory\n');
      const read = readSpecWorkRunState({
        targetRepo: repo.root,
        workspaceSlug: repo.workspaceSlug,
        runId: repo.runId,
      });
      expect(read.exitCode).toBe(1);
      expect(read.output.reason_code).toBe('run-state-unreadable');
    } finally {
      fs.rmSync(repo.root, { recursive: true, force: true });
    }
  });
});

describe('adversarial: worktree-audit path parsing', () => {
  test('parses NUL-delimited porcelain blocks without losing newline paths', () => {
    const text = [
      'worktree /repo/a\nb',
      'HEAD aaaa',
      'branch refs/heads/feature/x',
      '',
      'worktree /repo',
      'HEAD bbbb',
      'detached',
      '',
      '',
    ].join('\0');
    expect(audit.parseWorktreePorcelainZ(text)).toEqual([
      {
        path: '/repo/a\nb',
        head: 'aaaa',
        branch: 'feature/x',
        detached: false,
        bare: false,
        prunable: false,
        locked: false,
      },
      {
        path: '/repo',
        head: 'bbbb',
        branch: null,
        detached: true,
        bare: false,
        prunable: false,
        locked: false,
      },
    ]);
  });

  test('keeps a newline-containing worktree path intact and classifies a merged clean worktree as safe', () => {
    if (process.platform === 'win32') return;
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-worktree-'));
    const ghFailDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-adv-worktree-gh-'));
    try {
      git(repo, ['init', '-b', 'main']);
      git(repo, ['config', 'user.email', 'fixture@example.test']);
      git(repo, ['config', 'user.name', 'fixture']);
      fs.writeFileSync(path.join(repo, 'README.md'), '# fixture\n');
      git(repo, ['add', 'README.md']);
      git(repo, ['commit', '-q', '-m', 'init']);
      const worktreePath = path.join(repo, '.worktrees', 'line\nbreak');
      fs.mkdirSync(path.dirname(worktreePath), { recursive: true });
      git(repo, ['worktree', 'add', '-q', '-b', 'line-branch', worktreePath, 'main']);
      fs.writeFileSync(path.join(ghFailDir, 'gh'), '#!/bin/sh\necho "gh unavailable" >&2\nexit 1\n', { mode: 0o755 });

      const result = audit.auditWorktrees({
        repo,
        base: 'main',
        env: { PATH: `${ghFailDir}${path.delimiter}${process.env.PATH || ''}` },
      });
      expect(result.exitCode).toBe(0);
      const row = result.output.worktrees.find((worktree) => worktree.branch === 'line-branch');
      expect(row).toBeDefined();
      expect(row.path).toBe(fs.realpathSync(worktreePath));
      expect(row.bucket).toBe('safe');
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
      fs.rmSync(ghFailDir, { recursive: true, force: true });
    }
  });
});

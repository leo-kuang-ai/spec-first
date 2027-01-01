'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const scriptPath = path.resolve(__dirname, '../../skills/spec-lfg/scripts/pr-queue-watch.cjs');
const watcher = require(scriptPath);
const {
  ChecksUnavailable,
  GhGitHubReader,
  WatcherQueryError,
  applyQueueSnapshot,
  assessGitHubMerge,
  buildReviewThreads,
  classifyPr,
  createQueueState,
  evaluateQueue,
  main,
  mapRollupNode,
  orderStack,
  parseArgs,
  parseFastCheck,
  parsePrNumber,
  parsePullRequest,
  parseReviewThreadPage,
  planQueue,
  queryBackoffSeconds,
  readSnapshot,
  renderJson,
  renderPretty,
  resolveChecks,
  resolveContext,
  resolveReviewThreads,
  runQueued,
  runSimple,
  selectTierMajorStackDecision,
} = watcher;

function passingCheck(name = 'ci') {
  return { kind: 'passed', name, reportedState: 'SUCCESS', description: '', link: '', workflow: '' };
}

function pendingCheck(name = 'ci') {
  return { kind: 'pending', name, reportedState: 'PENDING', description: '', link: '', workflow: '' };
}

function failedCheck(name = 'ci') {
  return { kind: 'failed', name, reportedState: 'FAILURE', description: '', link: '', workflow: '' };
}

function fakeReader(options = {}) {
  const calls = [];
  const context = options.current ?? {
    owner: 'owner',
    repo: 'repo',
    number: parsePrNumber(1),
  };
  const defaults = {
    context,
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    reviewDecision: 'APPROVED',
    headRefOid: 'head',
    baseRefOid: 'base',
    headRefName: 'feature',
    baseRefName: 'main',
    headRepository: 'owner/repo',
    isCrossRepository: false,
    state: 'OPEN',
    mergedAt: null,
    isDraft: false,
  };
  let page = 0;
  let threadPage = 0;
  return {
    calls,
    async originRepo() {
      calls.push('originRepo');
      return options.origin === undefined
        ? { owner: 'owner', repo: 'repo' }
        : options.origin;
    },
    async currentPr(pr) {
      calls.push('currentPr');
      return { ...context, number: pr ?? context.number };
    },
    async pullRequest(requested) {
      calls.push('pullRequest');
      return { ...defaults, ...options.facts, context: requested };
    },
    async openPullRequests() {
      calls.push('openPullRequests');
      return options.openPullRequests ?? [];
    },
    async checksFastPath() {
      calls.push('checksFastPath');
      return options.fastPath ?? { kind: 'checks', checks: [passingCheck()] };
    },
    async checkRollupPage(_requested, after) {
      calls.push(`checkRollupPage:${after ?? 'null'}`);
      return options.rollupPages?.[page++] ?? { checks: [], endCursor: null };
    },
    async reviewThreadPage(_requested, after) {
      calls.push(`reviewThreadPage:${after ?? 'null'}`);
      return options.threadPages?.[threadPage++] ?? {
        threads: (options.threads ?? []).map((thread) => ({
          id: thread.id,
          firstComment: thread.firstComment,
          resolved: false,
        })),
        endCursor: null,
      };
    },
    async commitRollups() {
      calls.push('commitRollups');
      return options.commitRollups ?? [{ oid: 'head', state: 'SUCCESS' }];
    },
  };
}

const context = (number) => ({
  owner: 'owner',
  repo: 'repo',
  number: parsePrNumber(number),
});
const options = {
  interval: 10,
  sweepInterval: 300,
  timeout: 0,
  maxQueryErrors: 5,
  allowDraft: false,
};

describe('readiness truth table', () => {
  test('covers every specified row and every UNKNOWN rollup value', () => {
    const cases = [
      ['BLOCKED', 'FAILURE', 'refused'],
      ['BLOCKED', 'ERROR', 'refused'],
      ['BLOCKED', 'PENDING', 'allowed'],
      ['UNSTABLE', 'FAILURE', 'allowed'],
      ['UNKNOWN', 'ERROR', 'allowed'],
      ['UNKNOWN', 'EXPECTED', 'allowed'],
      ['UNKNOWN', 'FAILURE', 'allowed'],
      ['UNKNOWN', 'PENDING', 'allowed'],
      ['UNKNOWN', 'SUCCESS', 'allowed'],
      ['UNKNOWN', null, 'allowed'],
      ['CLEAN', 'SUCCESS', 'allowed'],
    ];
    for (const [mergeStateStatus, headRollupState, expected] of cases) {
      expect(assessGitHubMerge({ mergeStateStatus, headRollupState }).kind).toBe(expected);
    }
  });

  test('turns a clean visible list plus GitHub refusal into an explicit CI blocker', async () => {
    const reader = fakeReader({
      facts: { mergeStateStatus: 'BLOCKED' },
      fastPath: { kind: 'checks', checks: [passingCheck()] },
      commitRollups: [{ oid: 'head', state: 'FAILURE' }],
    });
    const snapshot = await readSnapshot({
      reader,
      context: context(1),
      pendingHistory: 'include',
      allowDraft: false,
    });
    expect(snapshot.kind).toBe('open');
    expect(snapshot.ci.kind).toBe('ci-github-rejected');
    expect(classifyPr(snapshot)).toMatchObject({
      kind: 'blocker',
      blocker: { kind: 'failing-checks' },
    });
  });
});

describe('snapshot query planning', () => {
  test('does not query commit rollups while queued checks are pending', async () => {
    const reader = fakeReader({
      fastPath: { kind: 'checks', checks: [pendingCheck()] },
    });
    const snapshot = await readSnapshot({
      reader,
      context: context(2),
      pendingHistory: 'omit',
      allowDraft: false,
    });
    expect(snapshot.kind).toBe('open');
    expect(snapshot.ci.kind).toBe('ci-pending');
    expect(reader.calls).toEqual([
      'pullRequest',
      'reviewThreadPage:null',
      'checksFastPath',
    ]);
  });

  test('queries rollups for settled and failed lists', async () => {
    const settled = fakeReader();
    await readSnapshot({
      reader: settled,
      context: context(3),
      pendingHistory: 'omit',
      allowDraft: false,
    });
    expect(settled.calls).toContain('commitRollups');

    const failed = fakeReader({
      fastPath: { kind: 'checks', checks: [failedCheck()] },
    });
    await readSnapshot({
      reader: failed,
      context: context(4),
      pendingHistory: 'omit',
      allowDraft: false,
    });
    expect(failed.calls).toContain('commitRollups');
  });

  test('short-circuits merged rows before threads and checks', async () => {
    const reader = fakeReader({
      facts: { state: 'MERGED', mergedAt: '2026-07-26T00:00:00Z' },
    });
    const snapshot = await readSnapshot({
      reader,
      context: context(5),
      pendingHistory: 'include',
      allowDraft: false,
    });
    expect(snapshot.kind).toBe('merged');
    expect(reader.calls).toEqual(['pullRequest']);
  });
});

test('scans stacks tier-major so an upstack conflict outranks frontier CI', async () => {
  const frontier = await readSnapshot({
    reader: fakeReader({
      fastPath: { kind: 'checks', checks: [failedCheck()] },
      commitRollups: [{ oid: 'head', state: 'FAILURE' }],
    }),
    context: context(10),
    pendingHistory: 'omit',
    allowDraft: false,
  });
  const upstack = await readSnapshot({
    reader: fakeReader({ facts: { mergeable: 'CONFLICTING' } }),
    context: context(11),
    pendingHistory: 'omit',
    allowDraft: false,
  });
  const decision = selectTierMajorStackDecision([frontier, upstack]);
  expect(decision).toMatchObject({
    kind: 'blocker',
    blocker: { kind: 'merge-conflicts', pr: { number: 11 } },
  });
});

test('attributes a stack wait to the PR whose checks are pending, not the bottom', async () => {
  const readyBottom = await readSnapshot({
    reader: fakeReader(),
    context: context(20),
    pendingHistory: 'omit',
    allowDraft: false,
  });
  const pendingUpstack = await readSnapshot({
    reader: fakeReader({
      fastPath: { kind: 'checks', checks: [pendingCheck('upstack-build')] },
    }),
    context: context(21),
    pendingHistory: 'omit',
    allowDraft: false,
  });
  const decision = selectTierMajorStackDecision([readyBottom, pendingUpstack]);
  expect(decision).toMatchObject({
    kind: 'waiting',
    frontier: { number: 21 },
    pending: [{ name: 'upstack-build' }],
  });
});

test('waits on a draft while checks are pending, then reports the draft gate', async () => {
  const pending = await readSnapshot({
    reader: fakeReader({
      facts: { isDraft: true },
      fastPath: { kind: 'checks', checks: [pendingCheck()] },
    }),
    context: context(12),
    pendingHistory: 'omit',
    allowDraft: false,
  });
  expect(classifyPr(pending).kind).toBe('waiting');

  const settled = await readSnapshot({
    reader: fakeReader({ facts: { isDraft: true } }),
    context: context(12),
    pendingHistory: 'omit',
    allowDraft: false,
  });
  expect(classifyPr(settled)).toMatchObject({
    kind: 'blocker',
    blocker: { kind: 'merge-gate', reason: 'draft-pr' },
  });
});

describe('queued-stack cadence', () => {
  async function openSnapshot(pr) {
    return readSnapshot({
      reader: fakeReader(),
      context: pr,
      pendingHistory: 'omit',
      allowDraft: false,
    });
  }

  test('drops a sweep head only after its snapshot succeeds', async () => {
    const queue = [context(20), context(21), context(22)];
    let state = createQueueState(queue, 0);
    const first = await openSnapshot(queue[0]);
    state = applyQueueSnapshot(state, first, 0, options).state;
    expect(state.work).toMatchObject({
      kind: 'whole-stack-sweep',
      remaining: [{ number: 21 }, { number: 22 }],
    });
    const second = await openSnapshot(queue[1]);
    state = applyQueueSnapshot(state, second, 60, options).state;
    expect(state.work).toMatchObject({
      kind: 'whole-stack-sweep',
      remaining: [{ number: 22 }],
    });
  });

  test('resumes the sweep at the PR whose read failed', async () => {
    const middle = context(21);
    const base = fakeReader();
    let failNext = true;
    const timeline = [];
    const reader = {
      ...base,
      async pullRequest(pr) {
        if (pr.number === middle.number && failNext) {
          failNext = false;
          timeline.push(`fail:${pr.number}`);
          throw new WatcherQueryError({
            kind: 'command-exit',
            retryable: true,
            detail: 'rate limited',
            code: 1,
          });
        }
        timeline.push(`read:${pr.number}`);
        return base.pullRequest(pr);
      },
    };
    let now = 0;
    let sleeps = 0;
    const running = runQueued({
      dependencies: {
        reader,
        clock: {
          now: () => now,
          observedAt: () => '2026-07-26T00:00:00.000Z',
          async sleep(seconds) {
            timeline.push('sleep');
            now += seconds;
            sleeps += 1;
            if (sleeps === 2) throw new Error('stop after resume proof');
          },
        },
        emit(verdict) {
          timeline.push(`emit:${verdict.kind}`);
        },
      },
      contexts: [context(20), middle, context(22)],
      options,
    });
    await expect(running).rejects.toThrow('stop after resume proof');
    expect(timeline).toEqual([
      'emit:QUEUE',
      'read:20',
      'fail:21',
      'emit:RETRY',
      'sleep',
      'read:21',
      'read:22',
      'emit:STATUS',
      'emit:WAITING',
      'sleep',
    ]);
  });

  test('emits a completed sweep only after its final successful snapshot', async () => {
    const queue = [context(30), context(31)];
    let state = createQueueState(queue, 0);
    const first = applyQueueSnapshot(state, await openSnapshot(queue[0]), 0, options);
    expect(first.completedSweepRows).toBeNull();
    state = first.state;
    const second = applyQueueSnapshot(state, await openSnapshot(queue[1]), 5, options);
    expect(second.completedSweepRows?.map((row) => Number(row.context.number))).toEqual([30, 31]);
    expect(second.state.nextSweepAt).toBe(305);
  });

  test('ADVANCE continues directly to the new frontier without sleeping', async () => {
    const one = context(40);
    const two = context(41);
    const base = fakeReader();
    const reads = new Map();
    const timeline = [];
    const reader = {
      ...base,
      async pullRequest(pr) {
        timeline.push(`read:${pr.number}`);
        const facts = await base.pullRequest(pr);
        const count = (reads.get(pr.number) ?? 0) + 1;
        reads.set(pr.number, count);
        return pr.number === one.number && count > 1
          ? { ...facts, state: 'MERGED', mergedAt: '2026-07-26T00:00:00Z' }
          : facts;
      },
    };
    let now = 0;
    let sleeps = 0;
    const emitted = [];
    const running = runQueued({
      dependencies: {
        reader,
        clock: {
          now: () => now,
          observedAt: () => '2026-07-26T00:00:00.000Z',
          async sleep(seconds) {
            timeline.push('sleep');
            now += seconds;
            sleeps += 1;
            if (sleeps === 2) throw new Error('stop after advance proof');
          },
        },
        emit(verdict) {
          emitted.push(verdict);
          timeline.push(`emit:${verdict.kind}`);
        },
      },
      contexts: [one, two],
      options,
    });
    await expect(running).rejects.toThrow('stop after advance proof');
    expect(emitted.some((event) => event.kind === 'ADVANCE')).toBe(true);
    const firstSleep = timeline.indexOf('sleep');
    expect(timeline.slice(firstSleep, firstSleep + 5)).toEqual([
      'sleep',
      'read:40',
      'emit:ADVANCE',
      'read:41',
      'emit:WAITING',
    ]);
  });

  test('deduplicates identical waits and schedules the next due sweep', async () => {
    const queue = [context(50)];
    let state = createQueueState(queue, 0);
    state = applyQueueSnapshot(state, await openSnapshot(queue[0]), 0, options).state;
    const first = evaluateQueue(state, 0, options);
    expect(first.kind).toBe('waiting');
    expect(first.emit).toBe(true);
    const second = evaluateQueue(first.state, 10, options);
    expect(second.kind).toBe('waiting');
    expect(second.emit).toBe(false);
    expect(planQueue(second.state, 300).work?.kind).toBe('whole-stack-sweep');
  });
});

test('uses the specified retry floor and cap', () => {
  expect(queryBackoffSeconds(1, 1)).toBe(60);
  expect(queryBackoffSeconds(1, 2)).toBe(120);
  expect(queryBackoffSeconds(60, 4)).toBe(300);
});

describe('polling deadline sleeps', () => {
  for (const mode of ['single', 'queued-stack', 'query-retry']) {
    test(`caps ${mode} sleeps at the configured deadline`, async () => {
      let now = 0;
      const sleeps = [];
      const pending = fakeReader({ fastPath: { kind: 'checks', checks: [pendingCheck()] } });
      const reader = mode === 'query-retry'
        ? {
          ...pending,
          async pullRequest() {
            throw new WatcherQueryError({
              kind: 'command-exit',
              retryable: true,
              code: 1,
              detail: 'temporary failure',
            });
          },
        }
        : pending;
      const dependencies = {
        reader,
        clock: {
          now: () => now,
          observedAt: () => '2026-07-26T00:00:00.000Z',
          async sleep(seconds) {
            sleeps.push(seconds);
            now += seconds;
          },
        },
        emit() {},
      };
      const polling = { ...options, interval: 60, timeout: 5 };
      const result = mode === 'queued-stack'
        ? await runQueued({ dependencies, contexts: [context(1)], options: polling })
        : await runSimple({
          dependencies,
          contexts: [context(1)],
          mode: 'single',
          statusOnly: false,
          options: polling,
        });
      expect(result.kind).toBe('TIMEOUT');
      expect(sleeps).toEqual([5]);
      expect(now).toBe(5);
    });
  }

  test('preserves the polling interval when the deadline is disabled', async () => {
    let now = 0;
    let reads = 0;
    const sleeps = [];
    const pending = fakeReader({ fastPath: { kind: 'checks', checks: [pendingCheck()] } });
    const passed = fakeReader({ fastPath: { kind: 'checks', checks: [passingCheck()] } });
    const result = await runSimple({
      dependencies: {
        reader: {
          ...pending,
          async checksFastPath(pr) {
            reads += 1;
            return reads === 1 ? pending.checksFastPath(pr) : passed.checksFastPath(pr);
          },
        },
        clock: {
          now: () => now,
          observedAt: () => '2026-07-26T00:00:00.000Z',
          async sleep(seconds) {
            sleeps.push(seconds);
            now += seconds;
          },
        },
        emit() {},
      },
      contexts: [context(1)],
      mode: 'single',
      statusOnly: false,
      options: { ...options, interval: 60, timeout: 0 },
    });
    expect(result.kind).toBe('READY');
    expect(sleeps).toEqual([60]);
  });
});

describe('checks fallback chain', () => {
  const ctx = { owner: 'owner', repo: 'repo', number: 42 };

  test('uses a non-empty fast-path result without a rollup query', async () => {
    const reader = fakeReader({
      fastPath: { kind: 'checks', checks: [passingCheck('fast')] },
    });
    const read = await resolveChecks(reader, ctx);
    expect(read.source).toBe('gh-pr-checks');
    expect(read.checks.map((check) => check.name)).toEqual(['fast']);
    expect(reader.calls).toEqual(['checksFastPath']);
  });

  test('paginates GraphQL when the fast path is unusable', async () => {
    const reader = fakeReader({
      fastPath: { kind: 'unusable', exitCode: 8, stderr: '' },
      rollupPages: [
        { checks: [passingCheck('first')], endCursor: 'next' },
        { checks: [failedCheck('second')], endCursor: null },
      ],
    });
    const read = await resolveChecks(reader, ctx);
    expect(read.source).toBe('graphql-rollup');
    expect(read.checks.map((check) => check.name)).toEqual(['first', 'second']);
    expect(reader.calls).toEqual([
      'checksFastPath',
      'checkRollupPage:null',
      'checkRollupPage:next',
    ]);
  });

  test('falls back when valid fast-path JSON represented an empty list', async () => {
    const reader = fakeReader({
      fastPath: { kind: 'checks', checks: [] },
      rollupPages: [{ checks: [pendingCheck('fallback')], endCursor: null }],
    });
    expect((await resolveChecks(reader, ctx)).checks[0].name).toBe('fallback');
    expect(reader.calls).toEqual(['checksFastPath', 'checkRollupPage:null']);
  });

  test('fails closed when both paths are empty', async () => {
    const reader = fakeReader({
      fastPath: {
        kind: 'unusable',
        exitCode: 8,
        stderr: 'credential cannot read checks',
      },
    });
    await expect(resolveChecks(reader, ctx)).rejects.toBeInstanceOf(ChecksUnavailable);
    expect(reader.calls).toEqual(['checksFastPath', 'checkRollupPage:null']);
  });
});

describe('rollup node mapping', () => {
  test('maps terminal and non-terminal CheckRun states fail closed', () => {
    const cases = [
      ['IN_PROGRESS', null, 'pending', 'PENDING'],
      ['COMPLETED', 'SUCCESS', 'passed', 'SUCCESS'],
      ['COMPLETED', 'NEUTRAL', 'skipped', 'NEUTRAL'],
      ['COMPLETED', 'SKIPPED', 'skipped', 'SKIPPED'],
      ['COMPLETED', 'ACTION_REQUIRED', 'failed', 'ACTION_REQUIRED'],
      ['COMPLETED', 'TIMED_OUT', 'failed', 'FAILURE'],
      ['COMPLETED', 'FUTURE_VALUE', 'failed', 'FAILURE'],
    ];
    for (const [status, conclusion, kind, reportedState] of cases) {
      expect(mapRollupNode({
        __typename: 'CheckRun',
        name: 'ci',
        status,
        conclusion,
      })).toMatchObject({ kind, reportedState });
    }
  });

  test('classifies an in-progress Code Review Gate from the rollup as the gate', () => {
    expect(mapRollupNode({
      __typename: 'CheckRun',
      name: 'Code Review Gate',
      status: 'IN_PROGRESS',
      conclusion: null,
    })).toMatchObject({ kind: 'code-review-gate' });
    expect(mapRollupNode({
      __typename: 'StatusContext',
      context: 'Code Review Gate',
      state: 'PENDING',
    })).toMatchObject({ kind: 'code-review-gate' });
  });

  test('classifies a Code Review Gate waiting on an owner approval as the gate', () => {
    expect(mapRollupNode({
      __typename: 'CheckRun',
      name: 'Code Review Gate',
      status: 'COMPLETED',
      conclusion: 'ACTION_REQUIRED',
      description: '1 of 2 policies',
    })).toMatchObject({
      kind: 'code-review-gate',
      reportedState: 'ACTION_REQUIRED',
    });
  });

  test('classifies a fast-path Code Review Gate waiting on an owner approval as the gate', () => {
    expect(parseFastCheck({
      name: 'Code Review Gate',
      state: 'ACTION_REQUIRED',
      bucket: 'fail',
    })).toMatchObject({
      kind: 'code-review-gate',
      reportedState: 'ACTION_REQUIRED',
    });
    expect(parseFastCheck({ name: 'ci', state: 'ACTION_REQUIRED', bucket: 'fail' }))
      .toMatchObject({ kind: 'failed', reportedState: 'ACTION_REQUIRED' });
  });

  test('maps StatusContext states and drops unknown typenames', () => {
    expect(mapRollupNode({
      __typename: 'StatusContext',
      context: 'ci',
      state: 'EXPECTED',
    })).toMatchObject({ kind: 'pending', reportedState: 'PENDING' });
    expect(mapRollupNode({
      __typename: 'StatusContext',
      context: 'ci',
      state: 'FUTURE_VALUE',
    })).toMatchObject({ kind: 'failed', reportedState: 'FUTURE_VALUE' });
    expect(mapRollupNode({ __typename: 'FutureNode' })).toBeNull();
  });
});

describe('closed enum parsing', () => {
  const rawPullRequest = {
    mergeable: 'MERGEABLE',
    mergeStateStatus: 'CLEAN',
    reviewDecision: 'APPROVED',
    headRefOid: 'head',
    headRefName: 'feature',
    baseRefName: 'main',
    state: 'OPEN',
    mergedAt: null,
    isDraft: false,
  };

  test('accepts mergeStateStatus CONFLICTING', () => {
    expect(parsePullRequest({ ...rawPullRequest, mergeStateStatus: 'CONFLICTING' }, context(42)).mergeStateStatus)
      .toBe('CONFLICTING');
  });

  test("reads gh's empty reviewDecision as no decision rather than a parse failure", () => {
    expect(parsePullRequest({ ...rawPullRequest, reviewDecision: '' }, context(42)).reviewDecision).toBeNull();
  });

  test('still rejects an unknown reviewDecision', () => {
    expect(() => parsePullRequest({ ...rawPullRequest, reviewDecision: 'MAYBE' }, context(42)))
      .toThrow(WatcherQueryError);
  });

  test('rejects unknown enum values as retryable errors carrying the raw value', () => {
    try {
      parsePullRequest({ ...rawPullRequest, mergeStateStatus: 'FUTURE_STATE' }, context(42));
      throw new Error('expected parser to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(WatcherQueryError);
      expect(error.failure).toMatchObject({
        kind: 'missing-key',
        retryable: true,
        rawValue: '"FUTURE_STATE"',
      });
    }
  });

  test('keeps optional head/base identity facts and defaults them to null when absent', () => {
    const absent = parsePullRequest(rawPullRequest, context(42));
    expect(absent.baseRefOid).toBeNull();
    expect(absent.headRepository).toBeNull();
    expect(absent.isCrossRepository).toBeNull();

    const present = parsePullRequest({
      ...rawPullRequest,
      baseRefOid: 'base-sha',
      headRepository: { name: 'repo', owner: { login: 'owner' } },
      isCrossRepository: false,
    }, context(42));
    expect(present.baseRefOid).toBe('base-sha');
    expect(present.headRepository).toBe('owner/repo');
    expect(present.isCrossRepository).toBe(false);
  });
});

test('annotates Bugbot threads with distinct review-pass counts', () => {
  const response = {
    data: {
      repository: {
        pullRequest: {
          reviewThreads: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                id: 'one',
                isResolved: false,
                comments: {
                  nodes: [{
                    body: 'RUN_ID: run-1',
                    createdAt: 'now',
                    path: 'a.ts',
                    line: 1,
                    author: { login: 'bugbot' },
                  }],
                },
              },
              {
                id: 'two',
                isResolved: false,
                comments: {
                  nodes: [{
                    body: 'CURSOR_AUTOMATION_ID: run-2 severity high',
                    createdAt: 'now',
                    path: null,
                    line: null,
                    author: { login: 'cursor' },
                  }],
                },
              },
              {
                id: 'resolved',
                isResolved: true,
                comments: {
                  nodes: [{
                    body: 'RUN_ID: run-3',
                    createdAt: 'now',
                    path: null,
                    line: null,
                    author: { login: 'bugbot' },
                  }],
                },
              },
            ],
          },
        },
      },
    },
  };
  const threads = buildReviewThreads(parseReviewThreadPage(response).threads);
  expect(threads).toHaveLength(2);
  expect(threads.map((thread) => thread.isBugbot)).toEqual([true, true]);
  expect(threads.map((thread) => thread.bugbotReviewPasses)).toEqual([3, 3]);
});

describe('review thread pagination', () => {
  const ctx = { owner: 'owner', repo: 'repo', number: 42 };
  const thread = (id, resolved = false) => ({
    id,
    firstComment: {
      authorLogin: 'someone',
      body: 'please fix',
      path: 'a.ts',
      line: 1,
      createdAt: 'now',
    },
    resolved,
  });

  test('keeps walking pages until the cursor is exhausted', async () => {
    const reader = fakeReader({
      threadPages: [
        { threads: [thread('one')], endCursor: 'next' },
        { threads: [thread('two')], endCursor: 'last' },
        { threads: [thread('three')], endCursor: null },
      ],
    });
    const threads = await resolveReviewThreads(reader, ctx);
    expect(threads.map((item) => item.id)).toEqual(['one', 'two', 'three']);
    expect(reader.calls).toEqual([
      'reviewThreadPage:null',
      'reviewThreadPage:next',
      'reviewThreadPage:last',
    ]);
  });

  test('sees an unresolved thread that sits past the first page', async () => {
    const reader = fakeReader({
      threadPages: [
        { threads: [thread('early', true)], endCursor: 'next' },
        { threads: [thread('late')], endCursor: null },
      ],
    });
    const threads = await resolveReviewThreads(reader, ctx);
    expect(threads.map((item) => item.id)).toEqual(['late']);
  });

  test('stops after a single page when the cursor is exhausted', async () => {
    const reader = fakeReader({
      threadPages: [{ threads: [thread('only')], endCursor: null }],
    });
    expect((await resolveReviewThreads(reader, ctx)).length).toBe(1);
    expect(reader.calls).toEqual(['reviewThreadPage:null']);
  });

  test('counts Bugbot review passes across every page', async () => {
    const bugbot = (id, runId) => ({
      id,
      firstComment: {
        authorLogin: 'bugbot',
        body: `RUN_ID: ${runId}`,
        path: 'a.ts',
        line: 1,
        createdAt: 'now',
      },
      resolved: false,
    });
    const reader = fakeReader({
      threadPages: [
        { threads: [bugbot('one', 'run-1')], endCursor: 'next' },
        { threads: [bugbot('two', 'run-2')], endCursor: null },
      ],
    });
    const threads = await resolveReviewThreads(reader, ctx);
    expect(threads.map((item) => item.bugbotReviewPasses)).toEqual([2, 2]);
  });

  test('drops resolved threads from later pages too', async () => {
    const reader = fakeReader({
      threadPages: [
        { threads: [thread('one')], endCursor: 'next' },
        { threads: [thread('two', true)], endCursor: null },
      ],
    });
    expect((await resolveReviewThreads(reader, ctx)).map((item) => item.id)).toEqual(['one']);
  });

  test('rejects a page that omits pageInfo instead of assuming one page', () => {
    const response = {
      data: {
        repository: {
          pullRequest: { reviewThreads: { nodes: [] } },
        },
      },
    };
    expect(() => parseReviewThreadPage(response)).toThrow(WatcherQueryError);
  });
});

describe('context and stack discovery', () => {
  test('returns a fully explicit context without any reader call', async () => {
    const reader = fakeReader();
    expect(await resolveContext({
      reader,
      owner: 'explicit',
      repo: 'repo',
      pr: context(42).number,
    })).toEqual({ owner: 'explicit', repo: 'repo', number: 42 });
    expect(reader.calls).toEqual([]);
  });

  test('uses the local origin before currentPr for an explicit number', async () => {
    const reader = fakeReader({ origin: { owner: 'local', repo: 'checkout' } });
    expect(await resolveContext({
      reader,
      owner: null,
      repo: null,
      pr: context(42).number,
    })).toEqual({ owner: 'local', repo: 'checkout', number: 42 });
    expect(reader.calls).toEqual(['originRepo']);
  });

  test('orders the connected stack bottom-to-top', () => {
    const ordered = orderStack(context(42), [
      {
        number: parsePrNumber(41),
        headRefName: 'base-feature',
        isCrossRepository: false,
        baseRefName: 'main',
      },
      {
        number: context(42).number,
        headRefName: 'feature',
        isCrossRepository: false,
        baseRefName: 'base-feature',
      },
      {
        number: parsePrNumber(43),
        headRefName: 'upstack',
        isCrossRepository: false,
        baseRefName: 'feature',
      },
    ]);
    expect(ordered.map((item) => Number(item.number))).toEqual([41, 42, 43]);
  });

  test("does not use a fork's same-named head as a stack parent", () => {
    const ordered = orderStack(context(42), [
      { number: parsePrNumber(41), headRefName: 'base-feature', baseRefName: 'main', isCrossRepository: true },
      { number: context(42).number, headRefName: 'feature', baseRefName: 'base-feature', isCrossRepository: false },
    ]);
    expect(ordered.map((item) => Number(item.number))).toEqual([42]);
  });

  test('does not attach upstream branch children to a fork head', () => {
    const ordered = orderStack(context(42), [
      { number: context(42).number, headRefName: 'feature', baseRefName: 'main', isCrossRepository: true },
      { number: parsePrNumber(43), headRefName: 'upstack', baseRefName: 'feature', isCrossRepository: false },
    ]);
    expect(ordered.map((item) => Number(item.number))).toEqual([42]);
  });

  test('does not attach a fork PR as a child of a stack branch', () => {
    const ordered = orderStack(context(42), [
      { number: context(42).number, headRefName: 'feature', baseRefName: 'main', isCrossRepository: false },
      { number: parsePrNumber(43), headRefName: 'patch', baseRefName: 'feature', isCrossRepository: true },
    ]);
    expect(ordered.map((item) => Number(item.number))).toEqual([42]);
  });

  test('terminates when an unrelated fork opens main against main', () => {
    const program = `const { orderStack } = require(${JSON.stringify(scriptPath)});
      console.log(JSON.stringify(orderStack(${JSON.stringify(context(42))}, [
        { number: 41, headRefName: 'main', baseRefName: 'main', isCrossRepository: true },
        { number: 42, headRefName: 'feature', baseRefName: 'main', isCrossRepository: false }
      ])));`;
    const child = spawnSync(process.execPath, ['-e', program], { encoding: 'utf8', timeout: 2000 });
    expect(child.error).toBeUndefined();
    expect(child.status).toBe(0);
    expect(JSON.parse(child.stdout).map((item) => item.number)).toEqual([42]);
  });

  test('requests and parses fork identity from gh before stack discovery', () => {
    if (process.platform === 'win32') return;
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-pr-fork-'));
    try {
      fs.writeFileSync(path.join(directory, 'gh'), `#!/bin/sh
case "$*" in
  *number,headRefName,baseRefName,isCrossRepository*) ;;
  *) exit 2 ;;
esac
printf '%s\\n' '[{"number":42,"headRefName":"feature","baseRefName":"main","isCrossRepository":true}]'
`, { mode: 0o755 });
      const program = `const { GhGitHubReader } = require(${JSON.stringify(scriptPath)});
        new GhGitHubReader().openPullRequests({ owner: "owner", repo: "repo" }).then((value) => console.log(JSON.stringify(value)));`;
      const child = spawnSync(process.execPath, ['-e', program], {
        encoding: 'utf8',
        timeout: 5000,
        env: { ...process.env, PATH: directory + path.delimiter + process.env.PATH },
      });
      expect(child.error).toBeUndefined();
      expect(child.status).toBe(0);
      expect(JSON.parse(child.stdout)).toEqual([
        { number: 42, headRefName: 'feature', baseRefName: 'main', isCrossRepository: true },
      ]);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});

const silentIo = { stdout: () => {}, stderr: () => {} };

function testRuntime(reader) {
  const stdout = [];
  const stderr = [];
  return {
    stdout,
    stderr,
    runtime: {
      reader,
      clock: {
        now: () => 0,
        observedAt: () => '2026-07-26T00:00:00.000Z',
        async sleep() {
          throw new Error('test unexpectedly slept');
        },
      },
      stdout: (value) => stdout.push(value),
      stderr: (value) => stderr.push(value),
    },
  };
}

describe('parseArgs', () => {
  test('uses the specified defaults', () => {
    expect(parseArgs([], silentIo)).toMatchObject({
      owner: null,
      repo: null,
      pr: null,
      mode: 'single',
      stackPrs: [],
      statusOnly: false,
      pretty: false,
      polling: {
        interval: 60,
        sweepInterval: 300,
        timeout: 0,
        maxQueryErrors: 5,
        allowDraft: false,
      },
    });
  });

  test('parses a frozen queued stack bottom-to-top', () => {
    const parsed = parseArgs([
      '--queued-stack',
      '--stack-prs',
      '#10, 11,#12',
      '--interval',
      '2.5',
      '--sweep-interval',
      '30',
      '--timeout',
      '0',
      '--max-query-errors',
      '3',
      '--allow-draft',
      '--pretty',
    ], silentIo);
    expect(parsed.mode).toBe('queued-stack');
    expect(parsed.stackPrs.map(Number)).toEqual([10, 11, 12]);
    expect(parsed.polling).toEqual({
      interval: 2.5,
      sweepInterval: 30,
      timeout: 0,
      maxQueryErrors: 3,
      allowDraft: true,
    });
    expect(parsed.pretty).toBe(true);
  });

  test('rejects every invalid mode and numeric shape as usage', async () => {
    const invalid = [
      ['--unknown'],
      ['--interval', '0'],
      ['--sweep-interval', '-1'],
      ['--timeout', '-1'],
      ['--max-query-errors', '1.5'],
      ['--stack', '--queued-stack'],
      ['--stack-prs', '1,2'],
      ['--queued-stack', '--stack-prs', '1,1'],
      ['--owner', 'bad/name', '--pr', '1'],
      ['--repo', '-oops', '--pr', '1'],
      ['--interval'],
    ];
    for (const argv of invalid) {
      const harness = testRuntime(fakeReader());
      expect(await main(argv, harness.runtime)).toBe(64);
      expect(harness.stdout).toEqual([]);
      expect(harness.stderr.join('')).toContain('error:');
    }
  });
});

describe('rendering', () => {
  const ctx = { owner: 'owner', repo: 'repo', number: parsePrNumber(1) };
  const status = {
    schemaVersion: 1,
    sequence: 1,
    observedAt: '2026-07-26T00:00:00.000Z',
    mode: 'single',
    kind: 'STATUS',
    terminal: true,
    exitCode: 0,
    reason: 'status-only',
    rows: [
      {
        kind: 'merged',
        context: ctx,
        facts: {
          context: ctx,
          mergeable: 'MERGEABLE',
          mergeStateStatus: 'CLEAN',
          reviewDecision: 'APPROVED',
          headRefOid: 'head',
          headRefName: 'feature',
          baseRefName: 'main',
          state: 'MERGED',
          mergedAt: 'now',
          isDraft: false,
        },
      },
    ],
  };

  test('emits compact valid JSON by default', () => {
    const rendered = renderJson(status);
    expect(rendered.endsWith('\n')).toBe(true);
    expect(JSON.parse(rendered)).toEqual(status);
  });

  test('renders the Markdown table from the same verdict only', () => {
    const rendered = renderPretty(status);
    expect(rendered).toContain('| PR | CI | Review | Merge |');
    expect(rendered).toContain('| [#1](https://github.com/owner/repo/pull/1) | \u2014 | \u2014 | ✅ merged |');
  });

  test('sanitizes review thread paths, authors, and comment bodies in blocker output', () => {
    const blockerVerdict = {
      schemaVersion: 1,
      sequence: 1,
      observedAt: '2026-07-26T00:00:00.000Z',
      mode: 'single',
      kind: 'BLOCKER',
      terminal: true,
      exitCode: 3,
      blocker: {
        kind: 'review-threads',
        pr: ctx,
        threads: [
          {
            id: 'thread_1',
            isBugbot: false,
            bugbotReviewPasses: 0,
            firstComment: {
              authorLogin: 'evil\x1b[2K\ruser',
              body: '\x1b[31mDangerous\x1b[0m\r\nSecond line',
              createdAt: '2026-07-26T00:00:00.000Z',
              path: 'src/\x1b[31minvalid\x1b[0m\x00path.ts',
              line: 12,
            },
          },
        ],
      },
    };

    const rendered = renderPretty(blockerVerdict);
    expect(rendered).toContain('BLOCKER: review-threads');
    expect(rendered).toContain('thread_1 src/invalidpath.ts 12 eviluser isBugBot=false bugbotReviewPasses=0 Dangerous');
    expect(rendered).not.toContain('\x1b');
    expect(rendered).not.toContain('\r');
    expect(rendered).not.toContain('Second line');
  });
});

describe('main', () => {
  test('returns EX_USAGE 64 and writes usage errors only to stderr', async () => {
    const harness = testRuntime(fakeReader());
    expect(await main(['--interval', '0'], harness.runtime)).toBe(64);
    expect(harness.stdout).toEqual([]);
    expect(harness.stderr.join('')).toContain("option '--interval <seconds>' argument '0' is invalid");
  });

  test('bypasses the queue machine for queued-stack status-only', async () => {
    const reader = fakeReader();
    const harness = testRuntime(reader);
    const code = await main([
      '--owner',
      'owner',
      '--repo',
      'repo',
      '--queued-stack',
      '--stack-prs',
      '1',
      '--status-only',
    ], harness.runtime);
    expect(code).toBe(0);
    expect(harness.stdout).toHaveLength(1);
    const verdict = JSON.parse(harness.stdout[0]);
    expect(verdict).toMatchObject({
      kind: 'STATUS',
      terminal: true,
      exitCode: 0,
      mode: 'queued-stack',
    });
    expect(harness.stdout[0]).not.toContain('"kind":"QUEUE"');
  });

  test('stamps each status row with its own observation time', async () => {
    const harness = testRuntime(fakeReader());
    const code = await main([
      '--owner',
      'owner',
      '--repo',
      'repo',
      '--pr',
      '1',
      '--status-only',
    ], harness.runtime);
    expect(code).toBe(0);
    const verdict = JSON.parse(harness.stdout[0]);
    expect(verdict.observedAt).toBe('2026-07-26T00:00:00.000Z');
    expect(verdict.rows[0].observedAt).toBe('2026-07-26T00:00:00.000Z');
  });

  test('returns exit 4 for a hidden GitHub-side CI refusal', async () => {
    const reader = fakeReader({
      facts: { mergeStateStatus: 'BLOCKED' },
      fastPath: { kind: 'checks', checks: [passingCheck()] },
      commitRollups: [{ oid: 'head', state: 'FAILURE' }],
    });
    const harness = testRuntime(reader);
    const code = await main(['--owner', 'owner', '--repo', 'repo', '--pr', '1'], harness.runtime);
    expect(code).toBe(4);
    expect(harness.stdout).toHaveLength(1);
    expect(JSON.parse(harness.stdout[0])).toMatchObject({
      kind: 'BLOCKER',
      exitCode: 4,
      blocker: {
        kind: 'failing-checks',
        ci: { kind: 'ci-github-rejected' },
      },
    });
  });

  test('shows help without touching the reader', async () => {
    const reader = fakeReader();
    const harness = testRuntime(reader);
    expect(await main(['--help'], harness.runtime)).toBe(0);
    expect(harness.stdout.join('')).toContain('JSON (NDJSON while polling)');
    expect(reader.calls).toEqual([]);
  });
});

test('status-only end-to-end stays read-only against a fake gh binary', () => {
  if (process.platform === 'win32') return;
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-queue-watch-gh-'));
  const logPath = path.join(directory, 'gh.log');
  try {
    fs.writeFileSync(path.join(directory, 'gh'), `#!/bin/sh
printf '%s\\n' "$*" | tr '\\n' ' ' >> "$GH_LOG"
printf '\\n' >> "$GH_LOG"
case "$1 $2" in
  "pr view")
    case "$*" in
      *baseRefOid*headRepository*isCrossRepository*) ;;
      *) echo "missing identity fields" >&2; exit 3 ;;
    esac
    printf '%s\\n' '{"mergeable":"MERGEABLE","mergeStateStatus":"CLEAN","reviewDecision":"APPROVED","headRefOid":"head","baseRefOid":"base","headRefName":"feature","baseRefName":"main","headRepository":{"name":"repo","owner":{"login":"owner"}},"isCrossRepository":false,"state":"OPEN","mergedAt":null,"isDraft":false}'
    ;;
  "pr checks")
    printf '%s\\n' '[{"name":"ci","state":"SUCCESS","description":"","link":"","workflow":"","bucket":"pass"}]'
    ;;
  "api graphql")
    case "$*" in
      *reviewThreads*)
        printf '%s\\n' '{"data":{"repository":{"pullRequest":{"reviewThreads":{"pageInfo":{"hasNextPage":false,"endCursor":null},"nodes":[]}}}}}'
        ;;
      *"commits(last: 50)"*)
        printf '%s\\n' '{"data":{"repository":{"pullRequest":{"commits":{"nodes":[{"commit":{"oid":"head","statusCheckRollup":{"state":"SUCCESS"}}}]}}}}}'
        ;;
      *)
        echo "unexpected graphql query" >&2
        exit 4
        ;;
    esac
    ;;
  *)
    echo "unexpected gh invocation: $*" >&2
    exit 5
    ;;
esac
`, { mode: 0o755 });
    const child = spawnSync(process.execPath, [
      scriptPath,
      '--owner', 'owner',
      '--repo', 'repo',
      '--pr', '42',
      '--status-only',
    ], {
      encoding: 'utf8',
      timeout: 10000,
      env: {
        ...process.env,
        PATH: directory + path.delimiter + process.env.PATH,
        GH_LOG: logPath,
      },
    });
    expect(child.error).toBeUndefined();
    expect(child.stderr).toBe('');
    expect(child.status).toBe(0);
    const lines = child.stdout.trim().split('\n');
    expect(lines).toHaveLength(1);
    const verdict = JSON.parse(lines[0]);
    expect(verdict).toMatchObject({
      kind: 'STATUS',
      terminal: true,
      exitCode: 0,
      mode: 'single',
      reason: 'status-only',
    });
    expect(verdict.rows).toHaveLength(1);
    const row = verdict.rows[0];
    expect(row.kind).toBe('open');
    expect(row.observedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(row.facts).toMatchObject({
      headRefOid: 'head',
      baseRefOid: 'base',
      headRefName: 'feature',
      baseRefName: 'main',
      headRepository: 'owner/repo',
      isCrossRepository: false,
    });
    expect(row.ci.kind).toBe('ci-clean');

    const invocations = fs.readFileSync(logPath, 'utf8').trim().split('\n');
    expect(invocations.length).toBeGreaterThan(0);
    for (const line of invocations) {
      const command = line.split(' ').slice(0, 2).join(' ');
      expect(['pr view', 'pr checks', 'api graphql']).toContain(command);
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

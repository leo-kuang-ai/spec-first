#!/usr/bin/env node
'use strict';

// Read-only GitHub PR observer for one PR, a connected stack, or an immutable
// queued stack. Adapted from PStack watch-pr (MIT, Copyright (c) 2026 Lauren
// Tan); see pstack-watch-pr-NOTICE.md beside this file for the upstream
// baseline and the local differences. Only reads facts through
// `git remote get-url origin`, `gh pr view|list|checks`, and `gh api graphql`.
// It never merges, comments, reviews, retargets, pushes, or writes the forge.

const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');

const SCHEMA_VERSION = 1;
const DEFAULT_COMMAND_TIMEOUT_MS = 30000;
const DEFAULT_MAX_COMMAND_OUTPUT_BYTES = 32 * 1024 * 1024;
const MAX_PAGINATION_PAGES = 100;

function nonEmpty(items) {
  return items.length === 0 ? null : [items[0], ...items.slice(1)];
}

function parsePrNumber(value, label = 'PR number') {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }
  return value;
}

class WatcherQueryError extends Error {
  constructor(failure) {
    super(failure.detail);
    this.name = 'WatcherQueryError';
    this.failure = failure;
  }
}

class ChecksUnavailable extends WatcherQueryError {
  constructor(detail) {
    super({ kind: 'checks-unavailable', retryable: true, detail });
    this.name = 'ChecksUnavailable';
  }
}

class CliExit extends Error {
  constructor(exitCode, message, printError = true) {
    super(message);
    this.exitCode = exitCode;
    this.printError = printError;
  }
}

const firstLine = (value) => value.trim().split(/\r?\n/, 1)[0]?.slice(0, 240) ?? '';

function run(argv, options = {}) {
  const timeoutMs = Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
    ? options.timeoutMs
    : DEFAULT_COMMAND_TIMEOUT_MS;
  const maxOutputBytes = Number.isFinite(options.maxOutputBytes) && options.maxOutputBytes > 0
    ? options.maxOutputBytes
    : DEFAULT_MAX_COMMAND_OUTPUT_BYTES;
  return new Promise((resolve) => {
    let settled = false;
    let child = null;
    let timer = null;
    let stdout = '';
    let stderr = '';
    let outputBytes = 0;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      resolve(result);
    };
    const abortChild = () => {
      try {
        if (child && child.exitCode === null) child.kill('SIGTERM');
      } catch {
        // the child may already be gone
      }
      try { child?.stdout?.destroy(); } catch { /* stream already closed */ }
      try { child?.stderr?.destroy(); } catch { /* stream already closed */ }
      try { child?.unref?.(); } catch { /* best effort */ }
    };
    const appendOutput = (chunk, streamName) => {
      outputBytes += Buffer.byteLength(chunk, 'utf8');
      if (outputBytes > maxOutputBytes) {
        abortChild();
        finish({
          code: -1,
          stdout,
          stderr: stderr || `command output exceeded ${maxOutputBytes} bytes`,
          outputExceeded: true,
        });
        return;
      }
      if (streamName === 'stdout') stdout += chunk;
      else stderr += chunk;
    };
    try {
      child = spawn(argv[0], argv.slice(1), { stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (error) {
      finish({ code: -1, stdout: '', stderr: error instanceof Error ? error.message : String(error) });
      return;
    }
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        abortChild();
        finish({
          code: -1,
          stdout,
          stderr: stderr || `command timed out after ${timeoutMs}ms`,
          timedOut: true,
        });
      }, timeoutMs);
    }
    if (child.stdout) {
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk) => appendOutput(chunk, 'stdout'));
    }
    if (child.stderr) {
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk) => appendOutput(chunk, 'stderr'));
    }
    child.on('error', (error) => {
      finish({ code: -1, stdout, stderr: stderr || (error instanceof Error ? error.message : String(error)) });
    });
    child.on('close', (code) => finish({ code: code ?? -1, stdout, stderr }));
  });
}

function parseJson(text, label) {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new WatcherQueryError({
      kind: 'json-parse',
      retryable: true,
      detail: `${label}: ${error instanceof Error ? error.message : String(error)}`,
    });
  }
}

async function runJson(argv, options = {}) {
  const result = await run(argv, options);
  if (result.timedOut) {
    throw new WatcherQueryError({
      kind: 'command-timeout',
      retryable: true,
      detail: firstLine(result.stderr) || `${argv.join(' ')} timed out`,
    });
  }
  if (result.outputExceeded) {
    throw new WatcherQueryError({
      kind: 'output-limit',
      retryable: true,
      detail: firstLine(result.stderr) || `${argv.join(' ')} output exceeded the limit`,
    });
  }
  if (result.code !== 0) {
    throw new WatcherQueryError({
      kind: 'command-exit',
      retryable: true,
      code: result.code,
      detail: firstLine(result.stderr) || `${argv.join(' ')} exited ${result.code}`,
    });
  }
  return parseJson(result.stdout, argv.join(' '));
}

function raw(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function missing(path, value) {
  throw new WatcherQueryError({
    kind: 'missing-key',
    retryable: true,
    detail: value === undefined ? `missing ${path}` : `invalid ${path}: ${raw(value)}`,
    ...(value === undefined ? {} : { rawValue: raw(value) }),
  });
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value, path) {
  if (!isRecord(value)) missing(path, value);
  return value;
}

function list(value, path) {
  if (!Array.isArray(value)) missing(path, value);
  return value;
}

function at(value, path) {
  let current = value;
  for (const key of path) {
    const object = record(current, path.join('.'));
    if (!(key in object)) missing(path.join('.'));
    current = object[key];
  }
  return current;
}

function string(value, path) {
  if (typeof value !== 'string') missing(path, value);
  return value;
}

const optionalString = (value, path) => (value === null ? null : string(value, path));

function optionalBoolean(value, path) {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value;
  return missing(path, value);
}

function enumValue(value, values, path) {
  if (typeof value === 'string') {
    for (const candidate of values) if (candidate === value) return candidate;
  }
  return missing(path, value);
}

const nullableEnum = (value, values, path) => (value === null ? null : enumValue(value, values, path));

const MERGE_STATES = [
  'BEHIND',
  'BLOCKED',
  'CLEAN',
  'CONFLICTING',
  'DIRTY',
  'DRAFT',
  'HAS_HOOKS',
  'UNKNOWN',
  'UNSTABLE',
];
const ROLLUP_STATES = ['ERROR', 'EXPECTED', 'FAILURE', 'PENDING', 'SUCCESS'];
const REVIEW_DECISIONS = ['APPROVED', 'CHANGES_REQUESTED', 'REVIEW_REQUIRED'];

// `gh pr view` reports no review decision as "", not null. Only this field does
// it, so the normalization stays here rather than in nullableEnum, where it
// would stop a genuinely unexpected rollup state from failing closed.
function reviewDecision(value) {
  return nullableEnum(value === '' ? null : value, REVIEW_DECISIONS, 'pull request.reviewDecision');
}

function parseRemote(value) {
  let normalized = value.trim();
  if (normalized.startsWith('git@github.com:')) normalized = `https://github.com/${normalized.slice(15)}`;
  if (normalized.startsWith('ssh://git@github.com/')) normalized = `https://github.com/${normalized.slice(21)}`;
  try {
    const url = new URL(normalized);
    const parts = url.pathname.replace(/\.git$/, '').split('/').filter(Boolean);
    if (
      url.protocol !== 'https:'
      || url.hostname !== 'github.com'
      || url.port
      || url.username
      || url.password
      || url.search
      || url.hash
      || parts.length !== 2
    ) return null;
    return { owner: parts[0], repo: parts[1] };
  } catch {
    return null;
  }
}

function parsePrUrl(value) {
  try {
    const url = new URL(value);
    const parts = url.pathname.split('/').filter(Boolean);
    if (
      url.protocol !== 'https:'
      || url.hostname !== 'github.com'
      || url.port
      || url.username
      || url.password
      || url.search
      || url.hash
      || parts.length !== 4
      || parts[2] !== 'pull'
    ) throw new Error('not a canonical GitHub pull URL');
    return {
      owner: parts[0],
      repo: parts[1],
      number: parsePrNumber(Number(parts[3])),
    };
  } catch (error) {
    throw new WatcherQueryError({
      kind: 'invalid-context-url',
      retryable: false,
      rawValue: value,
      detail: `could not infer owner/repo from PR URL: ${value} (${error instanceof Error ? error.message : String(error)})`,
    });
  }
}

function checkDetails(value, nameKey) {
  return {
    name: string(value[nameKey], nameKey),
    description: typeof value.description === 'string' ? value.description : '',
    link: typeof value.link === 'string'
      ? value.link
      : typeof value.detailsUrl === 'string' ? value.detailsUrl : '',
    workflow: typeof value.workflow === 'string' ? value.workflow : '',
  };
}

// Every read path classifies the owner-approval gate here, so the rule has one
// home. A gate that is pending or waits on an owner approval must not count as
// pending or failed, or the watcher waits on a human.
function gateOr(kind, details, reportedState) {
  return details.name === 'Code Review Gate'
    ? { ...details, kind: 'code-review-gate', name: 'Code Review Gate', reportedState }
    : { ...details, kind, reportedState };
}

function parseFastCheck(value) {
  const object = record(value, 'check');
  const details = checkDetails(object, 'name');
  const state = string(object.state, 'check.state').toUpperCase();
  const bucket = string(object.bucket, 'check.bucket');
  if (state === 'ACTION_REQUIRED') return gateOr('failed', details, state);
  if (bucket === 'fail' || ['FAILURE', 'ERROR'].includes(state)) return { ...details, kind: 'failed', reportedState: state };
  if (bucket === 'pending') return gateOr('pending', details, state);
  if (bucket === 'pass') return { ...details, kind: 'passed', reportedState: state };
  if (bucket === 'skipping') return { ...details, kind: 'skipped', reportedState: state };
  return { ...details, kind: 'failed', reportedState: state };
}

function mapRollupNode(value) {
  const object = record(value, 'rollup node');
  const typename = object.__typename;
  if (typename !== 'CheckRun' && typename !== 'StatusContext') return null;
  const details = checkDetails(object, typename === 'CheckRun' ? 'name' : 'context');
  const link = typeof object.targetUrl === 'string' ? object.targetUrl : details.link;
  if (typename === 'CheckRun') {
    const status = typeof object.status === 'string' ? object.status.toUpperCase() : '';
    const conclusion = typeof object.conclusion === 'string' ? object.conclusion.toUpperCase() : '';
    if (status !== 'COMPLETED') return gateOr('pending', { ...details, link }, 'PENDING');
    if (conclusion === 'SUCCESS') return { ...details, link, kind: 'passed', reportedState: 'SUCCESS' };
    if (conclusion === 'NEUTRAL' || conclusion === 'SKIPPED') return { ...details, link, kind: 'skipped', reportedState: conclusion };
    if (conclusion === 'ACTION_REQUIRED') return gateOr('failed', { ...details, link }, conclusion);
    return { ...details, link, kind: 'failed', reportedState: 'FAILURE' };
  }
  const state = typeof object.state === 'string' ? object.state.toUpperCase() : '';
  if (state === 'PENDING' || state === 'EXPECTED') return gateOr('pending', { ...details, link }, 'PENDING');
  return state === 'SUCCESS'
    ? { ...details, link, kind: 'passed', reportedState: state }
    : { ...details, link, kind: 'failed', reportedState: state || 'FAILURE' };
}

function parseComment(value) {
  const object = record(value, 'review comment');
  const author = object.author === null ? null : record(object.author, 'review comment.author');
  return {
    authorLogin: author === null ? null : optionalString(author.login, 'review comment.author.login'),
    body: string(object.body, 'review comment.body'),
    path: optionalString(object.path, 'review comment.path'),
    line: object.line === null
      ? null
      : Number.isInteger(object.line) ? Number(object.line) : missing('review comment.line', object.line),
    createdAt: string(object.createdAt, 'review comment.createdAt'),
  };
}

function isBugbot(comment) {
  if (comment === null) return false;
  const author = (comment.authorLogin ?? '').toLowerCase();
  const body = comment.body.toLowerCase();
  return author.includes('bugbot')
    || (author === 'cursor'
      && ['bugbot', 'cursor_automation_id', 'agentic security review', 'description start', 'severity']
        .some((token) => body.includes(token)));
}

function passKey(comment) {
  if (comment === null) return null;
  for (const pattern of [/RUN_ID:\s*([a-zA-Z0-9_.:-]+)/, /CURSOR_AUTOMATION_ID:\s*([a-zA-Z0-9_.:-]+)/]) {
    const match = pattern.exec(comment.body);
    if (match?.[1]) return match[1];
  }
  return null;
}

function parseReviewThreadPage(value) {
  const reviewThreads = record(
    at(value, ['data', 'repository', 'pullRequest', 'reviewThreads']),
    'reviewThreads',
  );
  const nodes = list(reviewThreads.nodes, 'reviewThreads.nodes');
  const threads = [];
  for (const node of nodes) {
    const thread = record(node, 'review thread');
    if (typeof thread.isResolved !== 'boolean') missing('review thread.isResolved', thread.isResolved);
    const comments = list(at(thread, ['comments', 'nodes']), 'review thread.comments.nodes');
    threads.push({
      id: string(thread.id, 'review thread.id'),
      firstComment: comments.length === 0 ? null : parseComment(comments[0]),
      resolved: thread.isResolved,
    });
  }
  const page = record(reviewThreads.pageInfo, 'reviewThreads.pageInfo');
  if (typeof page.hasNextPage !== 'boolean') missing('reviewThreads.pageInfo.hasNextPage', page.hasNextPage);
  const cursor = optionalString(page.endCursor, 'reviewThreads.pageInfo.endCursor');
  return { threads, endCursor: page.hasNextPage && cursor ? cursor : null };
}

function buildReviewThreads(threads) {
  const keys = new Set();
  let keyless = false;
  for (const thread of threads) {
    if (!isBugbot(thread.firstComment)) continue;
    const key = passKey(thread.firstComment);
    if (key === null) keyless = true;
    else keys.add(key);
  }
  const passes = keys.size > 0 ? keys.size : keyless ? 1 : 0;
  return threads
    .filter((thread) => !thread.resolved)
    .map(({ id, firstComment }) => ({
      id,
      firstComment,
      isBugbot: isBugbot(firstComment),
      bugbotReviewPasses: passes,
    }));
}

// Local addition: keep head/base repository, branch, and SHA facts available for
// the queue summary. Older fixtures and `gh` payloads that omit them still parse.
function parseHeadRepository(object) {
  const repo = object.headRepository;
  if (isRecord(repo)) {
    const name = typeof repo.name === 'string' && repo.name ? repo.name : null;
    const owner = isRecord(repo.owner) && typeof repo.owner.login === 'string' && repo.owner.login
      ? repo.owner.login
      : null;
    if (name && owner) return `${owner}/${name}`;
    if (typeof repo.nameWithOwner === 'string' && repo.nameWithOwner.includes('/')) return repo.nameWithOwner;
  }
  const owner = object.headRepositoryOwner;
  if (isRecord(owner) && typeof owner.login === 'string' && owner.login && isRecord(repo) && typeof repo.name === 'string' && repo.name) {
    return `${owner.login}/${repo.name}`;
  }
  return null;
}

function parsePullRequest(value, context) {
  const object = record(value, 'pull request');
  if (typeof object.isDraft !== 'boolean') missing('pull request.isDraft', object.isDraft);
  return {
    context,
    mergeable: enumValue(object.mergeable, ['MERGEABLE', 'CONFLICTING', 'UNKNOWN'], 'pull request.mergeable'),
    mergeStateStatus: enumValue(object.mergeStateStatus, MERGE_STATES, 'pull request.mergeStateStatus'),
    reviewDecision: reviewDecision(object.reviewDecision),
    headRefOid: optionalString(object.headRefOid, 'pull request.headRefOid'),
    baseRefOid: object.baseRefOid === undefined ? null : optionalString(object.baseRefOid, 'pull request.baseRefOid'),
    headRefName: string(object.headRefName, 'pull request.headRefName'),
    baseRefName: string(object.baseRefName, 'pull request.baseRefName'),
    headRepository: parseHeadRepository(object),
    isCrossRepository: optionalBoolean(object.isCrossRepository, 'pull request.isCrossRepository'),
    state: enumValue(object.state, ['OPEN', 'CLOSED', 'MERGED'], 'pull request.state'),
    mergedAt: optionalString(object.mergedAt, 'pull request.mergedAt'),
    isDraft: object.isDraft,
  };
}

function graphqlArgs(query, context) {
  return [
    'gh',
    'api',
    'graphql',
    '-f',
    `query=${query}`,
    '-f',
    `owner=${context.owner}`,
    '-f',
    `repo=${context.repo}`,
    '-F',
    `pr=${context.number}`,
  ];
}

const REVIEW_THREADS_QUERY = '\nquery ReviewThreads($owner: String!, $repo: String!, $pr: Int!, $after: String) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      reviewThreads(first: 100, after: $after) {\n        pageInfo {\n          hasNextPage\n          endCursor\n        }\n        nodes {\n          id\n          isResolved\n          comments(first: 10) {\n            nodes {\n              body\n              createdAt\n              path\n              line\n              author { login }\n            }\n          }\n        }\n      }\n    }\n  }\n}\n';
const PR_COMMIT_STATUS_QUERY = '\nquery PrCommitStatuses($owner: String!, $repo: String!, $pr: Int!) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      commits(last: 50) {\n        nodes {\n          commit {\n            oid\n            statusCheckRollup {\n              state\n            }\n          }\n        }\n      }\n    }\n  }\n}\n';
const PR_CHECK_ROLLUP_QUERY = '\nquery PrCheckRollup($owner: String!, $repo: String!, $pr: Int!, $after: String) {\n  repository(owner: $owner, name: $repo) {\n    pullRequest(number: $pr) {\n      commits(last: 1) {\n        nodes {\n          commit {\n            statusCheckRollup {\n              contexts(first: 100, after: $after) {\n                pageInfo {\n                  hasNextPage\n                  endCursor\n                }\n                nodes {\n                  __typename\n                  ... on CheckRun {\n                    name\n                    status\n                    conclusion\n                    detailsUrl\n                  }\n                  ... on StatusContext {\n                    context\n                    state\n                    targetUrl\n                  }\n                }\n              }\n            }\n          }\n        }\n      }\n    }\n  }\n}\n';

class GhGitHubReader {
  constructor(options = {}) {
    this.commandTimeoutMs = Number.isFinite(options.commandTimeoutMs) && options.commandTimeoutMs > 0
      ? options.commandTimeoutMs
      : DEFAULT_COMMAND_TIMEOUT_MS;
  }

  setCommandTimeoutMs(timeoutMs) {
    if (Number.isFinite(timeoutMs) && timeoutMs > 0) this.commandTimeoutMs = timeoutMs;
    return this.commandTimeoutMs;
  }

  commandOptions() {
    return { timeoutMs: this.commandTimeoutMs };
  }

  async originRepo() {
    const result = await run(['git', 'remote', 'get-url', 'origin'], this.commandOptions());
    return result.code === 0 ? parseRemote(result.stdout) : null;
  }

  async currentPr(pr) {
    const argv = ['gh', 'pr', 'view'];
    if (pr !== null) argv.push(String(pr));
    argv.push('--json', 'number,url');
    const object = record(await runJson(argv, this.commandOptions()), 'current PR');
    const parsed = parsePrUrl(string(object.url, 'current PR.url'));
    return {
      ...parsed,
      number: pr ?? parsePrNumber(object.number, 'current PR.number'),
    };
  }

  async pullRequest(context) {
    return parsePullRequest(
      await runJson([
        'gh',
        'pr',
        'view',
        String(context.number),
        '--repo',
        `${context.owner}/${context.repo}`,
        '--json',
        'mergeable,mergeStateStatus,reviewDecision,headRefOid,baseRefOid,headRefName,baseRefName,headRepository,headRepositoryOwner,isCrossRepository,state,mergedAt,isDraft',
      ], this.commandOptions()),
      context,
    );
  }

  async openPullRequests(repository) {
    const value = await runJson([
      'gh',
      'pr',
      'list',
      '--repo',
      `${repository.owner}/${repository.repo}`,
      '--state',
      'open',
      '--limit',
      '300',
      '--json',
      'number,headRefName,baseRefName,isCrossRepository',
    ], this.commandOptions());
    return list(value, 'open PRs').map((item, index) => {
      const object = record(item, `open PRs[${index}]`);
      if (typeof object.isCrossRepository !== 'boolean') {
        missing(`open PRs[${index}].isCrossRepository`, object.isCrossRepository);
      }
      return {
        isCrossRepository: object.isCrossRepository,
        number: parsePrNumber(object.number, `open PRs[${index}].number`),
        headRefName: string(object.headRefName, `open PRs[${index}].headRefName`),
        baseRefName: string(object.baseRefName, `open PRs[${index}].baseRefName`),
      };
    });
  }

  async checksFastPath(context) {
    const result = await run([
      'gh',
      'pr',
      'checks',
      String(context.number),
      '--repo',
      `${context.owner}/${context.repo}`,
      '--json',
      'name,state,description,link,workflow,bucket',
    ], this.commandOptions());
    if ([0, 1, 8].includes(result.code) && result.stdout.trim()) {
      try {
        const value = parseJson(result.stdout, 'gh pr checks');
        if (Array.isArray(value)) return { kind: 'checks', checks: value.map(parseFastCheck) };
      } catch (error) {
        if (!(error instanceof WatcherQueryError)) throw error;
      }
    }
    return { kind: 'unusable', exitCode: result.code, stderr: result.stderr };
  }

  async checkRollupPage(context, after) {
    const argv = graphqlArgs(PR_CHECK_ROLLUP_QUERY, context);
    if (after !== null) argv.push('-f', `after=${after}`);
    const value = await runJson(argv, this.commandOptions());
    const commits = list(
      at(value, ['data', 'repository', 'pullRequest', 'commits', 'nodes']),
      'commits.nodes',
    );
    if (commits.length === 0) return { checks: [], endCursor: null };
    const commit = record(at(commits[commits.length - 1], ['commit']), 'commit');
    if (commit.statusCheckRollup === null) return { checks: [], endCursor: null };
    const contexts = record(at(commit, ['statusCheckRollup', 'contexts']), 'contexts');
    const checks = list(contexts.nodes, 'contexts.nodes')
      .map(mapRollupNode)
      .filter((check) => check !== null);
    const page = record(contexts.pageInfo, 'contexts.pageInfo');
    if (typeof page.hasNextPage !== 'boolean') missing('contexts.pageInfo.hasNextPage', page.hasNextPage);
    const cursor = optionalString(page.endCursor, 'contexts.pageInfo.endCursor');
    return { checks, endCursor: page.hasNextPage && cursor ? cursor : null };
  }

  async reviewThreadPage(context, after) {
    const argv = graphqlArgs(REVIEW_THREADS_QUERY, context);
    if (after !== null) argv.push('-f', `after=${after}`);
    return parseReviewThreadPage(await runJson(argv, this.commandOptions()));
  }

  async commitRollups(context) {
    const value = await runJson(graphqlArgs(PR_COMMIT_STATUS_QUERY, context), this.commandOptions());
    const commits = list(
      at(value, ['data', 'repository', 'pullRequest', 'commits', 'nodes']),
      'commits.nodes',
    );
    return commits.map((item, index) => {
      const commit = record(at(item, ['commit']), `commits[${index}].commit`);
      const rollup = commit.statusCheckRollup;
      return {
        oid: string(commit.oid, `commits[${index}].oid`),
        state: rollup === null
          ? null
          : nullableEnum(
            at(rollup, ['state']),
            ROLLUP_STATES,
            `commits[${index}].statusCheckRollup.state`,
          ),
      };
    });
  }
}

function nextPaginationCursor(seenCursors, after, label) {
  if (after === null) return null;
  if (typeof after !== 'string') {
    throw new WatcherQueryError({
      kind: 'pagination-cursor-invalid',
      retryable: true,
      detail: `${label} pagination returned a non-string cursor`,
    });
  }
  if (seenCursors.has(after)) {
    throw new WatcherQueryError({
      kind: 'pagination-cycle',
      retryable: true,
      detail: `${label} pagination repeated a cursor`,
    });
  }
  seenCursors.add(after);
  return after;
}

async function resolveChecks(reader, context) {
  const fast = await reader.checksFastPath(context);
  const direct = fast.kind === 'checks' ? nonEmpty(fast.checks) : null;
  if (direct !== null) return { source: 'gh-pr-checks', checks: direct };
  const checks = [];
  const seenCursors = new Set();
  let after = null;
  for (let pages = 0; ; pages += 1) {
    if (pages >= MAX_PAGINATION_PAGES) {
      throw new WatcherQueryError({
        kind: 'pagination-limit',
        retryable: true,
        detail: `check rollup pagination exceeded ${MAX_PAGINATION_PAGES} pages`,
      });
    }
    const page = await reader.checkRollupPage(context, after);
    checks.push(...page.checks);
    after = nextPaginationCursor(seenCursors, page.endCursor, 'check rollup');
    if (after === null) break;
  }
  const fallback = nonEmpty(checks);
  if (fallback !== null) return { source: 'graphql-rollup', checks: fallback };
  const suffix = fast.kind === 'unusable'
    ? `fast path exit=${fast.exitCode}; GraphQL rollup was empty${firstLine(fast.stderr) ? `; ${firstLine(fast.stderr)}` : ''}`
    : 'fast path and GraphQL rollup were empty';
  throw new ChecksUnavailable(`could not read PR checks: ${suffix}`);
}

async function resolveReviewThreads(reader, context) {
  const threads = [];
  const seenCursors = new Set();
  let after = null;
  for (let pages = 0; ; pages += 1) {
    if (pages >= MAX_PAGINATION_PAGES) {
      throw new WatcherQueryError({
        kind: 'pagination-limit',
        retryable: true,
        detail: `review threads pagination exceeded ${MAX_PAGINATION_PAGES} pages`,
      });
    }
    const page = await reader.reviewThreadPage(context, after);
    threads.push(...page.threads);
    after = nextPaginationCursor(seenCursors, page.endCursor, 'review threads');
    if (after === null) break;
  }
  return buildReviewThreads(threads);
}

async function resolveContext(args) {
  if (args.pr !== null && args.owner !== null && args.repo !== null) {
    return { owner: args.owner, repo: args.repo, number: args.pr };
  }
  if (args.pr !== null) {
    const origin = await args.reader.originRepo();
    if (origin !== null) {
      return {
        owner: args.owner ?? origin.owner,
        repo: args.repo ?? origin.repo,
        number: args.pr,
      };
    }
  }
  const inferred = await args.reader.currentPr(args.pr);
  return {
    owner: args.owner ?? inferred.owner,
    repo: args.repo ?? inferred.repo,
    number: args.pr ?? inferred.number,
  };
}

function orderStack(context, open) {
  const byNumber = new Map(open.map((pr) => [pr.number, pr]));
  // A base ref belongs to this repository. A fork head with the same name
  // cannot be its parent, even when that name is the default branch.
  const byHead = new Map(open.filter((pr) => !pr.isCrossRepository).map((pr) => [pr.headRefName, pr]));
  const children = new Map();
  for (const pr of open) {
    if (pr.isCrossRepository) continue;
    children.set(pr.baseRefName, [...(children.get(pr.baseRefName) ?? []), pr]);
  }
  for (const values of children.values()) values.sort((a, b) => a.number - b.number);
  const start = byNumber.get(context.number);
  if (start === undefined) return [context];
  const down = [];
  const seen = new Set([start.number]);
  let current = start;
  while (byHead.has(current.baseRefName)) {
    const parent = byHead.get(current.baseRefName);
    if (parent === undefined) break;
    if (seen.has(parent.number)) break;
    seen.add(parent.number);
    down.push(parent);
    current = parent;
  }
  const up = [];
  const visit = (parent) => {
    if (parent.isCrossRepository) return;
    for (const child of children.get(parent.headRefName) ?? []) {
      if (child.isCrossRepository) continue;
      if (seen.has(child.number)) continue;
      seen.add(child.number);
      up.push(child);
      visit(child);
    }
  };
  visit(start);
  return nonEmpty(
    [...down.reverse(), start, ...up].map((pr) => ({ ...context, number: pr.number })),
  ) ?? [context];
}

async function discoverStack(reader, context) {
  return orderStack(context, await reader.openPullRequests(context));
}

function assessGitHubMerge(args) {
  if (args.mergeStateStatus === 'BLOCKED') {
    if (args.headRollupState === 'ERROR' || args.headRollupState === 'FAILURE') {
      return {
        kind: 'refused',
        mergeStateStatus: args.mergeStateStatus,
        headRollupState: args.headRollupState,
      };
    }
    return {
      kind: 'allowed',
      basis: 'rollup',
      mergeStateStatus: args.mergeStateStatus,
      headRollupState: args.headRollupState,
    };
  }
  return {
    kind: 'allowed',
    basis: 'merge-state',
    mergeStateStatus: args.mergeStateStatus,
    headRollupState: args.headRollupState,
  };
}

async function mergeAssessment(reader, facts) {
  const commits = await reader.commitRollups(facts.context);
  const headRollupState = facts.headRefOid === null
    ? null
    : (commits.find((commit) => commit.oid === facts.headRefOid)?.state ?? null);
  return {
    hadPreviousPassingCi: commits.some((commit) => commit.oid !== facts.headRefOid && commit.state === 'SUCCESS'),
    github: assessGitHubMerge({ mergeStateStatus: facts.mergeStateStatus, headRollupState }),
  };
}

const AUTOMATION_TOKENS = ['bugbot', 'security review', 'pr review automation', 'review automation'];

async function readSnapshot(args) {
  const facts = await args.reader.pullRequest(args.context);
  if (facts.state === 'MERGED' || facts.mergedAt !== null) return { kind: 'merged', context: args.context, facts };
  if (facts.state === 'CLOSED') return { kind: 'closed', context: args.context, facts };
  const threads = await resolveReviewThreads(args.reader, args.context);
  const checks = await resolveChecks(args.reader, args.context);
  const failed = nonEmpty(checks.checks.filter((check) => check.kind === 'failed'));
  const pending = nonEmpty(checks.checks.filter((check) => check.kind === 'pending'));
  let ci;
  if (failed === null && pending !== null && args.pendingHistory === 'omit') {
    ci = {
      kind: 'ci-pending',
      source: checks.source,
      all: checks.checks,
      failed: [],
      pending,
      hadPreviousPassingCi: false,
    };
  } else {
    const merge = await mergeAssessment(args.reader, facts);
    const base = {
      source: checks.source,
      all: checks.checks,
      hadPreviousPassingCi: merge.hadPreviousPassingCi,
    };
    if (failed !== null) {
      ci = { ...base, kind: 'ci-failing', failed, pending: pending ?? [], github: merge.github };
    } else if (merge.github.kind === 'refused') {
      ci = { ...base, kind: 'ci-github-rejected', failed: [], pending: pending ?? [], github: merge.github };
    } else if (pending !== null) {
      ci = { ...base, kind: 'ci-pending', failed: [], pending };
    } else {
      ci = { ...base, kind: 'ci-clean', failed: [], pending: [], github: merge.github };
    }
  }
  return {
    kind: 'open',
    context: args.context,
    facts,
    threads,
    ci,
    reviewAutomationRunning: checks.checks.some(
      (check) => check.kind === 'pending'
        && AUTOMATION_TOKENS.some((token) => check.name.toLowerCase().includes(token)),
    ),
  };
}

function conflictBlocker(row) {
  return row.kind === 'open'
    && (row.facts.mergeable === 'CONFLICTING'
      || row.facts.mergeStateStatus === 'DIRTY'
      || row.facts.mergeStateStatus === 'CONFLICTING')
    ? { kind: 'merge-conflicts', pr: row.context, facts: row.facts }
    : null;
}

function threadBlocker(row) {
  if (row.kind !== 'open') return null;
  const threads = nonEmpty(row.threads);
  return threads === null ? null : { kind: 'review-threads', pr: row.context, threads };
}

function ciBlocker(row) {
  return row.kind === 'open' && (row.ci.kind === 'ci-failing' || row.ci.kind === 'ci-github-rejected')
    ? { kind: 'failing-checks', pr: row.context, ci: row.ci }
    : null;
}

function gateReason(row, allowDraft) {
  if (row.kind === 'merged') return null;
  if (row.kind === 'closed') return 'closed-without-merge';
  if (row.facts.isDraft && !allowDraft) return 'draft-pr';
  return row.facts.reviewDecision === 'CHANGES_REQUESTED' ? 'changes-requested' : null;
}

function gateBlocker(row, allowDraft) {
  const reason = gateReason(row, allowDraft);
  return reason === null || (reason === 'draft-pr' && row.kind === 'open' && row.ci.kind === 'ci-pending')
    ? null
    : { kind: 'merge-gate', pr: row.context, reason };
}

function readyContribution(row, allowDraft) {
  if (row.kind === 'merged') {
    return { kind: 'merged-pr', context: row.context, mergedAt: row.facts.mergedAt };
  }
  if (
    row.kind !== 'open'
    || row.ci.kind !== 'ci-clean'
    || row.threads.length !== 0
    || conflictBlocker(row) !== null
    || gateReason(row, allowDraft) !== null
  ) return null;
  const reviewDecisionValue = row.facts.reviewDecision;
  if (reviewDecisionValue === 'CHANGES_REQUESTED') return null;
  return {
    kind: 'ready-pr',
    context: row.context,
    proof: {
      mergeability: 'clear',
      threads: [],
      ci: row.ci,
      gate: {
        state: 'OPEN',
        reviewDecision: reviewDecisionValue,
        draft: row.facts.isDraft ? 'draft-allowed' : 'not-draft',
      },
    },
  };
}

function classifyPr(row, allowDraft = false) {
  for (const blocker of [
    conflictBlocker(row),
    threadBlocker(row),
    ciBlocker(row),
    gateBlocker(row, allowDraft),
  ]) {
    if (blocker !== null) return { kind: 'blocker', blocker };
  }
  if (row.kind === 'open' && row.ci.kind === 'ci-pending') {
    return { kind: 'waiting', frontier: row.context, pending: row.ci.pending };
  }
  const ready = readyContribution(row, allowDraft);
  if (ready === null) throw new Error('snapshot has no classified decision');
  return ready.kind === 'merged-pr'
    ? { kind: 'merged', pr: ready }
    : { kind: 'ready', pr: ready };
}

function selectTierMajorStackDecision(rows, allowDraft = false) {
  for (const tier of [conflictBlocker, threadBlocker, ciBlocker]) {
    for (const row of rows) {
      const blocker = tier(row);
      if (blocker !== null) return { kind: 'blocker', blocker };
    }
  }
  for (const row of rows) {
    const blocker = gateBlocker(row, allowDraft);
    if (blocker !== null) return { kind: 'blocker', blocker };
  }
  for (const row of rows) {
    if (row.kind === 'open' && row.ci.kind === 'ci-pending') {
      return { kind: 'waiting', frontier: row.context, pending: row.ci.pending };
    }
  }
  const prs = nonEmpty(
    rows
      .map((row) => readyContribution(row, allowDraft))
      .filter((row) => row !== null),
  );
  if (prs === null || prs.length !== rows.length) throw new Error('stack has no classified decision');
  return { kind: 'clear', prs };
}

const queryBackoffSeconds = (interval, failures) => Math.min(Math.max(interval, 60) * 2 ** (failures - 1), 300);

function verdictFactory(clock, mode) {
  let sequence = 0;
  function stamp(payload, override) {
    return {
      schemaVersion: SCHEMA_VERSION,
      sequence: (sequence += 1),
      observedAt: clock.observedAt(),
      mode: override ?? mode,
      ...payload,
    };
  }
  return stamp;
}

function blockerVerdict(stamp, blocker) {
  switch (blocker.kind) {
    case 'merge-conflicts':
      return stamp({ kind: 'BLOCKER', terminal: true, exitCode: 2, blocker });
    case 'review-threads':
      return stamp({ kind: 'BLOCKER', terminal: true, exitCode: 3, blocker });
    case 'failing-checks':
      return stamp({ kind: 'BLOCKER', terminal: true, exitCode: 4, blocker });
    case 'merge-gate':
      return stamp({ kind: 'BLOCKER', terminal: true, exitCode: 6, blocker });
    default:
      throw new Error(`unknown blocker kind: ${blocker.kind}`);
  }
}

function statusQueryVerdict(stamp, failures, failure) {
  return stamp({
    kind: 'BLOCKER',
    terminal: true,
    exitCode: 7,
    blocker: { kind: 'status-query', failures, failure },
  });
}

const deadlinePassed = (started, options, now) => options.timeout > 0 && now - started >= options.timeout;

async function pollUntilTerminal(args) {
  let failures = 0;
  const started = args.dependencies.clock.now();
  const sleep = async (seconds) => {
    const remaining = args.options.timeout > 0
      ? Math.max(0, args.options.timeout - (args.dependencies.clock.now() - started))
      : seconds;
    await args.dependencies.clock.sleep(Math.min(seconds, remaining));
  };
  while (true) {
    let result;
    try {
      result = await args.step();
      failures = 0;
    } catch (error) {
      if (!(error instanceof WatcherQueryError)) throw error;
      failures += 1;
      if (!error.failure.retryable || failures >= args.options.maxQueryErrors) {
        return statusQueryVerdict(args.stamp, failures, error.failure);
      }
      const retryInSeconds = queryBackoffSeconds(args.options.interval, failures);
      args.dependencies.emit(args.stamp({
        kind: 'RETRY',
        terminal: false,
        failure: error.failure,
        consecutiveFailures: failures,
        retryInSeconds,
      }));
      if (deadlinePassed(started, args.options, args.dependencies.clock.now())) {
        return args.stamp({
          kind: 'TIMEOUT',
          terminal: true,
          exitCode: 5,
          reason: { kind: 'status-unavailable', failure: error.failure },
        });
      }
      await sleep(retryInSeconds);
      continue;
    }
    if (result.kind === 'terminal') return result.verdict;
    if (result.kind === 'sleep') {
      if (result.onDeadline !== undefined && deadlinePassed(started, args.options, args.dependencies.clock.now())) {
        return result.onDeadline();
      }
      await sleep(result.seconds);
    }
  }
}

// Local addition: stamp each row with its own observation time so a stack or
// queue summary keeps per-PR timestamps instead of only the emission time.
function withObservedAt(snapshot, clock) {
  return { ...snapshot, observedAt: clock.observedAt() };
}

async function runSimple(args) {
  const stamp = verdictFactory(args.dependencies.clock, args.mode);
  const step = async () => {
    const rows = [];
    for (const context of args.contexts) {
      const snapshot = await readSnapshot({
        reader: args.dependencies.reader,
        context,
        pendingHistory: 'include',
        allowDraft: args.options.allowDraft,
      });
      rows.push(withObservedAt(snapshot, args.dependencies.clock));
    }
    const complete = nonEmpty(rows);
    if (complete === null) throw new Error('watch context cannot be empty');
    if (args.statusOnly) {
      return {
        kind: 'terminal',
        verdict: stamp({
          kind: 'STATUS',
          terminal: true,
          exitCode: 0,
          reason: 'status-only',
          rows: complete,
        }),
      };
    }
    if (args.mode === 'queued-stack') throw new Error('queued-stack requires status-only in the simple runner');
    if (args.mode === 'stack') {
      args.dependencies.emit(
        stamp({ kind: 'STATUS', terminal: false, reason: 'poll', rows: complete }, args.mode),
      );
    }
    const decision = args.mode === 'single'
      ? classifyPr(complete[0], args.options.allowDraft)
      : selectTierMajorStackDecision(complete, args.options.allowDraft);
    if (decision.kind === 'blocker') {
      return { kind: 'terminal', verdict: blockerVerdict(stamp, decision.blocker) };
    }
    if (decision.kind === 'ready' || decision.kind === 'merged') {
      return {
        kind: 'terminal',
        verdict: stamp({
          kind: 'READY',
          terminal: true,
          exitCode: 0,
          scope: { kind: 'single', pr: decision.pr },
        }, args.mode),
      };
    }
    if (decision.kind === 'clear') {
      return {
        kind: 'terminal',
        verdict: stamp({
          kind: 'READY',
          terminal: true,
          exitCode: 0,
          scope: { kind: 'stack', prs: decision.prs },
        }, args.mode),
      };
    }
    args.dependencies.emit(
      stamp({
        kind: 'WAITING',
        terminal: false,
        frontier: decision.frontier,
        reason: { kind: 'pending-checks', pending: decision.pending },
      }),
    );
    return {
      kind: 'sleep',
      seconds: args.options.interval,
      onDeadline: () => stamp({
        kind: 'TIMEOUT',
        terminal: true,
        exitCode: 5,
        reason: { kind: 'pending-checks', pending: decision.pending },
      }),
    };
  };
  return pollUntilTerminal({
    dependencies: args.dependencies,
    options: args.options,
    stamp,
    step,
  });
}

function createQueueState(queue, now) {
  return {
    queue,
    snapshots: new Map(),
    work: { kind: 'whole-stack-sweep', remaining: queue },
    nextSweepAt: now,
    frontier: null,
    lastWaitKey: null,
    startedAt: now,
  };
}

const orderedRows = (state) => state.queue.flatMap((context) => {
  const row = state.snapshots.get(context.number);
  return row === undefined ? [] : [row];
});
const activeRows = (state) => orderedRows(state).filter((row) => row.kind !== 'merged');

function planQueue(state, now) {
  if (state.work !== null) return state;
  if (state.snapshots.size === 0 || now >= state.nextSweepAt) {
    const remaining = nonEmpty(
      state.queue.filter((context) => state.snapshots.get(context.number)?.kind !== 'merged'),
    );
    if (remaining !== null) return { ...state, work: { kind: 'whole-stack-sweep', remaining } };
  }
  const frontier = activeRows(state)[0]?.context;
  return frontier === undefined ? state : { ...state, work: { kind: 'frontier-poll', frontier } };
}

function applyQueueSnapshot(state, snapshot, now, options) {
  if (state.work === null) throw new Error('queue has no read in flight');
  const snapshots = new Map(state.snapshots);
  snapshots.set(snapshot.context.number, snapshot);
  const base = { ...state, snapshots };
  if (state.work.kind === 'frontier-poll') {
    return { state: { ...base, work: null }, completedSweepRows: null };
  }
  const [head, ...tail] = state.work.remaining;
  if (head.number !== snapshot.context.number) throw new Error('snapshot does not match sweep head');
  const remaining = nonEmpty(tail);
  if (remaining !== null) {
    return {
      state: { ...base, work: { kind: 'whole-stack-sweep', remaining } },
      completedSweepRows: null,
    };
  }
  const rows = nonEmpty(state.queue.flatMap((context) => {
    const row = snapshots.get(context.number);
    return row === undefined ? [] : [row];
  }));
  if (rows === null || rows.length !== state.queue.length) {
    throw new Error('sweep completed without every snapshot');
  }
  return {
    state: { ...base, work: null, nextSweepAt: now + options.sweepInterval },
    completedSweepRows: rows,
  };
}

function evaluateQueue(state, now, options) {
  const active = activeRows(state);
  if (active.length === 0) {
    const merged = nonEmpty(orderedRows(state).flatMap((row) => (row.kind === 'merged'
      ? [{ kind: 'merged-pr', context: row.context, mergedAt: row.facts.mergedAt }]
      : [])));
    if (merged === null) throw new Error('empty queue cannot complete');
    return { kind: 'complete', state, merged };
  }
  const rows = nonEmpty(active);
  if (rows === null) throw new Error('active queue cannot be empty');
  const decision = selectTierMajorStackDecision(rows, options.allowDraft);
  if (decision.kind === 'blocker') return { kind: 'blocker', state, blocker: decision.blocker };
  const frontier = rows[0].context;
  if (state.frontier !== null && state.frontier.number !== frontier.number) {
    return {
      kind: 'advance',
      state: { ...state, frontier, lastWaitKey: null },
      merged: state.frontier,
      frontier,
      remaining: active.length,
    };
  }
  if (deadlinePassed(state.startedAt, options, now)) {
    return {
      kind: 'timeout',
      state: { ...state, frontier },
      frontier,
      unmergedCount: active.length,
    };
  }
  const row = rows[0];
  const pending = row.kind === 'open' && row.ci.kind === 'ci-pending' ? row.ci.pending : null;
  const reason = pending === null
    ? { kind: 'merge-queue', unmergedCount: active.length }
    : { kind: 'pending-checks', pending };
  const key = reason.kind === 'pending-checks'
    ? `pending:${frontier.number}:${reason.pending.length}`
    : `queue:${frontier.number}:${reason.unmergedCount}`;
  return {
    kind: 'waiting',
    state: { ...state, frontier, lastWaitKey: key },
    frontier,
    reason,
    emit: state.lastWaitKey !== key,
  };
}

async function runQueued(args) {
  let state = createQueueState(args.contexts, args.dependencies.clock.now());
  const stamp = verdictFactory(args.dependencies.clock, 'queued-stack');
  args.dependencies.emit(stamp({ kind: 'QUEUE', terminal: false, queue: args.contexts }));
  const step = async () => {
    state = planQueue(state, args.dependencies.clock.now());
    if (state.work === null) {
      const complete = evaluateQueue(state, args.dependencies.clock.now(), args.options);
      if (complete.kind !== 'complete') throw new Error('queue has no work while active');
      return {
        kind: 'terminal',
        verdict: stamp({
          kind: 'COMPLETE',
          terminal: true,
          exitCode: 0,
          queue: state.queue,
          merged: complete.merged,
        }),
      };
    }
    const context = state.work.kind === 'whole-stack-sweep'
      ? state.work.remaining[0]
      : state.work.frontier;
    const snapshot = withObservedAt(await readSnapshot({
      reader: args.dependencies.reader,
      context,
      pendingHistory: 'omit',
      allowDraft: args.options.allowDraft,
    }), args.dependencies.clock);
    const applied = applyQueueSnapshot(
      state,
      snapshot,
      args.dependencies.clock.now(),
      args.options,
    );
    state = applied.state;
    if (applied.completedSweepRows !== null) {
      args.dependencies.emit(
        stamp({
          kind: 'STATUS',
          terminal: false,
          reason: 'whole-stack-sweep',
          rows: applied.completedSweepRows,
        }),
      );
    }
    if (state.work !== null) return { kind: 'continue' };
    const evaluation = evaluateQueue(state, args.dependencies.clock.now(), args.options);
    state = evaluation.state;
    switch (evaluation.kind) {
      case 'complete':
        return {
          kind: 'terminal',
          verdict: stamp({
            kind: 'COMPLETE',
            terminal: true,
            exitCode: 0,
            queue: state.queue,
            merged: evaluation.merged,
          }),
        };
      case 'blocker':
        return { kind: 'terminal', verdict: blockerVerdict(stamp, evaluation.blocker) };
      case 'advance':
        args.dependencies.emit(
          stamp({
            kind: 'ADVANCE',
            terminal: false,
            merged: evaluation.merged,
            frontier: evaluation.frontier,
            remaining: evaluation.remaining,
          }),
        );
        return { kind: 'continue' };
      case 'timeout':
        return {
          kind: 'terminal',
          verdict: stamp({
            kind: 'TIMEOUT',
            terminal: true,
            exitCode: 5,
            reason: {
              kind: 'queued-stack',
              frontier: evaluation.frontier,
              unmergedCount: evaluation.unmergedCount,
            },
          }),
        };
      case 'waiting':
        if (evaluation.emit) {
          args.dependencies.emit(
            stamp({
              kind: 'WAITING',
              terminal: false,
              frontier: evaluation.frontier,
              reason: evaluation.reason,
            }),
          );
        }
        return { kind: 'sleep', seconds: args.options.interval };
      default:
        throw new Error(`unknown queue evaluation: ${evaluation.kind}`);
    }
  };
  return pollUntilTerminal({
    dependencies: args.dependencies,
    options: args.options,
    stamp,
    step,
  });
}

const renderJson = (verdict) => `${JSON.stringify(verdict)}\n`;

function ciCell(row) {
  if (row.kind !== 'open') return '\u2014';
  const was = row.ci.hadPreviousPassingCi ? ', was ✅' : '';
  switch (row.ci.kind) {
    case 'ci-clean':
      return '✅';
    case 'ci-pending':
      return `⏳ ${row.ci.pending.length} pending${was}`;
    case 'ci-failing':
      return `❌ ${row.ci.failed.length} failed${row.ci.pending.length ? `, ${row.ci.pending.length} pending` : ''}${was}`;
    case 'ci-github-rejected':
      return `❌ GitHub reports failing checks${was}`;
    default:
      return '';
  }
}

function reviewCell(row) {
  if (row.kind !== 'open') return '\u2014';
  const open = row.threads.length;
  return row.reviewAutomationRunning
    ? (open ? `🤖 running, ${open} open` : '🤖 running')
    : (open ? `📝 ${open} open` : '✅');
}

function mergeCell(row) {
  if (row.kind === 'merged') return '✅ merged';
  if (row.kind === 'closed') return '❌ closed';
  if (row.facts.isDraft) return '⏸ draft';
  if (row.facts.reviewDecision === 'CHANGES_REQUESTED') return '⚠️ changes requested';
  return row.facts.mergeable === 'CONFLICTING'
    || row.facts.mergeStateStatus === 'DIRTY'
    || row.facts.mergeStateStatus === 'CONFLICTING'
    ? '⚠️ conflict'
    : '✅';
}

function renderStatusTable(rows) {
  const lines = ['| PR | CI | Review | Merge |', '| --- | --- | --- | --- |'];
  for (const row of rows) {
    const url = `https://github.com/${row.context.owner}/${row.context.repo}/pull/${row.context.number}`;
    lines.push(`| [#${row.context.number}](${url}) | ${ciCell(row)} | ${reviewCell(row)} | ${mergeCell(row)} |`);
  }
  return `${lines.join('\n')}\n`;
}

function sanitizeText(value) {
  return String(value ?? '')
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '')
    .replace(/[\x00-\x1f\x7f-\x9f]/g, '');
}

function threadLine(thread) {
  const comment = thread.firstComment;
  const path = comment?.path ? sanitizeText(comment.path) : 'None';
  const authorLogin = comment?.authorLogin ? sanitizeText(comment.authorLogin) : 'None';
  const bodyLine = (comment?.body ?? '').split(/\r?\n/, 1)[0] ?? '';
  const sanitizedBody = sanitizeText(bodyLine).slice(0, 180);
  return [
    sanitizeText(thread.id),
    path,
    comment?.line ?? 'None',
    authorLogin,
    `isBugBot=${thread.isBugbot}`,
    `bugbotReviewPasses=${thread.bugbotReviewPasses}`,
    sanitizedBody,
  ].join(' ');
}

function renderBlocker(blocker) {
  switch (blocker.kind) {
    case 'merge-conflicts':
      return [
        'BLOCKER: merge-conflicts',
        `pr=${blocker.pr.number}`,
        `mergeable=${blocker.facts.mergeable}`,
        `mergeStateStatus=${blocker.facts.mergeStateStatus}`,
        'action=resolve merge conflicts before waiting for CI',
      ].join('\n');
    case 'review-threads':
      return [
        'BLOCKER: review-threads',
        `pr=${blocker.pr.number}`,
        `unresolved=${blocker.threads.length}`,
        ...blocker.threads.map(threadLine),
      ].join('\n');
    case 'failing-checks': {
      const failed = blocker.ci.kind === 'ci-failing' ? blocker.ci.failed : [];
      const details = failed.map(
        (check) => [
          sanitizeText(check.name),
          sanitizeText(check.reportedState),
          sanitizeText(check.description),
          sanitizeText(check.link),
        ].join(' '),
      );
      if (blocker.ci.kind === 'ci-github-rejected') {
        details.push(
          `mergeStateStatus=${blocker.ci.github.mergeStateStatus}`,
          `headRollupState=${blocker.ci.github.headRollupState}`,
        );
      }
      return [
        'BLOCKER: failing-checks',
        `pr=${blocker.pr.number}`,
        `failed=${failed.length}`,
        ...details,
      ].join('\n');
    }
    case 'merge-gate': {
      const action = blocker.reason === 'closed-without-merge'
        ? 'restore or remove the closed PR from the queued stack'
        : blocker.reason === 'draft-pr'
          ? 'mark the PR ready for review before waiting for the merge queue'
          : 'resolve the changes-requested review before waiting for the merge queue';
      return [
        `BLOCKER: ${blocker.reason}`,
        `pr=${blocker.pr.number}`,
        `action=${action}`,
      ].join('\n');
    }
    case 'status-query':
      return [
        'BLOCKER: status-query',
        `failures=${blocker.failures}`,
        `detail=${sanitizeText(blocker.failure?.detail)}`,
        'action=verify current PR context, GitHub authentication, and API availability, then rearm',
      ].join('\n');
    default:
      return '';
  }
}

function renderPretty(verdict) {
  switch (verdict.kind) {
    case 'QUEUE':
      return `QUEUE: captured ${verdict.queue.length} PR${verdict.queue.length === 1 ? '' : 's'} bottom-to-top: ${verdict.queue.map((pr) => `#${pr.number}`).join(',')}\n`;
    case 'STATUS':
      return renderStatusTable(verdict.rows);
    case 'WAITING':
      return verdict.reason.kind === 'pending-checks'
        ? `WAITING: frontier=#${verdict.frontier.number}; ${verdict.reason.pending.length} check${verdict.reason.pending.length === 1 ? '' : 's'} pending\n`
        : `WAITING: frontier=#${verdict.frontier.number} is blocker-free; waiting for merge queue (${verdict.reason.unmergedCount} PR${verdict.reason.unmergedCount === 1 ? '' : 's'} unmerged)\n`;
    case 'ADVANCE':
      return `ADVANCE: merged #${verdict.merged.number}; next=#${verdict.frontier.number}; remaining=${verdict.remaining}\n`;
    case 'RETRY':
      return `RETRY: GitHub status query failed; retrying in ${verdict.retryInSeconds}s\ndetail=${sanitizeText(verdict.failure?.detail)}\n`;
    case 'BLOCKER':
      return `${renderBlocker(verdict.blocker)}\n`;
    case 'READY': {
      const detail = verdict.scope.kind === 'single' && verdict.scope.pr.kind === 'ready-pr'
        ? `\nmergeStateStatus=${verdict.scope.pr.proof.ci.github.mergeStateStatus}\nreviewDecision=${verdict.scope.pr.proof.gate.reviewDecision}\nisDraft=${verdict.scope.pr.proof.gate.draft === 'draft-allowed'}${verdict.scope.pr.proof.gate.draft === 'draft-allowed' ? '\nnote=draft allowed (--allow-draft); leave draft \u2014 do not mark ready' : ''}`
        : '';
      return `READY: no merge conflicts, no unresolved review threads, no failing or pending checks${detail}\n`;
    }
    case 'COMPLETE':
      return `COMPLETE: queued stack merged (${verdict.queue.length} PR${verdict.queue.length === 1 ? '' : 's'})\n`;
    case 'TIMEOUT':
      if (verdict.reason.kind === 'pending-checks') return 'TIMEOUT: checks still pending\n';
      if (verdict.reason.kind === 'status-unavailable') return 'TIMEOUT: GitHub status remained unavailable\n';
      return `TIMEOUT: queued stack still has ${verdict.reason.unmergedCount} PR${verdict.reason.unmergedCount === 1 ? '' : 's'} unmerged; frontier=#${verdict.reason.frontier.number}\n`;
    default:
      return '';
  }
}

const HELP_TEXT = `Usage: pr-queue-watch [options]

Watch one pull request, a connected stack, or an immutable queued stack.
JSON (NDJSON while polling) is the default; --pretty renders human text.
Read-only: never merges, comments, reviews, retargets, or pushes.

Options:
  --owner <owner>              GitHub repository owner
  --repo <repo>                GitHub repository name
  --pr <number>                pull request number
  --stack                      watch the connected open stack
  --queued-stack               watch the captured stack until all PRs merge
  --stack-prs <n,...>          frozen bottom-to-top queue (queued mode only)
  --interval <seconds>         poll interval (default: 60)
  --sweep-interval <seconds>   whole-stack sweep interval (default: 300)
  --timeout <seconds>          deadline; 0 disables it (default: 0)
  --max-query-errors <count>   consecutive query-error budget (default: 5)
  --status-only                print one status table and exit 0
  --allow-draft                do not treat a draft as a merge gate
  --pretty                     render human text instead of JSON
  -h, --help                   display help for command
`;

function invalidOption(label, value, reason) {
  return new CliExit(64, `option '${label}' argument '${value}' is invalid${reason ? `. ${reason}` : ''}`);
}

function positiveNumber(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) throw new Error('must be greater than zero');
  return parsed;
}

function nonNegativeNumber(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new Error('must be zero or greater');
  return parsed;
}

function positiveInteger(value) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error('must be a positive integer');
  return parsed;
}

function prNumber(value) {
  try {
    return parsePrNumber(Number(value.replace(/^#/, '')));
  } catch {
    throw new Error('must be a positive integer');
  }
}

function repoSegment(value) {
  if (!/^[A-Za-z0-9_.][A-Za-z0-9_.-]*$/.test(value)) {
    throw new Error('must be a GitHub owner or repository segment');
  }
  return value;
}

function stackPrList(value) {
  const numbers = value.split(',').map((part) => prNumber(part.trim()));
  if (new Set(numbers).size !== numbers.length) throw new Error('contains a duplicate PR');
  const parsed = nonEmpty(numbers);
  if (parsed === null) throw new Error('cannot be empty');
  return parsed;
}

function parseArgs(argv, io) {
  const options = {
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
  };
  let stack = false;
  let queuedStack = false;
  const valueOptions = {
    '--owner': { label: '--owner <owner>', parse: repoSegment, apply: (value) => { options.owner = value; } },
    '--repo': { label: '--repo <repo>', parse: repoSegment, apply: (value) => { options.repo = value; } },
    '--pr': { label: '--pr <number>', parse: prNumber, apply: (value) => { options.pr = value; } },
    '--stack-prs': { label: '--stack-prs <n,...>', parse: stackPrList, apply: (value) => { options.stackPrs = value; } },
    '--interval': { label: '--interval <seconds>', parse: positiveNumber, apply: (value) => { options.polling.interval = value; } },
    '--sweep-interval': { label: '--sweep-interval <seconds>', parse: positiveNumber, apply: (value) => { options.polling.sweepInterval = value; } },
    '--timeout': { label: '--timeout <seconds>', parse: nonNegativeNumber, apply: (value) => { options.polling.timeout = value; } },
    '--max-query-errors': { label: '--max-query-errors <count>', parse: positiveInteger, apply: (value) => { options.polling.maxQueryErrors = value; } },
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '-h' || token === '--help') {
      io.stdout(HELP_TEXT);
      throw new CliExit(0, '', false);
    }
    let name = token;
    let inlineValue;
    if (token.startsWith('--') && token.includes('=')) {
      const split = token.indexOf('=');
      name = token.slice(0, split);
      inlineValue = token.slice(split + 1);
    }
    if (Object.prototype.hasOwnProperty.call(valueOptions, name)) {
      const spec = valueOptions[name];
      let value = inlineValue;
      if (value === undefined) {
        if (index + 1 >= argv.length || argv[index + 1].startsWith('--')) {
          throw new CliExit(64, `option '${spec.label}' argument missing`);
        }
        index += 1;
        value = argv[index];
      }
      let parsed;
      try {
        parsed = spec.parse(value);
      } catch (error) {
        throw invalidOption(spec.label, value, error instanceof Error ? error.message : String(error));
      }
      spec.apply(parsed);
      continue;
    }
    if (['--stack', '--queued-stack', '--status-only', '--allow-draft', '--pretty'].includes(name)) {
      if (inlineValue !== undefined) throw new CliExit(64, `option '${name}' does not take a value`);
      if (name === '--stack') stack = true;
      else if (name === '--queued-stack') queuedStack = true;
      else if (name === '--status-only') options.statusOnly = true;
      else if (name === '--allow-draft') options.polling.allowDraft = true;
      else if (name === '--pretty') options.pretty = true;
      continue;
    }
    throw new CliExit(64, `unknown option '${token}'`);
  }
  if (stack && queuedStack) {
    throw new CliExit(64, "option '--stack' cannot be used with option '--queued-stack'");
  }
  if (options.stackPrs.length > 0 && !queuedStack) {
    throw new CliExit(64, '--stack-prs requires --queued-stack');
  }
  options.mode = queuedStack ? 'queued-stack' : stack ? 'stack' : 'single';
  return options;
}

function realRuntime() {
  return {
    reader: new GhGitHubReader(),
    clock: {
      now: () => performance.now() / 1000,
      observedAt: () => new Date().toISOString(),
      sleep: async (seconds) => {
        await delay(seconds * 1000);
      },
    },
    stdout: (value) => process.stdout.write(value),
    stderr: (value) => process.stderr.write(value),
  };
}

async function main(argv, runtime = realRuntime()) {
  let options;
  try {
    options = parseArgs(argv, runtime);
  } catch (error) {
    if (!(error instanceof CliExit)) throw error;
    if (error.printError) runtime.stderr(`error: ${error.message}\n`);
    return error.exitCode === 0 ? 0 : 64;
  }
  if (options.polling.timeout > 0 && typeof runtime.reader?.setCommandTimeoutMs === 'function') {
    runtime.reader.setCommandTimeoutMs(
      Math.max(250, Math.min(DEFAULT_COMMAND_TIMEOUT_MS, Math.ceil(options.polling.timeout * 1000))),
    );
  }
  const render = options.pretty ? renderPretty : renderJson;
  const emit = (verdict) => runtime.stdout(render(verdict));
  let contexts;
  try {
    const seed = await resolveContext({
      reader: runtime.reader,
      owner: options.owner,
      repo: options.repo,
      pr: options.pr ?? options.stackPrs[0] ?? null,
    });
    contexts = nonEmpty(options.stackPrs.map((number) => ({ ...seed, number })))
      ?? (options.mode === 'single'
        ? [seed]
        : await discoverStack(runtime.reader, seed));
  } catch (error) {
    if (!(error instanceof WatcherQueryError)) throw error;
    const verdict = statusQueryVerdict(
      verdictFactory(runtime.clock, options.mode),
      1,
      error.failure,
    );
    runtime.stdout(render(verdict));
    return verdict.exitCode;
  }
  const dependencies = { reader: runtime.reader, clock: runtime.clock, emit };
  const verdict = options.mode === 'queued-stack' && !options.statusOnly
    ? await runQueued({ dependencies, contexts, options: options.polling })
    : await runSimple({
      dependencies,
      contexts,
      mode: options.mode,
      statusOnly: options.statusOnly,
      options: options.polling,
    });
  runtime.stdout(render(verdict));
  return verdict.exitCode;
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  }, (error) => {
    process.stderr.write(`error: ${error instanceof Error ? error.stack || error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}

module.exports = {
  SCHEMA_VERSION,
  DEFAULT_COMMAND_TIMEOUT_MS,
  MAX_PAGINATION_PAGES,
  CliExit,
  ChecksUnavailable,
  GhGitHubReader,
  WatcherQueryError,
  run,
  assessGitHubMerge,
  buildReviewThreads,
  classifyPr,
  createQueueState,
  discoverStack,
  evaluateQueue,
  main,
  mapRollupNode,
  nonEmpty,
  orderStack,
  parseArgs,
  parseFastCheck,
  parsePrNumber,
  parsePrUrl,
  parsePullRequest,
  parseRemote,
  parseReviewThreadPage,
  planQueue,
  queryBackoffSeconds,
  readSnapshot,
  renderJson,
  renderPretty,
  renderStatusTable,
  resolveChecks,
  resolveContext,
  resolveReviewThreads,
  runQueued,
  runSimple,
  selectTierMajorStackDecision,
  statusQueryVerdict,
  applyQueueSnapshot,
  verdictFactory,
};

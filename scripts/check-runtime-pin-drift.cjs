'use strict';

/**
 * Runtime pin drift 检测：比对 setup-registry.json 中的 pinned 组件版本与上游最新版本。
 *
 * 传感器契约（见 docs/contracts/runtime-pin-drift.md）：
 *   exit 0 = 全部 blocking 检查 fresh
 *   exit 1 = 存在 blocking drift（npm/PyPI/crates 版本漂移，或 registry 内部 pin 不一致）
 *   exit 2 = 环境失败（registry 不可读，或任一 blocking 上游查询失败）
 *
 * GitHub advisory 检查（silicon tag、ast-grep-skill commit）只报告不阻断：
 *   commit pin 跟随 main HEAD，几乎恒为 drift，恒红传感器等于没有传感器。
 *
 * 用法：node scripts/check-runtime-pin-drift.cjs [--json] [--timeout-ms N]
 */

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_REGISTRY = path.join(__dirname, '..', 'skills', 'spec-runtime-setup', 'setup-registry.json');
const NPM_BASE = process.env.SPEC_FIRST_NPM_REGISTRY_BASE || 'https://registry.npmjs.org';
const PYPI_BASE = 'https://pypi.org/pypi';
const CRATES_BASE = 'https://crates.io/api/v1/crates';
const GITHUB_BASE = 'https://api.github.com';
const USER_AGENT = 'spec-first-pin-drift-check';
const SEMVER_RE = /^\d+\.\d+\.\d+$/;

function semverDiff(pinned, latest) {
  if (pinned === latest) return 'none';
  // 预发布版本（如 PyPI latest 落在 0.9.131rc1）不构成可行动的漂移信号：
  // 要求 pin 跟进预发布只会制造假阳性红灯，等稳定版发布后本函数自然报出。
  // 该守卫必须在数值解析之前，因为 "131rc1" 会在 split 后变 NaN。
  if (/^v?\d+\.\d+\.\d+[-.+]?(rc|beta|alpha|dev|a|b|pre)/i.test(String(latest))) return 'none';
  const a = String(pinned).split('.').map(Number);
  const b = String(latest).split('.').map(Number);
  if (a.some(Number.isNaN) || b.some(Number.isNaN) || a.length !== 3 || b.length !== 3) return null;
  for (let i = 0; i < 3; i += 1) {
    if (b[i] > a[i]) return ['major', 'minor', 'patch'][i];
    if (b[i] < a[i]) return 'newer-local-pin';
  }
  return 'none';
}

// 从 registry 结构化字段与安装命令字符串中提取全部 pin。纯函数，供单测复用。
function extractPins(registry) {
  const pins = [];
  const toolsById = Object.fromEntries(registry.tools.map((entry) => [entry.id, entry]));
  for (const id of ['sequential-thinking', 'context7']) {
    const resolved = toolsById[id] && toolsById[id].resolved_dependency;
    if (!resolved || !SEMVER_RE.test(String(resolved.version))) {
      throw new Error(`registry tool "${id}" 缺少 resolved_dependency.version 或非 semver`);
    }
    pins.push({ id, kind: 'npm-package', package: resolved.package, version: resolved.version, blocking: true });
  }

  for (const dep of registry.external_dependencies || []) {
    if (dep.ecosystem === 'npm') {
      pins.push({ id: dep.id, kind: 'npm-package', package: dep.package, version: dep.version, blocking: true });
    } else if (dep.ecosystem === 'pypi') {
      pins.push({ id: dep.id, kind: 'pypi-package', package: dep.package, version: dep.version, blocking: true });
    }
  }

  const helpersById = Object.fromEntries((registry.helpers || []).map((entry) => [entry.id, entry]));
  const helperCommands = [];
  for (const [helperId, helper] of Object.entries(helpersById)) {
    for (const [platform, override] of Object.entries(helper.platform_overrides || {})) {
      const command = override && override.installation && override.installation.command;
      if (typeof command === 'string') helperCommands.push({ helperId, platform, command });
    }
  }

  const distinct = (values) => [...new Set(values)];
  // 多平台/多通道版本集合收敛为 pin；集合不一致时保留 pinConflict，
  // 由 checkPin 判为 blocking pin-inconsistent——静默丢 pin 会让坏 registry 报 fresh。
  const resolvePinVersion = (values) => ({
    version: values[0],
    ...(values.length > 1 ? { pinConflict: values } : {}),
  });

  const agentBrowserCmds = helperCommands.filter((entry) => entry.helperId === 'agent-browser');
  const agentBrowserVersions = distinct(agentBrowserCmds.map((entry) => (entry.command.match(/agent-browser@(\d+\.\d+\.\d+)/) || [])[1]).filter(Boolean));
  const agentBrowserTags = distinct(agentBrowserCmds.map((entry) => (entry.command.match(/agent-browser\/tree\/v(\d+\.\d+\.\d+)/) || [])[1]).filter(Boolean));
  if (agentBrowserVersions.length >= 1) {
    pins.push({
      id: 'agent-browser', kind: 'npm-package', package: 'agent-browser', blocking: true,
      ...resolvePinVersion(agentBrowserVersions),
      internalChannels: { npmSkillTag: agentBrowserTags },
    });
  }

  const skillsVersions = distinct(helperCommands.map((entry) => (entry.command.match(/skills@(\d+\.\d+\.\d+)/) || [])[1]).filter(Boolean));
  if (skillsVersions.length >= 1) {
    pins.push({ id: 'skills-cli', kind: 'npm-package', package: 'skills', blocking: true, ...resolvePinVersion(skillsVersions) });
  }

  const astGrepCmds = helperCommands.filter((entry) => entry.helperId === 'ast-grep');
  const astGrepNpm = distinct(astGrepCmds.map((entry) => (entry.command.match(/@ast-grep\/cli@(\d+\.\d+\.\d+)/) || [])[1]).filter(Boolean));
  const astGrepCargo = distinct(astGrepCmds.map((entry) => (entry.command.match(/ast-grep --version (\d+\.\d+\.\d+)/) || [])[1]).filter(Boolean));
  if (astGrepNpm.length >= 1) {
    pins.push({
      id: 'ast-grep', kind: 'npm-package', package: '@ast-grep/cli', blocking: true,
      ...resolvePinVersion(astGrepNpm),
      internalChannels: { cargo: astGrepCargo },
    });
  }

  const siliconTags = distinct(helperCommands.map((entry) => (entry.command.match(/silicon --tag (v\d+\.\d+\.\d+)/) || [])[1]).filter(Boolean));
  if (siliconTags.length >= 1) {
    pins.push({ id: 'silicon', kind: 'github-tag', repo: 'Aloxaf/silicon', blocking: false, ...resolvePinVersion(siliconTags) });
  }

  const skillCommits = distinct(helperCommands.map((entry) => (entry.command.match(/ast-grep\/agent-skill\/tree\/([0-9a-f]{40})/) || [])[1]).filter(Boolean));
  if (skillCommits.length >= 1) {
    pins.push({ id: 'ast-grep-skill', kind: 'github-commit', repo: 'ast-grep/agent-skill', blocking: false, ...resolvePinVersion(skillCommits) });
  }

  return pins;
}

async function fetchJson(url, { timeoutMs, headers }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...headers }, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLatest(kind, pin, options) {
  if (kind === 'npm') {
    const data = await fetchJson(`${NPM_BASE}/${encodeURIComponent(pin.package)}/latest`, options);
    return { latest: data.version };
  }
  if (kind === 'pypi') {
    const data = await fetchJson(`${PYPI_BASE}/${encodeURIComponent(pin.package)}/json`, options);
    return { latest: data.info.version };
  }
  if (kind === 'crates') {
    const data = await fetchJson(`${CRATES_BASE}/${encodeURIComponent(pin.package)}`, options);
    return { latest: data.crate && data.crate.max_stable_version };
  }
  if (kind === 'github-tags') {
    const data = await fetchJson(`${GITHUB_BASE}/repos/${pin.repo}/tags?per_page=5`, options);
    return { latest: Array.isArray(data) && data[0] ? data[0].name : null };
  }
  if (kind === 'github-commit') {
    const data = await fetchJson(`${GITHUB_BASE}/repos/${pin.repo}/commits/main`, options);
    return { latest: data && data.sha ? data.sha.slice(0, 40) : null };
  }
  throw new Error(`unknown upstream kind: ${kind}`);
}

function upstreamKindFor(pin, channel) {
  if (pin.kind === 'npm-package') return 'npm';
  if (pin.kind === 'pypi-package') return 'pypi';
  if (pin.kind === 'github-tag') return 'github-tags';
  if (pin.kind === 'github-commit') return 'github-commit';
  if (channel === 'crates') return 'crates';
  return null;
}

function classifyRow(row) {
  if (row.status === 'unknown') return 'unknown';
  if (row.status === 'pin-inconsistent') return 'pin-inconsistent';
  if (row.upstream && row.upstream.newerLocalPin) return 'newer-local-pin';
  if (row.kind === 'github-commit') {
    const matches = typeof row.latestShaMatches === 'boolean'
      ? row.latestShaMatches
      : String(row.latest || '').toLowerCase() === String(row.pinned || '').toLowerCase();
    return matches ? 'fresh' : 'drift';
  }
  const diff = semverDiff(row.pinned, row.latest);
  if (diff === 'none') return 'fresh';
  if (diff === null) return 'drift';
  return `drift-${diff}`;
}

// 检查 registry 内部多通道 pin 是否一致（如 agent-browser 的 npm 版本 vs GitHub skill tag）。
function internalChannelStatus(pin) {
  const channels = pin.internalChannels || {};
  const mismatched = Object.entries(channels)
    .filter(([, versions]) => Array.isArray(versions) && versions.length > 0 && !versions.every((v) => v === pin.version))
    .map(([name]) => name);
  return mismatched.length ? { status: 'pin-inconsistent', mismatched } : { status: 'ok' };
}

async function checkPin(pin, { timeoutMs, githubHeaders }) {
  const internal = internalChannelStatus(pin);
  const conflicts = [];
  if (pin.pinConflict) conflicts.push(`platform_overrides: ${pin.pinConflict.join(' vs ')}`);
  if (internal.status !== 'ok') conflicts.push(...internal.mismatched.map((name) => `channel ${name}`));
  const kind = upstreamKindFor(pin);
  const extraChecks = [];
  if (pin.id === 'ast-grep') extraChecks.push({ channel: 'crates', package: 'ast-grep' });

  const channels = [{ channel: kind ? kind.replace('github-', 'github:') : null, pin }];
  const results = [];
  for (const extra of extraChecks) {
    try {
      const { latest } = await fetchLatest('crates', { package: extra.package }, { timeoutMs, headers: { 'User-Agent': USER_AGENT } });
      results.push({ channel: 'crates', latest, status: semverDiff(pin.version, latest) === 'none' ? 'fresh' : 'drift' });
    } catch (error) {
      results.push({ channel: 'crates', latest: null, status: 'unknown', error: String(error.message || error) });
    }
  }

  let primary = { status: 'unknown', latest: null };
  if (kind) {
    try {
      const { latest } = await fetchLatest(kind, pin, { timeoutMs, headers: kind.startsWith('github') ? githubHeaders : {} });
      primary = { status: 'ok', latest };
    } catch (error) {
      primary = { status: 'unknown', error: String(error.message || error) };
    }
  }

  const latest = primary.latest;
  const row = {
    id: pin.id,
    blocking: pin.blocking,
    kind: pin.kind,
    package: pin.package || pin.repo,
    pinned: pin.version,
    latest: latest || null,
    status: primary.status === 'unknown' ? 'unknown' : 'checked',
    upstream: primary.status === 'unknown' ? { error: primary.error } : { raw: latest },
  };
  if (pin.kind === 'github-commit' && typeof latest === 'string') {
    row.latestShaMatches = latest.toLowerCase() === String(pin.version).toLowerCase();
  }
  if (latest && pin.kind !== 'github-commit' && semverDiff(pin.version, latest) === 'newer-local-pin') {
    row.upstream.newerLocalPin = true;
  }
  if (conflicts.length > 0) {
    row.status = 'pin-inconsistent';
    row.internalMismatch = conflicts;
  }

  const classified = classifyRow(row);
  row.status = classified;
  return { row, extraResults: results };
}

function buildReport(rows) {
  const isBlockingProblem = (row) => row.status.startsWith('drift')
    || row.status === 'pin-inconsistent'
    || row.status === 'newer-local-pin';
  const blockingRows = rows.filter((row) => row.blocking);
  const blockingDrift = blockingRows.filter(isBlockingProblem);
  const blockingUnknown = blockingRows.filter((row) => row.status === 'unknown');
  const advisoryDrift = rows.filter((row) => !row.blocking && row.status !== 'fresh' && row.status !== 'unknown');
  const advisoryUnknown = rows.filter((row) => !row.blocking && row.status === 'unknown');

  let exitCode = 0;
  if (blockingUnknown.length > 0) exitCode = 2;
  else if (blockingDrift.length > 0) exitCode = 1;

  return { exitCode, blockingDrift, blockingUnknown, advisoryDrift, advisoryUnknown };
}

function renderText(rows, report) {
  const width = { id: 16, pinned: 44, latest: 44 };
  const line = (id, pinned, latest, status) => `${String(id).padEnd(width.id)}  ${String(pinned).padEnd(width.pinned)}  ${String(latest).padEnd(width.latest)}  ${status}`;
  const out = [];
  out.push('component            pinned                                                  latest                                                  status');
  for (const row of rows) {
    const tag = row.blocking ? '' : ' (advisory)';
    out.push(line(row.id, row.pinned, row.latest || '-', `${row.status}${tag}`));
  }
  out.push('');
  out.push(`blocking drift: ${report.blockingDrift.length}, blocking unknown: ${report.blockingUnknown.length}, advisory drift: ${report.advisoryDrift.length}, advisory unknown: ${report.advisoryUnknown.length}`);
  out.push(`exit code contract: 0=fresh, 1=blocking drift, 2=environment failure (docs/contracts/runtime-pin-drift.md)`);
  return out.join('\n');
}

async function main(argv) {
  const args = argv.slice(2);
  const asJson = args.includes('--json');
  const timeoutIndex = args.indexOf('--timeout-ms');
  const timeoutMs = timeoutIndex >= 0 ? Number(args[timeoutIndex + 1]) : 15000;
  const registryPath = path.resolve(DEFAULT_REGISTRY);

  let pins;
  try {
    pins = extractPins(JSON.parse(fs.readFileSync(registryPath, 'utf8')));
  } catch (error) {
    console.error(`registry unreadable or malformed: ${error.message}`);
    process.exitCode = 2;
    return;
  }

  const githubHeaders = {};
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) githubHeaders.Authorization = `Bearer ${token}`;

  const rows = [];
  for (const pin of pins) {
    // eslint-disable-next-line no-await-in-loop -- 顺序请求，避免触发上游限流
    const { row, extraResults } = await checkPin(pin, { timeoutMs, githubHeaders });
    rows.push(row);
    // crates 通道按契约是 blocking（docs/contracts/runtime-pin-drift.md）：漂移=exit 1，查询失败=exit 2
    rows.push(...extraResults.map((extra) => ({ ...row, id: `${row.id}:crates`, pinned: row.pinned, latest: extra.latest, status: extra.status, blocking: true })));
  }

  const report = buildReport(rows);
  if (asJson) {
    console.log(JSON.stringify({ schema_version: 'runtime-pin-drift-report.v1', checked_at: new Date().toISOString(), registry: registryPath, rows, ...report }, null, 2));
  } else {
    console.log(renderText(rows, report));
  }
  process.exitCode = report.exitCode;
}

if (require.main === module) {
  main(process.argv).catch((error) => {
    console.error(`unexpected failure: ${error && error.stack ? error.stack : error}`);
    process.exitCode = 2;
  });
}

module.exports = { extractPins, semverDiff, classifyRow, internalChannelStatus, buildReport };

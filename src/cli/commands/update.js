const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const pkg = require('../../../package.json');
const { getAdapter, getSupportedPlatforms } = require('../adapters');
const {
  discoverChildGitRepos,
  findGitRoot,
} = require('./init');
const { defaultInitPlatforms } = require('./init-args');
const {
  clearCliVersionReminderCooldown,
  compareVersions,
} = require('../version-reminder');
const { runNpm } = require('../../../scripts/lib/npm-cli.cjs');
const { resolveUserLanguage } = require('../cli-lang');
const { detectColorSupport, renderFullArt } = require('../brand');
const { detectInstallOrigin, resolveInstalledCliPath, resolvePackageCliFromGlobalRoot } = require('../install-origin');

const PACKAGE_NAME = pkg.name;
const formatUpgradeCommand = (version) => `npm install -g ${PACKAGE_NAME}@${version} --prefer-online`;
// 用户旅程文案双语；reason_code、npm 退出码等技术事实保留原文。
const UPDATE_MESSAGES = {
  zh: {
    upgrading: (command) => `正在通过以下命令升级 ${PACKAGE_NAME}: ${command}`,
    npmMissing: '无法运行 npm：PATH 上未找到 `npm`。',
    npmMissingFix: '请先安装 Node.js/npm（或用你自己的包管理器执行升级），然后重试。',
    upgradeFailed: (status) => `升级失败（npm 退出码 ${status}）。`,
    retryManually: (command) => `可手动重试: ${command}`,
    upgradedTo: (name, version) => `✅ ${name} 已升级到 v${version}。`,
    alreadyLatest: (name, version) => `✅ ${name} 已符合全局 npm 渠道的最新版本 v${version}（无需升级）。`,
    targetUnavailable: '无法确认全局 npm 渠道的目标版本，未执行安装或项目刷新。',
    newerInstalled: (current, target) => `当前版本 v${current} 高于全局 npm 渠道的 v${target}，已跳过更新。`,
    verificationFailed: (target, actual) => `升级验证失败：目标 v${target}，全局包实际结果为 ${actual}。未刷新项目配置。`,
    refreshSkipped: 'Runtime 刷新：已跳过（无法安全确定刷新范围）。',
    refreshSkippedNoRuntime: 'Runtime 刷新：已跳过（本项目未安装 spec-first runtime assets）。update 只刷新已安装的宿主，不会替你安装新宿主；如需安装请运行 `spec-first init`。',
    refreshSkippedChildRuntimeOnly: (count) => `Runtime 刷新：已跳过（父 workspace 自身未安装 runtime，但有 ${count} 个子仓库各自装有 runtime）。update 不会跨仓库代为安装，请按下方命令逐个刷新。`,
    refreshSkippedStatelessRuntime: (roots) => `Runtime 刷新：已跳过（检测到 ${roots} 目录存在，但其中的 spec-first state.json 缺失，无法确认已安装哪些宿主）。这通常是 init 中断或 state.json 被删除；请按下方命令显式指定宿主重装。`,
    refreshing: (command) => `正在刷新 runtime assets: ${command}`,
    refreshDegradedMissingCli: 'Runtime 刷新失败：无法启动已验证的全局入口。',
    refreshDegradedExit: (status) => `Runtime 刷新：降级（spec-first init 退出码 ${status}）。`,
    refreshCompleted: 'Runtime 刷新完成。',
    pluginNote1: '注意：如果你是以 Claude Code plugin（而非 npm -g）方式安装 spec-first，',
    pluginNote2: '请改用 `claude plugin update` 升级——npm -g 管理的是另一份副本。',
    dryRunHeader: '更新预览（不安装、不刷新）',
    dryRunOrigin: (origin, reasonCode) => `安装来源：${origin} (${reasonCode})`,
    dryRunCurrentCli: (entry, version) => `当前 CLI：${entry} (v${version})`,
    dryRunCwd: (dir) => `工作目录：${dir}`,
    dryRunLatest: (version) => `npm latest：${version || '未知（查询失败）'}`,
    dryRunProjectDir: (dir) => `项目目录：${dir}`,
    dryRunPlanned: (command) => `拟执行：${command}`,
  },
  en: {
    upgrading: (command) => `Upgrading ${PACKAGE_NAME} via: ${command}`,
    npmMissing: 'Could not run npm: `npm` was not found on your PATH.',
    npmMissingFix: 'Install Node.js/npm (or run the upgrade with your own package manager), then retry.',
    upgradeFailed: (status) => `Upgrade failed (npm exited with code ${status}).`,
    retryManually: (command) => `You can retry manually with: ${command}`,
    upgradedTo: (name, version) => `✅ ${name} upgraded to v${version}.`,
    alreadyLatest: (name, version) => `✅ ${name} is already at the global npm registry's latest version v${version} (no upgrade needed).`,
    targetUnavailable: 'Could not verify the target version from the global npm registry. Installation and project refresh were skipped.',
    newerInstalled: (current, target) => `Installed v${current} is newer than the global npm registry's v${target}. Update skipped.`,
    verificationFailed: (target, actual) => `Upgrade verification failed: expected v${target}, found ${actual}. Project refresh was skipped.`,
    refreshSkipped: 'Runtime refresh: skipped (scope could not be determined safely).',
    refreshSkippedNoRuntime: 'Runtime refresh: skipped (no spec-first runtime assets are installed in this project). update refreshes installed hosts only and never installs a new one — run `spec-first init` to install.',
    refreshSkippedChildRuntimeOnly: (count) => `Runtime refresh: skipped (this parent workspace has no runtime of its own, but ${count} child repo(s) have their own). update never installs across repos — refresh each with the commands below.`,
    refreshSkippedStatelessRuntime: (roots) => `Runtime refresh: skipped (${roots} exist but their spec-first state.json is missing, so the installed host set cannot be confirmed). This usually means init was interrupted or state.json was deleted — reinstall with an explicit host using the commands below.`,
    refreshing: (command) => `Refreshing runtime assets via: ${command}`,
    refreshDegradedMissingCli: 'Runtime refresh failed: could not start the verified global entrypoint.',
    refreshDegradedExit: (status) => `Runtime refresh: degraded (spec-first init exited with code ${status}).`,
    refreshCompleted: 'Runtime refresh completed.',
    pluginNote1: 'Note: if you installed spec-first as a Claude Code plugin (not via npm -g),',
    pluginNote2: '  upgrade it with `claude plugin update` instead — npm -g manages a separate copy.',
    dryRunHeader: 'Update preview (no install, no refresh)',
    dryRunOrigin: (origin, reasonCode) => `Install origin: ${origin} (${reasonCode})`,
    dryRunCurrentCli: (entry, version) => `Current CLI: ${entry} (v${version})`,
    dryRunCwd: (dir) => `Working directory: ${dir}`,
    dryRunLatest: (version) => `npm latest: ${version || 'unknown (lookup failed)'}`,
    dryRunProjectDir: (dir) => `Project directory: ${dir}`,
    dryRunPlanned: (command) => `Planned command: ${command}`,
  },
};


/**
 * `spec-first update` — 实际执行 CLI 包升级。
 *
 * 仅在当前入口与经校验的 npm 全局包一致时升级；其余来源只给原生指引。
 * 升级后用新的全局入口刷新已安装宿主，不用当前旧进程运行生成逻辑。
 * - 刷新范围只覆盖本项目已安装的宿主。探测不到已装 runtime 时不刷新、不安装,
 *   打印 fallback 命令后仍以 0 退出(升级本身成功);安装是 `spec-first init` 的职责。
 * - 退出码:0=升级成功;或安全跳过仅提供指引(非 npm-global 来源、探测失败或无可刷新目标,0 不代表包已升级);
 *   1=目标查询、包安装、版本验证或刷新失败;2=用法错误。
 */
async function runUpdate(argv, deps = {}) {
  const args = [...argv];

  if (args.includes('-h') || args.includes('--help')) {
    printHelp();
    return 0;
  }

  // `--json` / `--claude` / `--codex` 等旧 check-only flag 已移除,视为用法错误。
  const dryRun = args.length === 1 && args[0] === '--dry-run';
  if (args.length > 0 && !dryRun) {
    console.error(`Usage: spec-first update [--dry-run] [-h|--help]`);
    return 2;
  }

  const resolveTargetVersion = deps.lookupTargetVersion || lookupTargetVersion;
  const runInstall = deps.runInstall || defaultRunInstall;
  const runRuntimeRefresh = deps.runRuntimeRefresh || defaultRunRuntimeRefresh;
  const resolveRuntimeRefresh = deps.resolveRuntimeRefreshCommand || resolveRuntimeRefreshCommand;
  const resolveInstalledCli = deps.resolveInstalledCliPath || resolveInstalledCliPath;
  const clearVersionReminderCooldown = deps.clearVersionReminderCooldown || clearCliVersionReminderCooldown;
  const cwd = deps.cwd || process.cwd();
  const messages = UPDATE_MESSAGES[
    (deps.resolveLang || resolveUserLanguage)() === 'en' ? 'en' : 'zh'
  ];

  // 来源不足时不安装第二份包，也不让旧 CLI 自动刷新项目。
  const origin = (deps.detectInstallOrigin || detectInstallOrigin)({ cwd });
  if (dryRun) {
    console.log([
      messages.dryRunHeader,
      messages.dryRunOrigin(origin.origin, origin.reason_code),
      messages.dryRunCurrentCli(process.argv[1], pkg.version),
      messages.dryRunCwd(cwd),
    ].join('\n'));
    if (origin.origin === 'npm-global') {
      const targetVersion = resolveTargetVersion(cwd);
      console.log(messages.dryRunLatest(targetVersion));
      const refresh = resolveRuntimeRefresh(cwd);
      console.log(messages.dryRunProjectDir(refresh?.cwd || cwd));
      console.log(refresh?.args ? messages.dryRunPlanned(formatSpecFirstCommand(refresh.args)) : resolveRefreshSkippedMessage(messages, refresh || {}));
      if (!refresh?.args) printRuntimeRefreshFallback(refresh || {});
      return 0;
    }
  }
  if (origin.origin !== 'npm-global') {
    console.log(`包升级：已跳过。安装来源：${origin.origin} (${origin.reason_code})。`);
    if (origin.origin === 'claude-plugin') {
      console.log('请在宿主插件管理界面确认插件身份和可用版本，再使用原生插件更新入口。插件资产随插件渠道更新；`update` 不会为其刷新项目投射，也不会新增全局 npm 副本。');
    } else {
      console.log('请确认当前副本的安装方式，并通过原包管理器或源码仓库更新；不会新增全局 npm 副本。');
      console.log('项目投射：未尝试刷新。更新原副本后，请用更新后的同一副本入口在目标项目执行 `init` 并预览宿主范围；PATH 上的 `spec-first` 可能是另一个未更新的副本。');
      if (origin.origin === 'local') {
        console.log('本地源码副本示例：node <本地副本>/bin/spec-first.js init');
      }
    }
    console.log('宿主激活：未验证。请重新加载宿主并检查实际发现结果。');
    return 0;
  }

  // 更新入口展示完整 logo：版本升级是低频、值得仪式感的时刻。
  console.log(renderFullArt(pkg.version, { useColor: detectColorSupport() }).trimEnd());
  console.log('宿主激活：未验证；包升级与项目投射刷新不证明宿主已加载。');
  const targetVersion = resolveTargetVersion(cwd);
  const targetOrder = compareVersions(targetVersion, pkg.version);
  if (targetOrder === null) {
    console.error(messages.targetUnavailable);
    return 1;
  }
  if (targetOrder < 0) {
    console.log(messages.newerInstalled(pkg.version, targetVersion));
    return 0;
  }

  const needsInstall = targetVersion !== pkg.version;
  const upgradeCommand = formatUpgradeCommand(targetVersion);
  if (needsInstall) {
    console.log(messages.upgrading(upgradeCommand));
    const result = runInstall(targetVersion, cwd);
    if (result && result.errorCode === 'ENOENT') {
      console.error(messages.npmMissing);
      console.error(messages.npmMissingFix);
      return 1;
    }
    if (!result || result.status !== 0) {
      const status = result && Number.isInteger(result.status) ? result.status : 1;
      console.error(messages.upgradeFailed(status));
      console.error(messages.retryManually(upgradeCommand));
      return 1;
    }
  }

  const installedCli = resolveInstalledCli({ cwd });
  const rootChanged = origin.packageRoot && installedCli?.packageRoot !== origin.packageRoot;
  const verificationError = !installedCli?.ok || !installedCli.cliPath
    ? installedCli?.reason_code || 'global-package-cli-unresolved'
    : rootChanged ? 'global-package-root-changed' : null;
  if (verificationError || installedCli.version !== targetVersion) {
    const actual = verificationError || (installedCli.version ? `v${installedCli.version}` : 'global-package-version-unavailable');
    console.error(messages.verificationFailed(targetVersion, actual));
    console.error(messages.retryManually(upgradeCommand));
    return 1;
  }

  console.log(needsInstall
    ? `${messages.upgradedTo(PACKAGE_NAME, installedCli.version)} (${pkg.version} → ${installedCli.version})`
    : messages.alreadyLatest(PACKAGE_NAME, installedCli.version));
  const refresh = resolveRuntimeRefresh(cwd);
  if (!refresh || !Array.isArray(refresh.args)) {
    console.log(resolveRefreshSkippedMessage(messages, refresh));
    printRuntimeRefreshFallback(refresh);
  } else {
    console.log(messages.refreshing(formatSpecFirstCommand(refresh.args)));
    const refreshResult = runRuntimeRefresh(refresh.args, {
      cwd: refresh.cwd || cwd,
      cliPath: installedCli.cliPath,
    });
    if (!refreshResult || refreshResult.status !== 0) {
      const status = refreshResult && Number.isInteger(refreshResult.status) ? refreshResult.status : 1;
      console.error('');
      console.error(refreshResult?.errorCode === 'ENOENT' ? messages.refreshDegradedMissingCli : messages.refreshDegradedExit(status));
      console.error(`已验证全局 CLI 版本 v${installedCli.version}。仅重试项目配置：\n  工作目录：${refresh.cwd || cwd}\n  Node 入口：${installedCli.cliPath}\n  参数：${refresh.args.join(' ')}`);
      return 1;
    }
    console.log(messages.refreshCompleted);
  }
  console.log('');
  console.log(messages.pluginNote1);
  console.log(messages.pluginNote2);
  try {
    clearVersionReminderCooldown();
  } catch {
    // 缓存清理失败不能把成功升级变成失败命令。
  }
  return 0;
}

// 默认 install 执行器:跨平台调用 npm,stdio 直通让 npm 进度直达用户。
// 返回 { status, errorCode },便于测试注入替身。
// Node >=20.12 (CVE-2024-27980) 拒绝 shell:false 下 spawn `.cmd`,直接 spawn `npm.cmd` 会 EINVAL;
// 复用仓库既有的 npm CLI JavaScript resolver,统一走 `node npm-cli.js`。
function lookupTargetVersion(cwd) {
  try {
    const result = runNpm(['view', '--global', `${PACKAGE_NAME}@latest`, 'version', '--json', '--prefer-online', '--fetch-retries=0'], { cwd, encoding: 'utf8', timeout: 4000 });
    if (result.status !== 0 || result.error || result.signal) return '';
    const payload = JSON.parse(result.stdout);
    const version = Array.isArray(payload) && payload.length === 1 ? payload[0] : payload;
    return typeof version === 'string' && /^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(version) ? version : '';
  } catch {
    return '';
  }
}

function defaultRunInstall(version, cwd) {
  try {
    const result = runNpm(['install', '-g', `${PACKAGE_NAME}@${version}`, '--prefer-online'], { cwd, stdio: 'inherit' });
    return {
      status: result.status,
      errorCode: result.error ? result.error.code : null,
    };
  } catch (error) {
    return {
      status: typeof error.status === 'number' ? error.status : 1,
      errorCode: error.code || 'npm-cli-unresolved',
    };
  }
}

// 同上:不按 PATH 猜 `spec-first.cmd`,直接用当前 Node 执行刚升级的 global package bin。
function defaultRunRuntimeRefresh(args, options = {}) {
  if (!options.cliPath) {
    return { status: 1, errorCode: 'global-package-cli-unresolved' };
  }
  const result = spawnSync(process.execPath, [options.cliPath, ...args], {
    cwd: options.cwd || process.cwd(),
    stdio: 'inherit',
    windowsHide: true,
  });
  return {
    status: result.status,
    errorCode: result.error ? result.error.code : null,
  };
}

function resolveRuntimeRefreshCommand(cwd = process.cwd()) {
  const root = path.resolve(cwd);
  // 必须用 findGitRoot 的返回值:从子目录执行时 cwd 不是 repo root,platform detection 会一律为空并
  // 静默回落到 `init -y` 默认宿主,反而制造本步骤要修的 drift。
  const gitRoot = findGitRoot(root);
  if (gitRoot) {
    const platforms = detectInstalledRuntimePlatforms(gitRoot);
    if (platforms.length === 0) {
      const statelessRuntimeRoots = detectStatelessRuntimeRoots(gitRoot);
      return {
        args: null,
        cwd: gitRoot,
        reason_code: statelessRuntimeRoots.length > 0
          ? 'installed-runtime-stateless'
          : 'installed-runtime-absent',
        ...(statelessRuntimeRoots.length > 0
          ? { stateless_runtime_roots: statelessRuntimeRoots }
          : {}),
      };
    }
    return {
      args: buildRuntimeRefreshArgsForPlatforms(platforms),
      cwd: gitRoot,
      reason_code: 'single-git-repo',
    };
  }

  const childRepos = discoverChildGitRepos(root);
  if (childRepos.length > 0) {
    // 父 workspace 自身装了 host runtime 时按父范围刷新。
    const parentPlatforms = detectInstalledRuntimePlatforms(root);
    if (parentPlatforms.length > 0) {
      return {
        args: buildRuntimeRefreshArgsForPlatforms(parentPlatforms),
        cwd: root,
        reason_code: 'parent-workspace',
        child_repo_count: childRepos.length,
      };
    }
    // 父自身没装 runtime 时不得代表 child 执行 --all-repos:那会把某个 child 的宿主
    // 装进从未安装过的兄弟仓库。改为报告各 child 的自有宿主,由 fallback 输出
    // 逐仓库命令,让用户显式决定。
    const childRuntimeRepos = childRepos
      .map((repo) => ({
        git_root: repo.git_root,
        workspace_relative_path: repo.workspace_relative_path,
        platforms: detectInstalledRuntimePlatforms(repo.git_root),
      }))
      .filter((entry) => entry.platforms.length > 0);
    return {
      args: null,
      cwd: root,
      reason_code: childRuntimeRepos.length > 0
        ? 'child-repo-runtime-only'
        : 'installed-runtime-absent',
      child_repo_count: childRepos.length,
      child_runtime_repos: childRuntimeRepos,
    };
  }

  return {
    args: null,
    cwd: root,
    reason_code: 'scope-undetermined',
  };
}

function buildRuntimeRefreshArgs(root) {
  const platforms = detectInstalledRuntimePlatforms(root);
  return buildRuntimeRefreshArgsForPlatforms(platforms);
}

// 返回 null 表示"没有可刷新的宿主",由调用方走 skip + fallback 路径。
// 绝不能回落成无 host flag 的 `init -y`:那会安装 -y 默认宿主(claude+codex),
// 把"刷新已装 runtime"变成"安装用户从未选择的宿主"。
function buildRuntimeRefreshArgsForPlatforms(platforms, targetArgs = []) {
  if (!Array.isArray(platforms) || platforms.length === 0) {
    return null;
  }
  return ['init', ...platforms.map((platform) => `--${platform}`), ...targetArgs, '-y'];
}

// state.json 是宿主已安装的判据,但 runtime 根目录可能在 state.json 缺失时仍然存在
// (init 中断、用户手删)。此时"没有可刷新的宿主"成立,但不能对用户声称"未安装",
// 否则他会看着满是受管目录的 .claude/ 怀疑命令在说谎。
function detectStatelessRuntimeRoots(root) {
  const stateless = [];
  for (const platform of getSupportedPlatforms()) {
    const adapter = getAdapter(platform);
    const stateFile = path.join(root, adapter.stateFile);
    if (fs.existsSync(stateFile)) {
      continue;
    }
    const runtimeRoot = adapter.stateFile.split('/')[0];
    if (!runtimeRoot || stateless.includes(runtimeRoot)) {
      continue;
    }
    if (fs.existsSync(path.join(root, runtimeRoot))) {
      stateless.push(runtimeRoot);
    }
  }
  return stateless;
}

function detectInstalledRuntimePlatforms(root) {
  return detectInstalledRuntimePlatformsInRoots([root]);
}

function detectInstalledRuntimePlatformsInRoots(roots) {
  const installed = new Set();
  for (const root of roots) {
    for (const platform of getSupportedPlatforms()) {
      const adapter = getAdapter(platform);
      if (fs.existsSync(path.join(root, adapter.stateFile))) {
        installed.add(platform);
      }
    }
  }
  return getSupportedPlatforms()
    .filter((platform) => installed.has(platform));
}

// 跳过刷新有三种成因,措辞必须分开:未安装 runtime、父 workspace 只有 child 装了
// runtime、无法确定范围。混用一句会把"我不给你装"误读成"我失败了"。
function resolveRefreshSkippedMessage(messages, refresh = {}) {
  const reasonCode = refresh && refresh.reason_code;
  if (reasonCode === 'installed-runtime-absent') {
    return messages.refreshSkippedNoRuntime;
  }
  if (reasonCode === 'installed-runtime-stateless') {
    const roots = Array.isArray(refresh.stateless_runtime_roots)
      ? refresh.stateless_runtime_roots
      : [];
    return messages.refreshSkippedStatelessRuntime(roots.join(', '));
  }
  if (reasonCode === 'child-repo-runtime-only') {
    const childRuntimeRepos = Array.isArray(refresh.child_runtime_repos)
      ? refresh.child_runtime_repos
      : [];
    return messages.refreshSkippedChildRuntimeOnly(childRuntimeRepos.length);
  }
  return messages.refreshSkipped;
}

function printRuntimeRefreshFallback(refresh = {}) {
  const args = Array.isArray(refresh.args) ? refresh.args : null;
  const childRuntimeRepos = Array.isArray(refresh.child_runtime_repos)
    ? refresh.child_runtime_repos
    : [];
  // 已知每个 child 自有的宿主时,给出精确的逐仓库命令,而不是让用户自己拼
  // `--repo <path>` 占位符。
  // 未安装 runtime 时,指引必须是"显式选宿主安装",不能是 `init -y`——后者正是
  // 会装 -y 默认宿主的命令,与本命令不代为安装的契约冲突。
  // 没有已知刷新范围时,不能推荐 `init -y`:它安装 -y 默认宿主,正是本命令拒绝代做的事。
  // 统一给出显式选宿主与交互两条路径。
  if (!args && childRuntimeRepos.length === 0) {
    console.error('Install commands:');
    const suggestedHosts = defaultInitPlatforms();
    const installArgs = suggestedHosts.length > 0
      ? buildRuntimeRefreshArgsForPlatforms(suggestedHosts)
      : null;
    if (installArgs) {
      console.error(`  Pick hosts explicitly: ${formatSpecFirstCommand(withDeveloperPlaceholder(installArgs))}`);
    }
    console.error('  Or choose interactively: spec-first init');
    return;
  }
  if (!args && childRuntimeRepos.length > 0) {
    console.error('Fallback commands:');
    for (const entry of childRuntimeRepos) {
      const target = entry.workspace_relative_path || entry.git_root;
      const perChildArgs = insertInitTargetArgs(
        buildRuntimeRefreshArgsForPlatforms(entry.platforms),
        ['--repo', target],
      );
      console.error(`  Child repo: ${formatSpecFirstCommand(withDeveloperPlaceholder(perChildArgs))}`);
    }
    return;
  }
  // 到此处 args 必然非空:上面两个 guard 已覆盖所有 !args 情形并 return。
  // 不再保留 `['init','-y']` 回落——那是本次修复要消灭的静默安装命令。
  const singleArgs = stripInitTargetArgs(args);
  const parentArgs = args;
  const childArgs = insertInitTargetArgs(stripInitTargetArgs(args), ['--repo', '<path>']);
  console.error('Fallback commands:');
  console.error(`  Single repo: ${formatSpecFirstCommand(withDeveloperPlaceholder(singleArgs))}`);
  console.error(`  Parent workspace: ${formatSpecFirstCommand(withDeveloperPlaceholder(parentArgs))}`);
  console.error(`  Child repo: ${formatSpecFirstCommand(withDeveloperPlaceholder(childArgs))}`);
}

function stripInitTargetArgs(args) {
  const output = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--all-repos') {
      continue;
    }
    if (arg === '--repo') {
      index += 1;
      continue;
    }
    if (arg.startsWith('--repo=')) {
      continue;
    }
    output.push(arg);
  }
  return output;
}

function insertInitTargetArgs(args, targetArgs) {
  const output = [...args];
  const yesIndex = output.findIndex((arg) => arg === '-y' || arg === '--yes');
  const insertAt = yesIndex >= 0 ? yesIndex : output.length;
  output.splice(insertAt, 0, ...targetArgs);
  return output;
}

function withDeveloperPlaceholder(args) {
  if (!Array.isArray(args)) return ['init', '-y', '-u', '<name>'];
  if (args.includes('-u') || args.includes('--user')) return args;
  const output = [...args];
  const yesIndex = output.findIndex((arg) => arg === '-y' || arg === '--yes');
  const insertAt = yesIndex >= 0 ? yesIndex + 1 : output.length;
  output.splice(insertAt, 0, '-u', '<name>');
  return output;
}

function formatSpecFirstCommand(args) {
  return `spec-first ${args.join(' ')}`;
}

function printHelp() {
  console.log([
    '🔄 spec-first update — upgrade the spec-first CLI package',
    '',
    '仅确认当前 CLI 来自 npm-global 时执行包升级。',
    '插件、本地、npx、npm link 或未知来源只提供指引，不再静默新增全局副本。',
    '这些来源的项目刷新未尝试；更新原副本后，用更新后的同一副本入口在目标项目运行 init 并预览宿主范围',
    '（本地源码副本：node <本地副本>/bin/spec-first.js init；PATH 上的 spec-first 可能是另一个未更新副本）。',
    `Resolves npm latest and runs \`${formatUpgradeCommand('<version>')}\` when needed.`,
    'Verifies the installed version before refreshing project runtime assets.',
    'Only hosts already installed in this project are refreshed; update never installs a new host.',
    'If there is nothing to refresh or scope cannot be determined safely, it prints copy-ready',
    'fallback init commands instead of guessing.',
    '',
    '📘 Usage:',
    '  spec-first update',
    '  spec-first update --dry-run   预览安装来源、目标版本与项目刷新范围，不执行更新',
    '',
    '⚙️  Options:',
    '  -h, --help      Show help',
    '',
    '🔢 Exit codes:',
    '  0  upgrade succeeded and runtime refresh completed, or the run safely skipped the upgrade and',
    '     only printed guidance (non-npm-global origin, origin probe failure, or nothing to refresh) —',
    '     exit 0 does not imply the package was upgraded',
    '  1  target lookup, package install, installed-version verification, or runtime refresh failed',
    '  2  usage error (unexpected argument)',
    '',
    'Note: this upgrades the npm-installed spec-first package. If you use spec-first as a',
    'Claude Code plugin, upgrade it with `claude plugin update` inside Claude Code instead —',
    'npm -g manages a separate copy.',
    '',
    'Per-requirement multi-repo graphs are not rebuilt by `update`. After upgrading, re-run',
    '`spec-runtime-setup --only codegraph,graphify --workspace-graph` from the requirement folder',
    'to rebuild graphs, or `spec-first clean --workspace-graph` to remove managed graph assets.',
    '',
    '🔗 Repository:',
    '  https://github.com/leo-kuang-ai/spec-first',
  ].join('\n'));
}

module.exports = {
  buildRuntimeRefreshArgs,
  buildRuntimeRefreshArgsForPlatforms,
  detectInstalledRuntimePlatforms,
  insertInitTargetArgs,
  resolveInstalledCliPath,
  resolvePackageCliFromGlobalRoot,
  resolveRuntimeRefreshCommand,
  runUpdate,
  stripInitTargetArgs,
  withDeveloperPlaceholder,
};

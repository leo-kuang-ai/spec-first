'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  assertContainedPath,
  ensureContainedDirectory,
  isPathWithin,
  reasonError,
} = require('../lib/path-safety.cjs');
const { resolveGitPath, runGit } = require('../lib/git-path.cjs');
const { captureSourceSnapshot, sourceContentIdentity } = require('../lib/source-snapshot.cjs');
const {
  exitCode,
  isSpecFirstSourceRepo,
  providerLimitation,
  providerResult,
  run,
  succeeded,
  text,
  versionOutputMatches,
} = require('./common.cjs');

const CURRENT_ARTIFACT_ROOT = 'graphify-out';
// `graphify query` 对歧义名称返回 3、无匹配节点返回 4；两者都是查询结果，不是探针故障。
const QUERY_LOOKUP_OUTCOME_EXIT_CODES = new Set([0, 3, 4]);

function queryProbeVerified(result) {
  return Boolean(result)
    && QUERY_LOOKUP_OUTCOME_EXIT_CODES.has(exitCode(result))
    && !result.signal
    && !result.error
    && !result.timeout
    && !result.timed_out;
}
const LEGACY_ARTIFACT_ROOT = '.graphify';
const GRAPHIFY_SCOPE_RECEIPT = 'spec-first-graph-scope.json';
const GRAPHIFY_HOOK_NAMES = ['post-commit', 'post-checkout'];
const HOOK_ARTIFACT_BLOCK_START = '# spec-first graphify artifact env start';
const HOOK_ARTIFACT_BLOCK_END = '# spec-first graphify artifact env end';
const HOOK_CREDENTIAL_BLOCK_START = '# spec-first graphify credential isolation start';
const HOOK_CREDENTIAL_BLOCK_END = '# spec-first graphify credential isolation end';
const GRAPHIFY_HOOK_MARKER = 'Installed by: graphify hook install';
// Graphify 0.9.57: no zcode platform; zcode mapping provider for native agents platform; pi has native support
// The platform, but it's written at .pi/agent/skills/ — not found in Pi's official project-level discovery paths (.pi/skills, .agents/skills)
// Therefore, it also maps the agents platform writing to the shared .agents/skills/ projection root.
const GRAPHIFY_PROJECT_PLATFORM_BY_HOST = Object.freeze({ zcode: 'agents', pi: 'agents', agy: 'agents' });
// List of required surface items for integrating with host Python Provider projects
// Shared by verify/configured/mutation-guard; must be consistent across all three when adding a host.
const GRAPHIFY_PYTHON_HOST_SURFACES = Object.freeze({
  claude: ['.claude/skills/graphify/SKILL.md', '.claude/CLAUDE.md', 'CLAUDE.md', '.claude/settings.json'],
  codex: ['.codex/skills/graphify/SKILL.md', 'AGENTS.md', '.codex/hooks.json'],
  opencode: ['.opencode/skills/graphify/SKILL.md', '.opencode/plugins/graphify.js', '.opencode/opencode.json'],
  cursor: ['.cursor/rules/graphify.mdc'],
  kiro: ['.kiro/skills/graphify/SKILL.md', '.kiro/steering/graphify.md'],
  qoder: ['.qoder/rules/spec-first.md'],
  zcode: ['.agents/skills/graphify/SKILL.md'],
  pi: ['.agents/skills/graphify/SKILL.md'],
  agy: ['.agents/skills/graphify/SKILL.md'],
});
const PYTHON_HOOK_MARKERS = {
  'post-commit': ['# graphify-hook-start', '# graphify-hook-end'],
  'post-checkout': ['# graphify-checkout-hook-start', '# graphify-checkout-hook-end'],
};
const METADATA = {
  id: 'graphify',
  kind: 'project-graph',
  profile: 'minimal',
  capability_class: 'project-graph',
  capabilities: ['project-graph'],
  native_interfaces: ['cli'],
  first_generation: {
    owner: 'runtime-setup',
    status: 'not-run',
    scope: 'project',
    requires_explicit_gate: false,
    requirement_workspace_path: null,
    artifact_root: CURRENT_ARTIFACT_ROOT,
  },
  steady_state: {
    refresh_owner: 'provider-native',
    refresh_mode: 'skill-cli-hook-on-demand',
    hook_default: true,
    usage_owner: 'downstream-skill',
  },
  fallback: {
    available: true,
    methods: ['docs', 'rg', 'direct-source-read'],
    reason_code: 'project-graph-provider-unavailable',
  },
  usage_note: '使用 Graphify query/path/explain 获取 project-graph candidate，再通过 source、test、log、contract 或 owner evidence 确认结论。',
};

function plan(context = {}) {
  const repoRoot = path.resolve(context.repoRoot || process.cwd());
  if (!context.selected) {
    return {
      schema_version: 'provider-action-plan.v1',
      provider: 'graphify',
      mutation: false,
      blocked: false,
      reason_code: 'provider-not-selected',
      actions: [],
      non_actions: ['Bare/check/plan/verify 路径不会安装、生成、刷新或 hook Graphify。'],
    };
  }
  if (!context.dependency || context.dependency.ecosystem !== 'pypi') {
    return blockedPlan(repoRoot, 'graphify-python-provider-required');
  }
  const resolved = resolveProviderPaths(context, repoRoot);
  if (!resolved.ok) return blockedPlan(repoRoot, resolved.reason_code);
  const workspace = resolved.workspace;
  try {
    assertGraphifyMutationSurfaces(repoRoot, context.host, resolved.artifact_root, context.dependency && context.dependency.ecosystem);
  } catch (error) {
    return blockedPlan(repoRoot, error.reason_code || 'provider-mutation-surface-unsafe');
  }
  const hookTarget = resolveGraphifyHookTarget(repoRoot, context.targetKind);

  const nonActions = [
    '不得安装 Graphify MCP 或启动 Graphify watch mode。',
    '不得编辑 shell profile；需要时报告手动配置 PATH 可见性。',
    '已有图的显式 refresh 使用 Provider-native update 原位更新，不创建 spec-first staging 或 backup 目录。',
  ];
  if (isSpecFirstSourceRepo(repoRoot)) {
    nonActions.push('不得在 spec-first source repo 中 normalize 或重写 source-owned AGENTS.md/CLAUDE.md。');
  }
  nonActions.push('不得在Python Provider未完整verified前卸载npm incumbent；不得删除current graphify-out/或改写非npm-owned PATH command。');
  const actions = [];
  const resolvedDependency = context.probeDependency === true
    ? resolveGraphifyCommand(context, repoRoot, context.dependency && context.dependency.version)
    : { ok: false, reason_code: 'provider-dependency-not-probed' };
  if (!resolvedDependency.ok && context.dependency.package && context.dependency.version) {
    const installAction = buildPythonInstallAction(context, repoRoot, context.dependency);
    if (!installAction.ok) return blockedPlan(repoRoot, installAction.reason_code);
    actions.push(installAction.action);
  }
  if (!isSpecFirstSourceRepo(repoRoot) && context.host !== 'qoder') {
    const platform = GRAPHIFY_PROJECT_PLATFORM_BY_HOST[context.host] || context.host || 'codex';
    actions.push({ kind: 'install-project-skill', command: 'graphify', args: ['install', '--project', '--platform', platform] });
  } else if (!isSpecFirstSourceRepo(repoRoot) && context.host === 'qoder') {
    actions.push({ kind: 'install-qoder-adapter', command: null, args: [] });
  }
  const currentArtifactRoot = resolved.artifact_root;
  const legacyArtifactRoot = path.join(repoRoot, LEGACY_ARTIFACT_ROOT);
  const currentRootEntry = lstatOrNull(currentArtifactRoot);
  const legacyRootEntry = lstatOrNull(legacyArtifactRoot);
  const currentRootExists = Boolean(currentRootEntry);
  const legacyRootExists = Boolean(legacyRootEntry);
  if (currentRootExists && legacyRootExists) {
    return blockedPlan(repoRoot, 'graphify-artifact-root-conflict');
  }
  if (legacyRootEntry && (legacyRootEntry.isSymbolicLink() || !legacyRootEntry.isDirectory())) {
    return blockedPlan(repoRoot, 'graphify-artifact-migration-path-unsafe');
  }
  const hasCurrent = currentArtifactRefs(repoRoot, currentArtifactRoot).length > 0;
  const hasLegacy = currentArtifactRefs(repoRoot, legacyArtifactRoot).length > 0;
  if (context.refresh && ![currentArtifactRoot, legacyArtifactRoot].some((root) => {
    const graph = lstatOrNull(path.join(root, 'graph.json'));
    return graph && graph.isFile() && !graph.isSymbolicLink();
  })) return blockedPlan(repoRoot, 'graphify-refresh-artifact-missing');
  const pythonProvider = true;
  if (!currentRootExists && legacyRootExists) {
    actions.push({
      kind: 'migrate-artifact-root',
      command: null,
      args: [],
      from: LEGACY_ARTIFACT_ROOT,
      to: CURRENT_ARTIFACT_ROOT,
    });
  }
  if (context.refresh && (hasCurrent || hasLegacy)) {
    const graphifyOut = workspace === repoRoot
      ? null
      : (path.relative(workspace, resolved.artifact_root) || CURRENT_ARTIFACT_ROOT);
    actions.push({
      kind: 'refresh',
      command: 'graphify',
      args: ['update', workspace === repoRoot ? '.' : resolved.workspace_relative],
      ...(graphifyOut ? { graphify_out: graphifyOut } : {}),
    });
  } else if (!hasCurrent && !hasLegacy) {
    actions.push({
      kind: 'first-generation',
      command: 'graphify',
      args: pythonProvider
        ? (workspace === repoRoot ? ['extract', '.', '--code-only'] : ['extract', workspace, '--out', repoRoot, '--code-only'])
        : (workspace === repoRoot ? ['extract', '.'] : ['extract', workspace, '--out', repoRoot]),
      allow_code_only_fallback: !pythonProvider && workspace === repoRoot,
    });
  }
  actions.push({
    kind: 'verify-query',
    command: 'graphify',
    args: ['query', 'main'],
  });
  if (hookTarget.classification === 'project-contained') {
    actions.push({
      kind: 'ensure-hook',
      command: 'graphify',
      args: ['hook', 'status'],
      hook_root: hookTarget.root_relative,
      hook_names: [...GRAPHIFY_HOOK_NAMES],
    });
  } else if (hookTarget.classification === 'external') {
    nonActions.push('The effective Git hooks root is outside the project; setup may inspect bounded hook markers read-only, but does not execute hook commands or modify that directory. Marker verification does not verify execution.');
  } else if (hookTarget.classification === 'unsafe') {
    nonActions.push('项目内 hooks root 未通过 no-follow containment；setup 不运行 Graphify hook 命令。');
  } else if (hookTarget.classification === 'not-applicable') {
    nonActions.push('当前目录不是 Git 仓库；Graphify 自动刷新 hook 不适用。');
  }
  return {
    schema_version: 'provider-action-plan.v1',
    provider: 'graphify',
    repo_root: repoRoot,
    requirement_workspace: workspace,
    requirement_workspace_path: resolved.workspace_relative,
    artifact_root: resolved.artifact_root,
    artifact_root_relative: resolved.artifact_root_relative,
    dependency_package: context.dependency && context.dependency.package ? context.dependency.package : null,
    dependency_version: context.dependency && context.dependency.version ? context.dependency.version : null,
    dependency_ecosystem: context.dependency && context.dependency.ecosystem ? context.dependency.ecosystem : null,
    dependency_ready: resolvedDependency.ok,
    resolved_graphify_command: resolvedDependency.ok ? resolvedDependency.command : null,
    resolved_graphify_interpreter: resolvedDependency.ok ? (resolvedDependency.interpreter || null) : null,
    resolved_graphify_installer: resolvedDependency.ok ? (resolvedDependency.installer || null) : null,
    resolved_graphify_collision_state: resolvedDependency.ok ? (resolvedDependency.collision_state || 'none') : null,
    resolved_graphify_inventory_count: resolvedDependency.ok && resolvedDependency.installed_inventory
      ? (resolvedDependency.installed_inventory.count || null)
      : null,
    resolved_graphify_on_original_path: resolvedDependency.ok ? resolvedDependency.on_original_path : null,
    original_path_graphify_command: resolvedDependency.original_path_command || null,
    incumbent_state: resolvedDependency.collision_state || 'none',
    incumbent_cleanup_action: resolvedDependency.collision_state === 'npm-incumbent'
      ? 'Python Provider完整verified后，setup默认移除已确认归属@sentropic/graphify的全局npm incumbent与旧launcher symlink。'
      : null,
    mutation: true,
    blocked: false,
    reason_code: null,
    refresh: context.refresh === true,
    target_kind: context.targetKind || null,
    existing_artifact: hasCurrent,
    legacy_artifact: legacyRootExists,
    hook_target: publicGraphifyHookTarget(hookTarget),
    actions: context.installationOnly
      ? actions.filter((action) => ['install-dependency', 'install-project-skill', 'install-qoder-adapter'].includes(action.kind))
      : actions,
    non_actions: nonActions,
  };
}

function blockedPlan(repoRoot, reasonCode) {
  return {
    schema_version: 'provider-action-plan.v1',
    provider: 'graphify',
    repo_root: repoRoot,
    mutation: false,
    blocked: true,
    reason_code: reasonCode,
    actions: [],
    non_actions: ['Workspace containment 未确认时，不得运行任何 Provider 命令。'],
  };
}

function verify(context = {}) {
  const repoRoot = path.resolve(context.repoRoot || process.cwd());
  if (!context.dependency || context.dependency.ecosystem !== 'pypi') {
    return unsafeReadiness(context, repoRoot, 'graphify-python-provider-required');
  }
  const resolved = resolveProviderPaths(context, repoRoot);
  if (!resolved.ok) return unsafeReadiness(context, repoRoot, resolved.reason_code);
  try {
    assertGraphifyMutationSurfaces(repoRoot, context.host, resolved.artifact_root, context.dependency && context.dependency.ecosystem);
  } catch (error) {
    return unsafeReadiness(context, repoRoot, error.reason_code || 'provider-mutation-surface-unsafe');
  }
  const resolvedCommand = resolveGraphifyCommand(
    context,
    repoRoot,
    context.dependency && context.dependency.version,
  );
  const runtimeContext = resolvedCommand.ok
    ? {
      ...context,
      graphifyCommand: resolvedCommand.command,
      graphifyInterpreter: resolvedCommand.interpreter || null,
      graphifyInstaller: resolvedCommand.installer || null,
      graphifyCollisionState: resolvedCommand.collision_state || 'none',
      graphifyInventoryCount: resolvedCommand.installed_inventory ? (resolvedCommand.installed_inventory.count || null) : null,
    }
    : context;
  const installed = resolvedCommand.ok;
  if (context.installationOnly) return providerResult(METADATA, {
    installed,
    configured: isSpecFirstSourceRepo(repoRoot) || (installed && pythonHostIntegrationConfigured(repoRoot, context.host, runtimeContext).ok),
    readinessStatus: installed ? 'unknown' : 'not-run',
    readinessScope: 'installation', firstGenerationStatus: 'not-run',
    nextActions: installed ? [] : ['运行显式 installation-only setup 安装 Graphify。'],
    providerIdentity: graphifyIdentity(resolvedCommand),
  });
  const currentRootExists = Boolean(lstatOrNull(resolved.artifact_root));
  const legacyArtifactRoot = path.join(repoRoot, LEGACY_ARTIFACT_ROOT);
  const legacyRootEntry = lstatOrNull(legacyArtifactRoot);
  const legacyRootExists = Boolean(legacyRootEntry);
  const legacyRootUnsafe = Boolean(legacyRootEntry
    && (legacyRootEntry.isSymbolicLink() || !legacyRootEntry.isDirectory()));
  const rootConflict = currentRootExists && legacyRootExists;
  const artifactRefs = currentArtifactRefs(repoRoot, resolved.artifact_root);
  const hasCurrent = artifactRefs.length > 0;
  const pythonProvider = Boolean(context.dependency && context.dependency.ecosystem === 'pypi');
  const graphIntegrity = pythonProvider && hasCurrent
    ? inspectGraphIntegrity(resolved.artifact_root, hasSupportedCodeFile(resolved.workspace))
    : { ok: hasCurrent };
  const artifactUsable = hasCurrent && graphIntegrity.ok && !rootConflict && !legacyRootUnsafe;
  const scopeProvenance = readGraphifyScopeProvenance(
    repoRoot,
    resolved.artifact_root,
    resolved.workspace_relative,
  );
  const firstGeneration = graphifyFirstGenerationFacts(artifactUsable, scopeProvenance);
  const scopeReadinessBlocked = graphifyScopeReadinessBlocked(scopeProvenance);
  const query = installed && artifactUsable
    ? runGraphify(runtimeContext, ['query', 'main'], { cwd: repoRoot, timeoutMs: 30000 })
    : null;
  const queryVerified = Boolean(query && queryProbeVerified(query));
  const hookTarget = resolveGraphifyHookTarget(repoRoot, context.targetKind);
  const hookOutcome = verifyGraphifyHookCapability(repoRoot, runtimeContext, hookTarget, installed, pythonProvider);
  const configured = isSpecFirstSourceRepo(repoRoot) || (pythonProvider
    ? pythonHostIntegrationConfigured(repoRoot, context.host, runtimeContext).ok
    : projectSkillConfigured(repoRoot, context.host));
  const nextActions = [];
  if (!installed) nextActions.push('运行 spec-runtime-setup --only graphify，安装 pinned Provider。');
  if (legacyRootUnsafe) nextActions.push('旧 .graphify 路径不是可迁移的 contained 实体目录；先由 owner 解析该路径，setup 不会跟随 symlink 或覆盖文件。');
  else if (rootConflict) nextActions.push('同时存在 .graphify/ 与 graphify-out/；先由 owner 解析 artifact root 冲突，setup 不会静默选择。');
  else if (legacyRootExists && !hasCurrent) nextActions.push('运行 spec-runtime-setup --only graphify，将旧 .graphify/ 原子迁移为 provider-native graphify-out/。');
  if (installed && hasCurrent && !queryVerified) nextActions.push('依赖 graph candidate 前，先运行真实的 Graphify query probe。');
  // KTD5a consumption-side: Provides advisory only when the spec-first baseline exists and HEAD has moved (graph lagged); read-only, does not trigger reconstruction.
  if (hasCurrent && context.targetKind !== 'non-git-folder'
    && readSingleRepoGraphFreshness(repoRoot, resolved.artifact_root).state === 'head-moved') {
    nextActions.push('Graphify 图基线落后当前 HEAD：如需消费前的当轮 currentness，运行 spec-runtime-setup --only graphify --refresh；项目内/已验证的 commit-time hook 若在位会自动刷新。');
  }
  nextActions.push(...graphifyHookNextActions(hookOutcome));
  if (!configured) nextActions.push('重新运行显式 setup，修复 Graphify host integration。');
  if (hasCurrent && !graphIntegrity.ok) nextActions.push(`修复 ${graphIntegrity.reason_code} 后重新生成 graphify-out/。`);
  if (hasCurrent) nextActions.push(...graphifyScopeNextActions(scopeProvenance));
  const degraded = installed && (legacyRootUnsafe || rootConflict || !configured || (hasCurrent && !graphIntegrity.ok)
    || (artifactUsable && !queryVerified) || scopeReadinessBlocked);
  return providerResult(METADATA, {
    providerIdentity: graphifyIdentity(resolvedCommand),
    installed,
    configured,
    initialized: artifactUsable,
    indexed: artifactUsable,
    artifactExists: hasCurrent,
    queryVerified,
    serverReachable: false,
    readinessStatus: !installed ? 'not-run' : (degraded ? 'degraded' : 'unknown'),
    repoAligned: 'unknown',
    firstGenerationStatus: firstGeneration.status,
    firstGenerationScope: firstGeneration.scope,
    requirementWorkspacePath: firstGeneration.requirement_workspace_path,
    firstGenerationNextAction: firstGeneration.next_action,
    scopeProvenance,
    artifactRoot: resolved.artifact_root_relative,
    artifactRefs,
    limitations: graphifyProviderLimitations(
      runtimeContext,
      graphIntegrity,
      null,
      hookOutcome,
      legacyRootUnsafe ? 'graphify-artifact-migration-path-unsafe' : (rootConflict ? 'graphify-artifact-root-conflict' : null),
      scopeProvenance,
    ),
    nextActions,
    refreshMode: hookOutcome.refresh_mode,
    hookInstalled: hookOutcome.installed,
    hookVerified: hookOutcome.verified,
    hookStatus: hookOutcome.status,
    hookSkippedReason: hookOutcome.reason_code,
  });
}

function apply(context = {}, actionPlan = plan(context)) {
  if (actionPlan && actionPlan.blocked) return unsafeReadiness(context, path.resolve(context.repoRoot || actionPlan.repo_root || process.cwd()), actionPlan.reason_code);
  if (!actionPlan || !actionPlan.mutation) return verify(context);
  const repoRoot = path.resolve(context.repoRoot || actionPlan.repo_root || process.cwd());
  const recovery = context.installationOnly ? { ok: true } : recoverGraphifyMigration(repoRoot);
  if (!recovery.ok) return unsafeReadiness(context, repoRoot, recovery.reason_code);
  if (recovery.recovered) {
    actionPlan = plan({ ...context, selected: true, refresh: actionPlan.refresh === true });
    if (!actionPlan || actionPlan.blocked || !actionPlan.mutation) {
      return actionPlan && actionPlan.blocked
        ? unsafeReadiness(context, repoRoot, actionPlan.reason_code)
        : verify(context);
    }
  }
  try {
    assertGraphifyMutationSurfaces(repoRoot, context.host, actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT), context.dependency && context.dependency.ecosystem);
  } catch (error) {
    return unsafeReadiness(context, repoRoot, error.reason_code || 'provider-mutation-surface-unsafe');
  }
  let fallbackUsed = false;
  let mutationFailure = null;
  let generationSource = null;
  let generationIdentity = null;
  let queryIdentity = null;
  let queryGraph = null;
  let optionalHookFailure = null;
  const pythonProvider = true;
  const pathRepair = { status: 'report-only', reason_code: null };
  let runtimeContext = actionPlan.resolved_graphify_command
    ? {
      ...context,
      graphifyCommand: actionPlan.resolved_graphify_command,
      graphifyInterpreter: actionPlan.resolved_graphify_interpreter || null,
      graphifyInstaller: actionPlan.resolved_graphify_installer || null,
      graphifyCollisionState: actionPlan.resolved_graphify_collision_state || 'none',
      graphifyInventoryCount: actionPlan.resolved_graphify_inventory_count || null,
      graphifyOnOriginalPath: actionPlan.resolved_graphify_on_original_path,
      graphifyOriginalPathCommand: actionPlan.original_path_graphify_command,
    }
    : context;
  const resolutionContext = actionPlan.dependency_ecosystem
    ? { ...context, dependency: { ...(context.dependency || {}), ecosystem: actionPlan.dependency_ecosystem } }
    : context;

  function adoptResolvedCommand(resolved) {
    runtimeContext = {
      ...context,
      graphifyCommand: resolved.command,
      graphifyInterpreter: resolved.interpreter || null,
      graphifyInstaller: resolved.installer || null,
      graphifyCollisionState: resolved.collision_state || 'none',
      graphifyInventoryCount: resolved.installed_inventory ? (resolved.installed_inventory.count || null) : null,
      graphifyOnOriginalPath: resolved.on_original_path || pathRepair.status === 'repaired',
      graphifyOriginalPathCommand: resolved.original_path_command || null,
    };
  }

  function currentExecutionIdentity() {
    const identity = probePythonDistributionIdentity(runtimeContext, repoRoot, runtimeContext.graphifyCommand,
      context.dependency, runtimeContext.graphifyInterpreter);
    return graphifyIdentity({ ok: identity.ok, package_identity: identity, command: runtimeContext.graphifyCommand,
      interpreter: identity.interpreter, installer: runtimeContext.graphifyInstaller });
  }

  function currentGraphHash() {
    return graphArtifactSha256(repoRoot, actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT),
      (filename) => readBoundedScopeFile(repoRoot, filename));
  }

  if (actionPlan.resolved_graphify_command) {
    adoptResolvedCommand({
      ok: true,
      command: actionPlan.resolved_graphify_command,
      interpreter: actionPlan.resolved_graphify_interpreter || null,
      installer: actionPlan.resolved_graphify_installer || null,
      collision_state: actionPlan.resolved_graphify_collision_state || 'none',
      installed_inventory: actionPlan.resolved_graphify_inventory_count
        ? { status: 'recorded', count: actionPlan.resolved_graphify_inventory_count }
        : null,
      on_original_path: actionPlan.resolved_graphify_on_original_path === true,
      original_path_command: actionPlan.original_path_graphify_command || null,
    });
  }

  for (const action of actionPlan.actions || []) {
    if (context.installationOnly && !['install-dependency', 'install-project-skill', 'install-qoder-adapter'].includes(action.kind)) continue;
    try {
      assertGraphifyMutationSurfaces(repoRoot, context.host, actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT), context.dependency && context.dependency.ecosystem);
    } catch (error) {
      mutationFailure = error.reason_code || 'provider-mutation-surface-unsafe';
      break;
    }
    if (['verify-query', 'verify-hook', 'ensure-hook'].includes(action.kind)) continue;
    if (!['install-dependency', 'install-qoder-adapter', 'migrate-artifact-root'].includes(action.kind) && !runtimeContext.graphifyCommand) {
      const resolved = resolveGraphifyCommand(resolutionContext, repoRoot, actionPlan.dependency_version);
      if (!resolved.ok) {
        mutationFailure = resolved.reason_code;
        break;
      }
      adoptResolvedCommand(resolved);
    }
    if (['first-generation', 'refresh'].includes(action.kind)) {
      // Project-contained hook installation is a setup-managed mutation. Perform it
      // before taking the generation source snapshot so the snapshot measures the
      // user's source rather than the hook files/config that setup just owns.
      const preGenerationHookTarget = resolveGraphifyHookTarget(repoRoot, context.targetKind);
      if (preGenerationHookTarget.classification === 'project-contained') {
        const preGenerationHook = applyGraphifyHookCapability(
          repoRoot,
          runtimeContext,
          preGenerationHookTarget,
          pythonProvider,
        );
        if (preGenerationHook.status === 'blocked') {
          mutationFailure = preGenerationHook.reason_code || 'graphify-hook-install-failed';
          break;
        }
        if (!preGenerationHook.verified) optionalHookFailure = preGenerationHook;
      }
    }
    if (action.kind === 'install-dependency') {
      const result = run(context, action.command, action.args, {
        cwd: repoRoot,
        timeoutMs: 120000,
        env: graphifyProcessEnv(context),
        inheritEnv: false,
      });
      if (!succeeded(result)) mutationFailure = 'graphify-install-failed';
      else {
        const resolved = resolveGraphifyCommand(resolutionContext, repoRoot, actionPlan.dependency_version);
        if (!resolved.ok) mutationFailure = resolved.reason_code;
        else adoptResolvedCommand(resolved);
      }
    } else if (action.kind === 'install-qoder-adapter') {
      installQoderGraphifyAdapter(repoRoot);
    } else if (action.kind === 'migrate-artifact-root') {
      const migrated = migrateArtifactRoot(repoRoot, action.from, action.to);
      if (!migrated.ok) mutationFailure = migrated.reason_code;
    } else if (action.kind === 'install-project-skill') {
      const result = runGraphify(runtimeContext, action.args, { cwd: repoRoot, timeoutMs: 60000 });
      if (!succeeded(result)) mutationFailure = 'graphify-project-skill-install-failed';
      else {
        try {
          if (pythonProvider) {
            normalizePythonHostIntegration(repoRoot, context.host, runtimeContext);
          } else {
            normalizeGraphifyInstructionSection(repoRoot, context.host);
          }
        } catch (error) {
          mutationFailure = error.reason_code || 'graphify-instruction-normalization-failed';
        }
      }
    } else if (action.kind === 'first-generation') {
      generationIdentity = currentExecutionIdentity();
      generationSource = sourceContentIdentity(captureSourceSnapshot({ ...context, repoRoot }));
      const extract = runGraphify(runtimeContext, action.args, {
        cwd: repoRoot,
        timeoutMs: 120000,
      });
      if (!succeeded(extract) && action.allow_code_only_fallback) {
        fallbackUsed = true;
        const update = runGraphify(runtimeContext, ['update', '.'], {
          cwd: repoRoot,
          timeoutMs: 120000,
        });
        if (!succeeded(update)) mutationFailure = 'graphify-first-generation-failed';
      } else if (!succeeded(extract)) {
        mutationFailure = 'graphify-first-generation-failed';
      }
    } else if (action.kind === 'refresh') {
      generationIdentity = currentExecutionIdentity();
      generationSource = sourceContentIdentity(captureSourceSnapshot({ ...context, repoRoot }));
      const refresh = runGraphify(runtimeContext, action.args, {
        cwd: repoRoot,
        timeoutMs: 120000,
        ...(action.graphify_out ? { env: { GRAPHIFY_OUT: action.graphify_out } } : {}),
      });
      if (!succeeded(refresh)) mutationFailure = 'graphify-refresh-failed';
    }
    if (mutationFailure) break;
  }

  if (context.installationOnly) {
    if (mutationFailure) return unsafeReadiness(context, repoRoot, mutationFailure);
    return verify(runtimeContext);
  }
  let queryVerified = false;
  try {
    assertGraphifyMutationSurfaces(repoRoot, context.host, actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT), context.dependency && context.dependency.ecosystem);
  } catch (error) {
    mutationFailure = error.reason_code || 'provider-mutation-surface-unsafe';
  }
  const artifactRefs = currentArtifactRefs(repoRoot, actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT));
  let graphIntegrity = null;
  if (!mutationFailure && pythonProvider && artifactRefs.length > 0) {
    const supportedCodePresent = hasSupportedCodeFile(actionPlan.requirement_workspace || repoRoot);
    graphIntegrity = inspectGraphIntegrity(actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT), supportedCodePresent);
    if (!graphIntegrity.ok) mutationFailure = graphIntegrity.reason_code;
  }
  if (!mutationFailure && artifactRefs.length > 0) {
    queryIdentity = currentExecutionIdentity();
    try {
      queryGraph = currentGraphHash();
      queryVerified = queryProbeVerified(runGraphify(runtimeContext, ['query', 'main'], { cwd: repoRoot, timeoutMs: 30000 }));
      if (queryGraph !== currentGraphHash()) mutationFailure = 'graphify-artifact-changed-during-verification';
    } catch (_error) {
      mutationFailure = 'graphify-artifact-changed-during-verification';
    }
  }
  const hasArtifact = artifactRefs.length > 0;
  const generationAction = (actionPlan.actions || []).find(
    (action) => ['first-generation', 'refresh'].includes(action.kind),
  );
  const hookTarget = resolveGraphifyHookTarget(repoRoot, context.targetKind);
  const hookOutcome = !mutationFailure
    ? optionalHookFailure || applyGraphifyHookCapability(repoRoot, runtimeContext, hookTarget, pythonProvider)
    : defaultGraphifyHookOutcome(hookTarget);
  if (!mutationFailure && generationAction && currentArtifactRefs(repoRoot, actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT)).length > 0) {
    const currentSource = sourceContentIdentity(captureSourceSnapshot({ ...context, repoRoot }));
    const stableSource = generationSource && currentSource && JSON.stringify(generationSource) === JSON.stringify(currentSource)
      ? generationSource : null;
    const sourceReason = stableSource ? null : (generationSource && currentSource
      ? 'graphify-source-changed-during-generation' : 'graphify-source-snapshot-unavailable');
    const receiptWrite = writeGraphifyScopeProvenance(
      repoRoot,
      actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT),
      actionPlan.requirement_workspace_path || '.',
      generationAction.kind,
      stableSource,
      sourceReason,
    );
    if (!receiptWrite.ok) mutationFailure = receiptWrite.reason_code;
  }
  const scopeProvenance = readGraphifyScopeProvenance(
    repoRoot,
    actionPlan.artifact_root || path.join(repoRoot, CURRENT_ARTIFACT_ROOT),
    actionPlan.requirement_workspace_path || '.',
  );
  const firstGeneration = graphifyFirstGenerationFacts(hasArtifact, scopeProvenance);
  const scopeReadinessBlocked = graphifyScopeReadinessBlocked(scopeProvenance);
  const generatedThisRun = !mutationFailure && (actionPlan.actions || []).some(
    (action) => ['first-generation', 'refresh'].includes(action.kind),
  );
  // KTD5a: spec-first; when generating diagrams, create a single-repository baseline snapshot for consumption side read-only comparison against current HEAD.
  if (generatedThisRun && hasArtifact && context.targetKind !== 'non-git-folder') {
    writeSingleRepoGraphBaseline(repoRoot, path.join(repoRoot, CURRENT_ARTIFACT_ROOT));
  }
  const configured = isSpecFirstSourceRepo(repoRoot) || (pythonProvider
    ? pythonHostIntegrationConfigured(repoRoot, context.host, runtimeContext).ok
    : projectSkillConfigured(repoRoot, context.host));
  if (!mutationFailure && !configured) mutationFailure = 'graphify-project-skill-post-probe-failed';
  let incumbentCleanup = { status: 'not-needed', reason_code: null };
  // Verify the actual execution environment prior to release; do not treat the historical pin of a plan as the current installation identity.
  const finalIdentity = runtimeContext.graphifyCommand
    ? probePythonDistributionIdentity(runtimeContext, repoRoot, runtimeContext.graphifyCommand,
      context.dependency, runtimeContext.graphifyInterpreter) : null;
  if (!mutationFailure && (!finalIdentity || !finalIdentity.ok)) {
    mutationFailure = (finalIdentity && finalIdentity.reason_code) || 'graphify-package-identity-unverified';
  }
  const publishedIdentity = graphifyIdentity({ ok: finalIdentity && finalIdentity.ok, package_identity: finalIdentity,
    command: runtimeContext.graphifyCommand, interpreter: finalIdentity && finalIdentity.interpreter,
    installer: runtimeContext.graphifyInstaller });
  if (!mutationFailure && queryVerified) {
    const identities = [queryIdentity, publishedIdentity, ...(generationAction ? [generationIdentity] : [])];
    if (identities.some((identity) => !identity || !identity.inventory_sha256)) mutationFailure = 'graphify-package-identity-unverified';
    else if (new Set(identities.map((identity) => JSON.stringify(identity))).size !== 1) mutationFailure = 'graphify-identity-changed-during-verification';
    try {
      if (queryGraph !== currentGraphHash()) mutationFailure = mutationFailure || 'graphify-artifact-changed-during-verification';
    } catch (_error) { mutationFailure = mutationFailure || 'graphify-artifact-changed-during-verification'; }
  }
  if (!mutationFailure && configured && !isSpecFirstSourceRepo(repoRoot) && queryVerified && graphIntegrity?.ok
    && scopeProvenance.status === 'verified' && !scopeReadinessBlocked && scopeProvenance.graph_sha256 === queryGraph
    && (hookTarget.classification === 'not-applicable' || hookOutcome.verified)
    && runtimeContext.graphifyCollisionState === 'npm-incumbent') {
    incumbentCleanup = cleanupNpmGraphifyIncumbent(runtimeContext, repoRoot);
    if (!incumbentCleanup.ok) mutationFailure = incumbentCleanup.reason_code;
    else runtimeContext = { ...runtimeContext, graphifyCollisionState: 'none', graphifyOriginalPathCommand: null };
  }
  const degraded = Boolean(mutationFailure) || !hasArtifact || !queryVerified || scopeReadinessBlocked;
  const nextActions = [];
  if (mutationFailure) nextActions.push(`检查 ${mutationFailure} 的 Graphify diagnostic，并重新运行显式 setup。`);
  if (hasArtifact && !queryVerified) nextActions.push('依赖 graph candidate 前，先运行真实的 Graphify query probe。');
  nextActions.push(...graphifyHookNextActions(hookOutcome));
  if (hasArtifact) nextActions.push(...graphifyScopeNextActions(scopeProvenance));
  const pathVisibilityAction = graphifyPathVisibilityAction(runtimeContext, pathRepair);
  if (pathVisibilityAction) nextActions.push(pathVisibilityAction);
  return providerResult(METADATA, {
    providerIdentity: publishedIdentity,
    installed: Boolean(finalIdentity?.ok),
    configured,
    initialized: hasArtifact,
    indexed: hasArtifact,
    artifactExists: hasArtifact,
    queryVerified,
    fallbackUsed,
    readinessStatus: degraded ? 'degraded' : (generatedThisRun && scopeProvenance.source_snapshot ? 'fresh' : 'unknown'),
    repoAligned: 'unknown',
    firstGenerationStatus: mutationFailure && !hasArtifact ? 'failed' : firstGeneration.status,
    firstGenerationScope: firstGeneration.scope,
    requirementWorkspacePath: firstGeneration.requirement_workspace_path,
    firstGenerationNextAction: firstGeneration.next_action,
    scopeProvenance,
    artifactRoot: actionPlan.artifact_root_relative || null,
    artifactRefs,
    limitations: mutationFailure
      ? [providerLimitation('failed', mutationFailure, 'Graphify setup 失败。')]
      : graphifyProviderLimitations(runtimeContext, graphIntegrity, incumbentCleanup, hookOutcome, null, scopeProvenance),
    nextActions,
    refreshMode: hookOutcome.refresh_mode,
    hookInstalled: hookOutcome.installed,
    hookVerified: hookOutcome.verified,
    hookStatus: hookOutcome.status,
    hookSkippedReason: hookOutcome.reason_code,
  });
}

function refresh(context = {}, actionPlan = plan({ ...context, selected: true, refresh: true })) {
  if (!actionPlan.refresh) {
    return providerResult(METADATA, {
      installed: false,
      readinessStatus: 'degraded',
      limitations: [providerLimitation(
        'blocked',
        'graphify-refresh-plan-required',
        'Graphify refresh 需要显式 refresh action plan。',
      )],
      nextActions: ['使用 spec-runtime-setup --only graphify --refresh 重新运行。'],
      hookStatus: 'unknown',
    });
  }
  return apply(context, actionPlan);
}

function uninstall(context = {}) {
  return {
    schema_version: 'provider-action-plan.v1',
    provider: 'graphify',
    repo_root: path.resolve(context.repoRoot || process.cwd()),
    mutation: false,
    blocked: false,
    reason_code: 'provider-artifacts-retained',
    actions: [],
    non_actions: [
      '没有独立的显式移除 contract 时，setup 不会删除 graphify-out/、Provider 安装的 project skill、instruction 或 git hook。',
    ],
  };
}

function runGraphify(context, args, options) {
  return run(context, context.graphifyCommand || 'graphify', args, {
    ...options,
    env: graphifyProcessEnv(context, options && options.env),
    inheritEnv: false,
  });
}

function resolveGraphifyHookTarget(repoRoot, targetKind = '') {
  if (targetKind === 'non-git-folder') {
    return {
      classification: 'not-applicable',
      reason_code: 'graphify-hook-not-applicable-non-git-folder',
    };
  }
  const resolved = resolveGitPath(repoRoot, 'hooks');
  if (!resolved.ok) {
    if (resolved.reason_code === 'not-a-git-repo') {
      return {
        classification: 'not-applicable',
        reason_code: 'not-a-git-repo',
      };
    }
    return {
      classification: 'unsafe',
      reason_code: 'graphify-hook-path-resolve-failed',
    };
  }
  if (!isPathWithin(resolved.absolute, repoRoot)) {
    return {
      classification: 'external',
      reason_code: 'graphify-hook-path-outside-project',
      // For external read-only marker validation (R3/KTD2); publicGraphifyHookTarget does not expose this absolute path.
      absolute: resolved.absolute,
    };
  }
  try {
    const absolute = assertContainedPath(repoRoot, resolved.absolute, {
      reasonCode: 'graphify-hook-symlink-escape',
    });
    return {
      classification: 'project-contained',
      reason_code: null,
      absolute,
      root_relative: relativeRef(repoRoot, absolute) || '.',
    };
  } catch (error) {
    return {
      classification: 'unsafe',
      reason_code: error.reason_code || 'graphify-hook-symlink-escape',
    };
  }
}

function publicGraphifyHookTarget(target) {
  if (target.classification === 'project-contained') {
    return {
      classification: target.classification,
      reason_code: null,
      root_relative: target.root_relative,
      hook_names: [...GRAPHIFY_HOOK_NAMES],
    };
  }
  return {
    classification: target.classification,
    reason_code: target.reason_code,
  };
}

function defaultGraphifyHookOutcome(target) {
  if (target.classification === 'not-applicable') {
    return {
      installed: false,
      verified: false,
      status: 'skipped',
      reason_code: target.reason_code,
      refresh_mode: 'manual-only',
    };
  }
  if (target.classification !== 'project-contained') {
    return {
      installed: false,
      verified: false,
      status: 'blocked',
      reason_code: target.reason_code,
      refresh_mode: 'manual-only',
    };
  }
  return {
    installed: false,
    verified: false,
    status: 'unknown',
    reason_code: null,
    refresh_mode: 'manual-only',
  };
}

function probeExternalGraphifyHookMarker(hooksRoot) {
  const detected = { post_commit: false, complete: true, legacy_artifact_override: false };
  for (const name of GRAPHIFY_HOOK_NAMES) {
    const file = path.join(hooksRoot, name);
    try {
      const stat = fs.lstatSync(file);
      if (!stat.isFile()) { detected.complete = false; continue; }
      const contents = readBoundedExternalHook(file, 1024 * 1024);
      if (contents == null) { detected.complete = false; continue; }
      if (name === 'post-commit' && contents.includes(GRAPHIFY_HOOK_MARKER)) detected.post_commit = true;
      if (usesLegacyGraphifyArtifactOverride(contents)) detected.legacy_artifact_override = true;
    } catch (error) {
      if (error.code !== 'ENOENT') detected.complete = false;
    }
  }
  return detected;
}

function readBoundedExternalHook(file, maxBytes) {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > maxBytes) return null;
    const bytes = Buffer.alloc(stat.size);
    let size = 0;
    while (size < bytes.length) {
      const count = fs.readSync(fd, bytes, size, bytes.length - size, null);
      if (!count) break;
      size += count;
    }
    const after = fs.fstatSync(fd);
    return size === stat.size && stat.size === after.size && stat.ctimeMs === after.ctimeMs ? bytes.toString('utf8') : null;
  } finally {
    fs.closeSync(fd);
  }
}

function usesLegacyGraphifyArtifactOverride(contents) {
  return String(contents)
    .split(/\r?\n/)
    .some((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return false;
      return /(?:^|[\s;])(?:export\s+)?GRAPHIFY_OUT\s*=\s*(?:'\.graphify'|"\.graphify"|\.graphify)(?=$|[\s;])/.test(trimmed);
    });
}

function externalGraphifyHookOutcome(target) {
  const marker = target && target.absolute
    ? probeExternalGraphifyHookMarker(target.absolute)
    : { post_commit: false, legacy_artifact_override: false };
  if (marker.legacy_artifact_override) {
    return {
      installed: false,
      verified: false,
      status: 'blocked',
      reason_code: 'graphify-external-hook-legacy-artifact-override',
      refresh_mode: 'manual-only',
    };
  }
  if (!marker.complete) return blockedGraphifyHookOutcome('graphify-external-hook-inspection-incomplete');
  if (marker.post_commit) {
    // Read-only confirmation valid hooks root (external project) exists Graphify commit hook.
    // KTD3: verified-external ≠ project-owned verified; hook_installed/hook_verified remains false
    // External hook execution is handled by Git and is not validated by the spec-first structure.
    return {
      installed: false,
      verified: false,
      status: 'verified-external',
      reason_code: 'graphify-hook-external-verified',
      refresh_mode: 'commit-hook-external-verified',
    };
  }
  return {
    installed: false,
    verified: false,
    status: 'blocked',
    reason_code: 'graphify-hook-path-outside-project',
    refresh_mode: 'manual-only',
  };
}

function graphifyHookTargetMatches(repoRoot, expectedRoot) {
  const current = resolveGraphifyHookTarget(repoRoot);
  return current.classification === 'project-contained'
    && path.resolve(current.absolute) === path.resolve(expectedRoot);
}

function runProjectGraphifyHookCommand(runtimeContext, repoRoot, hooksRoot, args, timeoutMs) {
  if (!graphifyHookTargetMatches(repoRoot, hooksRoot)) {
    return { ok: false, reason_code: 'graphify-hook-target-changed' };
  }
  const result = runGraphify(runtimeContext, args, {
    cwd: repoRoot,
    timeoutMs,
    env: {
      GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'core.hooksPath',
      GIT_CONFIG_VALUE_0: hooksRoot,
    },
  });
  if (!graphifyHookTargetMatches(repoRoot, hooksRoot)) {
    return { ok: false, reason_code: 'graphify-hook-target-changed' };
  }
  return { ok: true, result };
}

function blockedGraphifyHookOutcome(reasonCode) {
  return {
    installed: false,
    verified: false,
    status: 'blocked',
    reason_code: reasonCode,
    refresh_mode: 'manual-only',
  };
}

function failedGraphifyHookOutcome(reasonCode, installed = false) {
  return {
    installed,
    verified: false,
    status: installed ? 'installed' : 'failed',
    reason_code: reasonCode,
    refresh_mode: 'manual-only',
  };
}

function verifyGraphifyHookCapability(repoRoot, runtimeContext, target, installed, pythonProvider) {
  // Project external effective hooks root: Read-only verification of whether the commit hook carries the Graphify marker (R3)
  // Report verified-external / blocked regardless of provider installation; never execute/write/status.
  if (target.classification === 'external') return externalGraphifyHookOutcome(target);
  const outcome = defaultGraphifyHookOutcome(target);
  if (!installed || target.classification !== 'project-contained') return outcome;
  const hook = runProjectGraphifyHookCommand(runtimeContext, repoRoot, target.absolute, ['hook', 'status'], 30000);
  if (!hook.ok) return blockedGraphifyHookOutcome(hook.reason_code);
  if (!succeeded(hook.result)) return failedGraphifyHookOutcome('graphify-hook-status-failed');
  const structural = pythonProvider
    ? verifyPythonGraphifyHooks(repoRoot, runtimeContext, target.absolute)
    : { ok: true, reason_code: null };
  return structural.ok
    ? {
      installed: true,
      verified: true,
      status: 'verified',
      reason_code: null,
      refresh_mode: METADATA.steady_state.refresh_mode,
    }
    : failedGraphifyHookOutcome(structural.reason_code, true);
}

function applyGraphifyHookCapability(repoRoot, runtimeContext, target, pythonProvider) {
  if (target.classification === 'external') return externalGraphifyHookOutcome(target);
  if (target.classification !== 'project-contained') return defaultGraphifyHookOutcome(target);
  const hooksRoot = target.absolute;
  let hookInstalled = false;
  let hook = runProjectGraphifyHookCommand(runtimeContext, repoRoot, hooksRoot, ['hook', 'status'], 30000);
  if (!hook.ok) return blockedGraphifyHookOutcome(hook.reason_code);
  const pythonHooksMissing = pythonProvider
    ? !pythonHookMarkersPresent(repoRoot, hooksRoot)
    : false;
  const pythonHookProbe = pythonProvider && !pythonHooksMissing
    ? verifyPythonGraphifyHooks(repoRoot, runtimeContext, hooksRoot)
    : { ok: false, reason_code: 'graphify-provider-hook-not-found' };
  const pythonHooksNeedReinstall = pythonProvider
    && pythonHookProbe.reason_code === 'graphify-hook-interpreter-stale';
  if (pythonHooksNeedReinstall) {
    const uninstall = runProjectGraphifyHookCommand(runtimeContext, repoRoot, hooksRoot, ['hook', 'uninstall'], 60000);
    if (!uninstall.ok) return blockedGraphifyHookOutcome(uninstall.reason_code);
    if (!succeeded(uninstall.result)) return failedGraphifyHookOutcome('graphify-hook-uninstall-failed');
    const install = runProjectGraphifyHookCommand(runtimeContext, repoRoot, hooksRoot, ['hook', 'install'], 60000);
    if (!install.ok) return blockedGraphifyHookOutcome(install.reason_code);
    hookInstalled = succeeded(install.result);
    if (!hookInstalled) return failedGraphifyHookOutcome('graphify-hook-install-failed');
  } else if (!succeeded(hook.result) || pythonHooksMissing) {
    const install = runProjectGraphifyHookCommand(runtimeContext, repoRoot, hooksRoot, ['hook', 'install'], 60000);
    if (!install.ok) return blockedGraphifyHookOutcome(install.reason_code);
    hookInstalled = succeeded(install.result);
    if (!hookInstalled) return failedGraphifyHookOutcome('graphify-hook-install-failed');
  }
  if (!succeeded(hook.result) && !hookInstalled) {
    return failedGraphifyHookOutcome('graphify-hook-status-failed');
  }
  if (!graphifyHookTargetMatches(repoRoot, hooksRoot)) {
    return blockedGraphifyHookOutcome('graphify-hook-target-changed');
  }
  try {
    if (pythonProvider) normalizePythonGraphifyHooks(repoRoot, runtimeContext, hooksRoot);
  } catch (error) {
    return failedGraphifyHookOutcome(error.reason_code || 'graphify-hook-path-repair-failed', hookInstalled || succeeded(hook.result));
  }
  hook = runProjectGraphifyHookCommand(runtimeContext, repoRoot, hooksRoot, ['hook', 'status'], 30000);
  if (!hook.ok) return blockedGraphifyHookOutcome(hook.reason_code);
  const structural = pythonProvider
    ? verifyPythonGraphifyHooks(repoRoot, runtimeContext, hooksRoot)
    : { ok: true, reason_code: null };
  const verified = succeeded(hook.result) && structural.ok;
  return verified
    ? {
      installed: true,
      verified: true,
      status: 'verified',
      reason_code: null,
      refresh_mode: METADATA.steady_state.refresh_mode,
    }
    : failedGraphifyHookOutcome(
      succeeded(hook.result) ? structural.reason_code : 'graphify-hook-status-failed',
      hookInstalled || succeeded(hook.result),
    );
}

// Single bin consume-side freshness (R10/R11/KTD5a): spec-first; baseline snapshot written only when own graph is generated;
// Consumer-side reads only compare with the current HEAD, producing advisory facts without triggering reconstruction. external/native hook refresh image
// No-baseline degradation: use the existing unknown honest signal from verify().
const SINGLE_REPO_GRAPH_BASELINE = 'spec-first-graph-baseline.json';

function graphifyScopeReceiptRef(repoRoot, artifactRoot) {
  return relativeRef(repoRoot, path.join(artifactRoot, GRAPHIFY_SCOPE_RECEIPT));
}

function graphArtifactSha256(repoRoot, artifactRoot, readFile = fs.readFileSync) {
  const graphPath = assertContainedPath(repoRoot, path.join(artifactRoot, 'graph.json'), {
    reasonCode: 'graphify-scope-provenance-graph-unsafe',
  });
  const graphEntry = lstatOrNull(graphPath);
  if (!graphEntry || graphEntry.isSymbolicLink() || !graphEntry.isFile()) {
    throw reasonError('graphify-scope-provenance-graph-unsafe', 'Graphify scope receipt 只能绑定真实 graph.json 文件');
  }
  return crypto.createHash('sha256').update(readFile(graphPath)).digest('hex');
}

function readBoundedScopeFile(repoRoot, filename, encoding) {
  const maxBytes = path.basename(filename) === GRAPHIFY_SCOPE_RECEIPT ? 65536 : 64 * 1024 * 1024;
  const signature = (stat) => JSON.stringify([stat.dev, stat.ino, stat.size, stat.mode, stat.nlink, stat.mtimeMs, stat.ctimeMs]);
  assertContainedPath(repoRoot, filename, { reasonCode: 'graphify-scope-provenance-unsafe' });
  const stat = fs.lstatSync(filename);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) throw reasonError('graphify-scope-provenance-unsafe');
  if (stat.size > maxBytes) throw reasonError('graphify-scope-provenance-size-limit');
  const fd = fs.openSync(filename, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
  try {
    if (signature(fs.fstatSync(fd)) !== signature(stat)) throw reasonError('graphify-scope-provenance-changed-during-read');
    const bytes = Buffer.alloc(stat.size + 1);
    let size = 0;
    while (size < bytes.length) {
      const count = fs.readSync(fd, bytes, size, bytes.length - size, null);
      if (!count) break;
      size += count;
    }
    assertContainedPath(repoRoot, filename, { reasonCode: 'graphify-scope-provenance-unsafe' });
    if (size !== stat.size || signature(fs.fstatSync(fd)) !== signature(stat)
      || signature(fs.lstatSync(filename)) !== signature(stat)) throw reasonError('graphify-scope-provenance-changed-during-read');
    const result = bytes.subarray(0, size);
    return encoding ? result.toString(encoding) : result;
  } finally {
    fs.closeSync(fd);
  }
}

function scopeProvenanceResult(status, requestedPath, verifiedPath, receiptRef, reasonCode = null) {
  return {
    status,
    reason_code: reasonCode,
    requested_requirement_workspace_path: requestedPath || null,
    verified_requirement_workspace_path: verifiedPath || null,
    receipt_ref: receiptRef || null,
  };
}

function readCurrentScopeProvenance(context = {}) {
  const repoRoot = path.resolve(context.repoRoot || process.cwd());
  if (typeof context.requirementWorkspace !== 'string' || !context.requirementWorkspace) {
    return scopeProvenanceResult('unknown', null, null, null, 'graphify-scope-provenance-scope-unknown');
  }
  try {
    const resolved = resolveProviderPaths({ requirementWorkspace: context.requirementWorkspace }, repoRoot);
    if (!resolved.ok) return scopeProvenanceResult('invalid', context.requirementWorkspace, null, null, resolved.reason_code);
    if (lstatOrNull(path.join(repoRoot, LEGACY_ARTIFACT_ROOT))) {
      throw reasonError('graphify-artifact-root-conflict');
    }
    assertGraphifyArtifactSurface(repoRoot, resolved.artifact_root);
    return readGraphifyScopeProvenance(repoRoot, resolved.artifact_root, resolved.workspace_relative,
      (filename, encoding) => readBoundedScopeFile(repoRoot, filename, encoding));
  } catch (error) {
    return scopeProvenanceResult('invalid', context.requirementWorkspace, null, null, error.reason_code || 'graphify-scope-provenance-invalid');
  }
}

function readGraphifyScopeProvenance(repoRoot, artifactRoot, requestedPath, readFile = fs.readFileSync) {
  const receiptRef = graphifyScopeReceiptRef(repoRoot, artifactRoot);
  const receiptPath = path.join(artifactRoot, GRAPHIFY_SCOPE_RECEIPT);
  try {
    assertGraphifyArtifactSurface(repoRoot, artifactRoot);
    const receiptEntry = lstatOrNull(receiptPath);
    if (!receiptEntry) {
      return scopeProvenanceResult(
        'missing',
        requestedPath,
        null,
        receiptRef,
        'graphify-scope-provenance-missing',
      );
    }
    if (receiptEntry.isSymbolicLink() || !receiptEntry.isFile()) {
      return scopeProvenanceResult(
        'invalid',
        requestedPath,
        null,
        receiptRef,
        'graphify-scope-provenance-unsafe',
      );
    }
    const receipt = JSON.parse(readFile(receiptPath, 'utf8'));
    const receiptWorkspacePath = receipt && typeof receipt.requirement_workspace_path === 'string'
      && receipt.requirement_workspace_path.length > 0
      ? receipt.requirement_workspace_path
      : null;
    const workspaceValidation = receiptWorkspacePath ? validateRelativeProviderPath(
      receiptWorkspacePath,
      'graphify-scope-provenance-invalid',
      'graphify-scope-provenance-invalid',
    ) : { ok: false, reason_code: 'graphify-scope-provenance-invalid' };
    const verifiedPath = workspaceValidation.ok
      ? (relativeRef(repoRoot, path.resolve(repoRoot, workspaceValidation.relative_path)) || '.')
      : null;
    const artifactRootRef = relativeRef(repoRoot, artifactRoot);
    const receiptValid = receipt
      && receipt.schema_version === 'graphify-scope-provenance.v1'
      && receipt.provider === 'graphify'
      && receipt.artifact_root === artifactRootRef
      && ['first-generation', 'refresh'].includes(receipt.operation)
      && verifiedPath
      && /^[a-f0-9]{64}$/.test(String(receipt.graph_sha256 || ''));
    if (!receiptValid) {
      return scopeProvenanceResult(
        'invalid',
        requestedPath,
        verifiedPath,
        receiptRef,
        'graphify-scope-provenance-invalid',
      );
    }
    if (receipt.graph_sha256 !== graphArtifactSha256(repoRoot, artifactRoot, readFile)) {
      return scopeProvenanceResult(
        'invalid',
        requestedPath,
        verifiedPath,
        receiptRef,
        'graphify-scope-provenance-artifact-mismatch',
      );
    }
    if (verifiedPath !== requestedPath) {
      return scopeProvenanceResult(
        'mismatch',
        requestedPath,
        verifiedPath,
        receiptRef,
        'graphify-scope-provenance-mismatch',
      );
    }
    const sourceSnapshot = receipt.source_reason_code == null ? sourceContentIdentity(receipt.source_snapshot) : null;
    return { ...scopeProvenanceResult('verified', requestedPath, verifiedPath, receiptRef), graph_sha256: receipt.graph_sha256,
      ...(sourceSnapshot ? { source_snapshot: sourceSnapshot } : {}),
      ...(['graphify-source-changed-during-generation', 'graphify-source-snapshot-unavailable'].includes(receipt.source_reason_code)
        ? { source_reason_code: receipt.source_reason_code } : {}) };
  } catch (error) {
    return scopeProvenanceResult(
      'invalid',
      requestedPath,
      null,
      receiptRef,
      error && error.reason_code ? error.reason_code : 'graphify-scope-provenance-invalid',
    );
  }
}

function writeGraphifyScopeProvenance(repoRoot, artifactRoot, requirementWorkspacePath, operation, sourceSnapshot = null, sourceReason = null) {
  const receiptPath = path.join(artifactRoot, GRAPHIFY_SCOPE_RECEIPT);
  const temporaryPath = path.join(
    artifactRoot,
    `.${GRAPHIFY_SCOPE_RECEIPT}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`,
  );
  try {
    assertGraphifyArtifactSurface(repoRoot, artifactRoot);
    ensureContainedDirectory(repoRoot, artifactRoot, { reasonCode: 'graphify-scope-provenance-unsafe' });
    assertContainedPath(repoRoot, receiptPath, { reasonCode: 'graphify-scope-provenance-unsafe' });
    assertContainedPath(repoRoot, temporaryPath, { reasonCode: 'graphify-scope-provenance-unsafe' });
    const existing = lstatOrNull(receiptPath);
    if (existing && (existing.isSymbolicLink() || !existing.isFile())) {
      throw reasonError('graphify-scope-provenance-unsafe', 'Graphify scope receipt 必须是真实文件');
    }
    const payload = {
      schema_version: 'graphify-scope-provenance.v1',
      provider: 'graphify',
      artifact_root: relativeRef(repoRoot, artifactRoot),
      requirement_workspace_path: requirementWorkspacePath || '.',
      operation,
      graph_sha256: graphArtifactSha256(repoRoot, artifactRoot),
      source_snapshot: sourceSnapshot,
      source_reason_code: sourceReason,
    };
    fs.writeFileSync(temporaryPath, `${JSON.stringify(payload, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
    const current = lstatOrNull(receiptPath);
    if (current && (current.isSymbolicLink() || !current.isFile())) {
      throw reasonError('graphify-scope-provenance-unsafe', '写入期间 Graphify scope receipt 类型发生变化');
    }
    assertGraphifyArtifactSurface(repoRoot, artifactRoot);
    fs.renameSync(temporaryPath, receiptPath);
    assertGraphifyArtifactSurface(repoRoot, artifactRoot);
    return { ok: true, receipt_ref: graphifyScopeReceiptRef(repoRoot, artifactRoot) };
  } catch (error) {
    return {
      ok: false,
      reason_code: error && error.reason_code
        ? error.reason_code
        : 'graphify-scope-provenance-write-failed',
    };
  } finally {
    try {
      if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
    } catch (_error) {
      // The primary write result remains the authoritative fact.
    }
  }
}

function graphifyFirstGenerationFacts(artifactExists, scopeProvenance) {
  const verified = artifactExists && scopeProvenance && scopeProvenance.status === 'verified';
  const verifiedPath = scopeProvenance
    ? scopeProvenance.verified_requirement_workspace_path
    : null;
  return {
    status: artifactExists ? (verified ? 'completed' : 'unknown') : 'not-run',
    scope: verified ? (verifiedPath === '.' ? 'project' : 'user-specified') : 'unknown',
    requirement_workspace_path: verifiedPath,
    next_action: artifactExists && !verified
      ? '先通过显式 Graphify refresh 为 requested scope 写入匹配当前 graph.json 的 scope provenance receipt，再声明该范围已完成。'
      : null,
  };
}

function graphifyScopeReadinessBlocked(scopeProvenance) {
  return Boolean(scopeProvenance
    && (['mismatch', 'invalid'].includes(scopeProvenance.status)
      || scopeProvenance.source_reason_code === 'graphify-source-changed-during-generation'));
}

function graphifyScopeNextActions(scopeProvenance) {
  if (scopeProvenance?.source_reason_code === 'graphify-source-changed-during-generation') {
    return ['构图期间源码发生变化；在源码稳定后显式运行 Graphify refresh，再验证当前图。'];
  }
  if (scopeProvenance?.source_reason_code === 'graphify-source-snapshot-unavailable') {
    return ['构图未取得完整源码快照；检查源码路径/采集预算后显式 refresh，当前图仅作 advisory candidate。'];
  }
  if (!scopeProvenance || scopeProvenance.status === 'verified') return [];
  if (scopeProvenance.status === 'mismatch') {
    return ['requested Graphify scope 与 artifact scope provenance 不匹配；运行显式 --only graphify --refresh --requirement-workspace <scope> 后重新 verify。'];
  }
  if (scopeProvenance.status === 'missing') {
    return ['Graphify artifact 缺少 scope provenance receipt；旧图仍可作为 advisory candidate，但不得把本次 requested scope 标记为 completed。'];
  }
  return [`Graphify scope provenance 无效（${scopeProvenance.reason_code || 'unknown'}）；重新运行显式 Graphify refresh 后再验证 scope。`];
}

function readGitHeadSha(repoRoot) {
  const result = runGit(repoRoot, ['rev-parse', 'HEAD']);
  if (result.error || result.status !== 0) return null;
  return String(result.stdout || '').trim() || null;
}

function writeSingleRepoGraphBaseline(repoRoot, artifactRoot) {
  try {
    const head = readGitHeadSha(repoRoot);
    if (!head) return;
    ensureContainedDirectory(repoRoot, artifactRoot, { reasonCode: 'graphify-baseline-symlink-escape' });
    const target = assertContainedPath(repoRoot, path.join(artifactRoot, SINGLE_REPO_GRAPH_BASELINE), {
      reasonCode: 'graphify-baseline-symlink-escape',
    });
    fs.writeFileSync(target, `${JSON.stringify({ schema_version: 'graphify-single-repo-baseline.v1', head_sha: head }, null, 2)}\n`, 'utf8');
  } catch (_error) {
    // Baseline is advisory; write failure does not block core setup.
  }
}

function readSingleRepoGraphFreshness(repoRoot, artifactRoot) {
  try {
    const target = path.join(artifactRoot, SINGLE_REPO_GRAPH_BASELINE);
    if (!fs.existsSync(target)) return { state: 'no-baseline' };
    const baseline = JSON.parse(fs.readFileSync(target, 'utf8'));
    const head = readGitHeadSha(repoRoot);
    if (!head || !baseline || !baseline.head_sha) return { state: 'unknown' };
    return { state: head === baseline.head_sha ? 'reflects-head' : 'head-moved' };
  } catch (_error) {
    return { state: 'unknown' };
  }
}

function graphifyHookNextActions(outcome) {
  if (!outcome || outcome.verified) return [];
  if (outcome.status === 'verified-external') {
    return [
      'commit-time 自动刷新已只读验证到 post-commit 标记；未验证 Git 是否执行。请单独查看查询结果，并回源确认图内容。',
    ];
  }
  if (outcome.status === 'blocked' && outcome.reason_code === 'graphify-external-hook-legacy-artifact-override') {
    return [
      '有效 Git hooks root（项目外）的 Graphify hook 仍设置 GRAPHIFY_OUT=.graphify，可能重新生成旧 artifact root；setup 保持只读并降级为 manual-only。请由该外部 hook 的 owner 移除 legacy override 后重试。',
    ];
  }
  if (outcome.status === 'blocked' && outcome.reason_code === 'graphify-hook-path-outside-project') {
    return [
      '可选 commit-time 自动刷新未检测到：指定的项目外文件中未见提交标记。setup 不读取其他钩子，也不写入外部 hook。请使用显式刷新；如需调整钩子策略，由仓库 owner 确认。',
    ];
  }
  if (outcome.reason_code === 'graphify-external-hook-inspection-incomplete') {
    return ['外部钩子不是可完整读取的限长普通文件；无法确认标记和旧路径设置，请使用显式刷新。'];
  }
  if (outcome.status === 'blocked' && outcome.reason_code === 'graphify-hook-target-changed') {
    return ['Git hooks root 在 hook 操作期间发生变化；setup 已停止 normalize、cleanup 和 verified claim，请确认项目 Git 配置后重试。'];
  }
  if (outcome.status === 'blocked') {
    return ['Graphify project-local hook 未通过路径安全检查；未修改 Git hook 策略，稳态刷新使用显式 --refresh。'];
  }
  if (outcome.status === 'skipped') {
    return ['当前目录没有可用的 project-local Git hook；Graphify 稳态刷新使用显式 --refresh。'];
  }
  return ['项目内 Graphify 自动刷新未验证；如需该增强可重新运行显式 setup。核心查询请单独查看查询结果。'];
}

function readCurrentIdentity(context = {}) {
  if (!context.dependency || context.dependency.ecosystem !== 'pypi') {
    return { status: 'unknown', reason_code: 'graphify-python-provider-required' };
  }
  const deadline = performance.now() + 5000;
  const remaining = () => {
    const budget = Math.floor(deadline - performance.now());
    if (budget <= 0) throw reasonError('graphify-identity-probe-timeout');
    return budget;
  };
  const probeContext = { ...context, identityOnly: true, runner(command, args, options) {
    const result = run(context, command, args, { ...options,
      env: { ...options.env, PYTHONDONTWRITEBYTECODE: '1' },
      timeoutMs: Math.min(options.timeoutMs || 5000, remaining()) });
    remaining();
    return result;
  } };
  try {
    const resolved = resolveGraphifyCommand(probeContext, path.resolve(context.repoRoot || process.cwd()));
    if (!resolved.ok) return {
      status: resolved.reason_code === 'graphify-package-version-mismatch' ? 'stale' : 'unknown',
      reason_code: resolved.reason_code,
    };
    return { status: 'confirmed', identity: graphifyIdentity(resolved) };
  } catch (error) {
    return { status: 'unknown', reason_code: error.reason_code === 'graphify-identity-probe-timeout' ? error.reason_code : 'graphify-package-identity-unverified' };
  }
}

function graphifyIdentity(resolved) {
  if (!resolved || !resolved.ok || !resolved.package_identity) return null;
  const identity = resolved.package_identity;
  const packages = identity.inventory && identity.inventory.packages;
  const validInventory = Array.isArray(packages) && packages.length > 0 && packages.length <= 10000
    && packages.every((entry) => Array.isArray(entry) && entry.length === 2
      && entry.every((value) => typeof value === 'string' && value.length > 0));
  return {
    package: identity.package,
    version: identity.version,
    command: resolved.command,
    interpreter: resolved.interpreter,
    installer: resolved.installer,
    inventory_sha256: validInventory
      ? crypto.createHash('sha256').update(JSON.stringify(packages.map((entry) => JSON.stringify(entry)).sort())).digest('hex') : null,
  };
}

function resolveGraphifyCommand(context, repoRoot) {
  return resolvePythonGraphifyCommand(context, repoRoot, context.dependency);
}

function resolvePythonGraphifyCommand(context, repoRoot, dependency) {
  const python = resolveCompatiblePython(context, repoRoot);
  if (!python.ok) return python;
  const manager = resolvePythonToolManager(context, repoRoot);
  if (!manager.ok) return manager;
  const homeDir = path.resolve(context.homeDir || os.homedir());
  const windows = context.platform === 'windows' || process.platform === 'win32';
  const originalPath = providerOriginalPath(context);
  const originalPathCommand = commandFromSearchPath('graphify', originalPath, windows, context.env || {});
  const collisionState = originalPathCommand && !context.identityOnly
    ? classifyOriginalGraphifyCommand(context, repoRoot, originalPathCommand)
    : 'none';
  const candidateNames = windows ? ['graphify.exe', 'graphify.cmd', 'graphify'] : ['graphify'];
  const binDirectories = manager.kind === 'uv'
    ? resolveUvBinDirectories(context, repoRoot, homeDir)
    : resolvePipxBinDirectories(context, repoRoot, homeDir);
  const candidates = [];
  for (const directory of binDirectories) {
    for (const name of candidateNames) {
      const candidate = path.resolve(directory, name);
      if (isExecutableCommandFile(candidate, windows) && !candidates.includes(candidate)) candidates.push(candidate);
    }
  }
  const managedEnvironment = resolveManagedToolEnvironment(context, repoRoot, manager.kind, dependency.package);
  if (managedEnvironment && isExecutableCommandFile(managedEnvironment.launcher, windows)
    && !candidates.includes(managedEnvironment.launcher)) candidates.push(managedEnvironment.launcher);
  let mismatch = false;
  const managedInterpreter = managedEnvironment && managedEnvironment.interpreter;
  for (const candidate of candidates) {
    const identity = probePythonDistributionIdentity(
      context,
      repoRoot,
      candidate,
      dependency,
      managedInterpreter || python.command,
    );
    if (!identity.ok) {
      mismatch = mismatch || identity.reason_code === 'graphify-package-version-mismatch';
      continue;
    }
    const versionResult = run(context, candidate, ['--version'], {
      cwd: repoRoot,
      timeoutMs: 10000,
      env: graphifyProcessEnv(context),
      inheritEnv: false,
    });
    if (!succeeded(versionResult)) continue;
    if (!versionOutputMatches(text(versionResult), dependency.version)) {
      mismatch = true;
      continue;
    }
    return {
      ok: true,
      command: candidate,
      interpreter: identity.interpreter,
      installer: manager.kind,
      package_identity: identity,
      installed_inventory: identity.inventory,
      version_result: versionResult,
      on_original_path: Boolean(originalPathCommand && path.resolve(originalPathCommand) === path.resolve(candidate)),
      original_path_command: originalPathCommand,
      collision_state: originalPathCommand && path.resolve(originalPathCommand) !== path.resolve(candidate)
        ? collisionState
        : 'none',
    };
  }
  return {
    ok: false,
    reason_code: mismatch ? 'graphify-package-version-mismatch' : 'graphify-package-identity-unverified',
    installer: manager.kind,
    interpreter: python.command,
    original_path_command: originalPathCommand,
  };
}

function classifyOriginalGraphifyCommand(context, repoRoot, command) {
  const result = run(context, 'npm', ['prefix', '-g'], {
    cwd: repoRoot,
    timeoutMs: 10000,
    env: graphifyProcessEnv(context),
    inheritEnv: false,
  });
  if (!succeeded(result)) return 'other-command';
  const prefix = firstAbsoluteLine(text(result));
  if (!prefix) return 'other-command';
  const npmBin = process.platform === 'win32' ? prefix : path.join(prefix, 'bin');
  return isPathWithin(command, npmBin) ? 'npm-incumbent' : 'other-command';
}

function buildPythonInstallAction(context, repoRoot, dependency) {
  const python = resolveCompatiblePython(context, repoRoot);
  if (!python.ok) return python;
  const manager = resolvePythonToolManager(context, repoRoot);
  if (!manager.ok) return manager;
  const distribution = dependency.distribution || {};
  if (!/^https:\/\/files\.pythonhosted\.org\/.+\.whl$/.test(distribution.wheel_url || '')
    || !/^[a-f0-9]{64}$/.test(distribution.sha256 || '')
    || distribution.index_url !== 'https://pypi.org/simple') {
    return { ok: false, reason_code: 'graphify-distribution-provenance-unverified' };
  }
  const requirement = `${dependency.package} @ ${distribution.wheel_url}#sha256=${distribution.sha256}`;
  const args = manager.kind === 'uv'
    ? ['tool', 'install', '--no-python-downloads', '--python', python.command, '--default-index', distribution.index_url, requirement]
    : ['install', '--python', python.command, '--index-url', distribution.index_url, requirement];
  return {
    ok: true,
    action: {
      kind: 'install-dependency',
      command: manager.kind,
      args,
      installer: manager.kind,
      interpreter: python.command,
      distribution_sha256: distribution.sha256,
      env: graphifyProcessEnv(context),
      inheritEnv: false,
    },
  };
}

function recoverGraphifyMigration(repoRoot) {
  const journalPath = path.join(repoRoot, '.graphify-migration-journal.json');
  if (!fs.existsSync(journalPath)) return { ok: true, recovered: false };
  try {
    if (fs.lstatSync(journalPath).isSymbolicLink()) {
      return { ok: false, reason_code: 'graphify-migration-journal-path-unsafe' };
    }
  } catch (_error) {
    return { ok: false, reason_code: 'graphify-migration-journal-invalid' };
  }
  let journal;
  try {
    journal = JSON.parse(fs.readFileSync(journalPath, 'utf8'));
  } catch (_error) {
    return { ok: false, reason_code: 'graphify-migration-journal-invalid' };
  }
  if (journal.schema_version !== 'graphify-migration-journal.v1'
    || !['staging', 'promoting', 'backed-up', 'completed', 'failed'].includes(journal.phase)) {
    return { ok: false, reason_code: 'graphify-migration-journal-invalid' };
  }
  if (journal.current !== '.graphify'
    || !/^\.graphify\.staging-[A-Za-z0-9._-]+$/.test(journal.staged || '')
    || !/^\.graphify\.backup-[A-Za-z0-9._-]+$/.test(journal.backup || '')
    || new Set([journal.current, journal.staged, journal.backup]).size !== 3) {
    return { ok: false, reason_code: 'graphify-migration-journal-path-unsafe' };
  }
  const current = resolveJournalPath(repoRoot, journal.current);
  const staged = resolveJournalPath(repoRoot, journal.staged);
  const backup = resolveJournalPath(repoRoot, journal.backup);
  if (!current || !staged || !backup) return { ok: false, reason_code: 'graphify-migration-journal-path-unsafe' };
  try {
    for (const controlled of [current, staged, backup]) {
      if (fs.existsSync(controlled) && fs.lstatSync(controlled).isSymbolicLink()) {
        return { ok: false, reason_code: 'graphify-migration-journal-path-unsafe' };
      }
    }
    if (!fs.existsSync(current) && journal.phase === 'backed-up'
      && fs.existsSync(staged) && inspectGraphIntegrity(staged, { status: 'absent', reason_code: 'migration-staged-artifact' }).ok) {
      fs.renameSync(staged, current);
    } else if (!fs.existsSync(current) && fs.existsSync(backup)) {
      fs.renameSync(backup, current);
    }
    if (!fs.existsSync(current)) return { ok: false, reason_code: 'graphify-migration-recovery-incomplete' };
    if (fs.existsSync(staged)) fs.rmSync(staged, { recursive: true, force: true });
    fs.rmSync(journalPath, { force: true });
    return { ok: true, recovered: true };
  } catch (_error) {
    return { ok: false, reason_code: 'graphify-migration-recovery-failed' };
  }
}

function migrateArtifactRoot(repoRoot, fromRelative, toRelative) {
  if (fromRelative !== LEGACY_ARTIFACT_ROOT || toRelative !== CURRENT_ARTIFACT_ROOT) {
    return { ok: false, reason_code: 'graphify-artifact-migration-path-invalid' };
  }
  const source = path.join(repoRoot, fromRelative);
  const target = path.join(repoRoot, toRelative);
  try {
    assertContainedPath(repoRoot, source, { reasonCode: 'graphify-artifact-migration-path-unsafe' });
    assertContainedPath(repoRoot, target, { reasonCode: 'graphify-artifact-migration-path-unsafe' });
    if (!fs.existsSync(source)) return { ok: false, reason_code: 'graphify-legacy-artifact-missing' };
    if (fs.lstatSync(source).isSymbolicLink() || !fs.lstatSync(source).isDirectory()) {
      return { ok: false, reason_code: 'graphify-artifact-migration-path-unsafe' };
    }
    if (fs.existsSync(target)) return { ok: false, reason_code: 'graphify-artifact-root-conflict' };
    fs.renameSync(source, target);
    return { ok: true, migrated: true };
  } catch (error) {
    return {
      ok: false,
      reason_code: error.reason_code || 'graphify-artifact-migration-failed',
    };
  }
}

function resolveJournalPath(repoRoot, relativePath) {
  if (!relativePath || path.isAbsolute(relativePath) || path.win32.isAbsolute(relativePath)) return null;
  const resolved = path.resolve(repoRoot, relativePath);
  if (!isPathWithin(resolved, repoRoot)) return null;
  try {
    assertContainedPath(repoRoot, resolved, { reasonCode: 'graphify-migration-journal-path-unsafe' });
    return resolved;
  } catch (_error) {
    return null;
  }
}

function inspectGraphIntegrity(artifactRoot, supportedCodeFact = { status: 'present', reason_code: null }) {
  const graphPath = path.join(artifactRoot, 'graph.json');
  if (!fs.existsSync(graphPath)) return { ok: false, reason_code: 'graphify-artifact-missing' };
  const sourceFact = typeof supportedCodeFact === 'boolean'
    ? { status: supportedCodeFact ? 'present' : 'absent', reason_code: null }
    : supportedCodeFact;
  if (!sourceFact || !['present', 'absent'].includes(sourceFact.status)) {
    return {
      ok: false,
      reason_code: sourceFact && sourceFact.reason_code
        ? sourceFact.reason_code
        : 'graphify-source-scan-unavailable',
      source_scan_status: 'unknown',
    };
  }
  const supportedCodePresent = sourceFact.status === 'present';
  try {
    // Read via readBoundedScopeFile: containment + pre-and-post stability verification + 64MiB contract upper limit
    // Replace the old version with unlimited readFileSync(lane finding DR-005); overflow/reading period change and parsing failure
    // Same route return artifact contract not satisfied.
    const graph = JSON.parse(readBoundedScopeFile(artifactRoot, graphPath, 'utf8'));
    const nodes = Array.isArray(graph.nodes) ? graph.nodes.length : null;
    if (nodes === null) return { ok: false, reason_code: 'graphify-artifact-contract-mismatch' };
    if (nodes === 0 && supportedCodePresent) return { ok: false, reason_code: 'graphify-extract-integrity-failed' };
    return {
      ok: true,
      node_count: nodes,
      supported_code_present: supportedCodePresent,
      source_scan_status: sourceFact.status,
      empty_corpus: sourceFact.status === 'absent',
    };
  } catch (_error) {
    return { ok: false, reason_code: 'graphify-artifact-contract-mismatch' };
  }
}

function hasSupportedCodeFile(workspace) {
  const supported = new Set([
    '.js', '.jsx', '.ts', '.tsx', '.py', '.go', '.rs', '.java', '.c', '.h', '.cc', '.cpp', '.cs',
    '.rb', '.php', '.swift', '.kt', '.kts', '.scala', '.sh', '.bash', '.lua', '.ex', '.exs', '.jl',
    '.f', '.f90', '.groovy', '.m', '.mm', '.ps1', '.v', '.sv', '.zig',
  ]);
  const visit = (current) => {
    let item;
    try {
      item = fs.lstatSync(current);
    } catch (_error) {
      return { status: 'unknown', reason_code: 'graphify-source-scan-unavailable' };
    }
    if (item.isSymbolicLink()) return { status: 'absent', reason_code: null };
    if (item.isDirectory()) {
      if (['.git', '.graphify', 'graphify-out', 'node_modules', 'vendor', '.spec-first', '.claude', '.codex', '.cursor', '.kiro', '.qoder', '.agents'].includes(path.basename(current))) {
        return { status: 'absent', reason_code: null };
      }
      let names;
      try {
        names = fs.readdirSync(current);
      } catch (_error) {
        return { status: 'unknown', reason_code: 'graphify-source-scan-unavailable' };
      }
      let unknown = null;
      for (const name of names) {
        const result = visit(path.join(current, name));
        if (result.status === 'present') return result;
        if (result.status === 'unknown') unknown = result;
      }
      return unknown || { status: 'absent', reason_code: null };
    } else if (item.isFile() && supported.has(path.extname(current).toLowerCase())) {
      return { status: 'present', reason_code: null };
    }
    return { status: 'absent', reason_code: null };
  };
  return visit(workspace);
}

function pythonProviderLimitations(runtimeContext, graphIntegrity, incumbentCleanup) {
  if (!runtimeContext || !runtimeContext.graphifyInstaller) return undefined;
  const limitations = [
    `verified Python Provider: installer=${runtimeContext.graphifyInstaller}, interpreter=${runtimeContext.graphifyInterpreter || 'unknown'}, launcher=${runtimeContext.graphifyCommand}.`,
    'degraded capability: code-only graph 不包含 docs/images semantic extraction；Graphify 输出仍是 advisory candidate。',
    runtimeContext.graphifyInventoryCount
      ? `recorded inventory: isolated tool environment包含${runtimeContext.graphifyInventoryCount}个distributions；仅direct graphifyy wheel经过固定hash验证。`
      : 'degraded supply-chain visibility: installed transitive inventory未能读取；不得表述为fully hash-locked。',
    'degraded supply-chain assurance: pip-audit不是required setup依赖，本次未把absence或finding伪装成全量安全证明。',
  ];
  if (runtimeContext.graphifyOnOriginalPath === false) {
    limitations.push('degraded visibility: 原始 PATH 中存在其他 graphify command；setup 使用 verified absolute Python launcher。');
  }
  if (graphIntegrity && graphIntegrity.empty_corpus) limitations.push('degraded capability: workspace 没有 Provider 支持的代码文件，生成空 code graph。');
  if (incumbentCleanup && incumbentCleanup.status === 'removed') {
    limitations.push(`migration cleanup: 已移除 ${incumbentCleanup.package}@${incumbentCleanup.version} 与确认归属该package的旧launcher symlink。`);
  }
  return limitations;
}

function graphifyProviderLimitations(
  runtimeContext,
  graphIntegrity,
  incumbentCleanup,
  hookOutcome,
  readinessFailureReason = null,
  scopeProvenance = null,
) {
  const limitations = pythonProviderLimitations(runtimeContext, graphIntegrity, incumbentCleanup) || [];
  if (scopeProvenance?.source_reason_code) {
    limitations.push(providerLimitation('degraded', scopeProvenance.source_reason_code, '当前图未绑定稳定的构图源码快照。'));
  }
  if (readinessFailureReason) {
    limitations.push(providerLimitation(
      'degraded',
      readinessFailureReason,
      'Graphify artifact root 不满足唯一、contained、真实目录约束；setup 已 fail closed。',
    ));
  }
  if (hookOutcome && hookOutcome.status === 'blocked') {
    limitations.push(providerLimitation(
      'blocked',
      hookOutcome.reason_code,
      '自动刷新降级为 manual-only；钩子状态不能证明核心图查询可用。',
    ));
  } else if (hookOutcome && hookOutcome.status === 'skipped') {
    limitations.push(providerLimitation(
      'skipped',
      hookOutcome.reason_code,
      '当前项目没有可用的 project-local Git hook；Graphify 稳态刷新使用显式命令。',
    ));
  } else if (hookOutcome && hookOutcome.status === 'verified-external') {
    limitations.push(providerLimitation(
      'verified-external',
      hookOutcome.reason_code || 'graphify-hook-external-verified',
      'commit-time 自动刷新已只读验证到项目外 post-commit 标记；未验证外部执行，图内容仍需回源确认。',
    ));
  } else if (hookOutcome && !hookOutcome.verified) {
    limitations.push(providerLimitation(
      'degraded',
      hookOutcome.reason_code || 'graphify-project-hook-not-verified',
      '项目内 Graphify 自动刷新未验证；核心查询请查看独立的探针结果。',
    ));
  }
  if (scopeProvenance && !['verified', 'missing'].includes(scopeProvenance.status)) {
    limitations.push(providerLimitation(
      'degraded',
      scopeProvenance.reason_code || 'graphify-scope-provenance-unverified',
      'Graphify 核心图仍可作为 advisory candidate，但 requested scope 未被 receipt 证实。',
    ));
  }
  return limitations.length > 0 ? limitations : undefined;
}

function resolveCompatiblePython(context, repoRoot) {
  const commands = [...new Set([
    context.pythonCommand,
    'python3.14', 'python3.13', 'python3.12', 'python3.11', 'python3', 'python',
  ].filter(Boolean))];
  let observedUnsupported = null;
  for (const command of commands) {
    const result = run(context, command, ['-c', 'import sys; print("%d.%d.%d" % sys.version_info[:3])'], {
      cwd: repoRoot,
      timeoutMs: 10000,
      env: graphifyProcessEnv(context),
      inheritEnv: false,
    });
    if (!succeeded(result)) continue;
    const match = text(result).match(/(^|\s)(\d+)\.(\d+)\.(\d+)(\s|$)/);
    if (!match) continue;
    const [, , major, minor, patch] = match.map(Number);
    const supported = major === 3 && minor < 15 && (minor > 11 || (minor === 11 && patch >= 5));
    if (!supported) {
      observedUnsupported = `${match[2]}.${match[3]}.${match[4]}`;
      continue;
    }
    return { ok: true, command, version: `${match[2]}.${match[3]}.${match[4]}` };
  }
  return observedUnsupported
    ? { ok: false, reason_code: 'graphify-python-version-unsupported', version: observedUnsupported }
    : { ok: false, reason_code: 'graphify-python-missing' };
}

function resolvePythonToolManager(context, repoRoot) {
  for (const kind of ['uv', 'pipx']) {
    const result = run(context, kind, ['--version'], {
      cwd: repoRoot,
      timeoutMs: 10000,
      env: graphifyProcessEnv(context),
      inheritEnv: false,
    });
    if (succeeded(result)) return { ok: true, kind, version_result: result };
  }
  return { ok: false, reason_code: 'graphify-tool-manager-missing' };
}

function resolveUvBinDirectories(context, repoRoot, homeDir) {
  return resolveToolBinDirectories(context, repoRoot, homeDir, 'uv', ['tool', 'dir', '--bin']);
}

function resolvePipxBinDirectories(context, repoRoot, homeDir) {
  return resolveToolBinDirectories(context, repoRoot, homeDir, 'pipx', ['environment', '--value', 'PIPX_BIN_DIR']);
}

function resolveToolBinDirectories(context, repoRoot, homeDir, command, args) {
  const result = run(context, command, args, {
    cwd: repoRoot,
    timeoutMs: 10000,
    env: graphifyProcessEnv(context),
    inheritEnv: false,
  });
  const reported = succeeded(result) ? firstAbsoluteLine(text(result)) : null;
  return [...new Set([reported, path.join(homeDir, '.local', 'bin')].filter(Boolean))];
}

function resolveManagedToolEnvironment(context, repoRoot, manager, packageName) {
  const windows = context.platform === 'windows' || process.platform === 'win32';
  const query = manager === 'uv'
    ? ['uv', ['tool', 'dir']]
    : ['pipx', ['environment', '--value', 'PIPX_HOME']];
  const result = run(context, query[0], query[1], {
    cwd: repoRoot,
    timeoutMs: 10000,
    env: graphifyProcessEnv(context),
    inheritEnv: false,
  });
  const root = succeeded(result) ? firstAbsoluteLine(text(result)) : null;
  if (!root) return null;
  const pathApi = windows && /^(?:[A-Za-z]:[\\/]|\\\\)/.test(root) ? path.win32 : path;
  const environmentRoot = manager === 'uv'
    ? pathApi.resolve(root, packageName)
    : pathApi.resolve(root, 'venvs', packageName);
  const interpreterCandidates = windows
    ? [pathApi.join(environmentRoot, 'Scripts', 'python.exe'), pathApi.join(environmentRoot, 'python.exe')]
    : [pathApi.join(environmentRoot, 'bin', 'python')];
  const launcherCandidates = windows
    ? [pathApi.join(environmentRoot, 'Scripts', 'graphify.exe'), pathApi.join(environmentRoot, 'Scripts', 'graphify.cmd')]
    : [pathApi.join(environmentRoot, 'bin', 'graphify')];
  return {
    root: environmentRoot,
    interpreter: interpreterCandidates.find((candidate) => fs.existsSync(candidate)) || interpreterCandidates[0] || null,
    launcher: launcherCandidates.find((candidate) => fs.existsSync(candidate)) || launcherCandidates[0] || null,
  };
}

function probePythonDistributionIdentity(context, repoRoot, launcher, dependency, fallbackInterpreter) {
  const interpreter = launcherInterpreter(launcher) || fallbackInterpreter;
  if (!interpreter) return { ok: false, reason_code: 'graphify-package-identity-unverified' };
  const script = 'import importlib.metadata as m, json; p=sorted({d.metadata.get("Name", "").lower(): d.version for d in m.distributions() if d.metadata.get("Name")}.items()); print(json.dumps({"version": m.version("graphifyy"), "packages": p}))';
  const result = run(context, interpreter, ['-c', script], {
    cwd: repoRoot,
    timeoutMs: 10000,
    env: graphifyProcessEnv(context),
    inheritEnv: false,
  });
  if (!succeeded(result)) return { ok: false, reason_code: 'graphify-package-identity-unverified', interpreter };
  const payload = parseJsonStdout(result);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, reason_code: 'graphify-package-identity-unverified', interpreter };
  }
  const version = payload.version || '';
  if (version !== dependency.version) {
    return { ok: false, reason_code: 'graphify-package-version-mismatch', interpreter, package: 'graphifyy', version };
  }
  const packages = Array.isArray(payload.packages) ? payload.packages : [];
  return {
    ok: true,
    package: 'graphifyy',
    version,
    interpreter,
    inventory: { status: 'recorded', packages, count: packages.length },
  };
}

function launcherInterpreter(launcher) {
  if (path.extname(launcher).toLowerCase() === '.exe') return null;
  try {
    // Only read the first 4KiB to extract the shebang, without loading the entire file into memory (lane finding DR-005).
    const fd = fs.openSync(launcher, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
    let prefix = '';
    try {
      const bytes = Buffer.alloc(4096);
      let size = 0;
      while (size < bytes.length) {
        const count = fs.readSync(fd, bytes, size, bytes.length - size, null);
        if (!count) break;
        size += count;
      }
      prefix = bytes.subarray(0, size).toString('utf8');
    } finally {
      fs.closeSync(fd);
    }
    const firstLine = prefix.split(/\r?\n/, 1)[0];
    const match = firstLine.match(/^#!\s*(\S+)/);
    return match && (path.isAbsolute(match[1]) || path.win32.isAbsolute(match[1])) ? match[1] : null;
  } catch (_error) {
    return null;
  }
}

function firstAbsoluteLine(output) {
  return String(output || '').split(/\r?\n/).map((line) => line.trim()).find((line) => path.isAbsolute(line) || path.win32.isAbsolute(line)) || null;
}

function parseJsonStdout(result) {
  try {
    return JSON.parse(String(result && result.stdout ? result.stdout : ''));
  } catch (_error) {
    return null;
  }
}

function graphifyArtifactIsProtected(repoRoot) {
  // Trigger determination mechanism identical to Provider backup_if_protected (graphifyy 0.9.x export.py):
  // graph.json exists, and .graphify_semantic_marker exists, or .graphify_labels.json exists
  // Contains any non-default (non "Community N") community tag. Fail conservatively treated as protected.
  try {
    const outDir = path.join(repoRoot, CURRENT_ARTIFACT_ROOT);
    if (!fs.existsSync(path.join(outDir, 'graph.json'))) return false;
    if (fs.existsSync(path.join(outDir, '.graphify_semantic_marker'))) return true;
    const labelsPath = path.join(outDir, '.graphify_labels.json');
    if (fs.existsSync(labelsPath)) {
      const labels = JSON.parse(fs.readFileSync(labelsPath, 'utf8'));
      if (labels && typeof labels === 'object' && !Array.isArray(labels)) {
        return Object.entries(labels).some(([key, value]) => value !== `Community ${key}`);
      }
    }
  } catch (error) {
    return true;
  }
  return false;
}

function graphifyProcessEnv(context, additions = {}) {
  const source = context.env && typeof context.env === 'object' ? context.env : process.env;
  const allowed = [
    'HOME', 'USERPROFILE', 'PATH', 'PATHEXT', 'LANG', 'LC_ALL', 'LC_CTYPE',
    'TMPDIR', 'TMP', 'TEMP', 'SYSTEMROOT', 'COMSPEC',
    'UV_TOOL_DIR', 'UV_TOOL_BIN_DIR', 'PIPX_HOME', 'PIPX_BIN_DIR',
  ];
  const env = {};
  for (const key of allowed) {
    if (source[key] !== undefined) env[key] = source[key];
  }
  if (!env.HOME && context.homeDir) env.HOME = context.homeDir;
  if (!env.USERPROFILE && context.homeDir && (context.platform === 'windows' || process.platform === 'win32')) {
    env.USERPROFILE = context.homeDir;
  }
  if (!env.PATH && process.env.PATH) env.PATH = process.env.PATH;
  for (const [key, value] of Object.entries(additions || {})) {
    if (key === 'GRAPHIFY_OUT'
      || allowed.includes(key)
      || key === 'GIT_CONFIG_COUNT'
      || /^GIT_CONFIG_(?:KEY|VALUE)_\d+$/.test(key)) {
      env[key] = value;
    }
  }
  // The backup_if_protected of Provider will take a curated/semantic graph snapshot to graphify-out/<date>/ prior to overwrite.
  // For non-curated setups, disable daily backup to prevent daily image accumulation; for curated/semantic graphs, retain the snapshot.
  // As the sole rollback pathway prior to the backup (judged congruent with backup_if_protected; if the judgment fails, the backup is conservatively retained).
  if (!graphifyArtifactIsProtected(path.resolve(context.repoRoot || process.cwd()))) {
    env.GRAPHIFY_NO_BACKUP = '1';
  }
  return env;
}

function cleanupNpmGraphifyIncumbent(context, repoRoot) {
  const packageName = '@sentropic/graphify';
  const list = run(context, 'npm', ['list', '-g', packageName, '--depth=0', '--json'], {
    cwd: repoRoot,
    timeoutMs: 30000,
    env: graphifyProcessEnv(context),
    inheritEnv: false,
  });
  if (!succeeded(list)) return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-identity-unverified' };
  const payload = parseJsonStdout(list);
  const installedVersion = payload && payload.dependencies && payload.dependencies[packageName]
    ? payload.dependencies[packageName].version
    : '';
  if (!installedVersion) return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-identity-unverified' };
  const rootResult = run(context, 'npm', ['root', '-g'], {
    cwd: repoRoot,
    timeoutMs: 10000,
    env: graphifyProcessEnv(context),
    inheritEnv: false,
  });
  const npmRoot = succeeded(rootResult) ? firstAbsoluteLine(text(rootResult)) : null;
  if (!npmRoot) return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-root-unverified' };
  const packageRoot = path.resolve(npmRoot, '@sentropic', 'graphify');
  if (!fs.existsSync(packageRoot)) return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-root-unverified' };
  const packageRealpath = fs.realpathSync.native(packageRoot);
  const originalCommand = context.graphifyOriginalPathCommand;
  let originalRealpath;
  try {
    originalRealpath = originalCommand ? fs.realpathSync.native(originalCommand) : null;
  } catch (_error) {
    return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-launcher-unverified' };
  }
  if (!originalRealpath || !isPathWithin(originalRealpath, packageRealpath)) {
    return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-launcher-unverified' };
  }
  const staleLinks = [];
  const homeDir = path.resolve(context.homeDir || os.homedir());
  for (const name of ['graphify', 'graphify.cmd', 'graphify.exe']) {
    const candidate = path.join(homeDir, '.local', 'bin', name);
    const item = lstatOrNull(candidate);
    if (!item || !item.isSymbolicLink()) continue;
    try {
      const realpath = fs.realpathSync.native(candidate);
      if (isPathWithin(realpath, packageRealpath)) staleLinks.push({ path: candidate, target: fs.readlinkSync(candidate) });
    } catch (_error) {
      return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-symlink-unverified' };
    }
  }
  const removed = run(context, 'npm', ['uninstall', '-g', packageName], {
    cwd: repoRoot,
    timeoutMs: 120000,
    env: graphifyProcessEnv(context),
    inheritEnv: false,
  });
  if (!succeeded(removed)) return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-uninstall-failed' };
  for (const stale of staleLinks) {
    const item = lstatOrNull(stale.path);
    if (!item) continue;
    if (!item.isSymbolicLink() || fs.readlinkSync(stale.path) !== stale.target) {
      return { ok: false, status: 'failed', reason_code: 'graphify-npm-incumbent-symlink-changed' };
    }
    fs.rmSync(stale.path);
  }
  return {
    ok: true,
    status: 'removed',
    reason_code: 'graphify-npm-incumbent-removed',
    package: packageName,
    version: installedVersion,
    removed_symlinks: staleLinks.map((entry) => entry.path),
  };
}

function providerOriginalPath(context) {
  const env = context.env && typeof context.env === 'object' ? context.env : null;
  if (!env) return '';
  return String(env.SPEC_FIRST_PROVIDER_ORIGINAL_PATH || env.PATH || '');
}

function commandFromSearchPath(command, searchPath, windows, env = {}) {
  if (!searchPath) return null;
  const extensions = windows
    ? String(env.PATHEXT || '.COM;.EXE;.BAT;.CMD')
      .split(';')
      .filter(Boolean)
      .map((extension) => extension.toLowerCase())
    : [''];
  const hasExtension = windows && path.extname(command).length > 0;
  for (const rawDirectory of String(searchPath).split(path.delimiter)) {
    const directory = rawDirectory.replace(/^"|"$/g, '') || '.';
    const names = windows && !hasExtension
      ? [command, ...extensions.map((extension) => `${command}${extension}`)]
      : [command];
    for (const name of names) {
      const candidate = path.resolve(directory, name);
      if (isExecutableCommandFile(candidate, windows)) return candidate;
    }
  }
  return null;
}

function isExecutableCommandFile(candidate, windows) {
  try {
    if (!fs.statSync(candidate).isFile()) return false;
    fs.accessSync(candidate, windows ? fs.constants.F_OK : fs.constants.X_OK);
    return true;
  } catch (_error) {
    return false;
  }
}

function graphifyPathVisibilityAction(runtimeContext, pathRepair) {
  if (!runtimeContext.graphifyCommand || runtimeContext.graphifyOnOriginalPath === true) return null;
  if (pathRepair && pathRepair.status === 'repaired') return null;
  const command = runtimeContext.graphifyCommand;
  if (runtimeContext.graphifyCollisionState === 'npm-incumbent') {
    return '重新运行Graphify mutation setup；Python Provider完整verified后会清理已确认归属npm incumbent的全局package与旧launcher symlink。';
  }
  if (!path.isAbsolute(command)) {
    return '让 pinned Graphify CLI 在原始 PATH 中可见，然后重新运行显式 setup。';
  }
  const binDirectory = path.dirname(command);
  if (runtimeContext.graphifyOriginalPathCommand && path.isAbsolute(runtimeContext.graphifyOriginalPathCommand)) {
    return `将 ${binDirectory} 加入原始 PATH，或手动修复 ${runtimeContext.graphifyOriginalPathCommand}。`;
  }
  return `将 ${binDirectory} 加入原始 PATH，使 shell 和 project hook 能够解析 Graphify。`;
}

function lstatOrNull(candidate) {
  try {
    return fs.lstatSync(candidate);
  } catch (error) {
    if (error && (error.code === 'ENOENT' || error.code === 'ENOTDIR')) return null;
    throw error;
  }
}

function resolveProviderPaths(context, repoRoot) {
  const workspaceInput = context.requirementWorkspace || '.';
  const workspaceValidation = validateRelativeProviderPath(
    workspaceInput,
    'requirement-workspace-absolute',
    'requirement-workspace-escape',
  );
  if (!workspaceValidation.ok) return workspaceValidation;
  const workspace = path.resolve(repoRoot, workspaceValidation.relative_path);
  if (!isPathWithin(workspace, repoRoot)) {
    return { ok: false, reason_code: 'requirement-workspace-escape' };
  }
  try {
    assertContainedPath(repoRoot, workspace, { reasonCode: 'provider-workspace-symlink-escape' });
  } catch (error) {
    return { ok: false, reason_code: error.reason_code || 'provider-workspace-symlink-escape' };
  }
  if (!fs.existsSync(workspace) || !fs.statSync(workspace).isDirectory()) {
    return { ok: false, reason_code: 'requirement-workspace-missing' };
  }

  const artifactInput = context.registryEntry
    && context.registryEntry.first_generation
    && context.registryEntry.first_generation.artifact_root
    ? context.registryEntry.first_generation.artifact_root
    : CURRENT_ARTIFACT_ROOT;
  const artifactValidation = validateRelativeProviderPath(
    artifactInput,
    'graphify-artifact-root-absolute',
    'graphify-artifact-root-escape',
  );
  if (!artifactValidation.ok) return artifactValidation;
  const artifactRoot = path.resolve(repoRoot, artifactValidation.relative_path);
  try {
    assertContainedPath(repoRoot, artifactRoot, { reasonCode: 'graphify-artifact-symlink-escape' });
  } catch (error) {
    return { ok: false, reason_code: error.reason_code || 'graphify-artifact-symlink-escape' };
  }
  return {
    ok: true,
    workspace,
    workspace_relative: relativeRef(repoRoot, workspace) || '.',
    artifact_root: artifactRoot,
    artifact_root_relative: relativeRef(repoRoot, artifactRoot),
  };
}

function validateRelativeProviderPath(value, absoluteReason, escapeReason) {
  const raw = String(value || '.');
  if (path.isAbsolute(raw) || path.win32.isAbsolute(raw)) {
    return { ok: false, reason_code: absoluteReason };
  }
  const parts = raw.replaceAll('\\', '/').split('/').filter((part) => part && part !== '.');
  if (parts.includes('..')) return { ok: false, reason_code: escapeReason };
  return { ok: true, relative_path: parts.length > 0 ? path.join(...parts) : '.' };
}

function assertGraphifyMutationSurfaces(repoRoot, host, artifactRoot, ecosystem) {
  assertGraphifyArtifactSurface(repoRoot, artifactRoot);
  if (!isSpecFirstSourceRepo(repoRoot)) {
    for (const candidate of projectMutationSurfaces(repoRoot, host, ecosystem)) {
      assertContainedPath(repoRoot, candidate, { reasonCode: 'graphify-project-surface-symlink-escape' });
    }
  }
  const gitEntry = path.join(repoRoot, '.git');
  const gitItem = lstatOrNull(gitEntry);
  if (gitItem) {
    if (gitItem.isSymbolicLink()) throw graphifySafetyError('graphify-hook-symlink-escape', `不安全的 Graphify git entry：${gitEntry}`);
    assertContainedPath(repoRoot, gitEntry, { reasonCode: 'graphify-hook-symlink-escape' });
    if (gitItem.isDirectory()) {
      const hooksRoot = path.join(gitEntry, 'hooks');
      const hooksItem = lstatOrNull(hooksRoot);
      if (hooksItem && hooksItem.isSymbolicLink()) {
        throw graphifySafetyError('graphify-hook-symlink-escape', `不安全的 Graphify hooks root：${hooksRoot}`);
      }
      assertContainedPath(repoRoot, hooksRoot, { reasonCode: 'graphify-hook-symlink-escape' });
      for (const name of GRAPHIFY_HOOK_NAMES) {
        assertGraphifyHookLeaf(repoRoot, path.join(hooksRoot, name));
      }
    }
  }
}

function projectMutationSurfaces(repoRoot, host, ecosystem) {
  if (ecosystem === 'pypi') {
    const pythonPaths = GRAPHIFY_PYTHON_HOST_SURFACES[host]
      || ['.codex/skills/graphify/SKILL.md', 'AGENTS.md', '.codex/hooks.json'];
    return pythonPaths.map((relativePath) => path.join(repoRoot, relativePath));
  }
  const instruction = host === 'claude' ? 'CLAUDE.md' : 'AGENTS.md';
  const relativePaths = {
    claude: ['.claude/skills/graphify/SKILL.md', '.claude/hooks.json'],
    cursor: ['.cursor/skills/graphify/SKILL.md'],
    kiro: ['.kiro/skills/graphify/SKILL.md'],
    qoder: ['.qoder/skills/graphify/SKILL.md'],
  }[host] || ['.codex/skills/graphify/SKILL.md', '.agents/skills/graphify/SKILL.md', '.codex/hooks.json'];
  return [...relativePaths, instruction].map((relativePath) => path.join(repoRoot, relativePath));
}

function projectSkillConfigured(repoRoot, host, ecosystem) {
  if (isSpecFirstSourceRepo(repoRoot)) return true;
  if (ecosystem === 'pypi') {
    const required = GRAPHIFY_PYTHON_HOST_SURFACES[host]
      || ['.codex/skills/graphify/SKILL.md', 'AGENTS.md', '.codex/hooks.json'];
    return required.every((relativePath) => fs.existsSync(path.join(repoRoot, relativePath)));
  }
  const candidates = {
    claude: ['.claude/skills/graphify/SKILL.md'],
    cursor: ['.cursor/skills/graphify/SKILL.md', '.codex/skills/graphify/SKILL.md', '.agents/skills/graphify/SKILL.md'],
    kiro: ['.kiro/skills/graphify/SKILL.md'],
    qoder: ['.qoder/skills/graphify/SKILL.md'],
  }[host] || ['.codex/skills/graphify/SKILL.md', '.agents/skills/graphify/SKILL.md'];
  return candidates.some((relativePath) => fs.existsSync(path.join(repoRoot, relativePath)));
}

function graphifySection(contents) {
  let fence = '';
  let start = -1;
  let end = contents.length;
  for (const match of contents.matchAll(/[^\n]*(?:\n|$)/g)) {
    const line = match[0].trimEnd();
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (fence) {
      if (marker?.[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = '';
      continue;
    }
    if (marker) { fence = marker; continue; }
    if (/^ {0,3}##[ \t]+graphify(?:[ \t]+#+)?$/i.test(line)) {
      if (start >= 0) throw graphifySafetyError('graphify-instruction-section-ambiguous', '共享说明含重复的 Graphify 标题，保留原文。');
      start = match.index;
    } else if (start >= 0 && end === contents.length && /^ {0,3}(?:=+|-+)$/.test(line)) {
      throw graphifySafetyError('graphify-instruction-section-ambiguous', '无法区分共享说明中的标题下划线与分隔线，保留原文。');
    } else if (start >= 0 && end === contents.length && /^ {0,3}(?:#{1,2}(?:\s|$)|<!-- spec-first:)/.test(line)) {
      end = match.index;
    }
  }
  if (fence) throw graphifySafetyError('graphify-instruction-section-ambiguous', '共享说明的代码块未闭合，保留原文。');
  return start < 0 ? null : { start, end };
}

function updateGraphifySection(current, transform, append = '') {
  const bounds = graphifySection(current);
  if (!bounds) return append ? `${current}${current && !current.endsWith('\n') ? '\n' : ''}${current ? '\n' : ''}${append}` : current;
  return current.slice(0, bounds.start) + transform(current.slice(bounds.start, bounds.end)) + current.slice(bounds.end);
}

function normalizeGraphifyInstructionSection(repoRoot, host) {
  if (isSpecFirstSourceRepo(repoRoot)) return { changed: false, reason_code: 'source-repo-protected' };
  const target = path.join(repoRoot, host === 'claude' ? 'CLAUDE.md' : 'AGENTS.md');
  if (!fs.existsSync(target)) return { changed: false, reason_code: 'instruction-file-missing' };
  assertContainedPath(repoRoot, target, { reasonCode: 'graphify-instruction-symlink-escape' });
  const current = fs.readFileSync(target, 'utf8');
  const section = `${renderGraphifyInstructionSection(host).trimEnd()}\n`;
  const next = updateGraphifySection(current, () => section, section);
  if (next === current) return { changed: false, reason_code: 'instruction-section-current' };
  writeContainedText(repoRoot, target, next, 'graphify-instruction-symlink-escape');
  return { changed: true, reason_code: 'instruction-section-normalized' };
}

function installQoderGraphifyAdapter(repoRoot) {
  const target = path.join(repoRoot, '.qoder', 'rules', 'spec-first.md');
  const section = `${renderGraphifyInstructionSection('qoder').trimEnd()}\n`;
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  const next = updateGraphifySection(current, () => section, section);
  if (next !== current) writeContainedText(repoRoot, target, next, 'graphify-project-surface-symlink-escape');
}

function renderGraphifyInstructionSection(host) {
  const lines = [
    '## graphify',
    '',
    host === 'qoder' ? '如有 `graphify-out/graph.json` 且 Graphify CLI 可用，直接使用以下命令导航；否则读取源码。'
      : '本项目在 Graphify 原生默认目录 `graphify-out/` 中维护 knowledge graph，包含 god node、community structure 与跨文件关系。',
    '',
  ];
  if (host !== 'claude' && host !== 'qoder') {
    lines.push('当用户输入 `/graphify` 时，先调用 `skill` 工具并设置 `skill: "graphify"`，再执行其他操作。', '');
  }
  lines.push(
    '规则：',
    '- 当 `graphify-out/graph.json` 存在且 runtime 可见 Graphify CLI 时，将 Graphify 用作 architecture relationship、impact analysis 与宽范围 codebase navigation 的 exploration-tier 定向工具。Graphify 候选可以决定下一步检查位置，直接读源码始终合法。优先解析 `PATH` 中的 `graphify`，也可使用 `$HOME/.local/bin/graphify`（Windows 为 `.exe`/`.cmd`）。使用 Provider 原生命令：`graphify query "<question>"` 做宽范围定向，`graphify path "<A>" "<B>"` 查看关系，`graphify explain "<concept>"` 聚焦概念。',
    '- 简单事实问答、当前上下文总结、用户提供的单文档工作或已限定范围的文件读取，默认不使用 Graphify；直接回答、使用 `rg` 或 bounded source read。',
    '- 如果 `graphify-out/graph.json` 存在但 Graphify CLI 不可见，不得把 artifact 当作 runtime readiness。改用 bounded direct source read，并将 `spec-runtime-setup --only graphify` 作为修复路径。',
    '- Hook 或 incremental update 后 `graphify-out/` 出现 dirty 文件属于预期现象，不能仅因此跳过 Graphify。只有任务本身涉及 stale/incorrect graph，或用户明确禁用时才跳过。',
    '- 如果 `graphify-out/wiki/index.md` 存在，用它进行宽范围导航。仅在 query/path/explain 未提供足够上下文时，才读取 `graphify-out/GRAPH_REPORT.md`。',
    '- `.graphify/` 是 spec-first 旧版适配目录，只作 migration evidence；运行 `spec-runtime-setup --only graphify` 将其原子迁移为唯一 current artifact `graphify-out/`。如果两个 root 同时存在，必须先解决冲突，禁止静默选择。',
    '- 将 Graphify/code-graph 输出视为 `provider_untrusted` advisory navigation；重要结论必须由 source、test、log、contract 或 owner evidence 确认。',
    '- 普通 workflow 不会在代码变更后刷新 project graph。按 `docs/contracts/project-graph-consumption.md` 将 freshness 作为 setup/readiness advisory；需要显式刷新时运行 `spec-runtime-setup --only graphify --refresh`。',
  );
  return lines.join('\n');
}

function writeContainedText(repoRoot, target, contents, reasonCode) {
  const directory = ensureContainedDirectory(repoRoot, path.dirname(target), {
    reasonCode,
    mode: 0o700,
  });
  assertContainedPath(repoRoot, target, { reasonCode });
  const mode = fs.existsSync(target) ? (fs.statSync(target).mode & 0o777) : 0o600;
  const temp = path.join(directory, `.${path.basename(target)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  assertContainedPath(repoRoot, temp, { reasonCode });
  try {
    fs.writeFileSync(temp, contents, { flag: 'wx', mode });
    assertContainedPath(repoRoot, target, { reasonCode });
    assertContainedPath(repoRoot, temp, { reasonCode });
    fs.renameSync(temp, target);
    fs.chmodSync(target, mode);
  } finally {
    try {
      if (fs.existsSync(temp)) fs.rmSync(temp, { force: true });
    } catch (_error) {
      // Keep the main mutation error.
    }
  }
}

function graphifySafetyError(reasonCode, message) {
  return reasonError(reasonCode, message);
}

function normalizePythonHostIntegration(repoRoot, host, runtimeContext) {
  if (!runtimeContext.graphifyCommand || !path.isAbsolute(runtimeContext.graphifyCommand)) {
    throw graphifySafetyError('graphify-host-launcher-ambiguous', 'Host integration 需要 verified absolute Graphify launcher。');
  }
  if (host === 'claude' || host === 'codex') normalizeGraphifyInstructionSection(repoRoot, host);
  const providerOwnedSurfaces = {
    claude: ['.claude/skills/graphify', '.claude/CLAUDE.md'],
    codex: ['.codex/skills/graphify'],
    opencode: ['.opencode/skills/graphify', '.opencode/plugins/graphify.js'],
    cursor: ['.cursor/rules/graphify.mdc'],
    kiro: ['.kiro/skills/graphify', '.kiro/steering/graphify.md'],
    zcode: ['.agents/skills/graphify'],
    pi: ['.agents/skills/graphify'],
  agy: ['.agents/skills/graphify'],
  }[host] || [];
  for (const relativePath of providerOwnedSurfaces) {
    const surface = path.join(repoRoot, relativePath);
    if (!fs.existsSync(surface)) continue;
    const targets = fs.statSync(surface).isDirectory() ? providerOwnedTextFiles(repoRoot, surface) : [surface];
    for (const target of targets) {
      assertContainedPath(repoRoot, target, { reasonCode: 'graphify-project-surface-symlink-escape' });
      const current = fs.readFileSync(target, 'utf8');
      const normalize = (contents) => contents.replaceAll('.graphify/', 'graphify-out/').replaceAll('at .graphify', 'at graphify-out');
      const next = relativePath === '.claude/CLAUDE.md' ? updateGraphifySection(current, normalize) : normalize(current);
      if (next !== current) writeContainedText(repoRoot, target, next, 'graphify-project-surface-symlink-escape');
    }
  }
  const configPath = {
    claude: '.claude/settings.json',
    codex: '.codex/hooks.json',
  }[host];
  if (configPath) normalizePythonHostHookConfig(repoRoot, path.join(repoRoot, configPath), runtimeContext.graphifyCommand);
}

function providerOwnedTextFiles(repoRoot, directory) {
  const files = [];
  const visit = (current) => {
    assertContainedPath(repoRoot, current, { reasonCode: 'graphify-project-surface-symlink-escape' });
    const item = fs.lstatSync(current);
    if (item.isSymbolicLink()) throw graphifySafetyError('graphify-project-surface-symlink-escape', `Provider surface 不得包含 symlink：${current}`);
    if (item.isDirectory()) {
      for (const name of fs.readdirSync(current)) visit(path.join(current, name));
    } else if (item.isFile() && /(?:\.md|\.mdc|SKILL\.md)$/.test(current)) {
      files.push(current);
    }
  };
  visit(directory);
  return files;
}

// Graphify host hooks (provider-native):
// - legacy / Codex-shaped: `<launcher> hook-check` (exactly one was historical)
// - graphifyy 0.9.12 Claude: `<launcher> hook-guard search` + `<launcher> hook-guard read`
//   (two PreToolUse matchers). Spec-first rewrites only the launcher path and keeps
//   the provider-owned verb/mode; it never collapses multi-entry 0.9.12 shapes to 1.
const GRAPHIFY_HOST_HOOK_VERBS = new Set(['hook-check', 'hook-guard']);
const GRAPHIFY_HOST_HOOK_GUARD_MODES = new Set(['search', 'read']);

function normalizePythonHostHookConfig(repoRoot, target, launcher) {
  if (!fs.existsSync(target)) throw graphifySafetyError('graphify-host-hook-config-missing', `缺少 ${relativeRef(repoRoot, target)}。`);
  assertContainedPath(repoRoot, target, { reasonCode: 'graphify-project-surface-symlink-escape' });
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
  } catch (_error) {
    throw graphifySafetyError('graphify-host-hook-config-invalid', `${relativeRef(repoRoot, target)} 不是合法 JSON。`);
  }
  const entries = graphifyHostHookEntries(parsed);
  if (!entries.length) {
    throw graphifySafetyError(
      'graphify-host-hook-cardinality-invalid',
      'Graphify host hook entry 至少出现一次（hook-check 或 hook-guard）。',
    );
  }
  let changed = false;
  for (const { entry, verb, mode } of entries) {
    const command = renderGraphifyHostHookCommand(launcher, verb, mode);
    if (entry.command === command) continue;
    entry.command = command;
    changed = true;
  }
  if (changed) writeContainedText(repoRoot, target, `${JSON.stringify(parsed, null, 2)}\n`, 'graphify-project-surface-symlink-escape');
}

function renderHookCheckCommand(launcher) {
  return renderGraphifyHostHookCommand(launcher, 'hook-check', null);
}

function renderGraphifyHostHookCommand(launcher, verb, mode) {
  const quoted = quoteGraphifyLauncher(launcher);
  if (verb === 'hook-guard') {
    const guardMode = mode && GRAPHIFY_HOST_HOOK_GUARD_MODES.has(mode) ? mode : 'search';
    return `${quoted} hook-guard ${guardMode}`;
  }
  return `${quoted} hook-check`;
}

function quoteGraphifyLauncher(launcher) {
  if (path.win32.isAbsolute(launcher) && !path.isAbsolute(launcher)) {
    return `"${String(launcher).replaceAll('"', '\\"')}"`;
  }
  return `'${String(launcher).replaceAll("'", "'\\''")}'`;
}

function isGraphifyLauncherBasename(commandLauncher) {
  if (!commandLauncher) return false;
  const basename = (path.win32.isAbsolute(commandLauncher) && !path.isAbsolute(commandLauncher)
    ? path.win32.basename(commandLauncher)
    : path.basename(commandLauncher)).replace(/\.(?:exe|cmd)$/i, '');
  return basename === 'graphify';
}

// Returns { launcher, verb, mode } for graphify host-hook commands, else null.
// Supports: `… hook-check` and `… hook-guard <search|read>` (graphifyy 0.9.12+).
function parseGraphifyHostHookCommand(command) {
  const match = String(command).match(
    /^(?:'([^']*)'|"((?:[^"\\]|\\.)*)"|(\S+))\s+(hook-check|hook-guard)(?:\s+(\S+))?$/,
  );
  if (!match) return null;
  const launcher = match[1] !== undefined
    ? match[1]
    : (match[2] !== undefined ? match[2].replace(/\\(["\\])/g, '$1') : match[3]);
  const verb = match[4];
  if (!GRAPHIFY_HOST_HOOK_VERBS.has(verb)) return null;
  const mode = match[5] || null;
  if (verb === 'hook-guard') {
    if (!mode || !GRAPHIFY_HOST_HOOK_GUARD_MODES.has(mode)) return null;
  } else if (mode) {
    return null;
  }
  return { launcher, verb, mode };
}

function parseHookCheckLauncher(command) {
  const parsed = parseGraphifyHostHookCommand(command);
  return parsed ? parsed.launcher : null;
}

function pythonHostIntegrationConfigured(repoRoot, host, runtimeContext) {
  if (host === 'qoder') {
    const adapter = path.join(repoRoot, '.qoder', 'rules', 'spec-first.md');
    if (!fs.existsSync(adapter)) return { ok: false, reason_code: 'graphify-qoder-adapter-missing' };
    const contents = fs.readFileSync(adapter, 'utf8');
    return contents.includes('graphify-out/') && contents.includes('graphify')
      ? { ok: true, mode: 'spec-first-adapter' }
      : { ok: false, reason_code: 'graphify-qoder-adapter-invalid' };
  }
  const required = GRAPHIFY_PYTHON_HOST_SURFACES[host] || [];
  if (required.length === 0 || required.some((relativePath) => !fs.existsSync(path.join(repoRoot, relativePath)))) {
    return { ok: false, reason_code: 'graphify-project-integration-missing' };
  }
  for (const relativePath of required.filter((entry) => /(?:SKILL\.md|\.mdc|\.md)$/.test(entry))) {
    let contents = fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
    if (['AGENTS.md', 'CLAUDE.md', '.claude/CLAUDE.md'].includes(relativePath)) {
      try {
        const section = graphifySection(contents);
        contents = section ? contents.slice(section.start, section.end) : '';
      } catch (error) { return { ok: false, reason_code: error.reason_code }; }
    }
    if (/knowledge graph at \.graphify|Read \.graphify\/graph|first run \.graphify/i.test(contents)) {
      return { ok: false, reason_code: 'graphify-host-artifact-contract-mismatch' };
    }
  }
  const providerOwnedRoots = {
    claude: ['.claude/skills/graphify'],
    codex: ['.codex/skills/graphify'],
    cursor: ['.cursor/rules/graphify.mdc'],
    kiro: ['.kiro/skills/graphify', '.kiro/steering/graphify.md'],
  }[host] || [];
  for (const relativePath of providerOwnedRoots) {
    const surface = path.join(repoRoot, relativePath);
    const targets = fs.statSync(surface).isDirectory() ? providerOwnedTextFiles(repoRoot, surface) : [surface];
    if (targets.some((target) => fs.readFileSync(target, 'utf8').includes('.graphify/'))) {
      return { ok: false, reason_code: 'graphify-host-artifact-contract-mismatch' };
    }
  }
  if (host === 'claude' || host === 'codex') {
    const configPath = path.join(repoRoot, host === 'claude' ? '.claude/settings.json' : '.codex/hooks.json');
    if (!runtimeContext.graphifyCommand
      || !(path.isAbsolute(runtimeContext.graphifyCommand) || path.win32.isAbsolute(runtimeContext.graphifyCommand))) {
      return { ok: false, reason_code: 'graphify-host-launcher-mismatch' };
    }
    let hooks;
    try {
      hooks = graphifyHostHookEntries(JSON.parse(fs.readFileSync(configPath, 'utf8')));
    } catch (_error) {
      return { ok: false, reason_code: 'graphify-host-hook-config-invalid' };
    }
    if (hooks.length < 1) {
      return { ok: false, reason_code: 'graphify-host-launcher-mismatch' };
    }
    // Every graphify host-hook entry must use the verified launcher. Verb/mode stay
    // provider-owned (hook-check vs hook-guard search|read).
    const expectedLauncher = runtimeContext.graphifyCommand;
    const allLaunchersMatch = hooks.every((entry) => entry.launcher === expectedLauncher);
    if (!allLaunchersMatch) {
      return { ok: false, reason_code: 'graphify-host-launcher-mismatch' };
    }
  }
  return { ok: true, mode: 'provider-native' };
}

function graphifyHostHookCommands(parsed) {
  return graphifyHostHookEntries(parsed).map((entry) => entry.command);
}

function graphifyHostHookEntries(parsed) {
  const entries = [];
  const events = parsed && parsed.hooks && Array.isArray(parsed.hooks.PreToolUse)
    ? parsed.hooks.PreToolUse
    : [];
  for (const event of events) {
    const hooks = event && Array.isArray(event.hooks) ? event.hooks : [];
    for (const entry of hooks) {
      if (!(entry && entry.type === 'command' && typeof entry.command === 'string')) continue;
      const parsedCommand = parseGraphifyHostHookCommand(entry.command);
      if (!parsedCommand || !isGraphifyLauncherBasename(parsedCommand.launcher)) continue;
      entries.push({
        entry,
        command: entry.command,
        launcher: parsedCommand.launcher,
        verb: parsedCommand.verb,
        mode: parsedCommand.mode,
      });
    }
  }
  return entries;
}

function normalizePythonGraphifyHooks(repoRoot, runtimeContext, hooksRoot = path.join(repoRoot, '.git', 'hooks')) {
  if (!runtimeContext.graphifyCommand || !path.isAbsolute(runtimeContext.graphifyCommand)) {
    throw graphifySafetyError('graphify-hook-launcher-ambiguous', 'Python Graphify hook normalization 需要 verified absolute launcher。');
  }
  if (!runtimeContext.graphifyInterpreter || !path.isAbsolute(runtimeContext.graphifyInterpreter)) {
    throw graphifySafetyError('graphify-hook-interpreter-stale', 'Python Graphify hook normalization 需要 verified absolute interpreter。');
  }
  let changed = false;
  for (const hookName of GRAPHIFY_HOOK_NAMES) {
    const hookPath = path.join(hooksRoot, hookName);
    const item = assertGraphifyHookLeaf(repoRoot, hookPath);
    if (!item || !item.isFile()) throw graphifySafetyError('graphify-provider-hook-not-found', `${hookName} 未安装。`);
    const current = fs.readFileSync(hookPath, 'utf8');
    const markers = PYTHON_HOOK_MARKERS[hookName];
    const block = extractUniqueMarkerBlock(current, markers[0], markers[1]);
    let normalized = block.text
      .replaceAll('.graphify/', 'graphify-out/')
      .replaceAll("'.graphify'", "'graphify-out'")
      .replaceAll('".graphify"', '"graphify-out"');
    normalized = renderHookWithManagedBlock(normalized, HOOK_ARTIFACT_BLOCK_START, HOOK_ARTIFACT_BLOCK_END, '', markers[0]);
    const credentialBlock = [
      HOOK_CREDENTIAL_BLOCK_START,
      "case $- in *x*) _spec_first_restore_xtrace=1; set +x ;; esac",
      "while IFS= read -r _spec_first_env_line; do",
      "  _spec_first_env_name=${_spec_first_env_line#export }",
      "  _spec_first_env_name=${_spec_first_env_name%%=*}",
      "  case \"$_spec_first_env_name\" in",
      "    HOME|USERPROFILE|PATH|PATHEXT|LANG|LC_ALL|LC_CTYPE|TMPDIR|TMP|TEMP|SYSTEMROOT|COMSPEC|GIT_DIR|GIT_WORK_TREE|GIT_PREFIX) ;;",
      "    *) unset \"$_spec_first_env_name\" ;;",
      '  esac',
      'done <<SPEC_FIRST_GRAPHIFY_ENV',
      '$(export -p)',
      'SPEC_FIRST_GRAPHIFY_ENV',
      'unset _spec_first_env_line _spec_first_env_name',
      "if [ \"${_spec_first_restore_xtrace:-0}\" = 1 ]; then unset _spec_first_restore_xtrace; set -x; fi",
      HOOK_CREDENTIAL_BLOCK_END,
      '',
    ].join('\n');
    normalized = renderHookWithManagedBlock(normalized, HOOK_CREDENTIAL_BLOCK_START, HOOK_CREDENTIAL_BLOCK_END, credentialBlock, markers[0]);
    if (!hookBlockHasInterpreter(normalized, runtimeContext.graphifyInterpreter)) {
      throw graphifySafetyError('graphify-hook-interpreter-stale', `${hookName} 未引用 verified interpreter。`);
    }
    const next = `${current.slice(0, block.start)}${normalized}${current.slice(block.end)}`;
    if (next !== current) {
      writeContainedText(repoRoot, hookPath, next, 'graphify-hook-symlink-escape');
      changed = true;
    }
  }
  return { changed, reason_code: changed ? 'graphify-hook-normalized' : 'graphify-hook-current' };
}

function verifyPythonGraphifyHooks(repoRoot, runtimeContext, hooksRoot = path.join(repoRoot, '.git', 'hooks')) {
  try {
    for (const hookName of GRAPHIFY_HOOK_NAMES) {
      const hookPath = path.join(hooksRoot, hookName);
      const item = assertGraphifyHookLeaf(repoRoot, hookPath);
      if (!item || !item.isFile()) return { ok: false, reason_code: 'graphify-provider-hook-not-found' };
      const current = fs.readFileSync(hookPath, 'utf8');
      const markers = PYTHON_HOOK_MARKERS[hookName];
      const block = extractUniqueMarkerBlock(current, markers[0], markers[1]).text;
      if (block.includes(HOOK_ARTIFACT_BLOCK_START)
        || block.includes(HOOK_ARTIFACT_BLOCK_END)
        || block.includes("export GRAPHIFY_OUT=")
        || block.includes('.graphify/')) {
        return { ok: false, reason_code: 'graphify-hook-artifact-contract-mismatch' };
      }
      if (block.split(HOOK_CREDENTIAL_BLOCK_START).length - 1 !== 1
        || block.split(HOOK_CREDENTIAL_BLOCK_END).length - 1 !== 1
        || !block.includes('GIT_WORK_TREE|GIT_PREFIX)')
        || !block.includes('*) unset')) {
        return { ok: false, reason_code: 'graphify-hook-credential-isolation-missing' };
      }
      if (!hookBlockHasInterpreter(block, runtimeContext.graphifyInterpreter)) {
        return { ok: false, reason_code: 'graphify-hook-interpreter-stale' };
      }
      if (!block.includes('from graphify.watch import _rebuild_code')) {
        return { ok: false, reason_code: 'graphify-hook-command-unexpected' };
      }
    }
    return { ok: true, reason_code: null };
  } catch (error) {
    return { ok: false, reason_code: error.reason_code || 'graphify-hook-structure-invalid' };
  }
}

function pythonHookMarkersPresent(repoRoot, hooksRoot = path.join(repoRoot, '.git', 'hooks')) {
  try {
    for (const hookName of GRAPHIFY_HOOK_NAMES) {
      const hookPath = path.join(hooksRoot, hookName);
      const item = assertGraphifyHookLeaf(repoRoot, hookPath);
      if (!item || !item.isFile()) return false;
      const contents = fs.readFileSync(hookPath, 'utf8');
      const markers = PYTHON_HOOK_MARKERS[hookName];
      extractUniqueMarkerBlock(contents, markers[0], markers[1]);
    }
    return true;
  } catch (_error) {
    return false;
  }
}

function hookBlockHasInterpreter(block, expectedInterpreter) {
  const match = block.match(/_PINNED=(?:'([^']+)'|"([^"]+)")/);
  if (!match || !expectedInterpreter) return false;
  return sameExecutablePath(match[1] || match[2], expectedInterpreter);
}

function sameExecutablePath(left, right) {
  if (path.resolve(left) === path.resolve(right)) return true;
  try {
    return fs.realpathSync.native(left) === fs.realpathSync.native(right);
  } catch (_error) {
    return false;
  }
}

function extractUniqueMarkerBlock(contents, startMarker, endMarker) {
  const starts = markerOffsets(contents, startMarker);
  const ends = markerOffsets(contents, endMarker);
  if (starts.length !== 1 || ends.length !== 1 || ends[0] <= starts[0]) {
    throw graphifySafetyError('graphify-hook-marker-ambiguous', `Graphify hook marker ${startMarker} / ${endMarker} 必须各出现一次。`);
  }
  const end = ends[0] + endMarker.length;
  return { start: starts[0], end, text: contents.slice(starts[0], end) };
}

function markerOffsets(contents, marker) {
  const offsets = [];
  let cursor = 0;
  while (cursor < contents.length) {
    const offset = contents.indexOf(marker, cursor);
    if (offset === -1) break;
    offsets.push(offset);
    cursor = offset + marker.length;
  }
  return offsets;
}

function renderHookWithManagedBlock(current, startMarker, endMarker, block, insertAfterMarker) {
  const startCount = current.split(startMarker).length - 1;
  const endCount = current.split(endMarker).length - 1;
  if (startCount !== endCount || startCount > 1) {
    throw graphifySafetyError('graphify-hook-managed-block-ambiguous', 'Graphify hook managed block 存在歧义。');
  }
  if (startCount === 1) {
    const pattern = new RegExp(`${escapeRegExp(startMarker)}[\\s\\S]*?${escapeRegExp(endMarker)}(?:\\r?\\n)?`);
    return current.replace(pattern, block);
  }
  const markerEnd = current.indexOf(insertAfterMarker) + insertAfterMarker.length;
  const lineEnd = current.indexOf('\n', markerEnd);
  const insertAt = lineEnd === -1 ? current.length : lineEnd + 1;
  return `${current.slice(0, insertAt)}${block}${current.slice(insertAt)}`;
}

function assertGraphifyHookLeaf(repoRoot, hookPath) {
  const hookItem = lstatOrNull(hookPath);
  if (hookItem && hookItem.isSymbolicLink()) {
    throw reasonError('graphify-hook-symlink-escape', `不安全的 Graphify hook leaf：${hookPath}`);
  }
  assertContainedPath(repoRoot, hookPath, { reasonCode: 'graphify-hook-symlink-escape' });
  return hookItem;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function currentArtifactRefs(repoRoot, artifactRoot) {
  try {
    assertGraphifyArtifactSurface(repoRoot, artifactRoot);
  } catch (_error) {
    return [];
  }
  return ['graph.json', 'GRAPH_REPORT.md']
    .map((name) => path.join(artifactRoot, name))
    .filter((candidate) => fs.existsSync(candidate))
    .map((candidate) => relativeRef(repoRoot, candidate));
}

function assertGraphifyArtifactSurface(repoRoot, artifactRoot) {
  assertContainedPath(repoRoot, artifactRoot, { reasonCode: 'graphify-artifact-root-unsafe' });
  const rootEntry = lstatOrNull(artifactRoot);
  if (rootEntry && (rootEntry.isSymbolicLink() || !rootEntry.isDirectory())) {
    throw reasonError('graphify-artifact-root-unsafe', `Graphify artifact root 必须是真实目录：${artifactRoot}`);
  }
  for (const name of ['graph.json', 'GRAPH_REPORT.md', GRAPHIFY_SCOPE_RECEIPT]) {
    assertContainedPath(repoRoot, path.join(artifactRoot, name), {
      reasonCode: 'graphify-artifact-symlink-escape',
    });
  }
}

function relativeRef(repoRoot, candidate) {
  return path.relative(repoRoot, candidate).split(path.sep).join('/');
}

function unsafeReadiness(context, repoRoot, reasonCode) {
  return providerResult(METADATA, {
    installed: false,
    configured: false,
    initialized: false,
    indexed: false,
    artifactExists: false,
    queryVerified: false,
    readinessStatus: 'degraded',
    firstGenerationStatus: 'failed',
    limitations: [providerLimitation('blocked', reasonCode, 'Graphify setup 被阻止。')],
    nextActions: ['替换不安全的 Provider symlink 或路径，然后重新运行显式 setup。'],
    hookStatus: 'blocked',
    hookSkippedReason: reasonCode,
  });
}

module.exports = {
  readCurrentScopeProvenance,
  readCurrentIdentity,
  apply,
  graphifyProcessEnv,
  hasSupportedCodeFile,
  inspectGraphIntegrity,
  normalizePythonHostIntegration,
  normalizePythonGraphifyHooks,
  plan,
  parseJsonStdout,
  recoverGraphifyMigration,
  refresh,
  resolveGraphifyHookTarget,
  resolvePythonGraphifyCommand,
  renderGraphifyInstructionSection,
  uninstall,
  pythonHostIntegrationConfigured,
  verifyPythonGraphifyHooks,
  verify,
};

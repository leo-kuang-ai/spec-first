'use strict';

function buildWorkspaceReadinessChecks(view) {
  return [
    workspaceLayerCheck(view.layers.projection, 'workspace projection'),
    workspaceLayerCheck(view.layers.managed_runtime, 'workspace managed runtime'),
    workspaceLayerCheck(view.layers.workspace_graph, 'workspace graph'),
    workspaceLayerCheck(view.layers.external_mcp, 'external MCP'),
  ];
}

function workspaceLayerCheck(layer, name) {
  const ready = layer.status === 'ready';
  const unmanaged = layer.status === 'not_evaluated';
  const level = ready || unmanaged ? 'PASS' : 'WARNING';
  const disposition = level === 'PASS'
    ? undefined
    : layer.status === 'action_required'
      ? 'action_required'
      : layer.readiness_eligible === false
        ? 'optional'
        : 'known_limitation';
  const message = unmanaged
    ? 'unmanaged / not evaluated; does not contribute to managed readiness.'
    : `${layer.status} (freshness=${layer.freshness || 'unknown'}; reason=${layer.reason_code || 'none'}).`;
  return {
    level,
    name,
    message,
    reasonCode: layer.reason_code || null,
    disposition,
    advisory: layer.readiness_eligible === false,
    workspace_readiness_layer: layer,
  };
}

// U4 / CR10 — advisory workspace-graph surface for non-Git multi-repo requirement
// parents. Never ERROR: absent graphs are a setup next-action, not a host-runtime
// failure. Single-repo / git cwd projects skip this check (return null).
function checkWorkspaceGraphStatus(projectRoot, deps = {}) {
  let runStatus;
  try {
    runStatus = deps.runWorkspaceGraphStatus
      || require('../../../skills/spec-runtime-setup/scripts/lib/workspace-graph-status.cjs').runWorkspaceGraphStatus;
  } catch (_error) {
    return {
      level: 'WARNING',
      name: 'workspace graph',
      message: 'workspace-graph status module unavailable',
      fix: 'Ensure skills/spec-runtime-setup is present in this package install.',
      reasonCode: 'workspace-graph-status-unavailable',
    };
  }

  let status;
  try {
    status = runStatus({ cwd: projectRoot, allowDiscovery: true });
  } catch (error) {
    return {
      level: 'WARNING',
      name: 'workspace graph',
      message: `workspace-graph status failed: ${error instanceof Error ? error.message : String(error)}`,
      fix: 'Inspect the requirement workspace root, then retry or run `spec-runtime-setup --only codegraph,graphify --workspace-graph-status`.',
      reasonCode: 'workspace-graph-status-failed',
    };
  }

  if (!status || status.status === 'skipped') {
    // Not a requirement workspace — host doctor stays silent.
    return null;
  }

  const childReady = Array.isArray(status.repos)
    ? status.repos.filter((repo) => repo.codegraph_present).length
    : 0;
  const childTotal = Array.isArray(status.repos) ? status.repos.length : 0;
  const merged = Boolean(status.workspace && status.workspace.merged_present);
  const hasManagedWorkspaceState = Boolean(status.workspace && (
    status.workspace.graphify_present
    || status.workspace.merged_present
    || (status.workspace.state_status && status.workspace.state_status !== 'missing')
  ));
  if (status.status === 'absent' && childTotal === 0 && !hasManagedWorkspaceState) {
    return null;
  }
  const defaultPath = status.default_project_path
    ? ` default projectPath=${status.default_project_path}`
    : ' default projectPath unavailable';
  const defaultNote = status.default_project_path && status.default_project_path_contained === false
    ? ' (projectPath containment failed — advisory)'
    : '';

  if (status.status === 'ready') {
    const size = status.workspace && status.workspace.merged_size_bytes != null
      ? ` merged_size=${status.workspace.merged_size_bytes}B`
      : '';
    return {
      level: 'PASS',
      name: 'workspace graph',
      message: `ready (${childReady}/${childTotal} child CodeGraph; merged Graphify present${size}).${defaultPath}${defaultNote}. Advisory only — confirm conclusions against child source. Do not cat merged-graph.json.`,
      reasonCode: 'workspace-graph-ready',
      advisory: true,
      workspace_graph: summarizeWorkspaceGraphForDoctor(status),
    };
  }

  if (status.status === 'needs-confirmation') {
    return {
      level: 'WARNING',
      name: 'workspace graph',
      message: `child repos need confirmation before build (${(status.pending_confirm || []).join(', ') || 'discovered'}).`,
      fix: 'Pass `--repos a,b` or add `.spec-first/workspace.yaml`, then run `spec-runtime-setup --only codegraph,graphify --workspace-graph`.',
      reasonCode: 'workspace-graph-needs-confirmation',
      advisory: true,
      workspace_graph: summarizeWorkspaceGraphForDoctor(status),
    };
  }

  if (status.status === 'partial') {
    return {
      level: 'WARNING',
      name: 'workspace graph',
      message: `partial (${childReady}/${childTotal} child CodeGraph; merged=${merged}).${defaultPath}${defaultNote}. Empty/partial results have no negative authority.`,
      fix: 'Re-run `spec-runtime-setup --only codegraph,graphify --workspace-graph` from this requirement folder; use `--workspace-graph-status` for details.',
      reasonCode: 'workspace-graph-partial',
      advisory: true,
      workspace_graph: summarizeWorkspaceGraphForDoctor(status),
    };
  }

  // absent or other non-ready statuses
  return {
    level: 'WARNING',
    name: 'workspace graph',
    message: `no managed two-layer graph yet (${status.status}).${defaultPath}${defaultNote}`,
    fix: 'From this non-Git multi-repo requirement folder run `spec-runtime-setup --only codegraph,graphify --workspace-graph [--repos a,b]`. Clean with `spec-first clean --workspace-graph`.',
    reasonCode: 'workspace-graph-absent',
    advisory: true,
    workspace_graph: summarizeWorkspaceGraphForDoctor(status),
  };
}

function summarizeWorkspaceGraphForDoctor(status) {
  return {
    status: status.status,
    workspace_root: status.workspace_root,
    child_count: Array.isArray(status.repos) ? status.repos.length : 0,
    children_with_codegraph: Array.isArray(status.repos)
      ? status.repos.filter((repo) => repo.codegraph_present).length
      : 0,
    merged_present: Boolean(status.workspace && status.workspace.merged_present),
    merged_size_bytes: status.workspace && status.workspace.merged_size_bytes != null
      ? status.workspace.merged_size_bytes
      : null,
    workspace_freshness: status.workspace && status.workspace.freshness
      ? status.workspace.freshness.freshness
      : 'unknown',
    workspace_state_status: status.workspace ? status.workspace.state_status || 'unknown' : 'unknown',
    refresh_mode: status.workspace ? status.workspace.refresh_mode || 'unknown' : 'unknown',
    default_project_path: status.default_project_path || null,
    default_project_path_contained: Boolean(status.default_project_path_contained),
    default_project_path_policy: status.default_project_path_policy || '',
    server_root_default_note: status.server_root_default_note || '',
  };
}

module.exports = {
  buildWorkspaceReadinessChecks,
  workspaceLayerCheck,
  checkWorkspaceGraphStatus,
  summarizeWorkspaceGraphForDoctor,
};

'use strict';

const CodexAdapter = require('./codex');
const {
  isCodexRuntimeSetupSurface,
  isSkillEntrypointContext,
  preserveUsingSpecFirstHostInstallNotes,
  rewriteSharedPaths,
  rewriteSkillName,
  shouldPreserveHostComparativeRuntimeProse,
  transformCodexContent,
} = require('./codex');
const { rewriteSourceSkillRuntimePaths } = require('../skill-path-rewrite-markers');
const { injectRuntimeSetupHostPin } = require('../runtime-setup-identity');

/**
 * DeepSeek Harness project adapter.
 *
 * DSH discovers project skills from `.dsh/skills` before the shared
 * `.agents/skills` compatibility root. Keep spec-first assets in the native
 * project surface and isolate state below `.dsh/spec-first`.
 */
class DshAdapter extends CodexAdapter {
  get id() {
    return 'dsh';
  }

  get runtimeRoot() {
    return '.dsh';
  }

  get managedRoot() {
    return '.dsh/spec-first';
  }

  get commandRoot() {
    return '.dsh/spec-first/commands';
  }

  get skillsRoot() {
    return '.dsh/skills';
  }

  get workflowsRoot() {
    return '.dsh/skills';
  }

  get agentsRoot() {
    return '.dsh/spec-first/agents';
  }

  get stateFile() {
    return '.dsh/spec-first/state.json';
  }

  get supportsAgents() {
    return false;
  }

  get supportState() {
    return 'preview';
  }

  get evidenceClaim() {
    return 'generated_runtime_preview';
  }

  transformSkillContent(content, context = {}) {
    const isEntrypoint = isSkillEntrypointContext(context);
    const preserveComparative = shouldPreserveHostComparativeRuntimeProse(context);
    const sharedPathContent = !isEntrypoint || preserveComparative
      ? content
      : rewriteSharedPaths(content);
    let transformed = isEntrypoint && !preserveComparative
      ? sharedPathContent
        .replaceAll('.agents/skills/', '.dsh/skills/')
        .replaceAll('.codex/agents/', '.dsh/spec-first/agents/')
      : sharedPathContent;
    transformed = transformCodexContent(transformed);

    if (isEntrypoint) {
      transformed = rewriteSkillName(transformed, context.skillName);
    }
    if (isEntrypoint && isCodexRuntimeSetupSurface(context)) {
      transformed = injectRuntimeSetupHostPin(transformed, {
        hostLabel: 'dsh',
        heading: '## DSH Setup Host Pin',
        body: 'When this generated Skill invokes `skills/spec-runtime-setup/scripts/*`, set `MCP_SETUP_HOST=dsh` for the DSH host session. DSH MCP configuration is not written because its target path is not yet confirmed.',
      });
    }

    const runtimeSkillRoot = context.runtimeSkillRoot
      || (context.isWorkflowSkill ? `${this.workflowsRoot}/${context.skillName}` : '');
    const withRuntimePaths = runtimeSkillRoot
      ? rewriteSourceSkillRuntimePaths(transformed, context.skillName, runtimeSkillRoot)
      : transformed;
    return context.skillName === 'using-spec-first'
      ? preserveUsingSpecFirstHostInstallNotes(withRuntimePaths)
      : withRuntimePaths;
  }

  transformAgentContent(content) {
    return transformCodexContent(
      rewriteSharedPaths(content)
        .replaceAll('.agents/skills/', '.dsh/skills/')
        .replaceAll('.codex/agents/', '.dsh/spec-first/agents/'),
    );
  }

  planRuntimeFilesSync() {
    return { operations: [], summary: {} };
  }

  planRuntimeFilesRemoval() {
    return { operations: [], summary: {} };
  }

  inspectRuntimeFiles() {
    return [{
      level: 'WARNING',
      name: 'DeepSeek Harness generated-runtime preview',
      message: 'DSH project skill discovery/invocation is not verified on this machine, and DSH MCP configuration is not written while its target path is unconfirmed.',
      drift: false,
      degradedByDesign: true,
      disposition: 'known_limitation',
      reasonCode: 'dsh_generated_runtime_loader_unverified',
      fix: 'Open dsh in this project to verify `.dsh/skills/` discovery and invocation before promoting beyond generated-runtime preview.',
    }];
  }

  removeRuntimeFiles() {}
}

module.exports = DshAdapter;

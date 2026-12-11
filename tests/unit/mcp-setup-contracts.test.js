'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..', '..');

describe('spec-runtime-setup runner contracts', () => {
  test('keeps the unified Node setup sources available for the npm test:mcp-setup suite', () => {
    for (const relativePath of [
      'skills/spec-runtime-setup/setup-registry.json',
      'skills/spec-runtime-setup/setup-registry.schema.json',
      'skills/spec-runtime-setup/scripts/check-health',
      'skills/spec-runtime-setup/scripts/setup.cjs',
      'skills/spec-runtime-setup/scripts/lib/args.cjs',
      'skills/spec-runtime-setup/scripts/lib/configured-dependencies.cjs',
      'skills/spec-runtime-setup/scripts/lib/facts.cjs',
      'skills/spec-runtime-setup/scripts/lib/git-path.cjs',
      'skills/spec-runtime-setup/scripts/lib/host-authority.cjs',
      'skills/spec-runtime-setup/scripts/lib/host-config.cjs',
      'skills/spec-runtime-setup/scripts/lib/human-output.cjs',
      'skills/spec-runtime-setup/scripts/lib/installation-executor.cjs',
      'skills/spec-runtime-setup/scripts/lib/mode-policy.cjs',
      'skills/spec-runtime-setup/scripts/lib/path-safety.cjs',
      'skills/spec-runtime-setup/scripts/lib/preflight.cjs',
      'skills/spec-runtime-setup/scripts/lib/process-runner.cjs',
      'skills/spec-runtime-setup/scripts/lib/project-config.cjs',
      'skills/spec-runtime-setup/scripts/lib/project-target.cjs',
      'skills/spec-runtime-setup/scripts/lib/registry.cjs',
      'skills/spec-runtime-setup/scripts/lib/renderer.cjs',
      'skills/spec-runtime-setup/scripts/lib/runtime-executor.cjs',
      'skills/spec-runtime-setup/scripts/lib/scenario-fingerprint.cjs',
      'skills/spec-runtime-setup/scripts/lib/toml-section-editor.cjs',
      'skills/spec-runtime-setup/scripts/lib/workspace-executor.cjs',
      'skills/spec-runtime-setup/scripts/lib/worktree-health.cjs',
      'skills/spec-runtime-setup/scripts/providers/codegraph.cjs',
      'skills/spec-runtime-setup/scripts/providers/common.cjs',
      'skills/spec-runtime-setup/scripts/providers/graphify.cjs',
      'skills/spec-runtime-setup/scripts/providers/registry.cjs',
    ]) {
      expect(fs.existsSync(path.join(repoRoot, relativePath))).toBe(true);
    }
  });

  test('注册表声明默认 provider 和辅助工具就绪策略', () => {
    const registry = JSON.parse(fs.readFileSync(
      path.join(repoRoot, 'skills', 'spec-runtime-setup', 'setup-registry.json'),
      'utf8',
    ));

    expect(registry.providers.filter((entry) => entry.setup_required).map((entry) => entry.id).sort())
      .toEqual(['codegraph', 'graphify']);
    expect(registry.tools.find((entry) => entry.id === 'codegraph')).toMatchObject({ setup_required: true });
    expect(registry.helpers.find((entry) => entry.id === 'ffmpeg')).toMatchObject({
      baseline_blocking: false,
      readiness_policy: 'workflow-required',
      detection: { args: ['-version'] },
    });
  });

  test('provider readiness v2 keeps project-local hook blocking separate from core readiness', () => {
    const schema = JSON.parse(fs.readFileSync(
      path.join(repoRoot, 'docs', 'contracts', 'provider-readiness.schema.json'),
      'utf8',
    ));

    expect(schema.properties.steady_state.properties.hook_status.enum).toContain('blocked');
    expect(schema.properties.steady_state.properties.refresh_mode.enum).toContain('manual-only');
    expect(schema.properties.steady_state.properties.hook_status.enum).toContain('verified-external');
    expect(schema.properties.steady_state.properties.refresh_mode.enum).toContain('commit-hook-external-verified');
  });
});

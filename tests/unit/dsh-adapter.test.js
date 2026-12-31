'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getPlatformDisplayName } = require('../../src/cli/adapters');
const { buildHostSupportView } = require('../../src/cli/commands/doctor');
const { INIT_PLATFORM_CHOICES } = require('../../src/cli/commands/init-args');
const { computeGeneratedRuntimeManifestHealth } = require('../../skills/spec-runtime-setup/scripts/lib/runtime-executor.cjs');

const WORKFLOW_SOURCE = [
  '---',
  'name: spec-work',
  'description: "work skill"',
  '---',
  '',
  'Refer to ".claude/commands/spec/work.md" and ".claude/spec-first/workflows/spec-work/".',
  '',
  '## Workflow Modes',
  '',
  'One mode.',
].join('\n');

const SETUP_SOURCE = [
  '---',
  'name: spec-runtime-setup',
  'description: "runtime setup"',
  '---',
  '',
  'Invokes scripts under skills/spec-runtime-setup/scripts/ and reads .agents/skills/spec-runtime-setup/.',
  '',
  '## Workflow Modes',
  '',
  'Setup mode.',
].join('\n');

describe('dsh adapter', () => {
  const dsh = getAdapter('dsh');

  test('registers as an explicit preview host with native project roots', () => {
    expect(dsh.id).toBe('dsh');
    expect(getPlatformDisplayName('dsh')).toBe('DeepSeek Harness');
    expect(dsh.runtimeRoot).toBe('.dsh');
    expect(dsh.managedRoot).toBe('.dsh/spec-first');
    expect(dsh.skillsRoot).toBe('.dsh/skills');
    expect(dsh.workflowsRoot).toBe('.dsh/skills');
    expect(dsh.stateFile).toBe('.dsh/spec-first/state.json');
    expect(dsh.instructionFile).toBe('AGENTS.md');
    expect(dsh.hasCommands).toBe(false);
    expect(dsh.supportsAgents).toBe(false);
    expect(dsh.supportState).toBe('preview');
    expect(dsh.evidenceClaim).toBe('generated_runtime_preview');
    expect(INIT_PLATFORM_CHOICES.find((entry) => entry.id === 'dsh')).toMatchObject({
      defaultChecked: false,
      defaultForYes: false,
    });
  });

  test.each([
    ['workflow', WORKFLOW_SOURCE, { skillName: 'spec-work', isWorkflowSkill: true }],
    ['setup', SETUP_SOURCE, { skillName: 'spec-runtime-setup', isWorkflowSkill: false }],
  ])('rewrites %s content to the DSH runtime surface', (_label, source, context) => {
    const projected = dsh.transformSkillContent(source, { relativePath: 'SKILL.md', ...context });
    expect(projected).toContain('.dsh/skills/');
    expect(projected).not.toContain('.agents/skills/');
    expect(projected).not.toContain('.claude/commands/');
  });

  test('pins runtime setup mutations to DSH and states the unconfirmed MCP boundary', () => {
    const projected = dsh.transformSkillContent(SETUP_SOURCE, {
      relativePath: 'SKILL.md',
      skillName: 'spec-runtime-setup',
      isWorkflowSkill: false,
    });
    expect(projected).toContain('MCP_SETUP_HOST=dsh');
    expect(projected).toContain('DSH MCP configuration is not written');
  });

  test('preserves comparative host prose and emits a preview limitation for doctor', () => {
    const comparativeSource = [
      '---',
      'name: spec-code-review',
      'description: "review skill"',
      '---',
      '',
      'Compare `.claude/spec-first/workflows/spec-runtime-setup/scripts/setup.cjs` with `.agents/skills/spec-work/`.',
    ].join('\n');
    const projected = dsh.transformSkillContent(comparativeSource, {
      relativePath: 'SKILL.md',
      skillName: 'spec-code-review',
      isWorkflowSkill: true,
    });
    expect(projected).toContain('.claude/spec-first/workflows/spec-runtime-setup/scripts/setup.cjs');

    const checks = dsh.inspectRuntimeFiles(os.tmpdir());
    expect(checks).toEqual([
      expect.objectContaining({
        level: 'WARNING',
        drift: false,
        degradedByDesign: true,
        disposition: 'known_limitation',
        reasonCode: 'dsh_generated_runtime_loader_unverified',
      }),
    ]);
    expect(buildHostSupportView(dsh, { detectedVersion: null }, checks)).toMatchObject({
      support_state: 'preview',
      evidence_claim: 'generated_runtime_preview',
      loader_evidence: false,
      reason_codes: ['dsh_generated_runtime_loader_unverified'],
    });
  });

  test('computes generated runtime manifest health for dsh state file', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-manifest-'));
    try {
      fs.mkdirSync(path.join(projectRoot, '.dsh', 'spec-first'), { recursive: true });
      fs.writeFileSync(
        path.join(projectRoot, '.dsh', 'spec-first', 'state.json'),
        JSON.stringify({ platform: 'dsh', manifestVersion: '1.16.3' }),
      );
      expect(computeGeneratedRuntimeManifestHealth({
        host: 'dsh',
        bundledVersion: '1.16.3',
      }, projectRoot)).toMatchObject({
        status: 'current',
        reason_code: null,
        host: 'dsh',
      });
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  test('does not plan or remove host-specific runtime files', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-adapter-'));
    try {
      expect(dsh.planRuntimeFilesSync(projectRoot).operations).toEqual([]);
      expect(dsh.planRuntimeFilesRemoval(projectRoot).operations).toEqual([]);
      expect(dsh.inspectRuntimeFiles(projectRoot)).toHaveLength(1);
      fs.mkdirSync(path.join(projectRoot, '.dsh', 'skills', 'user-skill'), { recursive: true });
      dsh.removeRuntimeFiles(projectRoot);
      expect(fs.existsSync(path.join(projectRoot, '.dsh', 'skills', 'user-skill'))).toBe(true);
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });
});

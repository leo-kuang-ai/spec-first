'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { getSupportedPlatforms } = require('../../src/cli/adapters');
const {
  PACK_NAMES,
  OPTIONAL_PACK_NAMES,
  buildFilteredAssetSet,
  detectInstalledDomainPacks,
  listPackSkillNames,
  normalizePackSelection,
  resolveInitPackSelection,
} = require('../../src/cli/plugin-governance');
const { getAdapter } = require('../../src/cli/adapters');
const { parseInitArgs } = require('../../src/cli/commands/init-args');
const { loadSkillsGovernance } = require('../../src/cli/plugin-manifest');
const { buildInitWritePlan } = require('../../src/cli/commands/init-project-plan');
const {
  readLocalPackSelection,
  renderLocalPackSelection,
} = require('../../src/cli/local-config');

const repoRoot = path.resolve(__dirname, '../..');

describe('Phase 2 pack governance and pre-consolidation digest snapshot', () => {
  test('every governed skill declares a valid pack matching settled A1 classification', () => {
    const gov = loadSkillsGovernance();
    const byName = new Map(gov.skills.map((r) => [r.skill_name, r.pack]));

    expect(PACK_NAMES).toEqual(['core', ...OPTIONAL_PACK_NAMES]);
    expect(byName.get('spec-explain')).toBe('core');
    for (const expSkill of ['spec-harden', 'spec-optimize', 'autoresearch']) {
      expect(byName.get(expSkill)).toBe('experimentation');
    }
    for (const webSkill of ['spec-dogfood', 'spec-polish', 'spec-prototype']) {
      expect(byName.get(webSkill)).toBe('web-ui');
    }
    expect(byName.get('spec-test-xcode')).toBe('mobile-ios');
    for (const ops of ['spec-sweep', 'spec-riffrec-feedback-analysis']) {
      expect(byName.get(ops)).toBe('feedback-ops');
    }
    for (const prod of ['spec-strategy', 'spec-product-pulse', 'spec-promote']) {
      expect(byName.get(prod)).toBe('product-ops');
    }
  });

  test('buildFilteredAssetSet supports optional pack filtering while keeping default parity', () => {
    for (const platform of getSupportedPlatforms()) {
      const full = buildFilteredAssetSet(platform);
      const coreOnly = buildFilteredAssetSet(platform, { packs: ['core'] });
      expect(coreOnly.selectedPacks).toEqual(['core']);
      expect(coreOnly.skills).not.toContain('spec-test-xcode');
      expect(coreOnly.skills).not.toContain('spec-harden');
      expect(coreOnly.skills).toContain('spec-explain');
      expect(full.skills.length).toBeGreaterThan(coreOnly.skills.length);
    }
    expect(() => normalizePackSelection(['unknown-pack'])).toThrow('Unknown skill pack');
    expect(listPackSkillNames(['core', 'mobile-ios'])).toContain('spec-test-xcode');
  });

  test('captures exact 9-host pre-consolidation 1.x digests for Phase 2 retirement targets', () => {
    const snap = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'src/cli/contracts/v1-consolidation-digests.json'), 'utf8'),
    );
    expect(Object.keys(snap.skills).sort()).toEqual([
      'spec-commit',
      'spec-commit-push-pr',
      'spec-compound-refresh',
      'spec-simplify-code',
      'spec-write-tasks',
    ]);
    expect(Object.keys(snap.paths).length).toBeGreaterThanOrEqual(36);
    expect(snap.paths['.claude/commands/spec-compound-refresh.md']).toBeDefined();
    expect(snap.paths['.agents/skills/spec-write-tasks']).toBeDefined();
    expect(snap.paths['.cursor/skills/spec-simplify-code']).toBeDefined();
    expect(snap.paths['.qoder/commands/spec-write-tasks.md']).toBeDefined();
    expect(snap.paths['.opencode/skills/spec-commit-push-pr']).toBeDefined();
    for (const digests of Object.values(snap.paths)) {
      expect(Array.isArray(digests)).toBe(true);
      expect(digests[0]).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  test('parseInitArgs and resolveInitPackSelection handle --packs, --core-only, --all-packs, and 1.x upgrade detection', () => {
    expect(parseInitArgs(['--codex', '--packs', 'web-ui,experimentation']).packs).toEqual([
      'core',
      'web-ui',
      'experimentation',
    ]);
    expect(parseInitArgs(['--codex', '--core-only']).packs).toEqual(['core']);
    expect(parseInitArgs(['--codex', '--all-packs']).packs).toEqual([...PACK_NAMES]);
    expect(parseInitArgs(['--codex', '--core-only', '--all-packs']).error).toContain('Cannot combine');
    expect(parseInitArgs(['--codex', '--packs=unknown']).error).toContain('Unknown skill pack');

    const adapter = getAdapter('claude');
    expect(resolveInitPackSelection({ adapter, previousState: null }).source).toBe('default-core');
    expect(resolveInitPackSelection({
      adapter,
      previousState: { skills: ['spec-harden'], workflowSkills: ['spec-dogfood'], commands: [] },
    })).toEqual({
      packs: ['core', 'web-ui', 'experimentation'],
      source: 'upgraded-1x-detected',
      detectedDomainPacks: ['web-ui', 'experimentation'],
    });
    expect(detectInstalledDomainPacks(null, adapter, {
      skills: ['spec-test-xcode'],
      workflowSkills: [],
      commands: [],
    })).toEqual(['mobile-ios']);
  });

  test('local pack config persists selected packs without replacing unrelated user content', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-pack-config-'));
    try {
      const existing = '# team preference\nplan_output: html\n';
      const rendered = renderLocalPackSelection(existing, ['core', 'web-ui', 'experimentation']);
      expect(rendered).toContain('# team preference\nplan_output: html\n');
      expect(rendered).toContain('spec_first_packs: [core, web-ui, experimentation]');

      fs.mkdirSync(path.join(projectRoot, '.spec-first'), { recursive: true });
      fs.writeFileSync(path.join(projectRoot, '.spec-first/config.local.yaml'), rendered);
      expect(readLocalPackSelection(projectRoot, PACK_NAMES)).toEqual([
        'core',
        'web-ui',
        'experimentation',
      ]);
      expect(resolveInitPackSelection({
        projectRoot,
        adapter: getAdapter('codex'),
        previousState: { packs: ['core', 'mobile-ios'] },
      })).toEqual({
        packs: ['core', 'web-ui', 'experimentation'],
        source: 'local-config',
        detectedDomainPacks: [],
      });

      const shrunk = renderLocalPackSelection(rendered, ['core']);
      expect(shrunk).toContain('# team preference\nplan_output: html\n');
      expect(shrunk).toContain('spec_first_packs: [core]');
      expect(shrunk).not.toContain('web-ui');
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  test('all-repos parent plans do not persist repo-local pack config', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-pack-parent-'));
    try {
      const plan = buildInitWritePlan({
        projectRoot,
        adapter: getAdapter('codex'),
        developer: { lang: 'en' },
        nextState: {
          manifestVersion: 'test',
          platform: 'codex',
          skills: [],
          workflowSkills: [],
          commands: [],
          agents: [],
          agentSupportFiles: [],
          packs: ['core', 'web-ui'],
        },
        platform: 'codex',
        assetPlan: { operations: [], summary: {} },
        runtimePlan: { operations: [], summary: {} },
        packSelection: ['core', 'web-ui'],
        gitRootTopology: 'multi-repo-workspace',
      });

      expect(plan.operations).not.toContainEqual(expect.objectContaining({
        path: '.spec-first/config.local.yaml',
        reason: 'managed_pack_selection_config',
      }));
      expect(fs.existsSync(path.join(projectRoot, '.spec-first/config.local.yaml'))).toBe(false);
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  test('enforces <= 1000 est_tokens core discovery budget, zero confusion pairs, and zero missing exclusion cues', () => {
    const gov = loadSkillsGovernance();
    const coreScope = gov.skills
      .filter((entry) => (entry.pack || 'core') === 'core')
      .map((entry) => `skills/${entry.skill_name}`)
      .join(',');

    const fullAudit = JSON.parse(
      execFileSync(
        process.execPath,
        [path.join(repoRoot, 'skills/spec-harden/scripts/harden-ir.cjs'), 'catalog-audit', '--repo', repoRoot, '--scope', 'skills', '--json'],
        { encoding: 'utf8' },
      ),
    );
    expect(fullAudit.status).toBe('ok');
    expect(fullAudit.summary.high_confusion_pairs_count).toBe(0);
    expect(fullAudit.summary.missing_exclusion_cues_count).toBe(0);
    expect(fullAudit.summary.cross_skill_boilerplate_clusters).toBe(0);

    const coreAudit = JSON.parse(
      execFileSync(
        process.execPath,
        [
          path.join(repoRoot, 'skills/spec-harden/scripts/harden-ir.cjs'),
          'catalog-audit',
          '--repo', repoRoot,
          '--scope', coreScope,
          '--max-catalog-tokens', '1000',
          '--json',
        ],
        { encoding: 'utf8' },
      ),
    );
    expect(coreAudit.status).toBe('ok');
    expect(coreAudit.summary.total_skills).toBe(20);
    expect(coreAudit.summary.budget_exceeded).toBe(false);
    expect(coreAudit.summary.total_description_est_tokens).toBeLessThanOrEqual(1000);
    expect(coreAudit.summary.high_confusion_pairs_count).toBe(0);
    expect(coreAudit.summary.missing_exclusion_cues_count).toBe(0);
  });
});

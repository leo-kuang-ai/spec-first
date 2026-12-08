'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SKILL_ROOT = path.join(REPO_ROOT, 'skills/spec-plan');

function read(relativePath) {
  return fs.readFileSync(path.join(SKILL_ROOT, relativePath), 'utf8');
}

function readJson(relativePath) {
  return JSON.parse(read(relativePath));
}

describe('spec-plan quality integration contracts', () => {

  test('keeps maintainer fixtures structural, source-owned, and coverage-balanced', () => {
    const examples = readJson('evals/examples.json');
    const quality = readJson('evals/output-quality-cases.json');
    const exampleIds = new Set(examples.cases.map((entry) => entry.id));
    const qualityIds = new Set(quality.cases.map((entry) => entry.id));

    expect(examples.source_ref_authority).toBe('source');
    expect(quality.source_ref_authority).toBe('source');
    for (const id of [
      'unified-requirements-enrichment',
      'approach-comparison-routes-to-altitude',
      'existing-plan-deepening-preserves-artifact',
      'legacy-prd-is-compatible-input',
      'html-output-remains-exclusive-and-honest',
      'current-repo-orientation-has-inline-path',
      'planning-only-no-code-before-handoff',
      'dispatch-authorization-missing-falls-back-inline',
      'high-risk-async-plan-is-concrete',
      'production-readiness-staged-rollout-is-operational',
      'production-readiness-docs-only-stays-lightweight',
      'interface-greenfield-lands-canonical-contract',
      'interface-evolution-is-replacement-first',
      'interface-private-helper-stays-lightweight',
      'interface-drift-review-stays-with-reviewer',
      'frontend-async-form-plans-visible-states',
      'frontend-css-focus-and-contrast-regression-triggers',
      'frontend-backend-only-handler-stays-out',
      'frontend-token-value-only-stays-out',
      'new-skill-surface-needs-owner-decision',
    ]) {
      expect(exampleIds.has(id)).toBe(true);
    }
    for (const id of [
      'goal-capsule-supports-first-pass-decision',
      'unsupported-plan-exposes-evidence-limitations',
      'highrisk-money-write-protects-invariants',
      'highrisk-auth-privacy-names-enforcement-and-data-flow',
      'highrisk-migration-has-compatibility-and-rollback',
      'highrisk-scheduled-job-handles-overlap-and-catchup',
      'highrisk-rollout-has-owner-visible-gates',
      'highrisk-production-readiness-proves-observability-and-ci-fidelity',
      'highrisk-low-impact-config-keeps-production-ceremony-off',
      'interface-greenfield-has-one-canonical-artifact',
      'interface-evolution-requires-replacement-and-zero-use',
      'interface-private-refactor-does-not-trigger',
      'interface-reviewer-does-not-become-design-owner',
      'frontend-async-form-has-state-and-accessibility-contract',
      'frontend-css-focus-contrast-breakpoint-is-not-cosmetic',
      'frontend-backend-only-does-not-trigger',
      'frontend-token-only-does-not-trigger',
      'existing-capabilities-compose-through-thin-glue',
      'existing-owner-extends-instead-of-parallel-abstraction',
      'new-boundary-wins-when-reuse-mixes-concerns',
      'existing-capability-reused-as-is',
      'multi-surface-plan-closes-coverage',
      'lightweight-change-stays-lean',
    ]) {
      expect(qualityIds.has(id)).toBe(true);
    }
    for (const fixture of quality.cases) {
      expect(fixture.evidence_status).toBe('file-backed fixture');
      expect(fixture.missing_evidence).toEqual(expect.arrayContaining([
        'model execution evidence',
        'human adjudication',
      ]));
    }
    for (const sourceRef of [...examples.source_refs, ...quality.source_refs]) {
      expect(sourceRef).toMatch(/^skills\/spec-plan\//);
      expect(sourceRef).not.toMatch(/^\.(?:claude|codex|agents|cursor|kiro|qoder)\//);
    }
  });

  test('projects new runtime references to every supported host while keeping evals source-only', () => {
    for (const platform of getSupportedPlatforms()) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-plan-quality-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan } = plugin.planBundledAssetSync(projectRoot, adapter);
        const operationPaths = new Set(plan.operations.map((operation) => operation.path));
        const runtimeRoot = adapter.workflowsRoot || adapter.skillsRoot;

        for (const relativePath of [
          'references/planning-evidence-boundaries.md',
          'references/high-risk-plan-lens.md',
          'references/interface-and-evolution-lens.md',
          'references/frontend-engineering-lens.md',
          'references/agents/agent-native-planning-strategist.md',
        ]) {
          expect(operationPaths).toContain(path.posix.join(runtimeRoot, 'spec-plan', relativePath));
        }
        expect([...operationPaths].some((operationPath) =>
          operationPath.includes('/spec-plan/evals/')
        )).toBe(false);
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });
});

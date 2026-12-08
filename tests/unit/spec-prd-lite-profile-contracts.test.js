'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

const CASES = new Map(
  JSON.parse(read('skills/spec-prd/evals/examples.json')).cases
    .map((entry) => [entry.id, entry]),
);

describe('spec-prd Contract Reset Lite profile', () => {
  test('eval fixtures cover opt-in, near-neighbor, and validate boundaries', () => {
    const optIn = CASES.get('contract-reset-lite-explicit-opt-in');
    const nearNeighbor = CASES.get('contract-reset-lite-near-neighbor-default');
    const validate = CASES.get('contract-reset-lite-validate-report-only');
    const specialist = CASES.get('contract-reset-lite-specialist-evidence-single-confirmer');

    expect(optIn).toBeDefined();
    expect(optIn.expected).toContain('one run-local Product Analysis Brief represents analysis gate, product risk ranking, and owner checkpoint');
    expect(optIn.expected).toContain('all human product confirmation routes only to the current user while specialist material remains evidence');
    expect(optIn.must_not).toContain('must not route a question or confirmation to a second human contact');
    expect(nearNeighbor).toBeDefined();
    expect(nearNeighbor.must_not).toContain('must not infer Contract Reset Lite from a generic request for concision');
    expect(validate).toBeDefined();
    expect(validate.must_not).toContain('must not write, rewrite, finalize in write mode, or materialize provider output');
    expect(specialist).toBeDefined();
    expect(specialist.expected).toContain('the only human confirmation route is the current user');
    expect(specialist.must_not).toContain('must not route the question to a named specialist or other human contact');
  });

  test('projects the single-confirmer Lite contract from source into every supported host plan', () => {
    for (const platform of getSupportedPlatforms()) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-prd-lite-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan } = plugin.planBundledAssetSync(projectRoot, adapter);
        const runtimeRoot = adapter.workflowsRoot || adapter.skillsRoot;
        const expectedLitePath = path.join(
          runtimeRoot,
          'spec-prd/references/product-analysis-lite.md',
        ).replace(/\\/g, '/');
        const expectedSkillPath = path.join(
          runtimeRoot,
          'spec-prd/SKILL.md',
        ).replace(/\\/g, '/');
        const liteOperation = plan.operations.find(
          (operation) => operation.path === expectedLitePath,
        );
        const skillOperation = plan.operations.find(
          (operation) => operation.path === expectedSkillPath,
        );

        expect(liteOperation).toBeDefined();
        expect(liteOperation.contents).toContain(
          'The current user is the only human question recipient and the sole product',
        );
        expect(liteOperation.contents).toContain(
          'named specialists or historical sign-off roles remain evidence',
        );
        expect(skillOperation).toBeDefined();
        expect(skillOperation.contents).toContain(
          'current user is the sole human product confirmer',
        );
        expect(skillOperation.contents).toContain(
          'do not permit routing to a second human contact',
        );
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });
});

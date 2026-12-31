'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

describe('spec-prd Contract Reset Lite profile', () => {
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

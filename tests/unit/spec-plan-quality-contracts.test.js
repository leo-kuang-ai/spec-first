'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

describe('spec-plan quality integration contracts', () => {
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

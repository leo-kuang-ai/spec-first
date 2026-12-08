'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

describe('spec-brainstorm clarification, scenarios, and resume contract', () => {
  test('projects the exact automatic spec-lfg handoff to every supported host', () => {
    for (const platform of getSupportedPlatforms()) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-brainstorm-lfg-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan } = plugin.planBundledAssetSync(projectRoot, adapter);
        const runtimeRoot = adapter.workflowsRoot || adapter.skillsRoot;
        const expectedPath = path.posix.join(
          runtimeRoot,
          'spec-brainstorm/references/handoff.md',
        );
        const operation = plan.operations.find((entry) => entry.path === expectedPath);

        expect(operation).toBeDefined();
        expect(operation.contents).toContain('Ship it autonomously with `spec-lfg`');
        expect(operation.contents).toContain('a group of independent, read-only reviewers to perform code reviews and apply approved fixes');
        expect(operation.contents).toContain('does not authorize any worker dispatch');
        expect(operation.contents).toContain("The current user's selection is the explicit request");
        expect(operation.contents).toContain('Immediately invoke the\n`spec-lfg` skill');
        expect(operation.contents).toContain('complete argument payload');
        expect(operation.contents).not.toContain('invoke the `lfg` skill');
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });
});

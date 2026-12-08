'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

describe('spec-lfg current contracts', () => {
  test('bundles a byte-identical package-local projection of the spec-work fingerprint helper', () => {
    const owner = fs.readFileSync(
      path.resolve(__dirname, '../../skills/spec-work/scripts/working-tree-fingerprint.cjs'),
    );
    const projection = fs.readFileSync(
      path.resolve(__dirname, '../../skills/spec-lfg/scripts/working-tree-fingerprint.cjs'),
    );
    expect(projection).toEqual(owner);
    expect(owner.toString('utf8')).toContain('Canonical owner：spec-work');
    expect(owner.toString('utf8')).toContain('Package-local projection：spec-lfg');
  });

  test('projects the package-local fingerprint helper into every supported host plan', () => {
    const sourceHelper = fs.readFileSync(
      path.resolve(__dirname, '../../skills/spec-lfg/scripts/working-tree-fingerprint.cjs'),
    );

    for (const platform of getSupportedPlatforms()) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-lfg-fingerprint-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan } = plugin.planBundledAssetSync(projectRoot, adapter);
        const runtimeRoot = adapter.skillsRoot;
        const helperPath = path.posix.join(
          runtimeRoot.replace(/\\/g, '/'),
          'spec-lfg/scripts/working-tree-fingerprint.cjs',
        );
        const operation = plan.operations.find((entry) => entry.path === helperPath);

        expect(operation).toBeDefined();
        expect(Buffer.from(operation.contents, 'utf8')).toEqual(sourceHelper);
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });

  test('keeps spec-lfg model-invocable in every supported host projection', () => {
    for (const platform of getSupportedPlatforms()) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-lfg-invocation-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan } = plugin.planBundledAssetSync(projectRoot, adapter);
        const expectedPath = path.posix.join(adapter.skillsRoot, 'spec-lfg/SKILL.md');
        const operation = plan.operations.find((entry) => entry.path === expectedPath);

        expect(operation).toBeDefined();
        expect(operation.contents).toMatch(/^name: spec-lfg$/m);
        expect(operation.contents).not.toMatch(/^disable-model-invocation: true$/m);
        expect(operation.contents).toContain('Use only when the current user explicitly requests spec-lfg');
        expect(operation.contents).toContain('commit_authorization: authorized');
        expect(operation.contents).toContain('landing_authorization: authorized');
        expect(operation.contents).toContain('authorization_source: current-user-explicit-spec-lfg');
        expect(operation.contents).toContain('`mode:pipeline` only selects unattended execution and never grants authority');
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });

  test('projects the LFG next-work reference and public handoff target to every host', () => {
    for (const platform of getSupportedPlatforms()) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-lfg-handoff-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan, syncedAssets } = plugin.planBundledAssetSync(projectRoot, adapter);
        const expectedReference = path.posix.join(
          adapter.skillsRoot.replace(/\\/g, '/'),
          'spec-lfg/references/next-work-handoff.md',
        );

        expect(plan.operations.find((operation) => operation.path === expectedReference)).toBeDefined();
        expect(syncedAssets.skills).toContain('spec-handoff');
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });
});

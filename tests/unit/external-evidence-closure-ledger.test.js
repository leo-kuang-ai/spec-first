const fs = require('fs');
const path = require('path');
const { getAdapter } = require('../../src/cli/adapters');
const { buildRuntimeCapabilityCatalog } = require('../../scripts/generate-runtime-capability-catalog');

const ROOT = path.resolve(__dirname, '../..');

describe('external evidence closure ledger', () => {
  test('keeps host claims and the generated catalog below unverified field ceilings', () => {
    const opencode = getAdapter('opencode');
    expect(opencode.supportState).toBe('preview');
    expect(opencode.evidenceClaim).toBe('generated_runtime_preview');
    expect(opencode.testedVersions).toEqual([]);

    const catalogPath = path.join(ROOT, 'docs/catalog/runtime-capabilities.md');
    const catalog = fs.readFileSync(catalogPath, 'utf8');
    expect(catalog).toBe(buildRuntimeCapabilityCatalog());
    expect(catalog).toContain('| Cursor support status | generated_runtime_preview |');
    expect(catalog).toContain('| OpenCode evidence claim | generated_runtime_preview |');
  });
});

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillDir = path.join(repoRoot, 'skills/spec-compound');
const route = require(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'))
  .routes['spec-compound']['default-capture'];

function read(relPath) {
  return fs.readFileSync(path.join(skillDir, relPath), 'utf8');
}

describe('spec-compound default-capture route slimming', () => {
  test('route hot set stays within the tightened 61,904-byte ceiling', () => {
    const bytes = route.must_read.reduce((sum, rel) => sum + Buffer.byteLength(read(rel), 'utf8'), 0);
    expect(bytes).toBeLessThanOrEqual(61904);
  });

  test('modes keeps headless and dispatch authorization boundaries without duplication', () => {
    const modes = read('references/modes.md');
    expect(modes).toContain('mode:headless');
    expect(modes).toContain('worker_dispatch_authorization');
    expect(modes).toContain('restricted_read_authorization_missing');
    expect(modes).toContain('High-risk learnings use Full mode');
    expect(modes).not.toContain('The doc itself is identical to what an interactive Full run would produce');
  });

  test('invalidation condition stays owned by promotion.md after yaml-schema dedupe', () => {
    const yaml = read('references/yaml-schema.md');
    const promotion = read('references/promotion.md');
    expect(yaml).toContain('External-dependency invalidation semantics and refresh verification belong to the package\'s publication reference');
    expect(yaml).toContain('source_refs');
    expect(yaml).toContain('invalidation_condition');
    expect(promotion).toContain('Invalidation condition carries over from `invalidation_condition`');
    expect(promotion).toContain('Do not present conditional checks as automatic authorization changes');
  });
});

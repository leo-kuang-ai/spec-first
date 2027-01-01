'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { validateAgainstSchema } = require('../../src/contracts/schema-validator');
const { buildRecord, hashRecord, validateRecord } = require('../../src/cli/helpers/spec-work-decision-log');

const schema = JSON.parse(fs.readFileSync(path.join(
  __dirname,
  '..',
  '..',
  'docs',
  'contracts',
  'workflows',
  'spec-work-decision-ledger.schema.json'
), 'utf8'));

describe('spec-work decision ledger contract', () => {
  test('publishes a hash-chained JSONL record contract', () => {
    const first = buildRecord({
      phase: 'frame',
      decision: 'use one run-local ledger',
      why: 'keep execution state single-sourced',
      evidence: ['docs/pstack/PStack与Spec-First能力融合提升方案.md'],
      result: 'accepted',
    }, { runId: 'run-1', sequence: 1, previousRecordSha256: null });
    expect(validateAgainstSchema(schema, first).errors).toEqual([]);
    expect(validateRecord(first, { sequence: 1, previousRecordSha256: '0'.repeat(64) })).toEqual([]);
    expect(first.record_sha256).toBe(hashRecord(first));
  });

  test('rejects a broken chain or modified content', () => {
    const record = buildRecord({
      phase: 'verify',
      decision: 'kept the old verdict pending a fresh check',
      why: 'the patch changed in a test-only path',
      evidence: ['skills/spec-lfg/scripts/patch-equivalence.cjs'],
      result: 'needs-recheck',
    }, { runId: 'run-1', sequence: 2, previousRecordSha256: 'a'.repeat(64) });
    const modified = { ...record, decision: 'changed after writing' };
    expect(validateRecord(record, { sequence: 2, previousRecordSha256: 'b'.repeat(64) })).toEqual([
      'previous_record_sha256 does not match the preceding record',
    ]);
    expect(validateRecord(modified, { sequence: 2, previousRecordSha256: 'a'.repeat(64) })).toContain(
      'record_sha256 does not match the record content'
    );
  });
});

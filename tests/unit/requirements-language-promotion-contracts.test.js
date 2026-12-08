'use strict';

const fs = require('node:fs');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

const evaluation = read(
  'docs/validation/requirements-clarification/2026-07-11-clarification-integration-current-source-evaluation.md',
);

describe('requirements language promotion boundary', () => {
  test('records a reproducible U5 protected-file sentinel without claiming workflow replay', () => {
    expect(evaluation).toContain('## U5 deterministic no-mutation sentinel');
    expect(evaluation).toContain('deterministic fixture window');
    expect(evaluation).toContain('it is not a historical replay');
    expect(evaluation).toContain('does not attribute the existing contents of concurrently owned files to this task');
    expect(evaluation).toContain('Sentinel result: passed');

    const sentinelRows = [...evaluation.matchAll(
      /^\| `([^`]+)` \| `([^`]+)` \| `([^`]+)` \|$/gm,
    )].map((match) => ({
      filePath: match[1],
      before: match[2],
      after: match[3],
    }));

    expect(sentinelRows.map((row) => row.filePath)).toEqual([
      'CONCEPTS.md',
      'docs/contracts/domain-glossary.md',
      'CONTEXT.md',
      'CONTEXT-MAP.md',
      'docs/adr/0001-init-owns-limited-user-language-sync.md',
      'docs/adr/0002-init-team-knowledge-network-access.md',
      'docs/adr/0002-spec-prd-stays-workflow-not-agent-collection.md',
    ]);

    for (const row of sentinelRows) {
      expect(row.after).toBe(row.before);
      if (row.before === 'absent') {
        expect(fs.existsSync(row.filePath)).toBe(false);
      } else {
        expect(row.before).toMatch(/^present:[a-f0-9]{64}$/);
      }
    }
  });
});

'use strict';

const {
  checkPublicWorkflowEntryContracts,
  parsePackageDryRunFiles,
} = require('../../scripts/check-release-continuity.cjs');

describe('release continuity guards', () => {
  test('retains support for npm pack dry-run manifests returned as an array', () => {
    const payload = JSON.stringify([
      { files: [{ path: 'README.md' }] },
    ]);

    expect(parsePackageDryRunFiles(payload)).toEqual([{ path: 'README.md' }]);
  });

  test('accepts npm pack dry-run manifests returned as an object map', () => {
    const payload = JSON.stringify({
      'spec-first': {
        files: [{ path: 'README.md' }, { path: 'src/cli/index.js' }],
      },
    });

    expect(parsePackageDryRunFiles(payload)).toEqual([
      { path: 'README.md' },
      { path: 'src/cli/index.js' },
    ]);
  });

  test('accepts the compact entry contracts used after skill slimming', () => {
    expect(checkPublicWorkflowEntryContracts()).toMatchObject({
      result: 'pass',
      reason_code: 'public-workflow-entry-contracts-current',
    });
  });
});

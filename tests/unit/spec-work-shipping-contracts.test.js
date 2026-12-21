'use strict';

const { WORKFLOW_RUNTIME_CONTRACT_TESTS } = require('../../scripts/run-ai-dev-quality-gate');

describe('spec-work structured shipping and shared verification contracts', () => {

  test('AI quality gate includes closeout helpers, producer, and integration suite', () => {
    expect(WORKFLOW_RUNTIME_CONTRACT_TESTS).toEqual(expect.arrayContaining([
      'tests/unit/verification-run-summary.test.js',
      'tests/unit/honest-closeout.test.js',
      'tests/unit/spec-work-run-artifact-contract.test.js',
      'tests/unit/spec-work-run-artifact-producer.test.js',
        'tests/integration/spec-work-closeout-producer.test.js',
    ]));
  });
});

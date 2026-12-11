'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function readJson(relativePath) {
  return JSON.parse(read(relativePath));
}

describe('spec-work feedback and implementation quality contracts', () => {

  test('source-only examples cover architecture, feedback, and cross-workflow anti-shortcuts', () => {
    const workExamples = readJson('skills/spec-work/evals/examples.json').cases;
    const workCases = new Set(workExamples.map((entry) => entry.id));
    const debugCases = new Set(readJson('skills/spec-debug/evals/examples.json').cases.map((entry) => entry.id));
    const reviewCases = new Set(readJson('skills/spec-code-review/evals/examples.json').cases.map((entry) => entry.id));

    for (const id of [
      'reuse-existing-capability',
      'extend-canonical-owner',
      'compose-thin-glue',
      'justified-new-boundary',
      'future-only-wrapper-rejected',
      'wrong-owner-reuse-rejected',
      'trivial-non-trigger',
      'docs-only-feedback',
      'contract-first-shared-cli-contract',
      'risk-first-high-loss-parser-change',
      'docs-only-keeps-no-test-exception',
      'green-only-does-not-prove-tdd-history',
      'test-double-fidelity-does-not-prove-integration',
    ]) expect(workCases).toContain(id);

    const byId = new Map(workExamples.map((entry) => [entry.id, entry]));
    expect(byId.get('contract-first-shared-cli-contract')).toMatchObject({
      input: expect.stringContaining('shared CLI envelope'),
      expected: expect.stringMatching(/contract-first only.*input\/output\/error contract.*vertical slice/i),
      forbidden: expect.arrayContaining([
        expect.stringContaining('without a contract reason'),
        'select contract-first by file type',
      ]),
    });
    expect(byId.get('risk-first-high-loss-parser-change')).toMatchObject({
      input: expect.stringMatching(/uncertain malformed-input behavior.*high-cost rollback/i),
      expected: expect.stringMatching(/highest-loss uncertainty.*rollback-friendly.*observable parser outcomes/i),
      forbidden: expect.arrayContaining([
        'treat a green mock interaction as parser behavior proof',
        'select risk-first by keyword',
      ]),
    });
    expect(byId.get('docs-only-keeps-no-test-exception')).toMatchObject({
      expected: expect.stringMatching(/no-test exception.*docs\/diff-shape.*source wording/i),
      forbidden: expect.arrayContaining(['invent a failing runtime test', 'claim TDD history']),
    });
    expect(byId.get('green-only-does-not-prove-tdd-history')).toMatchObject({
      input: expect.stringContaining('no run-local evidence'),
      expected: expect.stringMatching(/do not claim TDD or RED history.*state\/behavior assertions.*interaction itself is the contract/i),
      forbidden: expect.arrayContaining([
        'infer RED from the final green diff',
        'prefer interaction counts over observable state by default',
      ]),
    });
    expect(byId.get('test-double-fidelity-does-not-prove-integration')).toMatchObject({
      input: expect.stringMatching(/skips serialization.*middleware.*permissions.*retry.*error translation/i),
      expected: expect.stringMatching(/Reject the integration claim.*real implementation.*high-fidelity fake.*real-object or integration check/i),
      forbidden: expect.arrayContaining([
        'call a seam-skipping mock integration evidence',
        'choose mock before a usable real implementation or fake',
      ]),
    });

    expect(debugCases).toContain('root-cause-shortcut-rejected');
    expect(reviewCases).toContain('advisory-evidence-not-confirmed');
  });
});

test('test discovery reverse-looks-up contract suites by asserted target', () => {
  const feedback = read('skills/spec-work/references/feedback-and-tests.md');
  const shipping = read('skills/spec-work/references/shipping-workflow.md');
  expect(feedback).toContain('Reverse-lookup by assertion target');
  expect(feedback).toContain('governance, byte-budget, ordering, and projection contracts typically do not import the target files');
  expect(feedback).toContain('test suites that match are included in the current check selection');
  expect(shipping).toContain('reverse-tracing touched paths in the test directory');
  expect(shipping).toContain('release governance suite');
  expect(shipping).toContain('test:release:governance');
});

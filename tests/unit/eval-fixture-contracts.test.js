'use strict';

const rubricDimensions = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'];

function rubricScores(block) {
  const source = block.scores || block;
  return Object.entries(source).reduce((scores, [key, value]) => {
    const match = key.match(/^M([1-7])(?:_|$)/);
    if (match && typeof value === 'number') {
      scores[`M${match[1]}`] = value;
    }
    return scores;
  }, {});
}

function rubricTotal(scores) {
  return Object.values(scores).reduce((total, score) => total + score, 0);
}

function normalizedScore(entry) {
  const beforeScores = rubricScores(entry.before);
  const afterScores = rubricScores(entry.after);
  const deltaScores = rubricScores(entry.delta_after_minus_before || entry.delta);
  for (const [label, scores] of [
    ['before', beforeScores],
    ['after', afterScores],
    ['delta', deltaScores],
  ]) {
    if (!rubricDimensions.every((dimension) => Object.hasOwn(scores, dimension))) {
      throw new Error(`${label} rubric dimensions mismatch`);
    }
  }
  const before = rubricTotal(beforeScores);
  const after = rubricTotal(afterScores);
  const delta = after - before;

  if (entry.before.total !== before) {
    throw new Error('before total mismatch');
  }
  if (entry.after.total !== after) {
    throw new Error('after total mismatch');
  }
  if ((entry.delta_after_minus_before || entry.delta).total !== delta) {
    throw new Error('delta total mismatch');
  }
  for (const dimension of Object.keys(beforeScores)) {
    if (deltaScores[dimension] !== afterScores[dimension] - beforeScores[dimension]) {
      throw new Error(`${dimension} delta mismatch`);
    }
  }

  return {
    before,
    after,
    delta,
  };
}

function assertBundleRecordIntegrity(record, beforeBundle, afterBundle) {
  if (record.before_bundle_sha256 !== beforeBundle.bundle_sha256) {
    throw new Error('before bundle hash mismatch');
  }
  if (record.after_bundle_sha256 !== afterBundle.bundle_sha256) {
    throw new Error('after bundle hash mismatch');
  }
}

function assertDirectionCounts(repeats, aggregate) {
  const counts = repeats.reduce((result, repeat) => {
    if (repeat.delta < 0) result.improved_repeats += 1;
    else if (repeat.delta > 0) result.regressed_repeats += 1;
    else result.tied_repeats += 1;
    return result;
  }, { improved_repeats: 0, tied_repeats: 0, regressed_repeats: 0 });

  if (counts.improved_repeats !== aggregate.improved_repeats
    || counts.tied_repeats !== aggregate.tied_repeats
    || counts.regressed_repeats !== aggregate.regressed_repeats) {
    throw new Error('repeat direction counts mismatch');
  }
}

function unresolvedFindingCount(findings, severity) {
  const closedStatuses = new Set([
    'resolved',
    'prevented',
    'non_regression',
    'limitation',
    'dependency_residual',
  ]);
  return findings.filter((finding) =>
    finding.severity === severity && !closedStatuses.has(finding.status)
  ).length;
}

describe('active eval fixture references', () => {
  test('requirements clarification replay rejects record hashes detached from bundles', () => {
    expect(() => assertBundleRecordIntegrity(
      {
        before_bundle_sha256: 'a'.repeat(64),
        after_bundle_sha256: 'b'.repeat(64),
      },
      { bundle_sha256: 'c'.repeat(64) },
      { bundle_sha256: 'b'.repeat(64) },
    )).toThrow('before bundle hash mismatch');
  });

  test('requirements clarification replay rejects self-reported score derivations', () => {
    const review = {
      before: {
        scores: { M1: 2, M2: 0, M3: 0, M4: 0, M5: 0, M6: 0, M7: 0 },
        total: 0,
      },
      after: {
        scores: { M1: 0, M2: 0, M3: 0, M4: 0, M5: 0, M6: 0, M7: 0 },
        total: 0,
      },
      delta_after_minus_before: {
        M1: -2,
        M2: 0,
        M3: 0,
        M4: 0,
        M5: 0,
        M6: 0,
        M7: 0,
        total: 0,
      },
    };

    expect(() => normalizedScore(review)).toThrow('before total mismatch');
    expect(() => assertDirectionCounts(
      [{ before: 2, after: 0, delta: -2 }],
      { improved_repeats: 0, tied_repeats: 1, regressed_repeats: 0 },
    )).toThrow('repeat direction counts mismatch');
    expect(unresolvedFindingCount([
      { severity: 'P1', status: 'resolved' },
      { severity: 'P1', status: 'unresolved' },
      { severity: 'P2', status: 'unresolved' },
    ], 'P1')).toBe(1);
  });
});

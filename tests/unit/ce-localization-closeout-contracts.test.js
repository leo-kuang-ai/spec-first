'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const producer = require('../../scripts/check-ce-localization-review.cjs');

const repoRoot = require('node:path').resolve(__dirname, '../..');
const closeoutWriter = require('../../scripts/generate-ce-localization-closeout.cjs');

function semanticLensVerdicts() {
  return [
    {
      review_lens: 'openai-skill-engineering',
      review_status: 'complete',
      verdict: 'no-new-actionable-finding',
      notes: ['Current source was read and checked against the owning workflow contract.'],
      limitations: ['Inline fixture verdict is not independent provider evidence.'],
    },
    {
      review_lens: 'anthropic-skill-craft-safety',
      review_status: 'complete',
      verdict: 'no-new-actionable-finding',
      notes: ['Current source was read for safety, progressive disclosure, and failure-boundary regressions.'],
      limitations: ['Inline fixture verdict is not independent provider evidence.'],
    },
  ];
}

function currentFact(deterministic, skillId, sourcePath) {
  return [
    ...deterministic.coverage.package_files,
    ...deterministic.coverage.direct_support,
  ].find((entry) => entry.skill_id === skillId && entry.path === sourcePath);
}

function reviewDelta(deterministic, relationGaps) {
  const byPath = new Map();
  const retired = [];
  for (const gap of relationGaps) {
    if (gap.issue === 'retired') {
      retired.push({
        skill_id: gap.skill_id,
        path: gap.path,
        prior_sha256: gap.receipt.sha256,
        lens_verdicts: semanticLensVerdicts(),
      });
      continue;
    }
    const fact = gap.fact || currentFact(deterministic, gap.skill_id, gap.path);
    if (!byPath.has(gap.path)) byPath.set(gap.path, { fact, skillIds: new Set() });
    byPath.get(gap.path).skillIds.add(gap.skill_id);
  }
  return {
    schema_version: 'ce-localization-review-delta/v1',
    artifact_kind: 'source-bound-semantic-review-delta',
    review_run_id: 'ce-localization-review-delta-test',
    producer: 'unit-test role-simulated inline review',
    reviewed_at: '2026-08-20T00:00:00.000Z',
    source_binding: producer.reviewDeltaSourceBinding(deterministic),
    execution_context: {
      review_method: 'inline-same-context',
      independent: false,
      provider_identity: 'not-used',
      worker_context_isolation: 'degraded_inherited',
    },
    reviewed_paths: [...byPath.entries()].map(([sourcePath, entry]) => ({
      path: sourcePath,
      skill_ids: [...entry.skillIds].sort(),
      sha256: entry.fact.sha256,
      bytes: entry.fact.bytes,
      line_count: entry.fact.line_count,
      covered_line_ranges: [[1, entry.fact.line_count]],
      lens_verdicts: semanticLensVerdicts(),
    })),
    retired_relations: retired,
    findings: [],
    limitations: ['Unit fixture proves deterministic merge guards, not semantic review quality.'],
    claim_ceiling: 'Fixture-only source receipt merge validation.',
  };
}

describe('CE localization closeout artifacts', () => {
  test('refreshes a stale snapshot warning that follows the report heading', () => {
    const staleReport = '# CE localization review\n\n> **当前快照失效**: old snapshot\n\nBody';
    const currentNote = `> current binding\n\n`;
    const refreshed = closeoutWriter.replaceStaleSnapshotWarning(staleReport, currentNote);

    expect(refreshed).toContain(currentNote);
    expect(refreshed).not.toContain('当前快照失效');
  });

  test('validates review-delta source binding and forbids inline independence claims', () => {
    const deterministic = producer.buildArtifacts();
    const fact = deterministic.coverage.package_files.find(
      (entry) => entry.path === 'skills/spec-compound/SKILL.md',
    );
    const delta = reviewDelta(deterministic, [{
      issue: 'stale',
      skill_id: 'spec-compound',
      path: fact.path,
      fact,
    }]);

    expect(producer.validateReviewDeltaArtifact(delta, deterministic))
      .toEqual({ valid: true, errors: [] });

    delta.source_binding.source_tree_hash = '0'.repeat(64);
    expect(producer.validateReviewDeltaArtifact(delta, deterministic)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([expect.stringContaining('source_binding does not match')]),
    });

    delta.source_binding = producer.reviewDeltaSourceBinding(deterministic);
    delta.execution_context = {
      review_method: 'independent-provider',
      independent: true,
      provider_identity: 'verified',
      worker_context_isolation: 'isolated',
    };
    expect(producer.validateReviewDeltaArtifact(delta, deterministic)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.stringContaining('/execution_context/independent'),
      ]),
    });
  });

  test('rejects a reviewed Skill/path relation that is not in current coverage', () => {
    const deterministic = producer.buildArtifacts();
    const fact = currentFact(deterministic, 'spec-compound', 'skills/spec-compound/SKILL.md');
    const delta = reviewDelta(deterministic, [{
      issue: 'stale',
      skill_id: 'spec-compound',
      path: fact.path,
      fact,
    }]);
    delta.reviewed_paths[0].skill_ids = ['spec-compound-refresh'];

    expect(producer.validateReviewDeltaArtifact(delta, deterministic)).toMatchObject({
      valid: false,
      errors: expect.arrayContaining([
        expect.stringContaining(`spec-compound-refresh:${fact.path}`),
      ]),
    });
  });

  test('allows one Skill/path relation to stay current while another is explicitly retired', () => {
    const deterministic = producer.buildArtifacts();
    const fact = currentFact(deterministic, 'spec-compound', 'skills/spec-compound/SKILL.md');
    const delta = reviewDelta(deterministic, [{
      issue: 'stale',
      skill_id: 'spec-compound',
      path: fact.path,
      fact,
    }]);
    delta.retired_relations.push({
      skill_id: 'spec-compound-refresh',
      path: fact.path,
      prior_sha256: '1'.repeat(64),
      lens_verdicts: semanticLensVerdicts(),
    });

    expect(producer.validateReviewDeltaArtifact(delta, deterministic))
      .toEqual({ valid: true, errors: [] });
  });

  test('refuses to rebind stale upstream adjudication without an LLM-owned artifact update', () => {
    const deterministic = producer.buildArtifacts();
    const target = deterministic.inventory.source_snapshot;
    const input = { target_source_snapshot: target };
    const adjudication = {
      target_source_snapshot: target,
      input_artifact_sha256: producer.artifactSha256(input),
    };

    expect(closeoutWriter.assertCurrentUpstreamBinding(input, adjudication, deterministic))
      .toBe(adjudication);

    expect(() => closeoutWriter.assertCurrentUpstreamBinding(input, {
      ...adjudication,
      target_source_snapshot: { ...target, source_tree_hash: '0'.repeat(64) },
    }, deterministic)).toThrow('scripts cannot rebind an LLM adjudication');
  });
});

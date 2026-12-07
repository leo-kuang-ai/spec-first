'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { resolveWorkflowArtifactDir, slugifyArtifactPathSegment } = require('../../verification/artifact-paths');
const { validateAgainstSchema } = require('../../contracts/schema-validator');

const VERIFICATION_EVIDENCE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const VERIFICATION_EVIDENCE_SCHEMA_PATH = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'contracts',
  'verifiers',
  'verification-evidence.schema.json'
);

let verificationEvidenceSchemaCache = null;

function unique(values) {
  return [...new Set((values || []).filter(Boolean))];
}

function loadVerificationEvidenceSchema() {
  if (!verificationEvidenceSchemaCache) {
    verificationEvidenceSchemaCache = JSON.parse(fs.readFileSync(VERIFICATION_EVIDENCE_SCHEMA_PATH, 'utf8'));
  }
  return verificationEvidenceSchemaCache;
}

function readJsonDocument(filePath) {
  if (!fs.existsSync(filePath)) {
    return {
      exists: false,
      parsed: null,
    };
  }

  try {
    return {
      exists: true,
      parsed: JSON.parse(fs.readFileSync(filePath, 'utf8')),
    };
  } catch (_error) {
    return {
      exists: true,
      parsed: null,
    };
  }
}

function determineEvidenceFreshness(evidenceItems = []) {
  if (!Array.isArray(evidenceItems) || evidenceItems.length === 0) {
    return 'missing';
  }

  const now = Date.now();
  for (const item of evidenceItems) {
    const capturedAt = item && item.captured_at;
    const capturedMs = Date.parse(capturedAt);
    if (!capturedAt || !Number.isFinite(capturedMs)) {
      return 'unknown';
    }
    if ((now - capturedMs) > VERIFICATION_EVIDENCE_MAX_AGE_MS) {
      return 'stale';
    }
  }

  return 'fresh';
}

function buildEvidenceAgeSummary(evidenceItems = []) {
  const parsedEvidence = Array.isArray(evidenceItems)
    ? evidenceItems
      .map((item) => {
        const capturedAt = item && typeof item.captured_at === 'string' ? item.captured_at : null;
        const capturedMs = capturedAt ? Date.parse(capturedAt) : Number.NaN;
        if (!capturedAt || !Number.isFinite(capturedMs)) {
          return null;
        }

        return { capturedAt, capturedMs };
      })
      .filter(Boolean)
    : [];

  if (parsedEvidence.length === 0) {
    return {
      oldest_captured_at: null,
      oldest_age_ms: null,
      newest_captured_at: null,
      newest_age_ms: null,
      max_age_ms: VERIFICATION_EVIDENCE_MAX_AGE_MS,
    };
  }

  const now = Date.now();
  let oldest = parsedEvidence[0];
  let newest = parsedEvidence[0];

  for (const evidence of parsedEvidence.slice(1)) {
    if (evidence.capturedMs < oldest.capturedMs) {
      oldest = evidence;
    }
    if (evidence.capturedMs > newest.capturedMs) {
      newest = evidence;
    }
  }

  return {
    oldest_captured_at: oldest.capturedAt,
    oldest_age_ms: now - oldest.capturedMs,
    newest_captured_at: newest.capturedAt,
    newest_age_ms: now - newest.capturedMs,
    max_age_ms: VERIFICATION_EVIDENCE_MAX_AGE_MS,
  };
}

function determineEvidenceFallbackReason({
  rawDocument,
  schemaValid,
  effectiveGateIds,
  present,
  freshness,
}) {
  if (!rawDocument.exists) return 'verification_evidence_missing';
  if (!schemaValid) return 'verification_evidence_schema_invalid';
  if (!Array.isArray(effectiveGateIds) || effectiveGateIds.length === 0) return 'verification_gates_unresolved';
  if (!present) return 'verification_evidence_not_relevant';
  if (freshness === 'stale') return 'verification_evidence_stale';
  if (freshness === 'unknown') return 'verification_evidence_freshness_unknown';
  return null;
}

function describeEvidenceFallback(fallbackReason) {
  if (fallbackReason === 'verification_evidence_missing') return 'no workflow verification evidence recorded';
  if (fallbackReason === 'verification_evidence_schema_invalid') return 'workflow verification evidence is schema-invalid';
  if (fallbackReason === 'verification_gates_unresolved') return 'effective verification gates are unresolved';
  if (fallbackReason === 'verification_evidence_not_relevant') return 'workflow verification evidence does not satisfy current effective gates';
  if (fallbackReason === 'verification_evidence_stale') return 'workflow verification evidence is stale';
  if (fallbackReason === 'verification_evidence_freshness_unknown') return 'workflow verification evidence freshness is unknown';
  return 'workflow verification evidence is incomplete';
}

function readWorkflowVerificationEvidence(projectRoot) {
  const slug = slugifyArtifactPathSegment(path.basename(path.resolve(projectRoot)), 'workspace');
  const artifactDir = resolveWorkflowArtifactDir(projectRoot, 'verification', slug);
  const evidenceFilePath = path.join(artifactDir, 'verification-evidence.json');
  const relativePath = path.relative(projectRoot, evidenceFilePath).replace(/\\/g, '/');
  const rawDocument = readJsonDocument(evidenceFilePath);
  const rawSchemaValidation = rawDocument.parsed
    ? validateAgainstSchema(loadVerificationEvidenceSchema(), rawDocument.parsed)
    : { valid: false, errors: rawDocument.exists ? ['verification evidence parse failure'] : ['verification evidence missing'] };

  const evidenceItems = rawSchemaValidation.valid && rawDocument.parsed && Array.isArray(rawDocument.parsed.evidence_items)
    ? rawDocument.parsed.evidence_items
    : [];
  const effectiveGateIds = unique(evidenceItems.flatMap((item) => Array.isArray(item.gate_ids) ? item.gate_ids : []));
  const present = rawSchemaValidation.valid && evidenceItems.length > 0;
  const freshness = determineEvidenceFreshness(evidenceItems);

  return {
    present,
    path: relativePath,
    source: rawDocument.parsed && typeof rawDocument.parsed.evidence_source === 'string'
      ? rawDocument.parsed.evidence_source
      : null,
    schemaValid: rawSchemaValidation.valid,
    freshness,
    ageSummary: buildEvidenceAgeSummary(evidenceItems),
    fallbackReason: determineEvidenceFallbackReason({
      rawDocument,
      schemaValid: rawSchemaValidation.valid,
      effectiveGateIds,
      present,
      freshness,
    }),
  };
}

module.exports = {
  VERIFICATION_EVIDENCE_MAX_AGE_MS,
  readJsonDocument,
  readWorkflowVerificationEvidence,
  determineEvidenceFreshness,
  buildEvidenceAgeSummary,
  determineEvidenceFallbackReason,
  describeEvidenceFallback,
};

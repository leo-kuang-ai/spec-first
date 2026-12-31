'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const CursorAdapter = require('../../src/cli/adapters/cursor');

const repoRoot = process.env.HARDEN_WORKSPACE || path.resolve(__dirname, '../..');
const skillRoot = path.join(repoRoot, 'skills/spec-doc-review');
const entry = fs.readFileSync(path.join(skillRoot, 'SKILL.md'), 'utf8');
const template = fs.readFileSync(path.join(skillRoot, 'references/subagent-template.md'), 'utf8');

function frontmatterField(markdown, field) {
  const match = markdown.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) return '';
  const line = match[1].split('\n').find((candidate) => candidate.startsWith(`${field}:`));
  return line ? line.slice(field.length + 1).trim().replace(/^['"]|['"]$/g, '') : '';
}

describe('spec-doc-review hardening defects', () => {
  test('Cursor projection mirrors output and roster arguments and real sibling discovery exclusions', () => {
    const projected = new CursorAdapter().transformSkillContent(entry, { skillName: 'spec-doc-review' });
    expect(projected).toContain('output:json');
    expect(projected).toContain('roster:lite|standard|full');

    const description = frontmatterField(entry, 'description');
    expect(description).toMatch(/do not use/i);
    expect(description).toContain('spec-code-review');
    expect(description).toMatch(/spec-brainstorm|spec-plan/);
    expect(description).toContain('spec-pov');
    expect(description).not.toMatch(/new[- ]skill authoring/i);
  });

  test('large template slots are single-pass insertion points', () => {
    for (const slot of [
      'persona_file', 'schema', 'document_type', 'document_path',
      'origin_path', 'settled_ktds', 'decision_primer', 'document_content',
    ]) {
      const occurrences = template.match(new RegExp(`\\{${slot}\\}`, 'g')) || [];
      expect(occurrences).toHaveLength(1);
    }
    expect(template).toMatch(/single[- ]pass/i);
    expect(template).toMatch(/never run a global replacement/i);
  });
});

describe('findings schema runtime contract', () => {
  test('the normalization validator enforces schema constraints across valid and boundary-malformed findings', () => {
    const validator = path.join(skillRoot, 'scripts/validate-findings.cjs');
    const schema = path.join(skillRoot, 'references/findings-schema.json');
    const adapter = fs.readFileSync(path.join(skillRoot, 'scripts/cross-model-doc-review.sh'), 'utf8');
    expect(adapter).toContain('scripts/validate-findings.cjs');

    // Missing CLI arguments exit 2
    const usage = spawnSync(process.execPath, [validator], { encoding: 'utf8' });
    expect(usage.status).toBe(2);

    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-review-schema-'));
    const artifact = path.join(root, 'result.json');
    const validFinding = {
      title: 'Missing rollback step',
      severity: 'P1',
      section: 'Unit 2',
      why_it_matters: 'Operators cannot safely recover after a failed migration.',
      finding_type: 'omission',
      autofix_class: 'gated_auto',
      suggested_fix: null,
      confidence: 75,
      evidence: ['Unit 2 omits rollback steps.'],
    };
    const base = { reviewer: 'coherence', findings: [validFinding], residual_risks: [], deferred_questions: [] };
    const run = (value) => {
      fs.writeFileSync(artifact, typeof value === 'string' ? value : JSON.stringify(value));
      return spawnSync(process.execPath, [validator, schema, artifact], { encoding: 'utf8' });
    };
    try {
      expect(run(base).status).toBe(0);
      expect(run({ ...base, findings: [] }).status).toBe(0);
      // Malformed JSON
      expect(run('{not-json').status).toBe(1);
      // Invalid severity enum
      expect(run({ ...base, findings: [{ ...validFinding, severity: 'high' }] }).status).toBe(1);
      // Non-array deferred_questions
      expect(run({ ...base, deferred_questions: 'not-an-array' }).status).toBe(1);
      // Empty why_it_matters violates minLength: 1
      expect(run({ ...base, findings: [{ ...validFinding, why_it_matters: '' }] }).status).toBe(1);
      // Title exceeding 100 Unicode code points violates maxLength: 100
      expect(run({ ...base, findings: [{ ...validFinding, title: '测'.repeat(101) }] }).status).toBe(1);
      // Empty evidence array violates minItems: 1
      expect(run({ ...base, findings: [{ ...validFinding, evidence: [] }] }).status).toBe(1);
      // Empty evidence string violates items.minLength: 1
      expect(run({ ...base, findings: [{ ...validFinding, evidence: [''] }] }).status).toBe(1);
      // Missing required finding field
      const { section: _omitted, ...missingSection } = validFinding;
      expect(run({ ...base, findings: [missingSection] }).status).toBe(1);
      // Non-integer / unsupported confidence
      expect(run({ ...base, findings: [{ ...validFinding, confidence: 72.5 }] }).status).toBe(1);
      // Wrong type for suggested_fix (expects string | null)
      expect(run({ ...base, findings: [{ ...validFinding, suggested_fix: 42 }] }).status).toBe(1);

      // Validator supports minimum / maximum / additionalProperties: false and fails closed (exit 2) on unsupported schema keywords
      const strictSchema = path.join(root, 'strict-schema.json');
      fs.writeFileSync(strictSchema, JSON.stringify({
        type: 'object',
        required: ['score'],
        additionalProperties: false,
        properties: { score: { type: 'integer', minimum: 0, maximum: 100 } },
      }));
      fs.writeFileSync(artifact, JSON.stringify({ score: 50 }));
      expect(spawnSync(process.execPath, [validator, strictSchema, artifact], { encoding: 'utf8' }).status).toBe(0);
      fs.writeFileSync(artifact, JSON.stringify({ score: -1 }));
      expect(spawnSync(process.execPath, [validator, strictSchema, artifact], { encoding: 'utf8' }).status).toBe(1);
      fs.writeFileSync(artifact, JSON.stringify({ score: 101 }));
      expect(spawnSync(process.execPath, [validator, strictSchema, artifact], { encoding: 'utf8' }).status).toBe(1);
      fs.writeFileSync(artifact, JSON.stringify({ score: 50, extra: true }));
      expect(spawnSync(process.execPath, [validator, strictSchema, artifact], { encoding: 'utf8' }).status).toBe(1);

      const unsupportedSchema = path.join(root, 'unsupported-schema.json');
      fs.writeFileSync(unsupportedSchema, JSON.stringify({
        type: 'object',
        properties: { code: { type: 'string', pattern: '^[A-Z]+$' } },
      }));
      fs.writeFileSync(artifact, JSON.stringify({ code: 'ABC' }));
      const unsupportedRes = spawnSync(process.execPath, [validator, unsupportedSchema, artifact], { encoding: 'utf8' });
      expect(unsupportedRes.status).toBe(2);
      expect(unsupportedRes.stderr).toMatch(/unsupported schema keyword/i);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('spec-doc-review preserved execution invariants', () => {
  test('R30 post-Apply readback lives inside Enforce Mutation Policy covering round 1 and headless runs (red-to-green)', () => {
    const synthesis = fs.readFileSync(path.join(skillRoot, 'references/synthesis-and-presentation.md'), 'utf8');
    const startIdx = synthesis.indexOf('### Enforce Mutation Policy');
    const endIdx = synthesis.indexOf('### Route Remaining Findings');
    expect(startIdx).toBeGreaterThan(-1);
    expect(endIdx).toBeGreaterThan(startIdx);
    const enforceSection = synthesis.slice(startIdx, endIdx);
    expect(enforceSection).toMatch(/After (?:any|every) Apply[^\n]*re-read[^\n]*R30[^\n]*round 1[^\n]*headless/i);
  });

  test('cross-model-doc-review.sh preserves executable bit and initializes/checks node & validator before worker entrypoint', () => {
    const adapterPath = path.join(skillRoot, 'scripts/cross-model-doc-review.sh');
    const validatorPath = path.join(skillRoot, 'scripts/validate-findings.cjs');
    if (process.platform !== 'win32') {
      expect(fs.statSync(adapterPath).mode & 0o111).toBeTruthy();
      expect(fs.statSync(validatorPath).mode & 0o111).toBeTruthy();
    }
    const adapter = fs.readFileSync(adapterPath, 'utf8');
    const workerBranch = adapter.indexOf('if [ "${1:-}" = "__worker" ]');
    expect(workerBranch).toBeGreaterThan(0);
    expect(adapter.indexOf('SKILL_ROOT=')).toBeLessThan(workerBranch);
    expect(adapter.indexOf('SCHEMA=')).toBeLessThan(workerBranch);
    expect(adapter.indexOf('VALIDATOR=')).toBeLessThan(workerBranch);
    expect(adapter).toContain('command -v node');
  });

  test('review-output-template.md retains canonical table headers for FYI, Residual, Deferred, and Coverage', () => {
    const outTpl = fs.readFileSync(path.join(skillRoot, 'references/review-output-template.md'), 'utf8');
    expect(outTpl).toContain('| # | Section | Observation | Reviewer | Confidence |');
    expect(outTpl).toContain('| # | Concern | Source |');
    expect(outTpl).toContain('| # | Question | Source |');
    expect(outTpl).toContain('not activated | --');
  });

  test('generational slimming fixes stay locked (desc <= 280c, zero Chinese punctuation, host-agnostic edit tool, valid walkthrough claim, provisional withdrawal invariant)', () => {
    const description = frontmatterField(entry, 'description');
    expect(description.length).toBeLessThanOrEqual(280);
    expect(Buffer.byteLength(entry, 'utf8')).toBeLessThanOrEqual(5000);
    for (const rel of ['references/subagent-template.md', 'references/document-classification-signals.md']) {
      expect(fs.readFileSync(path.join(skillRoot, rel), 'utf8')).not.toMatch(/[\u3002\uff08\uff09]/);
    }
    expect(fs.readFileSync(path.join(skillRoot, 'references/open-questions-defer.md'), 'utf8'))
      .not.toContain('Edit in Claude Code');
    expect(fs.readFileSync(path.join(skillRoot, 'references/walkthrough.md'), 'utf8'))
      .not.toMatch(/Mirrors .*spec-code-review.*walk-through/);
    const dispatchDoc = fs.readFileSync(path.join(skillRoot, 'references/dispatch.md'), 'utf8');
    expect(dispatchDoc).toMatch(/provisional Apply-triggered withdrawals NEVER enter rejected-class \(only verified successful Apply/i);
  });
});

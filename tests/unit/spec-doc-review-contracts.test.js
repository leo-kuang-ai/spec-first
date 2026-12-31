'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = process.env.HARDEN_WORKSPACE || path.resolve(__dirname, '../..');
const skillEntrypoint = fs.readFileSync(path.join(repoRoot, 'skills/spec-doc-review/SKILL.md'), 'utf8');
const modes = fs.readFileSync(path.join(repoRoot, 'skills/spec-doc-review/references/modes.md'), 'utf8');
const documentIntake = fs.readFileSync(path.join(repoRoot, 'skills/spec-doc-review/references/document-intake.md'), 'utf8');
const personaSelection = fs.readFileSync(path.join(repoRoot, 'skills/spec-doc-review/references/persona-selection.md'), 'utf8');
const dispatch = fs.readFileSync(path.join(repoRoot, 'skills/spec-doc-review/references/dispatch.md'), 'utf8');
const skill = [skillEntrypoint, modes, documentIntake, personaSelection, dispatch].join('\n');
const subagentTemplate = fs.readFileSync(path.join(repoRoot, 'skills/spec-doc-review/references/subagent-template.md'), 'utf8');
const synthesis = fs.readFileSync(path.join(repoRoot, 'skills/spec-doc-review/references/synthesis-and-presentation.md'), 'utf8');

// Lazy references — must exist on disk
const lazyRefs = [
  'subagent-confidence-rubric-detail.md',
  'subagent-why-it-matters-guide.md',
  'subagent-suggested-fix-advanced.md',
  'synthesis-premise-collapse.md',
  'synthesis-contradictions.md',
  'synthesis-chain-linking.md',
  'synthesis-restatement-suppression.md',
  'synthesis-multi-round.md',
  'document-classification-signals.md',
  'persona-activation-matrix.md',
  'task-pack-review-lens.md',
];

const refsDir = path.join(repoRoot, 'skills/spec-doc-review/references');
const executionSpines = `${skill}\n${subagentTemplate}\n${synthesis}`;

describe('dormant document peer output contract', () => {
  test('normalization preserves deferred questions in schema-valid document output', () => {
    const adapter = fs.readFileSync(path.join(repoRoot,
      'skills/spec-doc-review/scripts/cross-model-doc-review.sh'), 'utf8');
    // Exercise the dormant jq transform without bypassing provider admission.
    const transform = adapter.match(/jq --arg reviewer "whole-doc-\$peer" '([\s\S]*?)' "\$raw_file"/);
    expect(transform).not.toBeNull();
    const input = { findings: [], residual_risks: ['Rollback evidence is missing.'],
      deferred_questions: ['Who owns the migration compatibility window?'] };
    const result = spawnSync('jq', ['--arg', 'reviewer', 'whole-doc-fixture', transform[1]], {
      input: JSON.stringify(input), encoding: 'utf8',
    });
    expect(result.status).toBe(0);
    const output = JSON.parse(result.stdout);
    expect(output).toEqual({ reviewer: 'whole-doc-fixture', ...input });
    const Ajv = require('ajv');
    const validate = new Ajv().compile(JSON.parse(fs.readFileSync(
      path.join(refsDir, 'findings-schema.json'), 'utf8')));
    expect(validate(output)).toBe(true);
  });
});

describe('spec-doc-review current contracts', () => {
  // --- Existing assertions (preserved) ---

  // --- U1: Subagent template spine structure ---

  // --- U2: Synthesis hot path structure ---

  // --- U3: SKILL.md STOP anchors and lazy references ---

  // --- Lazy reference existence ---

  test('all lazy reference files exist on disk', () => {
    for (const ref of lazyRefs) {
      const refPath = path.join(refsDir, ref);
      expect(fs.existsSync(refPath)).toBe(true);
    }
  });

  // --- Lazy reference content markers ---

  // --- Roster budget + cost-shape (002) ---

  test('all lazy references are reachable from an execution spine', () => {
    for (const ref of lazyRefs) {
      expect(executionSpines).toContain(ref);
    }
  });
});

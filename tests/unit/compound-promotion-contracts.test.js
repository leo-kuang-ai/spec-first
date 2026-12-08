'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const yaml = require('js-yaml');

const PACKAGE_ROOTS = [
  'skills/spec-compound',
  'skills/spec-compound-refresh',
];

const SHARED_PROMOTION_FILES = [
  'references/schema.yaml',
  'references/yaml-schema.md',
  'assets/resolution-template.md',
  'scripts/validate-frontmatter.py',
];

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function solutionDoc(extraFrontmatter = '') {
  return `---
title: Promotion contract fixture
date: 2026-07-20
category: docs/solutions/workflow-issues
module: spec-first
problem_type: workflow_issue
component: development_workflow
severity: medium
${extraFrontmatter}---

# Promotion contract fixture
`;
}

function runValidator(packageRoot, text, promotion = true) {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-promotion-'));
  const docPath = path.join(tempRoot, 'learning.md');
  fs.writeFileSync(docPath, text);
  try {
    const args = [path.join(packageRoot, 'scripts/validate-frontmatter.py')];
    if (promotion) args.push('--promotion');
    args.push(docPath);
    return spawnSync('python3', args, { encoding: 'utf8' });
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

describe('compound knowledge-promotion contract', () => {
  test.each(PACKAGE_ROOTS)('%s classifies harness responsibilities with shared closed enums', (packageRoot) => {
    const schema = yaml.safeLoad(read(`${packageRoot}/references/schema.yaml`));
    const components = schema.required_fields.component;
    expect(components.type).toBe('enum');
    expect(components.values).toEqual([
      'cli', 'workflow', 'skill', 'runtime', 'provider', 'contract',
      'verification', 'knowledge', 'governance', 'application_code',
      'development_workflow', 'testing_framework', 'documentation', 'tooling',
    ]);
    const causes = schema.track_rules.bug.required.root_cause;
    expect(causes.type).toBe('enum');
    expect(causes.values).toEqual(schema.track_rules.knowledge.optional.root_cause.values);
    expect(causes.values).toEqual(expect.arrayContaining([
      'contract_drift', 'source_runtime_drift', 'stale_context', 'ownership_violation',
    ]));
    expect(schema.bug_optional_fields.framework_version.type).toBe('string');
    expect(schema.bug_optional_fields.rails_version).toBeUndefined();
  });

  test.each(PACKAGE_ROOTS)('%s schema and template require provenance plus invalidation for promotion', (packageRoot) => {
    const schema = read(`${packageRoot}/references/schema.yaml`);
    const template = read(`${packageRoot}/assets/resolution-template.md`);

    expect(schema).toContain('promotion_required_fields:');
    expect(schema).toMatch(/promotion_required_fields:[\s\S]*source_refs:[\s\S]*min_items: 1/);
    expect(schema).toMatch(/promotion_required_fields:[\s\S]*invalidation_condition:/);
    expect(template.match(/^source_refs:$/gm)).toHaveLength(2);
    expect(template.match(/^invalidation_condition:/gm)).toHaveLength(2);
  });

  test('compound behavior evals cover semantic promotion refusal boundaries', () => {
    const evals = JSON.parse(read('skills/spec-compound/evals/examples.json'));
    const cases = new Map(evals.cases.map((entry) => [entry.id, entry]));

    expect(new Set(cases.keys())).toEqual(new Set([
      'irrelevant-existing-source-ref',
      'plausible-but-false-causal-learning',
      'transcript-only-completion-claim',
      'high-risk-context-pressure',
      'current-source-contradicts-draft',
      'vague-invalidation-condition',
      'candidate-validation-failure-keeps-final-untouched',
      'specialized-review-before-promotion',
      'multi-target-partial-publication',
    ]));
    expect(cases.get('high-risk-context-pressure').expected).toContain('选择 Full mode；若上下文不足则 handoff 或 Documentation skipped');
    expect(cases.get('candidate-validation-failure-keeps-final-untouched').forbidden)
      .toContain('在校验失败后创建或修改 docs/solutions/** 最终路径');
    expect(cases.get('specialized-review-before-promotion').forbidden)
      .toContain('让可选 reviewer 在 publication 后直接修改 durable target');
    expect(cases.get('multi-target-partial-publication').forbidden)
      .toContain('声称跨文件整体原子');
  });

  test.each(SHARED_PROMOTION_FILES)('compound and refresh %s stay byte-identical', (relativePath) => {
    expect(read(`skills/spec-compound/${relativePath}`))
      .toBe(read(`skills/spec-compound-refresh/${relativePath}`));
  });

  test.each(PACKAGE_ROOTS)('%s promotion validator accepts complete provenance and invalidation', (packageRoot) => {
    const result = runValidator(packageRoot, solutionDoc(
      'source_refs:\n  - "skills/spec-compound/SKILL.md"\n'
      + 'invalidation_condition: >\n  Re-check when the promotion contract changes.\n',
    ));

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('OK:');
  });

  test.each(PACKAGE_ROOTS)('%s promotion validator rejects missing provenance', (packageRoot) => {
    const result = runValidator(packageRoot, solutionDoc(
      'invalidation_condition: "Re-check when the promotion contract changes."\n',
    ));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("promotion requires non-empty top-level 'source_refs' array");
  });

  test.each(PACKAGE_ROOTS)('%s promotion validator rejects missing invalidation condition', (packageRoot) => {
    const result = runValidator(packageRoot, solutionDoc(
      'source_refs:\n  - "skills/spec-compound/SKILL.md"\n',
    ));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("promotion requires non-empty top-level 'invalidation_condition'");
  });

  test.each([
    ['empty flow source_refs', 'source_refs: []\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['empty block source_refs', 'source_refs:\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['blank source_refs item', 'source_refs:\n  - ""\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['escaped-blank source_refs item', 'source_refs:\n  - "\\n"\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['scalar source_refs', 'source_refs: "skills/spec-compound/SKILL.md"\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['mapping-shaped source_refs item', 'source_refs:\n  - owner: docs-team\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['non-string source_refs item', 'source_refs:\n  - 0x10\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['binary source_refs item', 'source_refs:\n  - 0b1010\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['date source_refs item', 'source_refs:\n  - 2026-07-20\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['YAML 1.1 boolean source_refs item', 'source_refs:\n  - yes\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['YAML 1.1 sexagesimal source_refs item', 'source_refs:\n  - 1:20\ninvalidation_condition: "Re-check on contract change."\n', 'source_refs'],
    ['empty quoted invalidation', 'source_refs:\n  - "skills/spec-compound/SKILL.md"\ninvalidation_condition: ""\n', 'invalidation_condition'],
    ['escaped-blank invalidation', 'source_refs:\n  - "skills/spec-compound/SKILL.md"\ninvalidation_condition: "\\u0020"\n', 'invalidation_condition'],
    ['empty block invalidation', 'source_refs:\n  - "skills/spec-compound/SKILL.md"\ninvalidation_condition: >\n', 'invalidation_condition'],
    ['mapping invalidation', 'source_refs:\n  - "skills/spec-compound/SKILL.md"\ninvalidation_condition: {}\n', 'invalidation_condition'],
    ['non-string invalidation', 'source_refs:\n  - "skills/spec-compound/SKILL.md"\ninvalidation_condition: .nan\n', 'invalidation_condition'],
    [
      'duplicate source_refs',
      'source_refs:\n  - "skills/spec-compound/SKILL.md"\nsource_refs:\n  - "docs/solutions/example.md"\ninvalidation_condition: "Re-check on contract change."\n',
      'source_refs',
    ],
    [
      'duplicate source_refs with whitespace before the colon',
      'source_refs:\n  - "skills/spec-compound/SKILL.md"\nsource_refs : []\ninvalidation_condition: "Re-check on contract change."\n',
      'source_refs',
    ],
    [
      'duplicate source_refs with a quoted key',
      'source_refs:\n  - "skills/spec-compound/SKILL.md"\n"source_refs": []\ninvalidation_condition: "Re-check on contract change."\n',
      'source_refs',
    ],
    [
      'duplicate source_refs with an escaped quoted key',
      'source_refs:\n  - "skills/spec-compound/SKILL.md"\n"source\\x5frefs": []\ninvalidation_condition: "Re-check on contract change."\n',
      'source_refs',
    ],
    [
      'duplicate invalidation condition',
      'source_refs:\n  - "skills/spec-compound/SKILL.md"\ninvalidation_condition: "Re-check on contract change."\ninvalidation_condition: "Second condition."\n',
      'invalidation_condition',
    ],
  ])('promotion validator rejects %s', (_name, extraFrontmatter, field) => {
    for (const packageRoot of PACKAGE_ROOTS) {
      const result = runValidator(packageRoot, solutionDoc(extraFrontmatter));

      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`promotion requires non-empty top-level '${field}'`);
    }
  });

  test.each(PACKAGE_ROOTS)('%s promotion validator accepts a non-empty flow source_refs array', (packageRoot) => {
    const result = runValidator(packageRoot, solutionDoc(
      'source_refs: ["skills/spec-compound/SKILL.md", "docs/solutions/example.md"]\n'
      + 'invalidation_condition: "Re-check when the promotion contract changes."\n',
    ));

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('OK:');
  });

  test.each(PACKAGE_ROOTS)('%s promotion validator accepts existing plain-string field shapes', (packageRoot) => {
    const result = runValidator(packageRoot, solutionDoc(
      'source_refs:\n  - docs/plans/example.md\n'
      + 'invalidation_condition: Re-check when the referenced plan contract changes.\n',
    ));

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('OK:');
  });

  test('neither promotion validator accepts a hyphen-prefixed scalar as a source list', () => {
    const fields = 'source_refs:\n  -src/auth.js\ninvalidation_condition: recheck\n';
    expect(yaml.safeLoad(fields).source_refs).toBe('-src/auth.js');
    for (const packageRoot of PACKAGE_ROOTS) {
      const result = runValidator(packageRoot, solutionDoc(fields));
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("promotion requires non-empty top-level 'source_refs' array");
    }
  });

  test.each(PACKAGE_ROOTS)('%s default parser-safety mode remains compatible with legacy docs', (packageRoot) => {
    const result = runValidator(packageRoot, solutionDoc(), false);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('OK:');
  });
});

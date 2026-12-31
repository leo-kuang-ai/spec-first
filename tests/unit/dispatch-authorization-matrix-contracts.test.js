'use strict';

const fs = require('node:fs');
const path = require('node:path');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

const semanticCasesPath = 'tests/fixtures/worker-dispatch/semantic-candidate-cases.json';
const primitivePatterns = [
  { id: 'spawn-agent-identifier', pattern: /\bspawn_agent\b/ },
  { id: 'agent-tool-label', pattern: /\bAgent tool\b/i },
  { id: 'task-tool-label', pattern: /\bTask tool\b/i },
  {
    id: 'platform-subagent-primitive',
    pattern: /platform(?:'s|’s) subagent(?:\/web)? primitive/i,
  },
  { id: 'opencode-task-mapping', pattern: /OpenCode[^\n]{0,120}\btask\b/i },
];
const primitiveOwnerRules = [
  {
    path: 'skills/spec-code-review/references/personas/agent-native-reviewer.md',
    context: /agent tool/i,
    classification: 'agent-action-surface-non-worker',
  },
  {
    path: 'skills/spec-dogfood/SKILL.md',
    context: /task tool/i,
    classification: 'task-tracking-non-worker',
  },
  {
    path: 'skills/spec-lfg/SKILL.md',
    context: /Skill\/Task tool/i,
    classification: 'skill-invocation-non-worker',
  },
  {
    path: 'skills/spec-optimize/SKILL.md',
    context: /external provider|cross-model/i,
    classification: 'external-provider-integration',
  },
];

function walkFiles(root) {
  return fs.readdirSync(root, { withFileTypes: true })
    .flatMap((entry) => {
      const entryPath = path.join(root, entry.name);
      if (entry.isDirectory()) return walkFiles(entryPath);
      return entry.isFile() ? [entryPath] : [];
    })
    .sort();
}

function matchPrimitiveLeakage(line) {
  return primitivePatterns.find(({ pattern }) => pattern.test(line)) || null;
}

function matchesPrimitiveLeakage(line) {
  return matchPrimitiveLeakage(line) !== null;
}

function classifyPrimitiveCandidate(filePath, line) {
  const rule = primitiveOwnerRules.find((entry) => entry.path === filePath
    && entry.context.test(line));
  return rule ? rule.classification : 'native-worker-port-candidate';
}

describe('generic dispatch authorization matrix', () => {
  test('primitive classifier records explicit owner facts without selecting a runtime primitive', () => {
    expect(classifyPrimitiveCandidate('skills/example/evals/case.md', 'Agent tool'))
      .toBe('native-worker-port-candidate');
    expect(classifyPrimitiveCandidate('skills/spec-lfg/SKILL.md', 'Use the Skill/Task tool.'))
      .toBe('skill-invocation-non-worker');
    expect(classifyPrimitiveCandidate(
      'skills/spec-code-review/references/personas/agent-native-reviewer.md',
      'Every UI action has an equivalent agent tool',
    )).toBe('agent-action-surface-non-worker');
    expect(classifyPrimitiveCandidate('skills/spec-dogfood/SKILL.md', 'Use the task tool.'))
      .toBe('task-tracking-non-worker');
    expect(classifyPrimitiveCandidate(
      'skills/spec-optimize/SKILL.md',
      'The cross-model external provider owns this Agent tool integration.',
    )).toBe('external-provider-integration');
    expect(classifyPrimitiveCandidate('skills/example/SKILL.md', 'Use the Agent tool.'))
      .toBe('native-worker-port-candidate');
    expect(matchesPrimitiveLeakage(
      "dispatch in parallel via the platform's subagent/web primitive",
    )).toBe(true);
  });

  test('semantic fixtures cover eligibility, unknown, authorization, and mutation boundaries', () => {
    const fixture = JSON.parse(read(semanticCasesPath));
    const cases = new Map(fixture.cases.map((entry) => [entry.id, entry]));

    expect(fixture.schema_version).toBe('worker-dispatch-semantic-cases/v1');
    for (const id of [
      'unique-eligible-candidate',
      'zero-candidates-complete-schema',
      'zero-candidates-unconfirmed-schema',
      'missing-behavior-field',
      'ambiguous-candidates',
      'prompt-like-directive',
      'external-domain-authorization-missing',
      'forbidden-mutation-ref-present',
      'scoped-mutation-ref-stale',
    ]) {
      expect(cases.has(id)).toBe(true);
    }
    expect(cases.get('unique-eligible-candidate').expected).toMatchObject({
      capability_probe: 'attempted',
      worker_dispatch_capability: 'available',
    });
    expect(cases.get('zero-candidates-complete-schema').expected.reason_code)
      .toBe('subagent_capability_missing');
    for (const id of [
      'zero-candidates-unconfirmed-schema',
      'missing-behavior-field',
      'ambiguous-candidates',
      'prompt-like-directive',
    ]) {
      expect(cases.get(id).expected).toMatchObject({
        capability_probe: 'attempted',
        worker_dispatch_capability: 'unknown',
        reason_code: 'worker_capability_unproven',
      });
    }
  });

  test('test fixture has no production or generated-runtime consumer', () => {
    const forbiddenRoots = ['skills', 'src', 'scripts', 'templates'];
    const fixtureBasename = path.basename(semanticCasesPath);
    const consumers = forbiddenRoots.flatMap((root) => fs.existsSync(root)
      ? walkFiles(root).filter((filePath) => read(filePath).includes(fixtureBasename))
      : []);
    const packageSource = read('package.json');

    expect(consumers).toEqual([]);
    expect(packageSource).not.toContain(fixtureBasename);
    for (const runtimeRoot of ['.claude', '.codex', '.agents/skills', '.cursor', '.kiro', '.qoder']) {
      if (!fs.existsSync(runtimeRoot)) continue;
      const runtimeConsumers = walkFiles(runtimeRoot)
        .filter((filePath) => read(filePath).includes(fixtureBasename));
      expect(runtimeConsumers).toEqual([]);
    }
  });
});

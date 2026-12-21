'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillRoot = path.join(repoRoot, 'skills/spec-code-review');

describe('spec-code-review full-package hardening defect checks (red-to-green)', () => {
  test('references/personas contains only Markdown files (no stray IDE workspace artifacts)', () => {
    const personasDir = path.join(skillRoot, 'references/personas');
    const nonMarkdown = fs.readdirSync(personasDir).filter((name) => !name.endsWith('.md'));
    expect(nonMarkdown).toEqual([]);
  });

  test('findings-schema.json enforces non-empty why_it_matters (minLength >= 1) matching findings-mechanics.py', () => {
    const schema = JSON.parse(
      fs.readFileSync(path.join(skillRoot, 'references/findings-schema.json'), 'utf8'),
    );
    const whyProp = schema.properties.findings.items.properties.why_it_matters;
    expect(whyProp.type).toBe('string');
    expect(whyProp.minLength).toBeGreaterThanOrEqual(1);
  });

  test('subagent-template.md embeds large substitution placeholders exactly once and avoids unconditional artifact path interpolation in read-only rule', () => {
    const raw = fs.readFileSync(path.join(skillRoot, 'references/subagent-template.md'), 'utf8');
    const body = raw.replace(/^\|\s*`\{[a-z_]+\}`\s*\|.*$/gm, '');
    for (const slot of ['{schema}', '{persona_file}', '{diff_scope_rules}', '{file_list}', '{diff}']) {
      expect({ slot, count: [...body.matchAll(new RegExp(slot.replace(/[{}]/g, '\\$&'), 'g'))].length }).toEqual({
        slot,
        count: 1,
      });
    }
    const readOnlyLine = body.split(/\r?\n/).find((l) => l.includes('Operationally read-only'));
    expect(readOnlyLine).toBeDefined();
    expect(readOnlyLine).not.toContain('{review_artifact_dir}');
  });
});

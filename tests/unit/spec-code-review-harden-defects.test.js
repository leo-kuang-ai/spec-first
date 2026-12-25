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

  test('SKILL.md mirrors depth and grouping tokens in both argument-hint and Invocation syntax', () => {
    const skillMd = fs.readFileSync(path.join(skillRoot, 'SKILL.md'), 'utf8');
    expect(skillMd).toMatch(/argument-hint:.*depth:auto\|full.*grouping:auto\|off\|always/);
    expect(skillMd).toMatch(/Invocation syntax:.*depth:auto\|full.*grouping:auto\|off\|always/);
  });

  test('data-migration-reviewer.md branches Step 0 schema-drift diff by remote and index scope', () => {
    const doc = fs.readFileSync(path.join(skillRoot, 'references/personas/data-migration-reviewer.md'), 'utf8');
    expect(doc).toContain('git diff <review-base> <head-ref>');
    expect(doc).toContain('git diff --cached <review-base>');
    expect(doc).toMatch(/`<review-base>` or `<head-ref>` is absent/);
  });

  test('validation references preserve exact configuration key required by findings-mechanics.py', () => {
    for (const rel of ['references/validation-and-apply.md', 'references/validator-template.md']) {
      const doc = fs.readFileSync(path.join(skillRoot, rel), 'utf8');
      expect(doc).toContain('`configuration`');
      expect(doc).not.toMatch(/version\/config|runtime\/config|runtime\/version, config/);
    }
  });

  test('all spec-code-review markdown files stay free of upstream app/host leaks and garbled directives', () => {
    const walk = (dir, out = []) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, out);
        else if (full.endsWith('.md')) out.push(full);
      }
      return out;
    };
    const forbidden = /second CE root|Brief emails|TodoWrite|`bun test`|Claude Code plugins|Already deleted body not as pending|removal of a faulty finding|unreads middleware|accessed even if damage occurs/;
    for (const file of walk(skillRoot)) {
      expect({ file: path.relative(skillRoot, file), hit: forbidden.test(fs.readFileSync(file, 'utf8')) }).toEqual({
        file: path.relative(skillRoot, file),
        hit: false,
      });
    }
  });
});

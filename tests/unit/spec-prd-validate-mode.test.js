'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { finalizePrd } = require('../../skills/spec-prd/scripts/finalize-prd-artifact');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

describe('spec-prd validate report-only mode', () => {
  test('check-only validation leaves artifact bytes, mtime, receipt, and workspace unchanged', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-prd-validate-mode-'));
    const prdPath = path.join(projectRoot, 'docs', 'brainstorms', 'validate-requirements.md');
    const content = [
      '---',
      'artifact_kind: prd-requirements',
      'status: draft',
      '---',
      '# Validate Fixture',
      '',
      'Figma: https://www.figma.com/file/example/Validate?node-id=1-2',
      '',
      '## Summary',
      '',
      '只读验证。',
      '',
    ].join('\n');
    try {
      write(prdPath, content);
      const before = {
        bytes: fs.readFileSync(prdPath),
        mtimeMs: fs.statSync(prdPath).mtimeMs,
        files: fs.readdirSync(path.dirname(prdPath)).sort(),
      };

      const report = finalizePrd(prdPath, [], { checkOnly: true });

      const after = {
        bytes: fs.readFileSync(prdPath),
        mtimeMs: fs.statSync(prdPath).mtimeMs,
        files: fs.readdirSync(path.dirname(prdPath)).sort(),
      };
      expect(report.wrote_ready_receipt).toBeUndefined();
      expect(after.bytes.equals(before.bytes)).toBe(true);
      expect(after.mtimeMs).toBe(before.mtimeMs);
      expect(after.files).toEqual(before.files);
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  test('eval fixture covers validate-only, Figma degraded, and explicit refine re-entry', () => {
    const cases = new Map(JSON.parse(read('skills/spec-prd/evals/examples.json')).cases
      .map((entry) => [entry.id, entry]));

    expect(cases.get('validate-report-only-existing-prd')).toBeDefined();
    expect(cases.get('validate-figma-degraded-no-materialization')).toBeDefined();
    expect(cases.get('validate-and-fix-reenters-refine')).toBeDefined();
    expect(cases.get('codex-degraded-producer-finalize').intent).toBe('refine');
  });
});

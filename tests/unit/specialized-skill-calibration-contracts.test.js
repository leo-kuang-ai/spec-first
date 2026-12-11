'use strict';

const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

describe('specialized CE calibration contracts', () => {
  test('compound extractors declare UTF-8 for stream and file I/O', () => {
    for (const filePath of [
      'skills/spec-compound/scripts/session-history/extract-errors.py',
      'skills/spec-compound/scripts/session-history/extract-skeleton.py',
    ]) {
      const source = read(filePath);
      expect(source).toContain('sys.stdin.reconfigure(encoding="utf-8", errors="replace")');
      expect(source).toContain('sys.stdout.reconfigure(encoding="utf-8", errors="replace")');
      expect(source).toContain('encoding="utf-8"');
    }
  });

  test('polish startup reference keeps each bundled command self-contained', () => {
    const run = read('skills/spec-polish/references/run.md');
    const blocks = [...run.matchAll(/```bash\n([\s\S]*?)```/g)].map(match => match[1]);
    const scripts = [];
    for (const block of blocks) {
      expect(block).toMatch(/^SKILL_DIR="[^"\n]+"[;\n]/);
      expect(spawnSync('bash', ['-n'], { input: block, encoding: 'utf8' }).status).toBe(0);
      for (const match of block.matchAll(/"\$SKILL_DIR\/scripts\/([^"\n]+)"/g)) {
        expect(fs.existsSync(`skills/spec-polish/scripts/${match[1]}`)).toBe(true);
        scripts.push(match[1]);
      }
    }
    expect(scripts.sort()).toEqual([
      'detect-project-type.sh', 'read-launch-json.sh',
      'resolve-package-manager.sh', 'resolve-port.sh',
    ]);
  });

  test('riffrec and sweep analyzers remain byte-identical', () => {
    const riffrec = fs.readFileSync('skills/spec-riffrec-feedback-analysis/scripts/analyze_riffrec_zip.py');
    const sweep = fs.readFileSync('skills/spec-sweep/scripts/analyze_riffrec_zip.py');
    expect(sweep).toEqual(riffrec);
  });
});

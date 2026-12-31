'use strict';

const fs = require('node:fs');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

describe('spec-riffrec-feedback-analysis artifact path contracts', () => {
  test('拥有 analyzer canonical owner，Sweep 保持 byte-identical package-local projection', () => {
    const owner = fs.readFileSync(
      'skills/spec-riffrec-feedback-analysis/scripts/analyze_riffrec_zip.py',
    );
    const projection = fs.readFileSync('skills/spec-sweep/scripts/analyze_riffrec_zip.py');

    expect(projection).toEqual(owner);
    expect(owner.toString('utf8')).toContain('Canonical owner：spec-riffrec-feedback-analysis');
    expect(owner.toString('utf8')).toContain('Package-local projection：spec-sweep');
  });

  test('keeps credentials out of argv and enforces zip resource budgets', () => {
    const analyzer = read('skills/spec-riffrec-feedback-analysis/scripts/analyze_riffrec_zip.py');

    expect(analyzer).toContain('"--config"');
    expect(analyzer).toContain('input=curl_config');
    expect(analyzer).not.toContain('f"Authorization: Bearer {api_key}"');
    for (const budget of [
      'MAX_ZIP_MEMBERS',
      'MAX_ZIP_MEMBER_BYTES',
      'MAX_ZIP_TOTAL_BYTES',
      'MAX_ZIP_COMPRESSION_RATIO',
      'member_written',
      'streamed_total',
    ]) {
      expect(analyzer).toContain(budget);
    }
    expect(analyzer).toContain('shutil.rmtree(staging, ignore_errors=True)');
  });
});

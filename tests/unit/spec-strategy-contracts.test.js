'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../skills/spec-strategy');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

describe('strategy source contracts', () => {
  test('every entrypoint reference exists and carries nonempty source', () => {
    const references = [...read('SKILL.md').matchAll(/references\/[a-z-]+\.md/g)]
      .map((match) => match[0]);
    expect(references.length).toBeGreaterThan(0);
    for (const reference of new Set(references)) {
      expect({ reference, exists: fs.existsSync(path.join(root, reference)) })
        .toEqual({ reference, exists: true });
      expect(read(reference).trim().length).toBeGreaterThan(0);
    }
  });
});

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../skills/spec-ideate');

describe('ideate phase ownership', () => {
  test('resolves local reference pointers', () => {
    for (const file of walk(root)) {
      if (!file.endsWith('.md')) continue;
      const source = fs.readFileSync(file, 'utf8');
      for (const match of source.matchAll(/`(references\/[a-z0-9/-]+\.md)`/g)) {
        expect(fs.existsSync(path.join(root, match[1]))).toBe(true);
      }
    }
  });
});

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
}

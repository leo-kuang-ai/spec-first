'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', '..', 'skills', 'spec-prototype');

describe('spec-prototype canonical contract', () => {
  test('has a governed source tree and no sibling imports', () => {
    const files = [
      'SKILL.md',
      'references/scoping.md',
      'references/build.md',
      'references/craft-floor.md',
      'references/preview.md',
      'references/write-back.md',
      'scripts/light-webserver.js',
    ];
    for (const relative of files) {
      const file = path.join(root, relative);
      expect(fs.existsSync(file)).toBe(true);
      expect(fs.readFileSync(file, 'utf8')).not.toMatch(/\.\.\/[A-Za-z]/);
    }
  });
});

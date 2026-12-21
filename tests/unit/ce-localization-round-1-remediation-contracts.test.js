'use strict';

const fs = require('node:fs');

describe('CE localization Round 1 owner remediation contracts', () => {
  test('spec-write-tasks has a Claude command template', () => {
    const templatePath = 'templates/claude/commands/spec/write-tasks.md';

    expect(fs.existsSync(templatePath)).toBe(true);
  });
});

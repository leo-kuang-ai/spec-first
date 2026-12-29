'use strict';

const fs = require('node:fs');

describe('CE localization Round 1 owner remediation contracts', () => {
  test('spec-plan Claude command template exposes consolidated mode:tasks entrypoint', () => {
    const templatePath = 'templates/claude/commands/spec/plan.md';

    expect(fs.existsSync(templatePath)).toBe(true);
    expect(fs.readFileSync(templatePath, 'utf8')).toContain('mode:tasks');
  });
});

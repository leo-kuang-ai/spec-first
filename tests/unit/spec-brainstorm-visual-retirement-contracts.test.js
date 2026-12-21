'use strict';

const fs = require('node:fs');

const brainstormPath = 'skills/spec-brainstorm/SKILL.md';
const visualReference = 'skills/spec-brainstorm/references/visual-probes.md';
const visualServer = 'skills/spec-brainstorm/scripts/visual-probe-server.js';

describe('spec-brainstorm visual helper retirement', () => {
  test('removes the visual helper source surface', () => {

    expect(fs.existsSync(visualReference)).toBe(false);
    expect(fs.existsSync(visualServer)).toBe(false);
  });
});

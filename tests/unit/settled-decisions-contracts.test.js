const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(repoRoot, file), 'utf8');

describe('settled decision continuity', () => {
  const brainstormRef = read('skills/spec-brainstorm/references/settled-decisions.md');
  const planRef = read('skills/spec-plan/references/settled-decisions.md');

  test('brainstorm and plan use one byte-identical settlement protocol', () => {
    expect(planRef).toBe(brainstormRef);
    expect(brainstormRef).toContain('session-settled:');
    expect(brainstormRef).toContain('user-directed');
    expect(brainstormRef).toContain('user-approved');
    expect(brainstormRef).toContain('No self-settling');
  });
});

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const skillPath = path.join(repoRoot, 'skills/using-spec-first/SKILL.md');
const routeMapPath = path.join(
  repoRoot,
  'skills/using-spec-first/references/public-route-map.md',
);
const boundaryPath = path.join(
  repoRoot,
  'skills/using-spec-first/references/conditional-routing-boundaries.md',
);
const governancePath = path.join(
  repoRoot,
  'src/cli/contracts/dual-host-governance/skills-governance.json',
);
const skill = fs.readFileSync(skillPath, 'utf8');
const routeMap = fs.readFileSync(routeMapPath, 'utf8');
const boundary = fs.readFileSync(boundaryPath, 'utf8');
const packageText = `${skill}\n${routeMap}\n${boundary}`;
const governance = JSON.parse(fs.readFileSync(governancePath, 'utf8'));
const records = Array.isArray(governance) ? governance : governance.skills;

describe('using-spec-first entry-governor contracts', () => {
  test('keeps a lean front controller and reports the target as an advisory footprint proxy', () => {
    const footprint = Buffer.byteLength(skill, 'utf8');

    expect(footprint).toBeLessThanOrEqual(5800);
    expect(skill).toMatch(/^name: using-spec-first$/m);

    if (footprint > 5200) {
      console.warn(
        `using-spec-first Front Controller is ${footprint} bytes; the 5,200-byte target is advisory, not a token or behavior proof.`,
      );
    }
  });

  test('uses one reachable public-route reference for public roster coverage', () => {
    const publicRecords = records.filter((record) =>
      ['workflow_command', 'standalone_skill'].includes(record.entry_surface)
        && record.skill_name !== 'using-spec-first',
    );

    expect(skill.match(/\[[^\]]+\]\(references\/public-route-map\.md\)/g)).toHaveLength(1);
    expect(fs.existsSync(routeMapPath)).toBe(true);

    for (const record of publicRecords) {
      expect(routeMap).toContain(`\`${record.skill_name}\``);
    }
  });

  test('hides internal-only skills from every user-readable routing source', () => {
    const internalRecords = records.filter((record) => record.entry_surface === 'internal_only');

    for (const record of internalRecords) {
      expect(packageText).not.toContain(record.skill_name);
    }
  });

  test('separates public routing from package-level invocation policy for internal helpers', () => {
    const commit = fs.readFileSync(path.join(repoRoot, 'skills/spec-commit/SKILL.md'), 'utf8');

    expect(commit).toMatch(/^user-invocable:\s*false$/m);
  });
});

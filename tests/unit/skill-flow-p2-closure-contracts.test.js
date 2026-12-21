'use strict';

const fs = require('node:fs');
const { getSupportedPlatforms } = require('../../src/cli/adapters');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

describe('Skill-flow 剩余 P2 关闭合同', () => {
  test('SF-22 Riffrec analyzer projection 与 canonical owner 保持 byte-identical', () => {
    const ownerPath = 'skills/spec-riffrec-feedback-analysis/scripts/analyze_riffrec_zip.py';
    const projectionPath = 'skills/spec-sweep/scripts/analyze_riffrec_zip.py';
    const owner = fs.readFileSync(ownerPath);
    const projection = fs.readFileSync(projectionPath);

    expect(projection).toEqual(owner);
    expect(owner.toString('utf8')).toContain('Canonical owner：spec-riffrec-feedback-analysis');
    expect(owner.toString('utf8')).toContain('Package-local projection：spec-sweep');
  });

  test('SF-23 仅通过显式 user-owned entrypoint 暴露两个原 orphan helper', () => {
    const governance = JSON.parse(read('src/cli/contracts/dual-host-governance/skills-governance.json'));
    const routeMap = read('skills/using-spec-first/references/public-route-map.md');
    const resolver = read('skills/spec-resolve-pr-feedback/SKILL.md');
    const xcode = read('skills/spec-test-xcode/SKILL.md');

    for (const skillName of ['spec-resolve-pr-feedback', 'spec-test-xcode']) {
      const record = governance.skills.find((entry) => entry.skill_name === skillName);
      expect(record.entry_surface).toBe('standalone_skill');
      expect(Object.keys(record.host_delivery)).toEqual(getSupportedPlatforms());
      expect(Object.values(record.host_delivery)).toEqual(
        getSupportedPlatforms().map(() => 'skill'),
      );
      expect(routeMap).toContain(`\`${skillName}\``);
    }

    expect(resolver).toMatch(/^disable-model-invocation:\s*true$/m);
    expect(resolver).toMatch(/^  - Edit$/m);
    expect(resolver).toMatch(/^  - Agent$/m);
    expect(xcode).toMatch(/^disable-model-invocation:\s*true$/m);
  });
});

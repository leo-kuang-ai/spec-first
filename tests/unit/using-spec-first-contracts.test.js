'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getSupportedPlatforms } = require('../../src/cli/adapters');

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
    const landing = fs.readFileSync(path.join(repoRoot, 'skills/spec-git-landing/SKILL.md'), 'utf8');

    expect(landing).toMatch(/^user-invocable:\s*false$/m);
  });

  test('covers every supported platform managed runtime path in Runtime Maintenance and Ordinary Context Exclusions', () => {
    const runtimeStart = boundary.indexOf('## Runtime Maintenance');
    const scenarioStart = boundary.indexOf('## Scenario Fingerprints');
    const exclusionsStart = boundary.indexOf('## Ordinary Context Exclusions');
    expect(runtimeStart).toBeGreaterThan(-1);
    expect(scenarioStart).toBeGreaterThan(runtimeStart);
    expect(exclusionsStart).toBeGreaterThan(scenarioStart);

    const runtimeSection = boundary.slice(runtimeStart, scenarioStart);
    const exclusionsSection = boundary.slice(exclusionsStart);
    const expectedPlatformTokens = {
      claude: '.claude/',
      codex: '.codex/',
      cursor: '.cursor/',
      kiro: '.kiro/',
      qoder: '.qoder/',
      opencode: '.opencode/',
      zcode: '.zcode/',
      pi: '.pi/',
      agy: '.agents/spec-first/agy/',
      dsh: '.dsh/',
    };

    const platforms = getSupportedPlatforms();
    for (const platform of platforms) {
      expect(expectedPlatformTokens[platform]).toBeTruthy();
      expect(runtimeSection).toContain(expectedPlatformTokens[platform]);
      expect(exclusionsSection).toContain(expectedPlatformTokens[platform]);
    }
    expect(exclusionsSection).toContain('.qoder/settings.json');
  });

  test('pairs standalone skill intents explicitly without positional respectively zips and guards autoresearch boundaries', () => {
    const standaloneStart = routeMap.indexOf('## Standalone Skills');
    expect(standaloneStart).toBeGreaterThan(-1);
    const standaloneSection = routeMap.slice(standaloneStart);

    expect(standaloneSection).not.toMatch(/map to[^\n]+respectively/i);
    expect(standaloneSection).toMatch(/-> `autoresearch`/);
    expect(standaloneSection).toContain('Direct Lane');
    expect(standaloneSection).toContain('`spec-work`');
    expect(standaloneSection).toContain('`spec-debug`');
    expect(routeMap).toMatch(/-> `spec-optimize`/);
  });

  test('declares default-entry must_read and on_demand route budget in workflow-entry-budget.json', () => {
    const budget = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'), 'utf8'),
    );
    expect(budget.routes['using-spec-first']?.['default-entry']).toMatchObject({
      must_read: ['SKILL.md'],
      on_demand: [
        'references/public-route-map.md',
        'references/conditional-routing-boundaries.md',
      ],
    });
  });
});

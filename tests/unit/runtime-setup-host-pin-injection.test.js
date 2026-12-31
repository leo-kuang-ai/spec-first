'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const {
  HOST_PIN_ANCHOR,
  injectRuntimeSetupHostPin,
} = require('../../src/cli/runtime-setup-identity');

const SKILL_PATH = path.resolve(__dirname, '../../skills/spec-runtime-setup/SKILL.md');
const SKILL_CONTENT = fs.readFileSync(SKILL_PATH, 'utf8');

const EXPECTED_PIN_BY_PLATFORM = {
  claude: 'MCP_SETUP_HOST=claude',
  codex: 'MCP_SETUP_HOST=codex',
  cursor: 'MCP_SETUP_HOST=cursor',
  kiro: 'MCP_SETUP_HOST=kiro',
  opencode: 'MCP_SETUP_HOST=opencode',
  qoder: 'MCP_SETUP_HOST=qoder',
  zcode: 'MCP_SETUP_HOST=zcode',
  pi: 'MCP_SETUP_HOST=codex',
  agy: 'MCP_SETUP_HOST=agy',
  dsh: 'MCP_SETUP_HOST=dsh',
};

describe('runtime-setup host pin injection contract', () => {
  test('fails loudly when required anchor heading is missing from a frontmatter SKILL.md', () => {
    expect(() => injectRuntimeSetupHostPin('---\nname: spec-runtime-setup\n---\n\n# Runtime Setup\n\n## Other Heading\n', {
      hostLabel: 'cursor',
      heading: '## Cursor Host Pin',
      body: 'set `MCP_SETUP_HOST=cursor`',
    })).toThrow(`required anchor "${HOST_PIN_ANCHOR}" not found`);
  });

  test('is idempotent when host pin heading already exists', () => {
    const once = injectRuntimeSetupHostPin('# Runtime Setup\n\n## Workflow Modes\n\nbody\n', {
      hostLabel: 'cursor',
      heading: '## Cursor Host Pin',
      body: 'set `MCP_SETUP_HOST=cursor`',
    });
    const twice = injectRuntimeSetupHostPin(once, {
      hostLabel: 'cursor',
      heading: '## Cursor Host Pin',
      body: 'set `MCP_SETUP_HOST=cursor`',
    });
    expect(twice).toBe(once);
  });

  test('projects expected MCP_SETUP_HOST pin for every supported host', () => {
    for (const platform of getSupportedPlatforms()) {
      const adapter = getAdapter(platform);
      const rendered = adapter.transformSkillContent(SKILL_CONTENT, {
        skillName: 'spec-runtime-setup',
        relativePath: 'SKILL.md',
      });
      expect(rendered).toContain(EXPECTED_PIN_BY_PLATFORM[platform]);
    }
  });
});

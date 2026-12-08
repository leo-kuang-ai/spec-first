'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');

function read(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

test('Codex metadata disables implicit invocation', () => {
  const metadata = read('skills/spec-write-skill/agents/openai.yaml');
  expect(metadata).toContain('allow_implicit_invocation: false');
});

test('public workflow governance identity remains stable', () => {
  const governance = JSON.parse(read(
    'src/cli/contracts/dual-host-governance/skills-governance.json',
  ));
  const record = governance.skills.find((entry) => entry.skill_name === 'spec-write-skill');

  expect(record).toMatchObject({
    entry_surface: 'workflow_command',
    command_name: 'write-skill',
    host_delivery: {
      claude: 'command',
      codex: 'skill',
      cursor: 'skill',
      kiro: 'skill',
      qoder: 'command',
    },
  });

});

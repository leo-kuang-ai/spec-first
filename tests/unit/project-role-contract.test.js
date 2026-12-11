'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '../..');
const ROLE_CONTRACT_PATH = 'docs/methodology/结构化项目角色契约.md';

describe('project role contract governance', () => {
  test('host instruction sources reference the readable canonical role contract', () => {
    const absoluteContractPath = path.join(REPO_ROOT, ROLE_CONTRACT_PATH);

    expect(fs.statSync(absoluteContractPath).isFile()).toBe(true);
    for (const instructionFile of ['AGENTS.md', 'CLAUDE.md']) {
      const contents = fs.readFileSync(path.join(REPO_ROOT, instructionFile), 'utf8');
      expect(contents).toContain(`\`${ROLE_CONTRACT_PATH}\``);
    }
  });

  test('docs/methodology/README.md indexes every top-level methodology markdown file without orphans', () => {
    const methodologyDir = path.join(REPO_ROOT, 'docs/methodology');
    const readme = fs.readFileSync(path.join(methodologyDir, 'README.md'), 'utf8');
    const topLevelDocs = fs.readdirSync(methodologyDir)
      .filter((name) => name.endsWith('.md') && name !== 'README.md')
      .sort();
    for (const docName of topLevelDocs) {
      expect(readme).toContain(docName);
    }
  });
});

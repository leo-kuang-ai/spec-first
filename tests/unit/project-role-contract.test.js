'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');

const REPO_ROOT = path.resolve(__dirname, '../..');
const ROLE_CONTRACT_PATH = 'docs/methodology/结构化项目角色契约.md';
const METHODOLOGY_DIR = path.join(REPO_ROOT, 'docs/methodology');
const HARNESS_CONTRACT_PATH = path.join(REPO_ROOT, 'docs/contracts/ai-coding-harness.md');

const MAX_CONSTITUTION_BYTES = 12 * 1024;
const MAX_CONSTITUTION_LINES = 120;
const MAX_TOP_LEVEL_BASELINES = 3;

const REQUIRED_ANCHORS = [
  'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7',
  'B1', 'B2', 'B3', 'B4',
  'P1', 'P2', 'P3', 'P4', 'P5',
  'G1', 'G2', 'G3', 'G4', 'G5',
  'R1', 'R2', 'R3',
];

const URI_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const LOCAL_LINK_RE = /!?\[[^\]]*\]\(\s*(<[^>]*>|[^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g;
const MACHINE_PATH_RE = /(?:^|[\s`'"])(?:\/Users\/|\/home\/|[A-Za-z]:\\)/;
const DYNAMIC_COUNT_RE = /(?:\b(?:3[0-9]|4[0-9])\s*个\s*(?:canonical\s*)?Skill|\b(?:1[0-9]|2[0-9])\s*条(?:必读|核心)?路线|\b(?:[6-9]|1[0-9])\s*(?:个)?宿主)/i;

function stripFencedBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  const kept = [];
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      kept.push('');
      continue;
    }
    kept.push(inFence ? '' : line);
  }
  return kept.join('\n');
}

function collectLocalLinks(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const body = stripFencedBlocks(raw);
  const links = [];
  LOCAL_LINK_RE.lastIndex = 0;
  let match;
  while ((match = LOCAL_LINK_RE.exec(body)) !== null) {
    let target = match[1].trim();
    if (target.startsWith('<') && target.endsWith('>')) target = target.slice(1, -1);
    if (!target || target.startsWith('#') || target.startsWith('//') || URI_SCHEME_RE.test(target)) continue;
    const withoutFragment = target.split('#')[0].split('?')[0];
    if (!withoutFragment) continue;
    links.push(withoutFragment);
  }
  return links;
}

describe('project role contract governance (Executable Constitution)', () => {
  test('host instruction sources reference the readable canonical role contract', () => {
    const absoluteContractPath = path.join(REPO_ROOT, ROLE_CONTRACT_PATH);
    expect(fs.statSync(absoluteContractPath).isFile()).toBe(true);
    for (const instructionFile of ['AGENTS.md', 'CLAUDE.md']) {
      const contents = fs.readFileSync(path.join(REPO_ROOT, instructionFile), 'utf8');
      expect(contents).toContain(`\`${ROLE_CONTRACT_PATH}\``);
    }
  });

  test('constitution obeys Light Contract size budget and keeps all canonical clause anchors', () => {
    const content = fs.readFileSync(path.join(REPO_ROOT, ROLE_CONTRACT_PATH), 'utf8');
    const bytes = Buffer.byteLength(content, 'utf8');
    const lines = content.split(/\r?\n/).length;

    expect(bytes).toBeLessThanOrEqual(MAX_CONSTITUTION_BYTES);
    expect(lines).toBeLessThanOrEqual(MAX_CONSTITUTION_LINES);
    expect(content).toContain('## 6. 修订纪律');
    for (const anchor of REQUIRED_ANCHORS) {
      expect(content).toMatch(new RegExp(`\\*\\*${anchor}\\b`));
    }
  });

  test('active methodology docs, harness contract and CLAUDE.md have zero broken links and zero local machine paths', () => {
    const activeFiles = [
      ...fs.readdirSync(METHODOLOGY_DIR)
        .filter((name) => name.endsWith('.md'))
        .map((name) => path.join(METHODOLOGY_DIR, name)),
      HARNESS_CONTRACT_PATH,
      path.join(REPO_ROOT, 'CLAUDE.md'),
    ];

    const brokenLinks = [];
    const leakedMachinePaths = [];

    for (const filePath of activeFiles) {
      const relFile = path.relative(REPO_ROOT, filePath);
      const raw = fs.readFileSync(filePath, 'utf8');
      if (MACHINE_PATH_RE.test(raw)) {
        leakedMachinePaths.push(relFile);
      }
      for (const target of collectLocalLinks(filePath)) {
        const resolved = path.resolve(path.dirname(filePath), target);
        if (!fs.existsSync(resolved)) {
          brokenLinks.push(`${relFile} -> ${target}`);
        }
      }
    }

    expect(brokenLinks).toEqual([]);
    expect(leakedMachinePaths).toEqual([]);
  });

  test('CLAUDE.md covers every supported platform runtime root and stays aligned on G1-G5 exit gates', () => {
    const claude = fs.readFileSync(path.join(REPO_ROOT, 'CLAUDE.md'), 'utf8');
    const harnessContract = fs.readFileSync(HARNESS_CONTRACT_PATH, 'utf8');
    const constitution = fs.readFileSync(path.join(REPO_ROOT, ROLE_CONTRACT_PATH), 'utf8');

    for (const platform of getSupportedPlatforms()) {
      const adapter = getAdapter(platform);
      const stateDir = `${path.posix.dirname(adapter.stateFile)}/`;
      const runtimeDir = `${adapter.runtimeRoot}/`;
      const hasRuntimeSurface = claude.includes(stateDir) || claude.includes(runtimeDir);
      expect({ platform, hasRuntimeSurface }).toEqual({ platform, hasRuntimeSurface: true });
    }

    for (const gateId of ['G1', 'G2', 'G3', 'G4', 'G5']) {
      expect(constitution).toContain(gateId);
      expect(claude).toContain(gateId);
      expect(harnessContract).toContain(gateId);
    }
    expect(claude).toContain('loud convention');
    expect(claude).not.toContain('verification / handoff / knowledge-promotion gate 降级');
  });

  test('docs/methodology stays ultra-compact (<=3 core docs, 0 subdirs), bidirectionally indexed, free of stale counts and role conflicts', () => {
    const readme = fs.readFileSync(path.join(METHODOLOGY_DIR, 'README.md'), 'utf8');
    const topLevelDocs = fs.readdirSync(METHODOLOGY_DIR)
      .filter((name) => name.endsWith('.md') && name !== 'README.md')
      .sort();
    const topLevelDirs = fs.readdirSync(METHODOLOGY_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    expect(topLevelDocs.length).toBeLessThanOrEqual(MAX_TOP_LEVEL_BASELINES);
    expect(topLevelDirs).toEqual([]);
    for (const docName of topLevelDocs) {
      expect(readme).toContain(docName);
      const content = fs.readFileSync(path.join(METHODOLOGY_DIR, docName), 'utf8');
      expect({ docName, staleCount: DYNAMIC_COUNT_RE.test(content) }).toEqual({ docName, staleCount: false });
      expect(content).not.toMatch(/Spec-First Evolution Architect[\s\S]{0,40}(?:前身|归档)/);
    }
  });
});

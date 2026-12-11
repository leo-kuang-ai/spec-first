'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const CLI_PATH = path.join(REPO_ROOT, 'bin', 'spec-first.js');
const SUPPORTED_PLATFORMS = getSupportedPlatforms();

const TEMPLATE_ASSETS = [
  'assets/templates/00-generic.md',
  'assets/templates/10-app.md',
  'assets/templates/20-admin.md',
  'assets/templates/30-backend.md',
  'assets/templates/40-h5-pc.md',
  'assets/templates/50-cli-devtool.md',
  'assets/templates/60-mixed.md',
  'assets/templates/70-large-requirement-index.md',
  'assets/overlays/securities.md',
];

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

describe('spec-prd product-bundled template assets', () => {
  test('keeps packaged templates free of machine-owned readiness metadata', () => {
    for (const relativePath of TEMPLATE_ASSETS) {
      const assetPath = path.join('skills/spec-prd', relativePath);
      expect(fs.existsSync(assetPath)).toBe(true);

      const content = read(assetPath);
      expect(content).not.toMatch(/^\s*(?:[-*]\s*)?(?:status:\s*ready-for-planning|readiness_verified_[^:]+:|readiness_(?:prd|inputs)_hash:)/m);
    }
  });

  test('routes templates lazily from the skill entry contract', () => {
    const skill = read('skills/spec-prd/SKILL.md');

    for (const relativePath of TEMPLATE_ASSETS) {
      expect(skill).toContain(relativePath);
    }
  });

  test('projects every template asset into all supported host runtimes', () => {
    const packageFiles = require('../../package.json').files;
    expect(packageFiles).toContain('skills/');

    for (const platform of SUPPORTED_PLATFORMS) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-prd-templates-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan } = plugin.planBundledAssetSync(projectRoot, adapter);
        const operationPaths = new Set(plan.operations.map((operation) => operation.path));
        const runtimeRoot = adapter.workflowsRoot || adapter.skillsRoot;

        for (const relativePath of TEMPLATE_ASSETS) {
          const expectedPath = path.join(runtimeRoot, 'spec-prd', relativePath).replace(/\\/g, '/');
          expect(operationPaths).toContain(expectedPath);
        }
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });

  test('installs every template asset through one all-supported-host init', () => {
    const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-prd-all-host-init-'));
    const home = path.join(projectRoot, 'home');
    try {
      fs.mkdirSync(home, { recursive: true });
      const hostFlags = SUPPORTED_PLATFORMS.map((platform) => `--${platform}`);
      const result = spawnSync(process.execPath, [
        CLI_PATH,
        'init',
        ...hostFlags,
        '-y',
        '-u',
        'spec-prd-template-test',
        '--lang',
        'zh',
        '--no-sync-user-language',
      ], {
        cwd: projectRoot,
        env: { ...process.env, HOME: home },
        encoding: 'utf8',
        timeout: 60000,
      });

      expect(result.error).toBeUndefined();
      expect(result.status).toBe(0);

      for (const platform of SUPPORTED_PLATFORMS) {
        const adapter = getAdapter(platform);
        const runtimeRoot = adapter.workflowsRoot || adapter.skillsRoot;
        for (const relativePath of TEMPLATE_ASSETS) {
          expect(fs.existsSync(path.join(
            projectRoot,
            runtimeRoot,
            'spec-prd',
            relativePath,
          ))).toBe(true);
        }
      }

      const integrityPlatform = SUPPORTED_PLATFORMS.includes('codex') ? 'codex' : SUPPORTED_PLATFORMS[0];
      const integrityAdapter = getAdapter(integrityPlatform);
      const integrityRuntimeRoot = integrityAdapter.workflowsRoot || integrityAdapter.skillsRoot;
      fs.rmSync(path.join(
        projectRoot,
        integrityRuntimeRoot,
        'spec-prd',
        'assets/templates/00-generic.md',
      ));

      const specPrdDrift = plugin.inspectInstalledAssets(projectRoot, integrityAdapter).skills.drifted
        .find((entry) => entry.skillName === 'spec-prd');
      expect(specPrdDrift).toBeDefined();
      expect(specPrdDrift.issues).toContain('missing_file:assets/templates/00-generic.md');
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });
});

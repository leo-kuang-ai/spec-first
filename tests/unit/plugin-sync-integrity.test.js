'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');

function makeTempProject() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-plugin-sync-integrity-'));
}

describe('plugin-sync integrity checks', () => {
  test('reports a directory replacing SKILL.md as non_file_entry drift without throwing EISDIR', () => {
    const projectRoot = makeTempProject();
    try {
      const adapter = getAdapter('codex');
      plugin.syncBundledAssets(projectRoot, adapter);

      const skillMdPath = path.join(projectRoot, '.agents/skills/spec-prd/SKILL.md');
      fs.rmSync(skillMdPath);
      fs.mkdirSync(skillMdPath);

      const inspected = plugin.inspectInstalledAssets(projectRoot, adapter);
      expect(inspected.skills.drifted).toContainEqual({
        skillName: 'spec-prd',
        issues: ['non_file_entry:SKILL.md'],
      });
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });

  test('detects executable bit drift on managed executable support scripts on POSIX', () => {
    if (process.platform === 'win32') return;
    const projectRoot = makeTempProject();
    try {
      const adapter = getAdapter('codex');
      plugin.syncBundledAssets(projectRoot, adapter);

      const scriptPath = path.join(projectRoot, '.agents/skills/spec-runtime-setup/scripts/check-health');
      fs.chmodSync(scriptPath, 0o644);

      const inspected = plugin.inspectInstalledAssets(projectRoot, adapter);
      expect(inspected.skills.drifted).toContainEqual(expect.objectContaining({
        skillName: 'spec-runtime-setup',
        issues: expect.arrayContaining(['mode_mismatch:scripts/check-health']),
      }));
    } finally {
      fs.rmSync(projectRoot, { recursive: true, force: true });
    }
  });
});

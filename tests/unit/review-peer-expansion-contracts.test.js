const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '../..');

describe('review peer expansion contracts', () => {
  test.each([
    'skills/spec-doc-review/scripts/cross-model-doc-review.sh',
    'skills/spec-pov/scripts/cross-model-pov.sh',
  ])('%s starts no peer job without explicit receipt arguments', (file) => {
    const temp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'spec-first-zero-peer-'));
    const env = {
      ...process.env,
      SPEC_FIRST_PEER_JOBS_ROOT: path.join(temp, 'jobs'),
    };
    const result = spawnSync('bash', [path.join(repoRoot, file), 'start'], {
      cwd: repoRoot,
      env,
      encoding: 'utf8',
    });
    expect(result.status).not.toBe(0);
    expect(fs.existsSync(env.SPEC_FIRST_PEER_JOBS_ROOT)).toBe(false);
    fs.rmSync(temp, { recursive: true, force: true });
  });
});

'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const read = (filePath) => fs.readFileSync(filePath, 'utf8');

describe('spec-commit-push-pr context reference contract', () => {
  test('checkout collision 的默认恢复保留混合暂存、无关文件和未跟踪文件', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-first-branch-collision-'));
    const git = (...args) => {
      const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr);
      return result.stdout;
    };
    try {
      git('init', '-q', '-b', 'main');
      git('config', 'user.name', 'Fixture');
      git('config', 'user.email', 'fixture@example.invalid');
      const lines = Array.from({ length: 30 }, (_, i) => `line ${i}`);
      const writeShared = () => fs.writeFileSync(path.join(root, 'shared.txt'), `${lines.join('\n')}\n`);
      writeShared();
      fs.writeFileSync(path.join(root, 'unrelated.txt'), 'original\n');
      git('add', '.');
      git('commit', '-qm', 'base');
      git('checkout', '-qb', 'target');
      lines[0] = 'remote base'; writeShared(); git('commit', '-qam', 'target');
      git('checkout', '-q', 'main');
      lines[0] = 'line 0'; lines[27] = 'staged own edit'; writeShared(); git('add', 'shared.txt');
      lines[29] = 'unstaged own edit'; writeShared();
      fs.writeFileSync(path.join(root, 'unrelated.txt'), 'user staged\n'); git('add', 'unrelated.txt');
      fs.writeFileSync(path.join(root, 'new.txt'), 'user untracked\n');
      const snapshot = () => ({
        branch: git('branch', '--show-current'),
        index: git('diff', '--cached', '--binary'),
        worktree: git('diff', '--binary'),
        untracked: read(path.join(root, 'new.txt')),
        stash: git('stash', 'list'),
      });
      const before = snapshot();
      const checkout = spawnSync('git', ['checkout', '-b', 'feature', 'target'], { cwd: root, encoding: 'utf8' });
      expect(checkout.status).not.toBe(0);
      expect(checkout.stderr).toContain('would be overwritten');
      const doc = read('skills/spec-commit-push-pr/references/branch-creation.md');
      const recovery = doc.split('**Checkout fails because uncommitted changes would be overwritten:**')[1].split('## Fetch Failure Fallback')[0];
      for (const block of recovery.matchAll(/```bash\n([\s\S]*?)```/g)) {
        const result = spawnSync('bash', ['-e', '-c', block[1]], {
          cwd: root, encoding: 'utf8', env: { ...process.env, BRANCH_NAME: 'feature', BASE_REF: 'target' },
        });
        expect(result.status).toBe(0);
      }
      expect(snapshot()).toEqual(before);
      expect(recovery).toContain('return blocked');
      expect(recovery).not.toMatch(/git stash (push|pop)/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});


test('branch creation executes its documented ignored-collision protection', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-ignored-collision-'));
  const git = (...args) => {
    const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8' });
    if (result.status !== 0) throw new Error(result.stderr); return result.stdout;
  };
  try {
    git('init', '-q', '-b', 'main'); git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
    fs.writeFileSync(path.join(root, '.gitignore'), 'collision.txt\n'); fs.writeFileSync(path.join(root, 'kept.txt'), 'base\n');
    git('add', '.'); git('commit', '-qm', 'base'); git('checkout', '-qb', 'target');
    fs.writeFileSync(path.join(root, 'collision.txt'), 'tracked target\n'); git('add', '-f', 'collision.txt'); git('commit', '-qm', 'target'); git('checkout', '-q', 'main');
    fs.writeFileSync(path.join(root, 'collision.txt'), 'local ignored\n'); fs.writeFileSync(path.join(root, 'kept.txt'), 'staged\n'); git('add', 'kept.txt');
    fs.appendFileSync(path.join(root, 'kept.txt'), 'unstaged\n');
    const snapshot = () => ({ head: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'), index: git('write-tree'), diff: git('diff', '--binary'), ignored: read(path.join(root, 'collision.txt')), stash: git('stash', 'list') });
    const before = snapshot();
    const doc = read('skills/spec-commit-push-pr/references/branch-creation.md');
    const command = doc.match(/```text\n(git checkout[^\n]+<base-ref>)\n```/)[1];
    const [program, ...args] = command.split(' ').map((arg) => ({ '<branch-name>': 'feature', '<base-ref>': 'target' }[arg] || arg));
    const result = spawnSync(program, args, { cwd: root, encoding: 'utf8' });
    expect(result.status).not.toBe(0); expect(snapshot()).toEqual(before);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

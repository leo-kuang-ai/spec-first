'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function checkCandidate(body, { git = true, invalidRoot = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-claims-'));
  const repo = path.join(root, 'project');
  const candidate = path.join(root, 'candidate.md');
  try {
    fs.mkdirSync(repo);
    if (git) expect(spawnSync('git', ['init', repo]).status).toBe(0);
    fs.writeFileSync(path.join(repo, 'README.md'), '# 项目');
    fs.mkdirSync(path.join(repo, 'src'));
    fs.writeFileSync(path.join(repo, 'src', 'index.js'), 'module.exports = {};');
    fs.writeFileSync(candidate, body);
    return spawnSync('python3', [
      path.resolve('skills/spec-compound/scripts/validate-doc-claims.py'), candidate,
      '--repo-root', invalidRoot ? path.join(root, 'missing') : repo,
      '--target-path', 'docs/solutions/learning.md',
    ], { encoding: 'utf8', cwd: root });
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test.each([
  'Fixed in commit 7e6861b4.',
  'Fixed in 7e6861b4.',
  '提交 `7e6861b4` 修复了问题。',
  'Pinned to owner/repo@7e6861b4.',
  'Session id: 7e6861b4\nFixed in commit 7e6861b4.',
])('unresolved explicit commit requires adjudication: %s', (body) => {
  const result = checkCandidate(body);
  expect(result.status).toBe(1);
  expect(result.stdout).toContain('FLAG sha 7e6861b4');
  expect(result.stdout).not.toContain('OK:');
  if (body.startsWith('Session')) expect(result.stdout).toContain('(line 2)');
});

test.each(['Session id: 7e6861b4', 'SHA256: 7e6861b4', 'Blob 7e6861b4'])('ordinary identifiers stay advisory: %s', (body) => {
  const result = checkCandidate(body);
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('NOTE hex 7e6861b4');
  expect(result.stdout).not.toContain('FLAG sha');
});

test('non-Git projects retain final-location link checking', () => {
  const result = checkCandidate('[项目](../../README.md)\n`src/index.js`\n`../../README.md`', { git: false });
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Git path/SHA classification unavailable');
  expect(result.stdout).not.toContain('FLAG link');
  expect(result.stdout).not.toContain('FLAG path');
  expect(result.stdout).toContain('checked 2 paths');
});

test('non-Git projects still flag broken links, paths, and scaffolding', () => {
  const result = checkCandidate('[不存在](../../missing.md)\n`src/missing.js`\n{{unfinished}}', { git: false });
  expect(result.status).toBe(1);
  expect(result.stdout).toContain('FLAG link');
  expect(result.stdout).toContain('FLAG path');
  expect(result.stdout).toContain('FLAG scaffold');
});

test('an invalid explicit project directory is a usage error', () => {
  const result = checkCandidate('# 候选', { git: false, invalidRoot: true });
  expect(result.status).toBe(2);
  expect(result.stderr).toContain('explicit repo-root is not a readable directory');
});

test('private candidates use the target repository and final link location', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-claims-'));
  const repo = path.join(root, 'repo');
  const candidate = path.join(root, 'candidate.md');
  fs.mkdirSync(repo);
  try {
    expect(spawnSync('git', ['init', repo]).status).toBe(0);
    fs.mkdirSync(path.join(repo, 'src'));
    fs.writeFileSync(path.join(repo, 'src', 'index.js'), 'module.exports = {};');
    fs.writeFileSync(candidate, [
      '# 候选',
      '[源码](../../src/index.js)',
      '`' + path.join(repo, 'src', 'missing.js') + '`',
      'session id: 7e6861b4',
    ].join('\n'));
    const result = spawnSync('python3', [
      path.resolve('skills/spec-compound/scripts/validate-doc-claims.py'), candidate,
      '--repo-root', repo,
      '--target-path', 'docs/solutions/learning.md',
    ], { encoding: 'utf8', cwd: root });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('FLAG path');
    expect(result.stdout).not.toContain('FLAG link');
    expect(result.stdout).toContain('NOTE hex 7e6861b4');
    expect(result.stdout).not.toContain('FLAG sha 7e6861b4');
    expect(result.stdout).not.toContain('not a git repository');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('an absolute citation inside the repo is checked as a repo path', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-claims-'));
  const repo = path.join(root, 'repo');
  const candidate = path.join(root, 'candidate.md');
  fs.mkdirSync(repo);
  try {
    expect(spawnSync('git', ['init', repo]).status).toBe(0);
    fs.mkdirSync(path.join(repo, 'src'));
    fs.writeFileSync(path.join(repo, 'src', 'index.js'), 'module.exports = {};');
    fs.writeFileSync(candidate, '`' + path.join(repo, 'src', 'index.js') + '`');
    const result = spawnSync('python3', [
      path.resolve('skills/spec-compound/scripts/validate-doc-claims.py'), candidate,
      '--repo-root', repo,
      '--target-path', 'docs/solutions/learning.md',
    ], { encoding: 'utf8', cwd: root });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('checked 1 paths');
    expect(result.stdout).not.toContain('FLAG path');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('an absolute citation outside the repo stays advisory', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-claims-'));
  const repo = path.join(root, 'repo');
  const candidate = path.join(root, 'candidate.md');
  fs.mkdirSync(repo);
  try {
    expect(spawnSync('git', ['init', repo]).status).toBe(0);
    fs.writeFileSync(path.join(root, 'outside.txt'), 'x');
    fs.writeFileSync(candidate, '`' + path.join(root, 'outside.txt') + '`');
    const result = spawnSync('python3', [
      path.resolve('skills/spec-compound/scripts/validate-doc-claims.py'), candidate,
      '--repo-root', repo,
      '--target-path', 'docs/solutions/learning.md',
    ], { encoding: 'utf8', cwd: root });
    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain('FLAG path');
    expect(result.stdout).toContain('checked 0 paths');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('两包以固定提交的常规文件内容核对行号，链接仍从最终位置解析', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'compound-source-pin-'));
  try {
    function git(...args) {
      const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8' });
      expect(result.status).toBe(0);
      return result.stdout.trim();
    }
    git('init');
    fs.mkdirSync(path.join(root, 'src'));
    const source = path.join(root, 'src', 'index.js');
    fs.writeFileSync(source, 'module.exports = () => {\n  return 42;\n}');
    fs.writeFileSync(path.join(root, 'src', 'empty.js'), '');
    fs.writeFileSync(path.join(root, 'Makefile'), 'all:\n\ttrue');
    fs.symlinkSync('index.js', path.join(root, 'src', 'alias.js'));
    git('add', 'src', 'Makefile');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', '旧版本');
    const pinned = git('rev-parse', 'HEAD');
    fs.writeFileSync(source, 'module.exports = () => 0;\n');
    git('add', 'src');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '-qm', '新版本');
    fs.writeFileSync(path.join(root, 'README.md'), '# 发布链接');
    const candidate = path.join(root, 'candidate.md');
    for (const skill of ['spec-compound', 'spec-compound-refresh']) {
      function check(ref, body) {
        fs.writeFileSync(candidate, '[发布链接](../../README.md)\n' + body);
        return spawnSync('python3', [path.resolve(`skills/${skill}/scripts/validate-doc-claims.py`), candidate,
          '--repo-root', root, '--target-path', 'docs/solutions/example.md',
          ...(ref ? ['--source-ref', ref] : []),
        ], { encoding: 'utf8' });
      }
      const good = check(pinned, '`src/index.js:1-3`');
      expect(good.status).toBe(0);
      expect(good.stdout).toContain(pinned);
      expect(check('HEAD', '`src/index.js:3`').stdout).toContain('FLAG line');
      const bad = check(pinned, '`src/index.js:3` `src/index.js:4` `src/empty.js:1` `src/alias.js:1` `src:1`');
      expect(bad.status).toBe(1);
      expect(bad.stdout).toContain('4 flags');
      for (const ref of [pinned, undefined]) {
        expect(check(ref, '`api.example.com` `12:30` `Makefile:2` `./Makefile:1`').status).toBe(0);
        expect(check(ref, '`./missing-file`').status).toBe(1);
        const bounds = check(ref, '`Makefile` `Makefile:2` `Makefile:3` `Makefile:2-1` `src/empty.js:1`');
        expect(bounds.status).toBe(1);
        expect(bounds.stdout).toContain('3 flags');
      }
      const workingTree = check(undefined, '`src/index.js:1` `src/index.js:3`');
      expect(workingTree.status).toBe(1);
      expect(workingTree.stdout).toContain('1 flags');
      expect(check('missing-ref', '`src/index.js:1`').status).toBe(2);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

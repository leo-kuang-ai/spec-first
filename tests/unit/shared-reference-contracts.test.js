'use strict';

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('维护索引恰好覆盖实际同步的包内路径', () => {
  const readme = read('skills/_shared/README.md');
  const rows = [...readme.matchAll(/^\| `([\w-]+\.md)` \| ([^|]+) \|/gm)];
  const documented = rows.flatMap(([, file, packages]) =>
    [...packages.matchAll(/`(spec-[\w-]+)`/g)].map(([, name]) => `skills/${name}/references/${file}`));
  const output = execFileSync(process.execPath, ['scripts/sync-shared-references.js', '--check'], { cwd: root, encoding: 'utf8' });
  const actual = [...output.matchAll(/^OK\s+(\S+)$/gm)].map(([, file]) => file);
  expect(actual.length).toBeGreaterThan(0);
  expect(documented.sort()).toEqual(actual.sort());
  expect(rows.map(([, file]) => file).sort()).toEqual(fs.readdirSync(path.join(root, 'skills/_shared/references')).sort());
});

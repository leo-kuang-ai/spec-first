'use strict';

const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const root = path.resolve(__dirname, '../..');
const skillsDir = path.join(root, 'skills');
const load = yaml.safeLoad || yaml.load;

// skill-up 只读取 cases.defaults 与 cases.parallelism：`skill-up run --help` 对 --parallelism 的说明是
// "Override cases.parallelism"。同名键放在顶层会被静默忽略（validate 仍通过），所以这里固定每个清单的位置。
const configs = fs.readdirSync(skillsDir, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(skillsDir, entry.name, 'evals')))
  .flatMap(entry => ['eval.yaml', 'semantic.yaml']
    .filter(file => fs.existsSync(path.join(skillsDir, entry.name, 'evals', file)))
    .map(file => `${entry.name}/evals/${file}`));

test('评测配置清单不为空，避免下面的逐文件断言空转', () => {
  expect(configs.length).toBeGreaterThanOrEqual(1);
});

test.each(configs)('%s 把 defaults 和 parallelism 放在 cases 下', (relative) => {
  const config = load(fs.readFileSync(path.join(skillsDir, relative), 'utf8'));
  const hasCaseList = Array.isArray(config.cases) || Array.isArray(config.cases && config.cases.files);
  expect(hasCaseList).toBe(true);
  for (const key of ['defaults', 'parallelism']) expect(config).not.toHaveProperty(key);
  // parallelism 可以不写（工具默认 1）；写了就必须在 cases 下。
  if (config.cases && !Array.isArray(config.cases) && config.cases.parallelism !== undefined) {
    expect(config.cases.parallelism).toEqual(expect.any(Number));
  }
  if (config.cases && !Array.isArray(config.cases) && config.cases.defaults) {
    expect(config.cases.defaults).toMatchObject({ timeout_seconds: expect.any(Number) });
  }
});

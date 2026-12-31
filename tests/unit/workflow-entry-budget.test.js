'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { lint, lintRepository, measure } = require('../../scripts/lint-workflow-entry-budget.js');

test('仓库里每个技能的入口文件和已登记的必读路线都在预算内', () => {
  const result = lintRepository();
  expect(result.failures).toEqual([]);
  const routesOf = (skill) => result.rows.find((row) => row.skill === skill).routes;
  expect(routesOf('spec-brainstorm')['default-brainstorm'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-code-review')['local-report-only'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-compound')['default-capture'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-debug')['local-diagnose-and-repair'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-doc-review')['default-report-only'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-ideate')['default-ideate'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-prd')['default-entry'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-plan')['default-plan'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-work')['default-implement'].lines).toBeGreaterThan(0);
  expect(routesOf('spec-runtime-setup')['default-entry'].lines).toBeGreaterThan(0);
});

describe('workflow entry budget lint', () => {
  let base;
  beforeEach(() => { base = path.resolve(fs.mkdtempSync(path.join(os.tmpdir(), 'entry-budget-'))); });
  afterEach(() => fs.rmSync(base, { recursive: true, force: true }));

  const FILES = {
    a: { 'SKILL.md': '# a\n# a\n# a\n# a\n# a\n' },
    w: {
      'SKILL.md': '# w\n# w\n# w\nRead `references/a.md` before acting, then load `references/b.md` only when needed.\n',
      'references/a.md': 'x\ny\n',
      'references/b.md': 'z\n',
    },
  };

  // 每个夹具技能占临时目录下以技能名命名的一级子目录；文件名只取固定的几个白名单值，不接收外部输入。
  function makeSkill(name) {
    const dir = path.join(base, name);
    for (const relative of ['SKILL.md', 'references/a.md', 'references/b.md']) {
      const target = path.resolve(dir, relative);
      if (target !== dir && !target.startsWith(dir + path.sep)) throw new Error('fixture path escapes its directory');
      const content = FILES[name][relative];
      if (content === undefined) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
    return dir;
  }

  const baselineFor = (dir) => {
    const size = measure(path.join(dir, 'SKILL.md'));
    return { skill_md_max_lines: size.lines, skill_md_max_bytes: size.bytes };
  };
  const ROUTE = { must_read: ['SKILL.md', 'references/a.md'], on_demand: ['references/b.md'], max_lines: 6, max_bytes: 999 };

  test('入口文件超过登记的基线即失败，等于基线时通过', () => {
    const a = makeSkill('a');
    expect(lint({ skills: { a: baselineFor(a) } }, [a]).failures).toEqual([]);
    expect(lint({ skills: { a: { skill_md_max_lines: 4, skill_md_max_bytes: 999 } } }, [a]).failures)
      .toEqual(['a: SKILL.md 5 行，超过基线 4']);
    expect(lint({ skills: { a: { skill_md_max_lines: 5, skill_md_max_bytes: 1 } } }, [a]).failures
      .map((failure) => failure.replace(/ SKILL\.md \d+ /, ' SKILL.md N ')))
      .toEqual(['a: SKILL.md N 字节，超过基线 1']);
  });

  test('新技能没有登记基线、或合同登记了不存在的技能，都失败', () => {
    const fresh = makeSkill('w');
    expect(lint({ skills: { ghost: { skill_md_max_lines: 1, skill_md_max_bytes: 1 } } }, [fresh]).failures).toEqual([
      'w: 合同里没有它的入口基线，新增技能需要先登记',
      'ghost: 合同登记了它，但 skills/ 下没有对应的 SKILL.md',
    ]);
  });

  test('必读路线：合计在预算内、提到的引用都已归类时通过', () => {
    const w = makeSkill('w');
    const result = lint({ skills: { w: baselineFor(w) }, routes: { w: { default: ROUTE } } }, [w]);
    expect(result.failures).toEqual([]);
    expect(result.rows[0].routes.default).toEqual({ lines: 6, bytes: expect.any(Number) });
  });

  test.each([
    ['合计超预算', { max_lines: 5 }, ['w/default: 必读合计 6 行，超过预算 5']],
    ['必读文件缺失', { must_read: ['SKILL.md', 'references/none.md'] }, ['w/default: 必读文件不存在 references/none.md']],
    ['按需文件缺失', { on_demand: ['references/b.md', 'references/ghost.md'] }, ['w/default: 按需文件不存在 references/ghost.md']],
    ['按需路径指向目录', { on_demand: ['references/b.md', 'references'] }, ['w/default: 按需文件不存在 references']],
    ['按需路径越出技能目录', { on_demand: ['references/b.md', '../escape.md'] }, ['w/default: 路径越出技能目录 ../escape.md']],
    ['路径越出技能目录', { must_read: ['SKILL.md', '../outside.md'] }, ['w/default: 路径越出技能目录 ../outside.md']],
    ['入口未列入必读', { must_read: ['references/a.md'] }, ['w/default: must_read 必须列出 SKILL.md']],
    ['引用未归类', { on_demand: [] }, ['w/default: SKILL.md 提到的 references/b.md 没有归类为必读或按需']],
  ])('必读路线：%s 时失败', (name, override, expected) => {
    const w = makeSkill('w');
    // 这两种情形下 a.md 不再是必读，仍需保持归类，断言才只落在被测的那条违规上。
    const STILL_CLASSIFIED = { on_demand: ['references/a.md', 'references/b.md'] };
    expect(lint({
      skills: { w: baselineFor(w) },
      routes: { w: { default: { ...ROUTE, ...STILL_CLASSIFIED, ...override } } },
    }, [w]).failures).toEqual(expected);
  });

  test('全包 Markdown 上限 total_md_max_bytes 拦截 on_demand 搬家膨胀', () => {
    const w = makeSkill('w');
    const b = baselineFor(w);
    const totalBytes = measure(path.join(w, 'SKILL.md')).bytes
      + measure(path.join(w, 'references/a.md')).bytes
      + measure(path.join(w, 'references/b.md')).bytes;
    expect(lint({ skills: { w: { ...b, total_md_max_bytes: totalBytes } }, routes: { w: { default: ROUTE } } }, [w]).failures)
      .toEqual([]);
    expect(lint({ skills: { w: { ...b, total_md_max_bytes: totalBytes - 1 } }, routes: { w: { default: ROUTE } } }, [w]).failures)
      .toEqual([`w: 全包 Markdown ${totalBytes} 字节，超过上限 ${totalBytes - 1}`]);
    expect(lint({ skills: { w: { ...b, total_md_max_bytes: '50000' } }, routes: { w: { default: ROUTE } } }, [w]).failures)
      .toEqual(['w: total_md_max_bytes 配置非法 50000']);
    expect(lint({ skills: { w: { ...b, total_md_max_bytes: -1 } }, routes: { w: { default: ROUTE } } }, [w]).failures)
      .toEqual(['w: total_md_max_bytes 配置非法 -1']);
  });
});

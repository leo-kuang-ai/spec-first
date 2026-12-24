'use strict';

// 工作流入口体量检查。模型每进一个工作流，先读入口文件和必读引用，读完才轮到真正的任务；
// 必读内容越大，留给任务的"聪明区"越小。脚本只核对事实：文件是否存在、行数和字节是否在预算内、
// 入口提到的引用是否都已归类。哪些引用算必读、预算定多少，由维护者在合同里决定。
//
// 用法：node scripts/lint-workflow-entry-budget.js        检查并输出报表，违规时退出码 1
//       node scripts/lint-workflow-entry-budget.js --json 只输出各技能的当前体量事实，用于定基线

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const CONTRACT_PATH = path.join(ROOT, 'src/cli/contracts/workflow-entry-budget.json');
const SKILLS_DIR = path.join(ROOT, 'skills');
const REFERENCE_MENTION = /references\/[\w./-]*\.md/g;

function measure(file) {
  const text = fs.readFileSync(file, 'utf8');
  return { lines: text.split('\n').length - (text.endsWith('\n') ? 1 : 0), bytes: Buffer.byteLength(text) };
}

function listFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(target) : [target];
  });
}

function mentionsIn(file) {
  if (!fs.existsSync(file)) return [];
  return [...new Set(fs.readFileSync(file, 'utf8').match(REFERENCE_MENTION) || [])].sort();
}

function skillFacts(skillDir) {
  const references = listFiles(path.join(skillDir, 'references'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => measure(file));
  const skillMd = measure(path.join(skillDir, 'SKILL.md'));
  const allMd = listFiles(skillDir)
    .filter((file) => file.endsWith('.md') && !path.relative(skillDir, file).split(path.sep).includes('evals'))
    .map((file) => measure(file));
  return {
    skill_md: skillMd,
    reference_pool: references.reduce((total, item) => ({ lines: total.lines + item.lines, bytes: total.bytes + item.bytes }), { lines: 0, bytes: 0 }),
    reference_files: references.length,
    total_md: allMd.reduce((total, item) => ({ lines: total.lines + item.lines, bytes: total.bytes + item.bytes }), { lines: 0, bytes: 0 }),
    total_md_files: allMd.length,
  };
}

function listSkills() {
  return fs.readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(SKILLS_DIR, entry.name, 'SKILL.md')))
    .map((entry) => path.join(SKILLS_DIR, entry.name))
    .sort();
}

// 合同里登记的是技能目录内的相对路径；越出技能目录的条目按违规处理，不读取。
function containedFile(skillDir, relative) {
  const root = path.resolve(skillDir);
  const target = path.resolve(root, relative);
  return target.startsWith(`${root}${path.sep}`) ? target : null;
}

function checkRoute(skillDir, skill, name, route, failures) {
  const label = `${skill}/${name}`;
  if (!Array.isArray(route.must_read) || !route.must_read.includes('SKILL.md')) {
    failures.push(`${label}: must_read 必须列出 SKILL.md`);
    return null;
  }
  const classified = new Set([...(route.must_read || []), ...(route.on_demand || [])]);
  let total = { lines: 0, bytes: 0 };
  for (const relative of route.must_read) {
    const file = containedFile(skillDir, relative);
    if (!file) {
      failures.push(`${label}: 路径越出技能目录 ${relative}`);
      continue;
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      failures.push(`${label}: 必读文件不存在 ${relative}`);
      continue;
    }
    const size = measure(file);
    total = { lines: total.lines + size.lines, bytes: total.bytes + size.bytes };
    for (const mention of mentionsIn(file)) {
      if (!classified.has(mention)) failures.push(`${label}: ${relative} 提到的 ${mention} 没有归类为必读或按需`);
    }
  }
  for (const relative of route.on_demand || []) {
    const file = containedFile(skillDir, relative);
    if (!file) {
      failures.push(`${label}: 路径越出技能目录 ${relative}`);
      continue;
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      failures.push(`${label}: 按需文件不存在 ${relative}`);
    }
  }
  if (total.lines > route.max_lines) failures.push(`${label}: 必读合计 ${total.lines} 行，超过预算 ${route.max_lines}`);
  if (total.bytes > route.max_bytes) failures.push(`${label}: 必读合计 ${total.bytes} 字节，超过预算 ${route.max_bytes}`);
  return total;
}

function lint(contract, skills = listSkills()) {
  const failures = [];
  const rows = [];
  const known = contract.skills || {};
  for (const skillDir of skills) {
    const skill = path.basename(skillDir);
    const facts = skillFacts(skillDir);
    const budget = known[skill];
    if (!budget) {
      failures.push(`${skill}: 合同里没有它的入口基线，新增技能需要先登记`);
    } else {
      if (facts.skill_md.lines > budget.skill_md_max_lines) failures.push(`${skill}: SKILL.md ${facts.skill_md.lines} 行，超过基线 ${budget.skill_md_max_lines}`);
      if (facts.skill_md.bytes > budget.skill_md_max_bytes) failures.push(`${skill}: SKILL.md ${facts.skill_md.bytes} 字节，超过基线 ${budget.skill_md_max_bytes}`);
      if (budget.total_md_max_bytes !== undefined) {
        if (!Number.isInteger(budget.total_md_max_bytes) || budget.total_md_max_bytes < 0) {
          failures.push(`${skill}: total_md_max_bytes 配置非法 ${String(budget.total_md_max_bytes)}`);
        } else if (facts.total_md.bytes > budget.total_md_max_bytes) {
          failures.push(`${skill}: 全包 Markdown ${facts.total_md.bytes} 字节，超过上限 ${budget.total_md_max_bytes}`);
        }
      }
    }
    const routes = (contract.routes && contract.routes[skill]) || {};
    const routeTotals = {};
    for (const [name, route] of Object.entries(routes)) {
      routeTotals[name] = checkRoute(skillDir, skill, name, route, failures);
    }
    rows.push({ skill, ...facts, routes: routeTotals });
  }
  for (const skill of Object.keys({ ...known, ...((contract.routes || {})) })) {
    if (!skills.some((skillDir) => path.basename(skillDir) === skill)) failures.push(`${skill}: 合同登记了它，但 skills/ 下没有对应的 SKILL.md`);
  }
  return { failures, rows };
}

function report(result) {
  for (const row of result.rows) {
    const failed = result.failures.some((failure) => failure.startsWith(`${row.skill}:`) || failure.startsWith(`${row.skill}/`));
    const routes = Object.entries(row.routes).map(([name, total]) => `${name}=${total ? total.lines : '?'}`).join(' ');
    console.log(`${failed ? 'FAIL' : 'OK  '} ${row.skill.padEnd(30)} SKILL.md ${String(row.skill_md.lines).padStart(4)} 行  引用池 ${String(row.reference_pool.lines).padStart(5)} 行 / ${row.reference_files} 个文件${routes ? `  必读: ${routes}` : ''}`);
  }
  for (const failure of result.failures) console.log(`  - ${failure}`);
  const routes = result.rows.reduce((count, row) => count + Object.keys(row.routes).length, 0);
  console.log(`workflow entry budget: ${result.rows.length} skills, ${routes} routes, ${result.failures.length} failures`);
}

// 读取仓库里的真实合同并检查，供命令行和测试共用。
function lintRepository() {
  return lint(JSON.parse(fs.readFileSync(CONTRACT_PATH, 'utf8')), listSkills());
}

function main() {
  const skills = listSkills();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(Object.fromEntries(skills.map((skillDir) => [path.basename(skillDir), skillFacts(skillDir)])), null, 2));
    return 0;
  }
  const result = lintRepository();
  report(result);
  return result.failures.length ? 1 : 0;
}

module.exports = { lint, lintRepository, listSkills, measure, mentionsIn, skillFacts };
if (require.main === module) process.exitCode = main();

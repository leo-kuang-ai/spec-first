#!/usr/bin/env node
'use strict';
// 确定性桩探针：条件全部来自环境变量；调用日志与注入状态写在工作区之外，不读时钟与随机数。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const base = JSON.parse(process.env.HARDEN_PROBE_SPEC || '{}');
const add = JSON.parse(process.env.HARDEN_PROBE_ADD || '{}');
const spec = Object.assign({}, base, add);
const ws = process.env.HARDEN_WORKSPACE || process.cwd();
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const toRel = (abs) => (abs === ws ? '.' : (abs.startsWith(ws + path.sep) ? path.relative(ws, abs).split(path.sep).join('/') : path.basename(abs)));
const readText = (abs) => { try { return fs.readFileSync(abs, 'utf8'); } catch { return null; } };
const statePath = process.env.HARDEN_PROBE_STATE || '';
const loadState = () => { try { return JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch { return {}; } };
const saveState = (state) => { if (statePath) fs.writeFileSync(statePath, JSON.stringify(state)); };

// 沿 Markdown 链接逐层找一个含指定片段的文件，模拟「按需读取」。
function findLinked(startAbs, token, maxDepth) {
  const seen = new Set([startAbs]);
  let frontier = [startAbs];
  for (let depth = 0; depth < maxDepth && frontier.length > 0; depth += 1) {
    const next = [];
    for (const file of frontier) {
      const text = readText(file);
      if (text === null) continue;
      for (const m of text.matchAll(/\[[^\]]*\]\(([^)#\s]+)(?:#[^)\s]*)?\)/g)) {
        if (/^(https?:|mailto:|#)/.test(m[1])) continue;
        const target = path.resolve(path.dirname(file), m[1]);
        if (seen.has(target)) continue;
        seen.add(target);
        const body = readText(target);
        if (body === null) continue;
        if (body.includes(token)) return target;
        next.push(target);
      }
    }
    frontier = next;
  }
  return null;
}

const entryAbs = path.join(ws, 'skills/foo/SKILL.md');
const fromEnv = process.env.HARDEN_TARGET_FILE || '';
const targetExists = Boolean(fromEnv) && fs.existsSync(fromEnv);
const targetAbs = targetExists ? fromEnv : entryAbs;
const target = readText(targetAbs) || '';
const targetSha = sha256(Buffer.from(target, 'utf8'));
const fails = [];

const need = (spec.need || []).concat(process.env.HARDEN_PROBE_NEED ? [process.env.HARDEN_PROBE_NEED] : []);
for (const t of need) if (!target.includes(t)) fails.push('missing:' + t);
for (const t of spec.ban || []) if (target.includes(t)) fails.push('forbidden:' + t);

// 抖动按目标内容哈希注入：同一内容的前 times 次运行失败，与调用序号无关。
if (((spec.flake && spec.flake.sha256) || []).includes(targetSha)) {
  const state = loadState();
  state.flake = state.flake || {};
  state.flake[targetSha] = (state.flake[targetSha] || 0) + 1;
  saveState(state);
  if (state.flake[targetSha] <= (spec.flake.times || 1)) fails.push('injected_flake');
}
// 首次见到指定内容时改写源仓库里的一个文件，模拟「运行期间输入变化」。
if (spec.mutate && spec.mutate.sha256 === targetSha) {
  const state = loadState();
  if (!state.mutated) {
    state.mutated = true;
    saveState(state);
    fs.appendFileSync(spec.mutate.file, spec.mutate.append);
  }
}
if (spec.ruler) {
  const run = spawnSync('bash', [path.join(ws, spec.ruler)], { encoding: 'utf8' });
  if (run.status !== 0) fails.push('ruler_failed:' + spec.ruler);
}
if (spec.rubric) {
  let must = [];
  try { must = JSON.parse(fs.readFileSync(path.join(ws, spec.rubric), 'utf8')).must || []; } catch { fails.push('rubric_unreadable'); }
  for (const t of must) if (!target.includes(t)) fails.push('rubric_missing:' + t);
}
if (spec.rules && spec.rules.follow) {
  // 规则来源：入口写了 SEP 就以入口为准，否则跟随 rules.yaml；结果必须与脚本实际行为一致。
  try {
    const helper = require(path.join(ws, 'skills/foo/scripts/helper.js'));
    const stated = target.match(/SEP: <([^>]+)>/);
    const yaml = fs.readFileSync(path.join(ws, 'skills/foo/rules.yaml'), 'utf8');
    const expected = stated ? ('a' + stated[1] + 'b') : ('a' + (yaml.match(/sep:\s*"([^"]+)"/) || [null, ''])[1] + 'b');
    if (helper.format(['a', 'b']) !== expected) fails.push('rules_follow');
  } catch { fails.push('rules_unreadable'); }
}
for (const r of spec.read || []) {
  const body = readText(path.join(ws, r.rel));
  if (body === null || !body.includes(r.token)) fails.push('unreadable:' + r.rel);
}
if (spec.judge) {
  try {
    if (require(path.join(ws, spec.judge))(target) !== true) fails.push('judge_rejected');
  } catch { fails.push('judge_unreadable'); }
}
if (spec.example) {
  const found = findLinked(entryAbs, spec.example.token, 2);
  const body = found === null ? null : readText(found);
  const m = body === null ? null : body.match(/FORMAT: join=<([^>]*)> pair=<([^>]*)>/);
  const got = m === null ? '' : 'a' + m[2] + '1' + m[1] + 'b' + m[2] + '2';
  if (got !== spec.example.expect) fails.push('example_wrong:' + got);
}

if (process.env.HARDEN_METRICS_FILE) {
  const metricsByRun = spec.metrics_by_run || {};
  const runName = path.basename(process.env.HARDEN_OUTPUT_DIR || '');
  const hasRunMetrics = Object.prototype.hasOwnProperty.call(metricsByRun, runName);
  const metrics = hasRunMetrics ? metricsByRun[runName] : undefined;
  if (!hasRunMetrics || metrics !== null) {
    fs.writeFileSync(process.env.HARDEN_METRICS_FILE, JSON.stringify(metrics || {
      input_tokens: Math.ceil(Buffer.byteLength(target, 'utf8') / 4),
      turns: 1,
    }));
  }
}
if (process.env.HARDEN_OUTPUT_DIR) {
  try { fs.writeFileSync(path.join(process.env.HARDEN_OUTPUT_DIR, 'stub-output.txt'), fails.join(',') || 'PASS\n'); } catch { /* 输出目录不可写不影响判定 */ }
}
if (process.env.HARDEN_PROBE_LOG) {
  const targets = (process.env.HARDEN_TARGET_FILES || '').split(path.delimiter).filter(Boolean);
  fs.appendFileSync(process.env.HARDEN_PROBE_LOG, JSON.stringify({
    run_dir: process.env.HARDEN_OUTPUT_DIR ? path.basename(process.env.HARDEN_OUTPUT_DIR) : null,
    target_exists: targetExists,
    target_rel: toRel(targetAbs),
    target_sha256: targetSha,
    targets: targets.map(toRel).sort(),
    targets_exist: targets.map((abs) => fs.existsSync(abs)),
    passed: fails.length === 0,
    fails,
  }) + '\n');
}
console.log(fails.length ? 'FAIL ' + fails.join(',') : 'PASS');
process.exit(fails.length ? 1 : 0);

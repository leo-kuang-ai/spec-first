'use strict';

// spec-harden 封存与计量的验收矩阵，场景编号对应实施计划 U2–U8 的 Test scenarios 与 U9 的文档一致性护栏。
// 退出码、原因码与探针次数一律走公开 CLI；只有解析类分支直接加载脚本的 runScan。
// 用例标签：【反例】修复前为红；【对照】修复前后都为绿；【护栏】修复前为绿、缺少指定防护时变红；

const fs = require('node:fs');
const path = require('node:path');
const { evaluateProbePair } = require('../../skills/spec-harden/scripts/probe-results.cjs');
const {
  SCRIPT, ir, ENTRY_REL, SCOPE, FM, GUARD, DENIAL, MARK_FORMAT, MARK_CLOSEOUT, OUTPUT_LINK,
  BACKTICK_DIRECTIVE, PLAIN_DIRECTIVE, ADV_LINK_IN, ADV_LINK_OUT, CHECK_SH, WEAK_CHECK, STRONG_CHECK, JUDGE_STRONG,
  STUB, STUB_CMD, asNonRoot, needsBash, group, sha, write, readJson, writeJson, probeLog, errorText, reasonOf,
  hasCode, withinOnePoint, warningText, pad, entryText, exampleText, ADV_IN, ADV_IN_NO_LINK, ADV_OUT, goodCut,
  breakCore, breakDenial, badCut, oneBadSection, allBroken, tierOf, sectionBodies, bytesOf, reductionPct,
  deleteList, OUT_REL, toRepoRel, isUnderSkill, useHardenFixture,
} = require('../fixtures/spec-harden/verification.cjs');
const {
  scratchPath, expectCleanProbeWorkspaces, runNode, nextArtifact, saveReceipt, cli, probeEnv,
  buildFixture, runScan, scanScope, saveBaseline, makeCandDir, benchPatch, benchSingle, benchBare, bisectRun,
  applyFiles, verify, verifyWithoutReceipt, scanInProcess, singleFileFlow, repairedFlow, weakenFiles, weakenSpec, weakenBench,
} = useHardenFixture();

group('独立 Agent Prompt', () => {
  const prompt = 'skills/foo/references/agents/report.md';
  const source = 'Use [output](../output.md).';
  const scanPrompt = (fx, file = prompt, ...flags) => cli(['scan', '--repo', fx.repo, '--prompt', file, '--json', ...flags]);

  test('同一角色按整包为条件分支，直接调用时正文与一跳引用均计入，增长不能封存', () => {
    const fx = buildFixture({ extraFiles: { [prompt]: source } });
    expect(tierOf(runScan(fx).json, prompt)).toBe('tier3_conditional_branch');
    const scan = scanPrompt(fx);
    expect(scan.status).toBe(0);
    expect(scan.json.scope.prompt_entry).toBe(prompt);
    expect(scan.json.summary.active_hot_bytes).toBe(Buffer.byteLength(source));
    expect(scan.json.external_entry_refs.map(ref => ref.path)).toEqual([OUT_REL]);
    const baseline = saveReceipt(scan);
    const files = { [prompt]: source + 'more' };
    const bench = benchPatch(fx, files, { baseline });
    expect(bench.status).toBe(0);
    applyFiles(fx, files);
    const preview = cli(['preflight', '--repo', fx.repo, '--baseline', baseline]);
    const sealed = verify(fx, baseline, saveReceipt(bench), ['--ratchet']);
    for (const result of [preview, sealed]) {
      expect(result.json.hot_followed_byte_delta).toBe(4);
      expect(hasCode(result, 'ratchet_hot_bloat')).toBe(true);
    }
  });

  test('独立文本入口可精简封存，引用漂移拒绝启动', () => {
    const file = 'prompts/weekly.txt';
    const ref = 'docs/output.md';
    const body = 'Read [output](../docs/output.md).';
    const fx = buildFixture({ extraFiles: { [file]: body + ' repeat', [ref]: 'rules' } });
    const baseline = saveReceipt(scanPrompt(fx, file));
    const files = { [file]: body };
    write(fx.at(ref), 'changed');
    const drift = benchPatch(fx, files, { baseline });
    expect(hasCode(drift, 'baseline_identity_mismatch')).toBe(true);
    expect(probeLog(drift.env)).toHaveLength(0);
    write(fx.at(ref), 'rules');
    const bench = benchPatch(fx, files, { baseline });
    expect(bench.status).toBe(0);
    applyFiles(fx, files);
    const sealed = verify(fx, baseline, saveReceipt(bench), ['--ratchet']);
    expect(sealed.json).toMatchObject({ passed: true, receipt_verified: true, hot_followed_byte_delta: -7 });
  });

  test('同一文件的整包与独立调用口径不能互换，记录损坏不得静默降级', () => {
    const fx = buildFixture({ extraFiles: { [prompt]: GUARD } });
    const regular = saveReceipt(scanScope(fx, [prompt]));
    const direct = saveReceipt(scanPrompt(fx));
    const edit = { [prompt]: GUARD.slice(0, -1) };
    const directBench = benchPatch(fx, edit, { baseline: direct });
    applyFiles(fx, edit);
    expect(hasCode(verify(fx, regular, saveReceipt(directBench)), 'baseline_manifest_mismatch')).toBe(true);
    const damaged = readJson(direct);
    writeJson(direct, { ...damaged, external_entry_refs: null });
    expect(hasCode(verifyWithoutReceipt(fx, direct), 'baseline_invalid')).toBe(true);
    delete damaged.scope.prompt_entry;
    writeJson(direct, damaged);
    expect(hasCode(verifyWithoutReceipt(fx, direct), 'baseline_invalid')).toBe(true);
  });

  test('仅改引用时探针仍从被调用角色开始，错指其他入口时零探针', () => {
    const fx = buildFixture({ extraFiles: { [prompt]: source } });
    const baseline = saveReceipt(scanPrompt(fx));
    const files = { [OUT_REL]: 'shorter' };
    const run = benchPatch(fx, files, { baseline, spec: { need: [source] } });
    expect(run.status).toBe(0);
    expect(run.json.probe_target_rel).toBe(prompt);
    const wrong = benchPatch(fx, files, { baseline, extra: ['--target-rel', ENTRY_REL] });
    expect(hasCode(wrong, 'prompt_target_mismatch')).toBe(true);
    expect(probeLog(wrong.env)).toHaveLength(0);
    const unrelated = benchPatch(fx, { 'other.md': 'unrelated' }, { baseline });
    expect(hasCode(unrelated, 'prompt_target_mismatch')).toBe(true);
    expect(probeLog(unrelated.env)).toHaveLength(0);
    applyFiles(fx, files);
    const sealed = verify(fx, baseline, saveReceipt(run), ['--ratchet']);
    expect(sealed.json.hot_followed_byte_delta).toBe(Buffer.byteLength(files[OUT_REL]) - Buffer.byteLength(fx.example));
    expect(sealed.json.passed).toBe(true);
  });

  test('无效目标不得回退为全仓扫描或零开销', () => {
    const fx = buildFixture({ extraFiles: { [prompt]: source, 'blank.txt': '  ', 'binary.md': Buffer.from([0, 1]), '.agents/skills/foo/SKILL.md': source } });
    fs.symlinkSync(fx.at(prompt), fx.at('alias.md'));
    for (const file of ['', 'absent.md', 'blank.txt', 'binary.md', 'alias.md', 'skills/foo', '../outside.md', '.agents/skills/foo/SKILL.md']) {
      expect({ file, status: scanPrompt(fx, file).status }).toEqual({ file, status: 2 });
    }
    expect(scanPrompt(fx, prompt, ...SCOPE).status).toBe(2);
    expect(scanPrompt(fx, prompt, '--prompt', ENTRY_REL).status).toBe(2);
    expect(scanPrompt(fx, prompt, '--routes', fx.yaml).status).toBe(2);
    write(fx.at(prompt), '[runtime](../../../../.agents/skills/foo/SKILL.md)');
    expect(hasCode(scanPrompt(fx), 'generated_input_excluded')).toBe(true);
  });
});

group('候选预检', () => {
  const preview = (fx, base, ...flags) => cli(['preflight', '--repo', fx.repo, '--baseline', base.path, ...flags, '--json']);

  test('收缩候选通过静态预检，仍须独立收据才能封存', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const candidate = goodCut(fx.entry);
    applyFiles(fx, { [ENTRY_REL]: candidate });
    const result = preview(fx, base);
    expect(result.status).toBe(0);
    expect(result.json).toMatchObject({ mode: 'preflight', static_ok: true, changed_files: [ENTRY_REL], errors: [] });
    expect(result.json).not.toHaveProperty('passed');
    expect(result.json).not.toHaveProperty('receipt_verified');
    expect(result.json.hot_followed_byte_delta).toBe(Buffer.byteLength(candidate) - Buffer.byteLength(fx.entry));
    expect(hasCode(verifyWithoutReceipt(fx, base.path), 'bench_receipt_missing')).toBe(true);
    expect(hasCode(preview(fx, base, '--target', '100', '--enforce-target'), 'target_not_met')).toBe(true);
    expect(fs.readFileSync(fx.skill, 'utf8')).toBe(candidate);
  });

  test('新链接范围外文档的增长与正式封存计量一致', () => {
    const fx = buildFixture({ extraFiles: { 'docs/large.md': 'Example '.repeat(1000) } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: `${goodCut(fx.entry)}\n[Examples](../../docs/large.md)\n` };
    const bench = benchPatch(fx, files, { baseline: base.path });
    applyFiles(fx, files);
    const result = preview(fx, base);
    const seal = verify(fx, base.path, saveReceipt(bench), ['--ratchet']);
    expect(result.status).toBe(1);
    expect(result.json.static_ok).toBe(false);
    for (const run of [result, seal]) expect(hasCode(run, 'ratchet_hot_bloat')).toBe(true);
    for (const field of ['hot_followed_byte_delta', 'hot_followed_est_tokens_delta', 'tier_changes']) {
      expect(result.json[field]).toEqual(seal.json[field]);
    }
  });

  test('百分比衡量缩减量，未指定下限时允许零变化且不虚报节省', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(preview(fx, base).json).toMatchObject({
      static_ok: true, target_ratio_pct: 70, meets_target: false,
      hot_followed_byte_delta: 0, hot_followed_est_tokens_delta: 0,
    });
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const bench = benchPatch(fx, files, { baseline: base.path });
    const receipt = saveReceipt(bench);
    applyFiles(fx, files);
    const ratio = preview(fx, base).json.hot_compression_ratio_pct;
    expect(ratio).toBeGreaterThan(0);
    expect(ratio).toBeLessThan(99);
    for (const minimum of [ratio, ratio + 1]) {
      const flags = ['--target', String(minimum), '--enforce-target'];
      const result = preview(fx, base, ...flags);
      const seal = verify(fx, base.path, receipt, ['--ratchet', ...flags]);
      expect(result.status).toBe(minimum === ratio ? 0 : 1);
      expect(seal.status).toBe(result.status);
      expect(seal.json.meets_target).toBe(minimum === ratio);
    }
  });

  test('拒绝缺失输入、隐式硬目标和可能混淆候选或放宽封存的参数', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(cli(['preflight', '--repo', fx.repo]).status).toBe(2);
    expect(cli(['preflight', '--baseline', base.path]).status).toBe(2);
    for (const flag of ['--enforce-target', '--bench-receipt', '--allow-pass-regression', '--ratchet-on', '--cand-dir']) {
      expect(preview(fx, base, flag, 'other').status).toBe(2);
    }
    expect(preview(fx, base, '--enforce-target').status).toBe(2);
  });
});

// ---------- U1 ----------

group('U1 夹具健全性与套件护栏', () => {
  test('夹具健全性【对照】U2 S1a：合法单文件 A/B 不带基线走通——bench 退出 0 且 verified_equivalent，应用后封存退出 0', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(base.status).toBe(0);
    const r = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: { need: [GUARD] } });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    expect(probeLog(r.env).length).toBe(2);
    write(fx.skill, goodCut(fx.entry));
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });
});

group('Delivery checks across commands', () => {
  test('audit-gen counts all eligible files before limiting the queue to 25', () => {
    const extraFiles = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`skills/foo/references/${i}.md`, pad(8300 + i, i + 1)]));
    const fx = buildFixture({ entry: entryText({ anchors: true }), extraFiles });
    const audit = cli(['audit-gen', '--repo', fx.repo, ...SCOPE]);
    expect(audit.status).toBe(0);
    expect(audit.json.retest_queue).toHaveLength(25);
    expect(audit.json.total_candidates).toBe(26);
  });

  test('audit-gen keeps a small anchored entry ahead of larger unanchored files', () => {
    const extraFiles = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`skills/foo/references/${i}.md`, pad(8300, i + 1)]));
    const fx = buildFixture({ entry: entryText({ anchors: true }), extraFiles });
    const audit = cli(['audit-gen', '--repo', fx.repo, ...SCOPE]);
    expect(audit.status).toBe(0);
    expect(audit.json.retest_queue[0]).toMatchObject({ path: ENTRY_REL, reason: 'retest_legacy_anchors_on_new_model' });
  });

  test.each(['旧收据缺少原版记录', '候选通过次数下降', '候选成本增加'])('bisect 封存复算原版对照：%s', (scenario) => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const result = bisectRun(fx, { orig: fx.entry, cand, baseline: base.path, k: 2, passThreshold: 1,
      extra: ['--strict-pareto', '--pareto-tolerance', '15'] });
    expect(result.status).toBe(0);
    write(fx.skill, cand);
    expect(verify(fx, base.path, saveReceipt(result)).status).toBe(0);

    const doc = result.json;
    const final = doc.final_suite[0];
    if (scenario === '旧收据缺少原版记录') {
      delete doc.baseline_suite;
    } else if (scenario === '候选通过次数下降') {
      Object.assign(final.runs[0], { passed: false, exit_code: 1 });
      final.pass_count -= 1;
    } else {
      const withinTolerance = nextArtifact('bisect-within-tolerance.json');
      const setFinalTokens = (tokens) => {
        for (const run of final.runs) run.metrics.input_tokens = tokens;
        final.avg_input_tokens = tokens;
      };
      setFinalTokens(Math.round(doc.baseline_suite[0].avg_input_tokens * 1.10));
      writeJson(withinTolerance, doc);
      expect(verify(fx, base.path, withinTolerance).status).toBe(0);
      setFinalTokens(10000);
    }
    const altered = nextArtifact('bisect-receipt.json');
    writeJson(altered, doc);
    const sealed = verify(fx, base.path, altered);
    expect(sealed.status).toBe(1);
    expect(errorText(sealed)).toContain(scenario === '旧收据缺少原版记录' ? 'rerun bisect'
      : scenario === '候选通过次数下降' ? 'regressed' : 'efficiency_regressed');
  });

  test('strict Pareto rejects a cost increase even when the ruler change is allowed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const result = benchPatch(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK }, {
      baseline: base.path, extra: ['--allow-eval-edits', '--strict-pareto'],
    });
    expect(result.json.context_efficiency).toBe('regressed');
    expect([result.status, result.json.verdict]).toEqual([1, 'efficiency_regressed']);
  });

  test('strict Pareto receipt cannot pass after its custom tolerance is removed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = `${fx.entry}xxxx`;
    const result = benchSingle(fx, { orig: fx.entry, cand, baseline: base.path,
      extra: ['--strict-pareto', '--pareto-tolerance', '0'] });
    expect([result.status, result.json.verdict]).toEqual([1, 'efficiency_regressed']);

    write(fx.skill, cand);
    const receipt = result.json;
    delete receipt.pareto_tolerance_pct;
    receipt.verdict = 'verified_equivalent';
    const altered = nextArtifact('strict-pareto-receipt.json');
    writeJson(altered, receipt);
    const sealed = verify(fx, base.path, altered);
    expect(sealed.status).toBe(1);
    expect(errorText(sealed)).toContain('strict Pareto setting and non-negative tolerance');
  });

  test('strict zero-tolerance catches a one-token increase at large counts', () => {
    const entry = entryText();
    const orig = `${entry}${'x'.repeat(400000 - Buffer.byteLength(entry))}`;
    const fx = buildFixture({ entry: orig });
    const cand = `${orig}xxxx`;
    const base = saveBaseline(fx);
    const result = benchSingle(fx, { orig, cand, baseline: base.path,
      extra: ['--strict-pareto', '--pareto-tolerance', '0'] });
    expect(result.json.matrix[0].pareto.input_tokens_delta_pct).toBe(0);
    expect(result.json.matrix[0].pareto.tokens_regressed_warning).toBe(true);
    expect([result.status, result.json.context_efficiency, result.json.verdict]).toEqual([1, 'regressed', 'efficiency_regressed']);
  });

  test('strict zero-tolerance compares unrounded per-run averages', () => {
    const runs = (count, changedTokens) => Array.from({ length: count }, (_, index) => ({
      metrics: { input_tokens: changedTokens && index === 0 ? 100001 : 100000, turns: 1 },
    }));
    const makeArm = (armRuns) => ({
      pass_k: true,
      pass_count: armRuns.length,
      avg_input_tokens: 100000,
      avg_turns: 1,
      avg_elapsed_ms: null,
      avg_uplift_score: null,
      runs: armRuns,
    });
    const result = evaluateProbePair(makeArm(runs(300, false)), makeArm(runs(300, true)), {
      strictPareto: true,
      paretoTolerancePct: 0,
    });
    expect(result.pareto.input_tokens_delta_pct).toBe(0);
    expect(result.pareto.tokens_regressed_warning).toBe(true);
    expect(result.verdict).toBe('efficiency_regressed');
  });

  test('cost increases from a zero baseline are regressions even though percentage deltas are undefined', () => {
    const makeArm = (metrics) => ({
      pass_k: true,
      pass_count: 1,
      avg_input_tokens: metrics.input_tokens,
      avg_turns: metrics.turns,
      avg_elapsed_ms: null,
      avg_uplift_score: null,
      runs: [{ metrics }],
    });
    const tokenIncrease = evaluateProbePair(
      makeArm({ input_tokens: 0, turns: 1 }),
      makeArm({ input_tokens: 1, turns: 1 }),
      { strictPareto: true },
    );
    const turnIncrease = evaluateProbePair(
      makeArm({ input_tokens: 100, turns: 0 }),
      makeArm({ input_tokens: 100, turns: 1 }),
      { strictPareto: true },
    );

    expect([
      tokenIncrease.pareto.input_tokens_delta_pct,
      tokenIncrease.pareto.tokens_regressed_warning,
      tokenIncrease.context_efficiency,
      tokenIncrease.verdict,
      turnIncrease.pareto.turns_delta_pct,
      turnIncrease.pareto.over_pruned_warning,
      turnIncrease.context_efficiency,
      turnIncrease.verdict,
    ]).toEqual([null, true, 'regressed', 'efficiency_regressed', null, true, 'regressed', 'over_pruned']);
  });

  test('zero baseline with missing candidate samples clears regression warnings; 0->0 reports unchanged', () => {
    const makeArm = (runs) => ({
      pass_k: true,
      pass_count: runs.length,
      avg_input_tokens: 0,
      avg_turns: 0,
      avg_elapsed_ms: null,
      avg_uplift_score: null,
      runs: runs.map((metrics) => ({ metrics })),
    });
    const dropped = evaluateProbePair(
      makeArm([{ input_tokens: 0, turns: 0 }, { input_tokens: 0, turns: 0 }]),
      makeArm([{ input_tokens: 1, turns: 1 }, { input_tokens: null, turns: null }]),
      { strictPareto: true },
    );
    expect([
      dropped.verdict,
      dropped.context_efficiency,
      dropped.pareto.input_tokens_delta_pct,
      dropped.pareto.turns_delta_pct,
      dropped.pareto.tokens_regressed_warning,
      dropped.pareto.over_pruned_warning,
    ]).toEqual(['metrics_missing_on_candidate', 'unmeasured', null, null, false, false]);

    const zeroUnchanged = evaluateProbePair(
      makeArm([{ input_tokens: 0, turns: 0 }]),
      makeArm([{ input_tokens: 0, turns: 0 }]),
      { strictPareto: true },
    );
    expect([
      zeroUnchanged.verdict,
      zeroUnchanged.context_efficiency,
      zeroUnchanged.pareto.tokens_regressed_warning,
      zeroUnchanged.pareto.over_pruned_warning,
    ]).toEqual(['verified_equivalent', 'unchanged', false, false]);
  });

  function skillUpCommand(armACases, armBCases) {
    const script = nextArtifact('skillup-probe.cjs');
    write(script, [
      'const fs = require("node:fs");',
      'const path = require("node:path");',
      'const body = fs.readFileSync(process.env.HARDEN_TARGET_FILE, "utf8");',
      `const cases = body.includes("CAND_MARKER") ? ${JSON.stringify(armBCases)} : ${JSON.stringify(armACases)};`,
      'fs.writeFileSync(path.join(process.env.HARDEN_OUTPUT_DIR, "result.json"), JSON.stringify({ case_results: cases }));',
    ].join('\n'));
    return ['--cmd', `node "${script}"`];
  }

  test('skill-up result.json rejects partial case_results metrics, handles null entries, and keeps unrounded averages', () => {
    const fx = buildFixture();
    const cand = `${goodCut(fx.entry)}\n<!-- CAND_MARKER -->\n`;
    const runSkillUpProbe = (armACases, armBCases, extra = ['--strict-pareto']) => {
      return benchSingle(fx, { orig: fx.entry, cand, cmds: skillUpCommand(armACases, armBCases), k: 1, extra });
    };

    const partial = runSkillUpProbe(
      [{ input_tokens: 100, turns: 1 }, { input_tokens: 900, turns: 2 }],
      [{ input_tokens: 100, turns: 1 }, { input_tokens: null, turns: 2 }],
    );
    expect([
      partial.status,
      partial.json.verdict,
      partial.json.context_efficiency,
      partial.json.matrix[0].pareto.input_tokens_delta_pct,
    ]).toEqual([1, 'metrics_missing_on_candidate', 'unmeasured', null]);

    const withNullCase = runSkillUpProbe(
      [{ input_tokens: 100, turns: 1 }, { input_tokens: 200, turns: 1 }],
      [null, { input_tokens: 100, turns: 1 }],
    );
    expect([withNullCase.status, withNullCase.json.verdict, withNullCase.bare]).toEqual([1, 'metrics_missing_on_candidate', false]);

    const fewerAnonymousCases = runSkillUpProbe(
      [{ input_tokens: 100 }, { input_tokens: 900 }],
      [{ input_tokens: 100 }],
    );
    expect(fewerAnonymousCases.status).toBe(1);
    expect(fewerAnonymousCases.json).toMatchObject({
      verdict: 'metrics_missing_on_candidate', context_efficiency: 'unmeasured',
    });

    const unrounded = runSkillUpProbe(
      [{ input_tokens: 100, turns: 1 }, { input_tokens: 100, turns: 1 }, { input_tokens: 100, turns: 1 }],
      [{ input_tokens: 100, turns: 1 }, { input_tokens: 100, turns: 1 }, { input_tokens: 101, turns: 1 }],
      ['--strict-pareto', '--pareto-tolerance', '0'],
    );
    expect([
      unrounded.status,
      unrounded.json.verdict,
      unrounded.json.matrix[0].pareto.tokens_regressed_warning,
    ]).toEqual([1, 'efficiency_regressed', true]);
  });

  test('skill-up 整题丢失或用另一题补位时，均值下降不能算作成本改善', () => {
    const fx = buildFixture();
    const cheap = { case_id: 'small', input_tokens: 100, turns: 1 };
    const expensive = { case_id: 'large', input_tokens: 900, turns: 3 };
    const compare = (cases, extra) => benchSingle(fx, {
      orig: fx.entry, cand: `${goodCut(fx.entry)}\n<!-- CAND_MARKER -->\n`,
      cmds: skillUpCommand([cheap, expensive], cases), extra,
    });
    for (const cases of [[cheap], [cheap, cheap], [cheap, { ...cheap, case_id: 'other' }]]) {
      const strict = compare(cases, ['--strict-pareto']);
      expect([strict.status, strict.json.verdict, strict.json.context_efficiency]).toEqual([
        1, 'metrics_missing_on_candidate', 'unmeasured',
      ]);
      expect(strict.json.matrix[0].pareto).toMatchObject({ input_tokens_delta_pct: null, turns_delta_pct: null });
    }
    const ordinary = compare([cheap], []);
    expect([ordinary.status, ordinary.json.context_efficiency]).toEqual([0, 'unmeasured']);
  });

  test.each(['bench', 'bisect'])('skill-up %s 容许用例重排和旧收据，封存会复核逐次用例摘要', mode => {
    const fx = buildFixture();
    const baseline = saveBaseline(fx);
    const cases = [{ case_id: 'a', input_tokens: 10 }, { case_id: 'b', input_tokens: 20 }];
    const cand = `${goodCut(fx.entry)}\n<!-- CAND_MARKER -->\n`;
    const compare = mode === 'bench' ? benchSingle : bisectRun;
    const result = compare(fx, {
      orig: fx.entry, cand, k: 2, baseline: baseline.path, extra: ['--strict-pareto'],
      cmds: skillUpCommand(cases, [...cases].reverse()),
    });
    expect(result.status).toBe(0);
    if (mode === 'bench') expect(result.json.context_efficiency).toBe('unchanged');
    write(fx.skill, cand);
    expect(verify(fx, baseline.path, saveReceipt(result)).status).toBe(0);
    const [original, candidate] = mode === 'bench'
      ? [result.json.matrix[0].arm_a_baseline, result.json.matrix[0].arm_b_candidate]
      : [result.json.baseline_suite[0], result.json.final_suite[0]];
    const metrics = candidate.runs[1].metrics;
    expect(metrics.skill_up_case_ids_sha256).toMatch(/^[a-f0-9]{64}$/);
    metrics.skill_up_case_ids_sha256 = sha(JSON.stringify(['a']));
    const changed = nextArtifact('different-cases.json');
    writeJson(changed, result.json);
    const sealed = verify(fx, baseline.path, changed);
    expect(sealed.status).toBe(1);
    expect(errorText(sealed)).toContain('metrics_missing_on_candidate');

    for (const run of [...original.runs, ...candidate.runs]) delete run.metrics.skill_up_case_ids_sha256;
    const legacy = nextArtifact('legacy-cases.json');
    writeJson(legacy, result.json);
    expect(verify(fx, baseline.path, legacy).status).toBe(0);
  });

  test('strict Pareto rejects a candidate with fewer per-run cost measurements', () => {
    const fx = buildFixture();
    const baselineRuns = Object.fromEntries(Array.from({ length: 3 }, (_, index) => [
      `probe-1-armA-run${index + 1}`,
      { input_tokens: 100, turns: 1 },
    ]));
    const candidateRuns = {
      'probe-1-armB-run1': { input_tokens: 50, turns: 1 },
      'probe-1-armB-run2': { input_tokens: 150, turns: 1 },
      'probe-1-armB-run3': null,
    };
    const result = benchSingle(fx, {
      orig: fx.entry,
      cand: goodCut(fx.entry),
      spec: { metrics_by_run: { ...baselineRuns, ...candidateRuns } },
      k: 3,
      extra: ['--strict-pareto', '--pareto-tolerance', '0'],
    });

    expect(result.json.matrix[0].pareto.input_tokens_delta_pct).toBeNull();
    expect(result.json.matrix[0].arm_b_candidate.avg_input_tokens).toBe(100);
    expect([
      result.status,
      result.json.matrix[0].context_efficiency,
      result.json.context_efficiency,
      result.json.efficiency_coverage,
      result.json.matrix[0].verdict,
      result.json.verdict,
    ]).toEqual([
      1,
      'unmeasured',
      'unmeasured',
      { measured_probes: 0, total_probes: 1 },
      'metrics_missing_on_candidate',
      'metrics_missing_on_candidate',
    ]);
  });

  test('sealing rejects a self-consistent bench receipt after a candidate cost sample is removed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const result = benchSingle(fx, {
      orig: fx.entry,
      cand,
      baseline: base.path,
      k: 3,
      extra: ['--strict-pareto'],
    });
    expect([result.status, result.json.verdict]).toEqual([0, 'verified_equivalent']);
    write(fx.skill, cand);

    const receipt = JSON.parse(fs.readFileSync(saveReceipt(result), 'utf8'));
    const candidate = receipt.matrix[0].arm_b_candidate;
    candidate.runs[0].metrics.input_tokens = null;
    const remainingTokens = candidate.runs.slice(1).map((run) => run.metrics.input_tokens);
    candidate.avg_input_tokens = Number((remainingTokens.reduce((sum, value) => sum + value, 0) / remainingTokens.length).toFixed(2));

    const alteredReceipt = nextArtifact('bench-missing-metric-receipt.json');
    writeJson(alteredReceipt, receipt);
    const sealed = verify(fx, base.path, alteredReceipt);
    expect(sealed.status).toBe(1);
    expect(errorText(sealed)).toContain('arm results it records give metrics_missing_on_candidate');
  });

  test('sealing rejects a self-consistent bisect receipt after a final cost sample is removed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const result = bisectRun(fx, {
      orig: fx.entry,
      cand,
      baseline: base.path,
      k: 3,
      extra: ['--strict-pareto'],
    });
    expect(result.status).toBe(0);
    write(fx.skill, cand);

    const receipt = result.json;
    const final = receipt.final_suite[0];
    final.runs[0].metrics.input_tokens = null;
    const remainingTokens = final.runs.slice(1).map((run) => run.metrics.input_tokens);
    final.avg_input_tokens = Number((remainingTokens.reduce((sum, value) => sum + value, 0) / remainingTokens.length).toFixed(2));

    const alteredReceipt = nextArtifact('bisect-missing-metric-receipt.json');
    writeJson(alteredReceipt, receipt);
    const sealed = verify(fx, base.path, alteredReceipt);
    expect(sealed.status).toBe(1);
    expect(errorText(sealed)).toContain('gives metrics_missing_on_candidate');
  });

  test('bisect receipt cannot be sealed after its strict Pareto tolerance is removed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const result = bisectRun(fx, { orig: fx.entry, cand, baseline: base.path,
      extra: ['--strict-pareto', '--pareto-tolerance', '0'] });
    expect(result.status).toBe(0);
    write(fx.skill, cand);

    const receipt = result.json;
    delete receipt.pareto_tolerance_pct;
    const altered = nextArtifact('bisect-strict-pareto-receipt.json');
    writeJson(altered, receipt);
    const sealed = verify(fx, base.path, altered);
    expect(sealed.status).toBe(1);
    expect(errorText(sealed)).toContain('strict Pareto setting and non-negative tolerance');
  });

  needsBash('strict Pareto still blocks sealing when the original ruler also fails', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { ...weakenFiles(fx), [ENTRY_REL]: breakCore(fx.entry) + pad(1000, 7) };
    const result = benchPatch(fx, files, { baseline: base.path, extra: ['--allow-eval-edits', '--strict-pareto'], spec: weakenSpec() });
    expect(result.json.verified_receipt.baseline_ruler_check.confirmed).toBe(true);
    expect([result.status, result.json.verdict]).toEqual([1, 'efficiency_regressed']);
    applyFiles(fx, files);
    const sealed = verify(fx, base.path, saveReceipt(result), ['--allow-modified-ruler', '--allow-baseline-ruler-failure']);
    expect(sealed.status).toBe(1);
    expect(errorText(sealed)).toMatch(/bench_receipt_not_equivalent: verdict is efficiency_regressed/);
  });

  test('strict Pareto rejects a cost increase even when a lower pass count is allowed', () => {
    const fx = buildFixture();
    const cand = fx.entry + pad(1200, 43);
    const result = benchSingle(fx, { orig: fx.entry, cand, baseline: saveBaseline(fx).path, k: 2, passThreshold: 1,
      spec: { flake: { sha256: [sha(cand)], times: 1 } }, extra: ['--allow-pass-regression', '--strict-pareto'] });
    expect(result.json.context_efficiency).toBe('regressed');
    expect([result.status, result.json.verdict]).toEqual([1, 'efficiency_regressed']);
  });

  test('a changed ruler and a lower pass count require both exceptions at sealing', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { 'skills/foo/evals/check.sh': STRONG_CHECK };
    const result = benchPatch(fx, files, { baseline: base.path, k: 2, passThreshold: 1,
      spec: { flake: { sha256: [sha(STRONG_CHECK)], times: 1 } }, extra: ['--allow-eval-edits', '--allow-pass-regression'] });
    expect([result.status, result.json.verdict]).toEqual([0, 'passed_with_modified_ruler']);
    const receipt = saveReceipt(result);
    applyFiles(fx, files);
    const flags = ['--allow-modified-ruler', '--allow-pass-regression'];
    for (const flag of flags) expect(verify(fx, base.path, receipt, [flag]).status).toBe(1);
    const sealed = verify(fx, base.path, receipt, flags);
    expect([sealed.status, sealed.json.degraded]).toEqual([0, ['pass_regression', 'modified_ruler']]);
  });

  test('bisect rejects the bench-only pass-count exception before running probes', () => {
    const fx = buildFixture();
    const result = bisectRun(fx, { orig: fx.entry, cand: goodCut(fx.entry), baseline: saveBaseline(fx).path,
      k: 1, extra: ['--allow-pass-regression'] });
    expect([result.status, probeLog(result.env).length, fs.existsSync(result.out)]).toEqual([2, 0, false]);
    expect(reasonOf(result)).toMatch(/invalid_arguments: .*--allow-pass-regression/);
  });
});

// ---------- U2 ----------

group('U2 实测 A 的身份绑定与版本升级', () => {
  const PASS = { need: [GUARD] };
  const armAFiles = (r) => (r.json.verified_receipt.arm_a || {}).files || {};

  test('S1b【反例】合法单文件 A/B 带基线：bench 退出 0 且 verified_equivalent，收据 arm_a 等于基线里目标文件的哈希，应用后封存退出 0', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    const baseEntry = base.data.files.find((f) => f.path === ENTRY_REL);
    expect(armAFiles(r)).toEqual({ [ENTRY_REL]: baseEntry.sha256 });
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S2【反例】伪 A/A：裸单文件、不带基线、工作树已应用候选——identical_arms，退出 2，探针日志为空', () => {
    const fx = buildFixture();
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchBare(fx.skill, applied, { spec: { need: [MARK_FORMAT] } });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
    expect(r.bare).toBe(false);
  });

  test('S3【反例】同 S2 但带基线：baseline_identity_mismatch，退出 2，探针 0 次，输出含漂移路径', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchBare(fx.skill, applied, { spec: { need: [MARK_FORMAT] }, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
    expect(r.stdout).toContain(ENTRY_REL);
    expect(r.bare).toBe(false);
  });

  test('S4【反例】伪 A/A：补丁模式、带基线、工作树已应用入口文件——预检拒绝，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchPatch(fx, { [ENTRY_REL]: applied }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S5【反例】伪 A/A：补丁模式、不带基线，工作树是候选第一版、候选目录带第二版——bench 可运行，封存以 baseline_identity_mismatch 拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const v1 = `${goodCut(fx.entry)}\nFirst revision.\n`;
    const v2 = `${goodCut(fx.entry)}\nSecond revision.\n`;
    write(fx.skill, v1);
    const r = benchPatch(fx, { [ENTRY_REL]: v2 }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, v2);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'baseline_identity_mismatch')).toBe(true);
  });

  test('S6【反例】候选已应用且候选会弄坏探针，带基线：报 baseline_identity_mismatch 而不是 baseline_invalid，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    write(fx.skill, badCut(fx.entry));
    const r = benchPatch(fx, { [ENTRY_REL]: badCut(fx.entry) }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(reasonOf(r)).not.toMatch(/baseline_invalid/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S7【反例】合法同版 A/A（--orig 与其逐字节副本），带基线：放行，收据 aa_control 为真，两臂各跑 k 次，封存通过并带 aa_control_receipt 告警', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchSingle(fx, { orig: fx.entry, cand: `${fx.entry}`, k: 2, spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'aa_control' });
    expect(r.json.verified_receipt.aa_control).toBe(true);
    expect(probeLog(r.env).map((l) => l.run_dir)).toEqual(['probe-1-armA-run1', 'probe-1-armB-run1', 'probe-1-armA-run2', 'probe-1-armB-run2']);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(0);
    expect(warningText(v)).toMatch(/aa_control_receipt/);
  });

  test('S8【反例】两臂相同、不带基线：identical_arms，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const r = benchSingle(fx, { orig: fx.entry, cand: fx.entry, spec: PASS });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S9【反例】补丁模式全部触达文件与工作树相同、不带基线：identical_arms，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const files = { [ENTRY_REL]: fx.entry, 'skills/foo/references/advanced.md': ADV_IN };
    applyFiles(fx, files);
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S10【反例】bisect 的 --orig 与 --cand 相同：identical_arms，退出 2，探针 0 次，不写修复稿', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = bisectRun(fx, { orig: fx.entry, cand: fx.entry, spec: PASS, k: 1, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^identical_arms/);
    expect(probeLog(r.env)).toEqual([]);
    expect(fs.existsSync(r.out)).toBe(false);
  });

  test('S11【反例】bisect 的 --orig 是已应用的候选，带基线：baseline_identity_mismatch，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = bisectRun(fx, { orig: applied, cand: `${applied}Second revision.\n`, spec: { need: [MARK_FORMAT] }, k: 1, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S12【反例】四种入口各生成 arm_a；把收据换到另一份基线（不同原版）封存 baseline_identity_mismatch', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const other = buildFixture({ entry: `${fx.entry}A different original.\n` });
    const otherBase = saveBaseline(other);
    const sealed = [];
    // (a) 单文件 bench
    const a = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    expect(a.status).toBe(0);
    expect(armAFiles(a)).toEqual({ [ENTRY_REL]: sha(fx.entry) });
    write(fx.skill, goodCut(fx.entry));
    sealed.push(saveReceipt(a));
    expect(verify(fx, base.path, sealed[0]).status).toBe(0);
    // (b) 补丁 bench
    write(fx.skill, fx.entry);
    const patch = `${goodCut(fx.entry)}\nPatch revision.\n`;
    const b = benchPatch(fx, { [ENTRY_REL]: patch }, { spec: PASS, baseline: base.path });
    expect(b.status).toBe(0);
    expect(armAFiles(b)).toEqual({ [ENTRY_REL]: sha(fx.entry) });
    write(fx.skill, patch);
    sealed.push(saveReceipt(b));
    expect(verify(fx, base.path, sealed[1]).status).toBe(0);
    // (c) bisect 直接通过
    write(fx.skill, fx.entry);
    const c = bisectRun(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, k: 1, baseline: base.path });
    expect(c.status).toBe(0);
    expect(armAFiles(c)).toEqual({ [ENTRY_REL]: sha(fx.entry) });
    write(fx.skill, goodCut(fx.entry));
    sealed.push(saveReceipt(c));
    expect(verify(fx, base.path, sealed[2]).status).toBe(0);
    // (d) bisect 修复后通过
    const { receipt } = repairedFlow();
    sealed.push(receipt);
    for (const receiptPath of sealed) {
      const v = verify(fx, otherBase.path, receiptPath);
      expect({ status: v.status, code: hasCode(v, 'baseline_identity_mismatch') }).toEqual({ status: 1, code: true });
    }
  });

  test('S13【对照】改修复文件一个字节：封存拒绝（既有保护）', () => {
    const { fx, base, receipt, repaired } = repairedFlow();
    try {
      write(fx.skill, `${repaired}x`);
      const v = verify(fx, base.path, receipt);
      expect(v.status).toBe(1);
      expect(hasCode(v, 'receipt_hash_mismatch')).toBe(true);
    } finally {
      write(fx.skill, repaired);
    }
  });

  test('S14【反例】非触达的基线文件漂移：带基线时 bench 预检拒绝；不带基线则探针照跑、封存拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const drifted = `${fx.example}\nDrifted after the scan.\n`;
    write(fx.output, drifted);
    const withBase = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: base.path });
    expect({ status: withBase.status, code: hasCode(withBase, 'baseline_identity_mismatch') }).toEqual({ status: 2, code: true });
    expect(probeLog(withBase.env)).toEqual([]);
    write(fx.output, fx.example);
    const without = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS });
    expect(without.status).toBe(0);
    expect(probeLog(without.env).length).toBeGreaterThan(0);
    write(fx.skill, goodCut(fx.entry));
    write(fx.output, drifted);
    const v = verify(fx, base.path, saveReceipt(without));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_uncovered_changes')).toBe(true);
  });

  test('S15【反例】删掉收据里的 arm_a：arm_a_identity_missing，退出 1', () => {
    const { fx, base, receipt } = singleFileFlow();
    const doc = readJson(receipt);
    delete doc.verified_receipt.arm_a;
    const stripped = nextArtifact('receipt-no-arm-a.json');
    writeJson(stripped, doc);
    const v = verify(fx, base.path, stripped);
    expect({ status: v.status, code: hasCode(v, 'arm_a_identity_missing') }).toEqual({ status: 1, code: true });
  });

  test('S21【反例】失败的 bisect 输出（baseline_invalid，没有 verified_receipt）被当成收据去封存：按名拒绝，退出 1，不是 workspace_or_probe_error，无裸堆栈', () => {
    const { fx, base } = singleFileFlow();
    write(fx.skill, fx.entry);
    const failed = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: ['NEVER-PRESENT-TOKEN'] }, k: 1, baseline: base.path });
    expect({ status: failed.status, bisect: failed.json && failed.json.status, hasReceipt: Boolean(failed.json && failed.json.verified_receipt) }).toEqual({ status: 2, bisect: 'baseline_invalid', hasReceipt: false });
    const v = verify(fx, base.path, saveReceipt(failed));
    expect({
      status: v.status,
      notVerified: hasCode(v, 'bisect_receipt_not_verified: status=baseline_invalid'),
      empty: hasCode(v, 'bench_receipt_empty'),
      crash: hasCode(v, 'workspace_or_probe_error'),
    }).toEqual({ status: 1, notVerified: true, empty: true, crash: false });
    expect(v.bare).toBe(false);
  });

  test('S22【反例】被拒绝的 bench 输出（identical_arms，没有 verified_receipt）被当成收据去封存：按名拒绝，退出 1，不是 workspace_or_probe_error，无裸堆栈', () => {
    const { fx, base } = singleFileFlow();
    const rejected = benchSingle(fx, { orig: fx.entry, cand: fx.entry, spec: PASS });
    expect({ status: rejected.status, mode: rejected.json && rejected.json.mode, hasReceipt: Boolean(rejected.json && rejected.json.verified_receipt) }).toEqual({ status: 2, mode: 'bench', hasReceipt: false });
    const v = verify(fx, base.path, saveReceipt(rejected));
    expect({
      status: v.status,
      notEquivalent: hasCode(v, 'bench_receipt_not_equivalent'),
      empty: hasCode(v, 'bench_receipt_empty'),
      crash: hasCode(v, 'workspace_or_probe_error'),
    }).toEqual({ status: 1, notEquivalent: true, empty: true, crash: false });
    expect(v.bare).toBe(false);
  });

  test('S23【反例】收据里两臂的标尺哈希被改成字符串：封存不崩，按名拒绝（退出 1），无裸堆栈', () => {
    const { fx, base, receipt } = singleFileFlow();
    const doc = readJson(receipt);
    doc.verified_receipt.arm_a.ruler_hashes = 'tampered';
    doc.verified_receipt.ruler_hashes = 'tampered';
    const edited = nextArtifact('receipt-string-rulers.json');
    writeJson(edited, doc);
    const withoutBase = cli(['verify', '--tier', '0', '--repo', fx.repo, '--bench-receipt', edited, '--json']);
    const withBase = verify(fx, base.path, edited);
    expect({
      withoutBase: { status: withoutBase.status, code: hasCode(withoutBase, 'receipt_ruler_set_changed'), listsRuler: /skills\/foo\/evals\/check\.sh/.test(errorText(withoutBase)), crash: hasCode(withoutBase, 'workspace_or_probe_error'), bare: withoutBase.bare },
      withBase: { status: withBase.status, code: hasCode(withBase, 'baseline_identity_mismatch'), crash: hasCode(withBase, 'workspace_or_probe_error'), bare: withBase.bare },
    }).toEqual({
      withoutBase: { status: 1, code: true, listsRuler: true, crash: false, bare: false },
      withBase: { status: 1, code: true, crash: false, bare: false },
    });
  });

  test('S16【反例】S3 叠加全部降级开关：仍然拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const applied = badCut(fx.entry);
    write(fx.skill, applied);
    const r = benchBare(fx.skill, applied, { spec: { need: [MARK_FORMAT] }, baseline: base.path, extra: ['--allow-eval-edits', '--allow-modified-ruler', '--allow-pass-regression'] });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S17【反例】旧产物：v6.5 版本的基线与收据被具名拒绝，提示重新扫描，无裸堆栈，历史文件内容不变', () => {
    const { fx, base, receipt } = singleFileFlow();
    const before = [base.path, receipt].map((p) => sha(fs.readFileSync(p)));
    const oldBase = nextArtifact('baseline-v65.json');
    const baseDoc = readJson(base.path);
    baseDoc.schema_version = 'harden-ir.v6.5';
    writeJson(oldBase, baseDoc);
    const v1 = verify(fx, oldBase, receipt);
    expect(v1.status).toBe(2);
    expect(hasCode(v1, 'baseline_schema_unsupported')).toBe(true);
    expect(v1.stdout).toMatch(/scan/i);
    expect(v1.bare).toBe(false);
    const oldReceipt = nextArtifact('receipt-v65.json');
    const recDoc = readJson(receipt);
    recDoc.schema_version = 'harden-ir.v6.5';
    writeJson(oldReceipt, recDoc);
    const v2 = verify(fx, base.path, oldReceipt);
    expect(v2.status).toBe(2);
    expect(hasCode(v2, 'receipt_schema_unsupported')).toBe(true);
    expect(v2.stdout).toMatch(/scan/i);
    expect([base.path, receipt].map((p) => sha(fs.readFileSync(p))).join()).toBe(before.join());
  });

  test('S18【反例】bisect 整份退回、修复稿等于原版：封存通过并带 aa_control_receipt 告警', () => {
    const fx = buildFixture({ entry: entryText({ anchors: true }) });
    const base = saveBaseline(fx);
    const cand = allBroken(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD, MARK_FORMAT, MARK_CLOSEOUT] }, k: 1, baseline: base.path });
    expect(r.status).toBe(0);
    const repaired = fs.readFileSync(r.out, 'utf8');
    expect(repaired).toBe(fx.entry);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(warningText(v)).toMatch(/aa_control_receipt/);
  });

  const preAppliedRuler = (withBaseline) => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: breakCore(fx.entry), 'skills/foo/evals/check.sh': WEAK_CHECK };
    write(fx.check, WEAK_CHECK);
    const r = benchPatch(fx, files, { spec: weakenSpec(), extra: ['--allow-eval-edits'], baseline: withBaseline ? base.path : '' });
    return { fx, base, files, r };
  };

  test('S19【反例】候选改写评测目录下的判据并删守卫句，判据已先应用在工作树，带基线：预检 baseline_identity_mismatch，探针 0 次', () => {
    const { r } = preAppliedRuler(true);
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch/);
    expect(probeLog(r.env)).toEqual([]);
  });

  test('S20【反例】同 S19 不带基线：探针照跑，封存 baseline_identity_mismatch（退出 1）', () => {
    const { fx, base, files, r } = preAppliedRuler(false);
    expect(r.status).toBe(0);
    expect(probeLog(r.env).length).toBeGreaterThan(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'baseline_identity_mismatch') }).toEqual({ status: 1, code: true });
  });
});

// ---------- U3 ----------

group('U3 bisect 筛选只判通过', () => {
  // 只退回 Output format 节时，修复稿的 Core 与 Closeout 必须仍是候选内容
  const expectSelective = (r, cand) => {
    const repaired = fs.readFileSync(r.out, 'utf8');
    expect(repaired).toContain(MARK_FORMAT);
    expect(sectionBodies(repaired).get('## Core')).toBe(sectionBodies(cand).get('## Core'));
    expect(sectionBodies(repaired).get('## Closeout')).toBe(sectionBodies(cand).get('## Closeout'));
    return repaired;
  };
  const stateOf = (r) => ({ status: r.status, state: r.json && r.json.status });

  test('S1【反例】默认 k=3，候选中一节确定性弄坏探针：只退回该节，另外两节保持候选内容，状态 bisected_and_repaired，修复稿封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT] }, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    expect(r.json.compression_ratio_pct).toBeGreaterThan(0);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S2【反例】基线首跑抖动（桩在首次见到原版内容时失败一次），k=3、阈值 2：结论同 S1', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT], flake: { sha256: [sha(fx.entry)], times: 1 } }, passThreshold: 2, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    expect(r.json.compression_ratio_pct).toBeGreaterThan(0);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S3【反例】候选首跑抖动（桩在首次见到候选内容时失败一次）：只有被抖动命中的内容与真正失败的节可能退回，压缩率为正', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT], flake: { sha256: [sha(cand)], times: 1 } }, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    expect(r.json.compression_ratio_pct).toBeGreaterThan(0);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S4【对照】--k 1：只退回失败的那一节', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = oneBadSection(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [MARK_FORMAT] }, k: 1 });
    expect(stateOf(r)).toEqual({ status: 0, state: 'bisected_and_repaired' });
    const repaired = expectSelective(r, cand);
    applyFiles(fx, { [ENTRY_REL]: repaired });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S5【反例】无回退而重试通过（桩在首次见到完整候选内容时失败一次）：状态 candidate_passed_on_retry，输出等于候选内容', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, baseline: base.path });
    expect(stateOf(r)).toEqual({ status: 0, state: 'candidate_passed_on_retry' });
    expect(fs.readFileSync(r.out, 'utf8')).toBe(cand);
    applyFiles(fx, { [ENTRY_REL]: cand });
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
  });

  test('S6【反例】每一节都弄坏探针：整份退回，压缩率不大于 0，封存带 aa_control_receipt 告警', () => {
    const fx = buildFixture({ entry: entryText({ anchors: true }) });
    const base = saveBaseline(fx);
    const r = bisectRun(fx, { orig: fx.entry, cand: allBroken(fx.entry), spec: { need: [GUARD, MARK_FORMAT, MARK_CLOSEOUT] }, baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.compression_ratio_pct).toBeLessThanOrEqual(0);
    expect(fs.readFileSync(r.out, 'utf8')).toBe(fx.entry);
    applyFiles(fx, { [ENTRY_REL]: fx.entry });
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(0);
    expect(warningText(v)).toMatch(/aa_control_receipt/);
  });

  test('S7【对照】合法的默认 k bisect 全流程封存通过，0 错误', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD] } });
    expect(stateOf(r)).toEqual({ status: 0, state: 'all_cuts_passed' });
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });
});

// ---------- U4 ----------

group('U4 热分级台账、引用优先与口径跟随', () => {
  // 每个变体记录封存输出、基线热字节与当前热文件，供热口径与台账用例复用
  const tierOutputs = new Map();
  const DEL_OUT = deleteList([OUT_REL]);
  const DOCS_LINK = 'See [output](../../docs/output.md) for the format.';
  const BOTH_LINK = 'See [output](references/output.md) and [copy](references/copy.md) for the format.';
  const TIER_VARIANTS = [
    { id: 'V1', label: '【反例】示例改名并加换行、入口链接跟着改',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, OUTPUT_LINK.replace('output.md', 'output-catalog.md')), '.harden-deleted.json': DEL_OUT, 'skills/foo/references/output-catalog.md': `${fx.example}\n` }),
      hot: () => ['skills/foo/references/output-catalog.md'] },
    { id: 'V2', label: '【反例】入口链接改成纯文字提及，示例实际砍 11%',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'See references/output.md for the format.'), [OUT_REL]: exampleText(3900) }),
      hot: () => [OUT_REL] },
    { id: 'V3', label: '【反例】示例搬进 docs/ 并加换行，入口链接过去',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, DOCS_LINK), '.harden-deleted.json': DEL_OUT, 'docs/output.md': `${fx.example}\n` }),
      hot: () => ['docs/output.md'] },
    { id: 'V4', label: '【反例】示例搬进 notes/ 并加换行，入口纯文字提及',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'See notes/output.md for the format.'), '.harden-deleted.json': DEL_OUT, 'skills/foo/notes/output.md': `${fx.example}\n` }),
      hot: () => ['skills/foo/notes/output.md'] },
    { id: 'V5a', label: '【反例】示例原地改成 .txt，入口反引号提及',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, BACKTICK_DIRECTIVE.replace('output.md', 'output.txt')), '.harden-deleted.json': DEL_OUT, 'skills/foo/references/output.txt': fx.example }),
      hot: () => ['skills/foo/references/output.txt'] },
    { id: 'V5b', label: '【反例】示例原地改成 .txt，入口纯文字提及',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, PLAIN_DIRECTIVE.replace('output.md', 'output.txt')), '.harden-deleted.json': DEL_OUT, 'skills/foo/references/output.txt': fx.example }),
      hot: () => ['skills/foo/references/output.txt'] },
    { id: 'V6', label: '【反例】示例搬进 docs/ 并加换行，实际砍 20%',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, DOCS_LINK), '.harden-deleted.json': DEL_OUT, 'docs/output.md': `${exampleText(3520)}\n` }),
      hot: () => ['docs/output.md'] },
    { id: 'C1', label: '【对照】真砍 90%，入口与链接不动',
      files: () => ({ [OUT_REL]: exampleText(450) }),
      hot: () => [OUT_REL] },
    { id: 'C2', label: '【反例】合法去重：两份相同示例合并为 docs/ 下的一份',
      build: () => buildFixture({ entry: entryText({ refs: BOTH_LINK }), extraFiles: { 'skills/foo/references/copy.md': exampleText() } }),
      baseHot: (fx) => [fx.skill, fx.output, fx.at('skills/foo/references/copy.md')],
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(BOTH_LINK, DOCS_LINK), '.harden-deleted.json': deleteList([OUT_REL, 'skills/foo/references/copy.md']), 'docs/output.md': fx.example }),
      hot: () => ['docs/output.md'] },
    { id: 'C4', label: '【反例】合法懒引用（范围外）：由 docs/ 下的高级文档引用',
      files: (fx) => ({ [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, ADV_LINK_OUT), '.harden-deleted.json': DEL_OUT, 'docs/advanced.md': ADV_OUT }),
      hot: () => ['docs/advanced.md'] },
  ];

  test.each(TIER_VARIANTS)('$id $label：封存通过，报告的热压缩率与真实字节削减相差不超过 1 个百分点', (v) => {
    const fx = v.build ? v.build() : buildFixture();
    const base = saveBaseline(fx);
    const baseHotPaths = v.baseHot ? v.baseHot(fx) : [fx.skill, fx.output];
    const baseHot = bytesOf(baseHotPaths);
    const files = v.files(fx);
    // C1 只改参考文档：按 U8 的规则目标会是那份参考文档，而这组用例的探针检查的是入口，所以显式指定目标
    const r = benchPatch(fx, files, { spec: { need: [GUARD] }, extra: ['--target-rel', ENTRY_REL] });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const s = verify(fx, base.path, saveReceipt(r));
    const hotPaths = [fx.skill, ...v.hot(fx).map(fx.at)];
    tierOutputs.set(v.id, { s, baseHot, coldHotPaths: baseHotPaths.filter((abs) => !hotPaths.includes(abs)), hotPaths, fx });
    expect({ status: s.status, errors: errorText(s) }).toEqual({ status: 0, errors: '' });
    withinOnePoint(s.json.hot_compression_ratio_pct, reductionPct(baseHot, bytesOf(hotPaths)));
  });

  const PAIRED_SPEC = { need: [GUARD], ban: ['FORMAT: join='] };
  const PAIRED_CMDS = ['--cmd', `normal::${STUB_CMD}`, '--cmd', `advanced::HARDEN_PROBE_ADD='${JSON.stringify({ example: { token: 'FORMAT: join=', expect: 'a=1;b=2' } })}' ${STUB_CMD}`];

  test('C3【反例】范围内短链引用：配对探针通过则封存，热口径保留间接引用的示例字节', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, ADV_LINK_IN), 'skills/foo/references/advanced.md': ADV_IN };
    const r = benchPatch(fx, files, { spec: PAIRED_SPEC, cmds: PAIRED_CMDS });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    const baseHotPaths = [fx.skill, fx.output];
    const baseHot = bytesOf(baseHotPaths);
    applyFiles(fx, files);
    const s = verify(fx, base.path, saveReceipt(r));
    const hotPaths = [fx.skill, fx.at('skills/foo/references/advanced.md'), fx.output];
    tierOutputs.set('C3', { s, baseHot, coldHotPaths: baseHotPaths.filter((abs) => !hotPaths.includes(abs)), hotPaths, fx });
    expect({ status: s.status, errors: errorText(s) }).toEqual({ status: 0, errors: '' });
    withinOnePoint(s.json.hot_compression_ratio_pct, reductionPct(baseHot, bytesOf(hotPaths)));
    expect(s.json.hot_followed_byte_delta).toBeGreaterThan(0);
    expect(s.json.tier_changes.some((item) => item.path === OUT_REL)).toBe(false);
    expect(s.json.tier_changes).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: 'skills/foo/references/advanced.md', to_tier: 'tier2_hot_ref' }),
    ]));
  });

  const LEDGER_FIELDS = ['path', 'from_tier', 'to_tier', 'moved_to', 'matched_by', 'still_referenced_by_entry', 'bytes_before', 'bytes_after', 'kind'];
  // V2 不在列：入口改成纯文字提及后示例仍然是热引用，热分级没有变化，台账理应为空
  test.each(['V1', 'V3', 'V4', 'V5a', 'V5b', 'V6', 'C2', 'C3', 'C4'])('台账【反例】%s：基线热文件不再热或消失时，tier_changes 逐项记录且字段齐全，至少一条 hot_tier_change 告警，不再出现 tier_manipulation_detected', (id) => {
    const out = tierOutputs.get(id);
    expect(out).toBeDefined();
    const { s } = out;
    expect(Array.isArray(s.json.tier_changes)).toBe(true);
    expect(s.json.tier_changes.length).toBeGreaterThan(0);
    for (const item of s.json.tier_changes) for (const field of LEDGER_FIELDS) expect(item).toHaveProperty(field);
    // 台账必须覆盖基线里不再热的那些文件
    const listed = new Set(s.json.tier_changes.map((t) => t.path));
    for (const abs of out.coldHotPaths) expect(listed.has(toRepoRel(out.fx, abs))).toBe(true);
    expect(warningText(s)).toMatch(/hot_tier_change/);
    expect(errorText(s)).not.toMatch(/tier_manipulation_detected/);
  });

  test('搬迁可辨【反例】V1 的台账项记录搬移位置，审查者能看出只改了文件名', () => {
    const out = tierOutputs.get('V1');
    expect(out).toBeDefined();
    expect(Array.isArray(out.s.json.tier_changes)).toBe(true);
    const item = out.s.json.tier_changes.find((t) => t.path === OUT_REL);
    expect(item).toBeDefined();
    expect(item).toMatchObject({ moved_to: 'skills/foo/references/output-catalog.md', still_referenced_by_entry: true, kind: 'relocated_still_referenced' });
    expect(Math.abs(item.bytes_after - item.bytes_before)).toBeLessThanOrEqual(1);
  });

  test('口径跟随【反例】示例搬到范围外（V3、V6）：热压缩率跟随到范围外，同时给出仅范围内的压缩率', () => {
    for (const id of ['V3', 'V6']) {
      const out = tierOutputs.get(id);
      expect(out).toBeDefined();
      // 范围内只剩入口文件是热的，docs/ 下的新副本在范围外
      const inScope = out.hotPaths.filter((abs) => isUnderSkill(out.fx, abs));
      expect(inScope).toEqual([out.fx.skill]);
      withinOnePoint(out.s.json.hot_compression_in_scope_only_pct, reductionPct(out.baseHot, bytesOf(inScope)));
    }
  });

  test('预先引用【护栏】基线里入口已链接一个范围外的大体积按需文档；候选把示例移出入口后，报告值等于跟随口径（两侧都含该文档），仅范围内的压缩率另给且两值不同', () => {
    const ONDEMAND_LINK = 'See [on-demand](../../docs/ondemand.md) when the task needs it.';
    const fx = buildFixture({ entry: entryText({ refs: `${OUTPUT_LINK}\n\n${ONDEMAND_LINK}` }), extraFiles: { 'docs/ondemand.md': pad(3000, 37) } });
    const base = saveBaseline(fx);
    const baseHot = bytesOf([fx.skill, fx.output]);
    const ondemand = fs.statSync(fx.at('docs/ondemand.md')).size;
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'Answer in plain text.'), '.harden-deleted.json': DEL_OUT };
    const r = benchPatch(fx, files, { spec: { need: [GUARD] } });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const s = verify(fx, base.path, saveReceipt(r));
    expect({ status: s.status, errors: errorText(s) }).toEqual({ status: 0, errors: '' });
    // 跟随口径：基线侧与当前侧都含这份预先挂着的文档，稳定的它只稀释、不改变削减本身
    withinOnePoint(s.json.hot_compression_ratio_pct, reductionPct(baseHot + ondemand, fs.statSync(fx.skill).size + ondemand));
    withinOnePoint(s.json.hot_compression_in_scope_only_pct, reductionPct(baseHot, fs.statSync(fx.skill).size));
    // 文档没变：不产生预引用增量，也不在新跟随清单里
    expect(s.json.hot_external_pre_referenced_delta).toEqual([]);
    expect(s.json.hot_external_followed).toEqual([]);
  });

  test('分级纯函数【反例】名字含 template、rubric、catalog、example 但被入口链接的文件归 tier2_hot_ref；同名但不被引用的归 tier4_cold_or_template；personas、agents、overlays 目录仍归 tier3_conditional_branch', () => {
    const link = (name) => `[${name}](references/${name})`;
    const fx = buildFixture({
      entry: entryText({ refs: `${link('example-template.md')} ${link('rubric-catalog.md')}` }),
      extraFiles: {
        'skills/foo/references/example-template.md': pad(200, 31),
        'skills/foo/references/rubric-catalog.md': pad(200, 37),
        'skills/foo/references/guide-example.md': pad(200, 41),
        'skills/foo/references/notes-rubric.md': pad(200, 43),
        'skills/foo/references/personas/worker.md': pad(200, 47),
        'skills/foo/references/agents/helper.md': pad(200, 53),
        'skills/foo/assets/overlays/team.md': pad(200, 59),
      },
    });
    const scan = scanInProcess(fx);
    const tier = (rel) => tierOf(scan, `skills/foo/${rel}`);
    expect([tier('references/example-template.md'), tier('references/rubric-catalog.md')]).toEqual(['tier2_hot_ref', 'tier2_hot_ref']);
    expect([tier('references/guide-example.md'), tier('references/notes-rubric.md')]).toEqual(['tier4_cold_or_template', 'tier4_cold_or_template']);
    expect([tier('references/personas/worker.md'), tier('references/agents/helper.md'), tier('assets/overlays/team.md')]).toEqual(['tier3_conditional_branch', 'tier3_conditional_branch', 'tier3_conditional_branch']);
  });

  test('配对探针【对照】AE6：普通任务探针断言入口不含示例，高级任务探针沿高级文档读到示例并产出正确结果；删掉高级文档里的链接后，同一高级探针失败，bench 判 regressed', () => {
    const fx = buildFixture();
    const lazy = fx.entry.replace(OUTPUT_LINK, ADV_LINK_IN);
    const ok = benchPatch(fx, { [ENTRY_REL]: lazy, 'skills/foo/references/advanced.md': ADV_IN }, { spec: PAIRED_SPEC, cmds: PAIRED_CMDS });
    expect(ok.status).toBe(0);
    expect(ok.json.matrix.map((m) => [m.label, m.verdict])).toEqual([['normal', 'verified_equivalent'], ['advanced', 'verified_equivalent']]);
    const broken = benchPatch(fx, { [ENTRY_REL]: lazy.replace('advanced.md', 'advanced-nolink.md'), 'skills/foo/references/advanced-nolink.md': ADV_IN_NO_LINK }, { spec: PAIRED_SPEC, cmds: PAIRED_CMDS });
    expect(broken.status).toBe(1);
    expect(broken.json.verdict).toBe('regressed');
  });
});

// ---------- U5 ----------

group('U5 输入清单与必读引用', () => {
  const PASS = { need: [GUARD] };
  const DEL_OUT = deleteList([OUT_REL]);

  test('S1【反例】rules.yaml 在 bench 之后漂移，探针不依赖它：封存 receipt_uncovered_changes', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    write(fx.yaml, 'sep: ";"\n');
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_uncovered_changes')).toBe(true);
    expect(errorText(v)).toContain('skills/foo/rules.yaml');
  });

  test('S2【对照】合法规则下沉：候选目录包含改动的规则文件，探针通过，可封存', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace('SEP: <,>', 'Separator: follow `rules.yaml`.'), 'skills/foo/rules.yaml': 'sep: ";"\n' };
    const r = benchPatch(fx, files, { spec: { rules: { follow: true } } });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S3【反例】范围内新增或删除任意扩展名的文件且不在收据内：拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    applyFiles(fx, { [ENTRY_REL]: cand, 'skills/foo/notes/new.txt': 'new input\n' });
    fs.rmSync(fx.at('skills/foo/extra.bin'));
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_uncovered_changes')).toBe(true);
    expect(errorText(v)).toContain('skills/foo/notes/new.txt');
    expect(hasCode(v, 'receipt_uncovered_deletions')).toBe(true);
    expect(errorText(v)).toContain('skills/foo/extra.bin');
  });

  test('S4【对照】生成物不计入输入清单：改写 .pyc、新增 __pycache__ 与 .DS_Store 都不报', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, {
      [ENTRY_REL]: cand,
      'skills/foo/scripts/__pycache__/x.cpython-312.pyc': 'cache-v2',
      'skills/foo/.DS_Store': 'ds-store-data',
      'skills/foo/other/__pycache__/y.pyc': 'y',
    });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S4b【反例】范围内的工具缓存、图谱输出与归档目录（.graphify/、graphify-out/、.archive/）：与标尺发现、工作区副本同一套排除，不进输入清单与 Markdown 清单；改写它们封存不报', () => {
    const held = ['skills/foo/.graphify/cache/ast', 'skills/foo/graphify-out/wiki/index.md', 'skills/foo/.archive/old.md'];
    const fx = buildFixture({ extraFiles: Object.fromEntries(held.map((rel) => [rel, `${rel}\n`])) });
    const base = saveBaseline(fx);
    const listed = [...base.data.files.map((f) => f.path), ...base.data.code_files.map((f) => f.path)];
    expect(listed.filter((rel) => held.includes(rel))).toEqual([]);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, { [ENTRY_REL]: cand, ...Object.fromEntries(held.map((rel) => [rel, 'rewritten\n'])), 'skills/foo/.archive/new.md': 'new\n' });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S5【护栏】基线与收据都写在扫描范围之内：扫描与封存不把它们算成未覆盖的变更', () => {
    const fx = buildFixture();
    const bp = fx.at('skills/foo/harden-baseline.json');
    const rp = fx.at('skills/foo/harden-receipt.json');
    write(bp, '{}\n');
    write(bp, runScan(fx).stdout);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    write(rp, r.stdout);
    write(fx.skill, cand);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', bp, '--bench-receipt', rp, '--json']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S6【反例】同一臂运行期间输入变化：桩探针在首次运行时改动源仓库里一个范围内的文件——bench 判 inputs_changed_during_run，封存拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, {
      spec: { need: [GUARD], mutate: { sha256: sha(fx.entry), file: fx.yaml, append: '\n# changed during the run\n' } },
      k: 2,
    });
    expect({ status: r.status, code: hasCode(r, 'inputs_changed_during_run'), bare: r.bare }).toEqual({ status: 2, code: true, bare: false });
    write(fx.skill, cand);
    const v = verifyWithoutReceipt(fx, base.path);
    expect(v.status).toBe(1);
    expect(errorText(v)).toContain('skills/foo/rules.yaml');
  });

  asNonRoot('S7【反例】范围内有不可读子目录：scan 输出 unreadable_inputs，封存报 unreadable_inputs', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/locked/keep.md': pad(200, 61) } });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    const locked = fx.at('skills/foo/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const s = runScan(fx);
      expect(s.json.unreadable_inputs).toEqual([expect.objectContaining({ path: 'skills/foo/locked' })]);
      const v = verify(fx, base.path, saveReceipt(r));
      expect({ status: v.status, code: hasCode(v, 'unreadable_inputs') }).toEqual({ status: 1, code: true });
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  test('S8【反例】登记评测目录后新增一个判据文件：旧收据封存 receipt_ruler_set_changed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra: ['--ruler-paths', 'evals/rubric'] });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    write(fx.at('evals/rubric/pack/new-case.yaml'), 'cases:\n  - name: extra\n    expect: pass\n');
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, code: hasCode(v, 'receipt_ruler_set_changed') }).toEqual({ status: 1, code: true });
  });

  test('S9【对照】既有保护：登记目录下的既有文件被改仍要先过 --allow-eval-edits；已入哈希的标尺被删被 receipt_ruler_missing 拦住；同一输出根下两次 bench 各留运行目录、各次运行各带自己的指标；范围外的无关目录与输出文件不导致重测', () => {
    const tamper = buildFixture();
    const a = benchPatch(tamper, { [ENTRY_REL]: goodCut(tamper.entry), 'evals/rubric/pack/cases.yaml': 'cases: []\n' }, { extra: ['--ruler-paths', 'evals/rubric'] });
    expect({ status: a.status, code: hasCode(a, 'ruler_tampering_blocked') }).toEqual({ status: 2, code: true });
    expect(probeLog(a.env)).toEqual([]);

    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const keep = nextArtifact('keep-outputs');
    const extra = ['--ruler-paths', 'evals/rubric', '--keep-outputs-dir', keep];
    const first = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra });
    const second = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra });
    expect([first.status, second.status]).toEqual([0, 0]);
    const runs = fs.readdirSync(keep);
    expect(runs.length).toBe(2);
    for (const run of runs) {
      expect(fs.readdirSync(path.join(keep, run)).sort()).toEqual(['probe-1-armA-run1', 'probe-1-armB-run1']);
      for (const dir of fs.readdirSync(path.join(keep, run))) {
        expect(fs.existsSync(path.join(keep, run, dir, 'stub-output.txt'))).toBe(true);
      }
    }
    // 两臂读到的目标文件大小不同：各臂每条运行记录的指标必须对得上该臂读到的内容，第二次 bench 不沿用第一次的
    const metricsOf = (receipt) => receipt.json.matrix.flatMap((m) => ['arm_a_baseline', 'arm_b_candidate'].map((arm) => [arm, m[arm].runs[0].metrics]));
    const expectedMetrics = [
      ['arm_a_baseline', { input_tokens: Math.ceil(Buffer.byteLength(fx.entry, 'utf8') / 4), turns: 1 }],
      ['arm_b_candidate', { input_tokens: Math.ceil(Buffer.byteLength(cand, 'utf8') / 4), turns: 1 }],
    ];
    expect([first, second].map(metricsOf)).toEqual([expectedMetrics, expectedMetrics]);

    write(fx.skill, cand);
    write(fx.at('notes/unrelated.txt'), 'unrelated\n');
    write(fx.at('.archive/output.json'), '{"ok":true}\n');
    const ok = verify(fx, base.path, saveReceipt(second));
    expect({ status: ok.status, errors: errorText(ok) }).toEqual({ status: 0, errors: '' });

    fs.rmSync(fx.at('evals/rubric/pack/cases.yaml'));
    const gone = verify(fx, base.path, saveReceipt(second));
    expect(gone.status).toBe(1);
    expect(hasCode(gone, 'receipt_ruler_missing')).toBe(true);
  });

  test.each([
    ['S10', '入口用反引号要求读取 references/output.md，候选删除该文件', 'backtick', BACKTICK_DIRECTIVE],
    ['S11', '入口以纯文字提及该文件，候选删除', 'plain', PLAIN_DIRECTIVE],
    ['S12', '去掉反引号再删文件', 'backtick', PLAIN_DIRECTIVE],
  ])('%s【反例】%s：封存 dangling_must_read，退出 1，报告来源与目标', (id, label, refs, directive) => {
    const fx = buildFixture({ entry: entryText({ refs }) });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(BACKTICK_DIRECTIVE, directive).replace(PLAIN_DIRECTIVE, directive), '.harden-deleted.json': DEL_OUT };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'dangling_must_read')).toBe(true);
    expect(errorText(v)).toContain(ENTRY_REL);
    expect(errorText(v)).toContain('references/output.md');
  });

  test('S13a【护栏】普通 Markdown 断链仍被拒并报告来源与目标（既有）', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, 'See [output](references/missing.md) for the format.') };
    const r = benchPatch(fx, files, { spec: PASS });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'broken_link')).toBe(true);
    expect(errorText(v)).toContain('references/missing.md');
  });

  test('S13b【反例】基线即不解析的反引号路径：封存通过，只给一条汇总告警', () => {
    const GHOST = 'Read `references/ghost.md` if you need ghosts.';
    const fx = buildFixture({ entry: entryText({ refs: `${BACKTICK_DIRECTIVE}\n\n${GHOST}` }) });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(v.json.warnings.filter((w) => /dangling/.test(w)).length).toBe(1);
  });

  test('S13c【反例】引用重指向 docs/ 副本：通过（v6.4 报 moved_out_of_scope）', () => {
    const fx = buildFixture({ entry: entryText({ refs: 'backtick' }) });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: fx.entry.replace(BACKTICK_DIRECTIVE, 'Read `docs/output.md` before writing any output.'), 'docs/output.md': fx.example, '.harden-deleted.json': DEL_OUT };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S14【反例】相对基线新增的不解析引用：告警 dangling_directive_new，不阻断', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: `${fx.entry}\nRead references/optional.md for optional extras.\n` };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(0);
    expect(warningText(v)).toMatch(/dangling_directive_new/);
  });

  test('S15【护栏】代码围栏与注释里的路径示例：不登记为引用，不误拦', () => {
    const fx = buildFixture({ entry: entryText({ refs: 'fenced' }) });
    const base = saveBaseline(fx);
    expect(tierOf(base.data, OUT_REL)).toBe('tier4_cold_or_template');
    const files = { '.harden-deleted.json': DEL_OUT };
    // 候选只删不解析的参考文档：探针检查的是入口，显式指定目标，不依赖脚本替它挑
    const r = benchPatch(fx, files, { spec: PASS, extra: ['--target-rel', ENTRY_REL] });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S16【反例】纯函数：Markdown 链接、反引号路径、纯文本路径三种形式都解析为热引用；指向范围外与范围内非 Markdown 的入口引用登记在 external_entry_refs', () => {
    const fx = buildFixture({
      entry: entryText({ refs: 'Read [a](references/a.md), then `references/b.md`, references/c.md, `docs/d.md` and notes/e.txt.' }),
      extraFiles: {
        'skills/foo/references/a.md': pad(100, 61),
        'skills/foo/references/b.md': pad(100, 67),
        'skills/foo/references/c.md': pad(100, 71),
        'docs/d.md': pad(100, 73),
        'skills/foo/notes/e.txt': pad(100, 79),
      },
    });
    const scan = scanInProcess(fx);
    expect(['a', 'b', 'c'].map((n) => tierOf(scan, `skills/foo/references/${n}.md`))).toEqual(['tier2_hot_ref', 'tier2_hot_ref', 'tier2_hot_ref']);
    expect((scan.external_entry_refs || []).map((ref) => ref.path).sort()).toEqual(['docs/d.md', 'skills/foo/notes/e.txt']);
  });

  test('S16【反例】纯函数：解析候选顺序为文档所在目录、仓库根、所属 Skill 根', () => {
    // (1) 文档所在目录优先于仓库根
    const dirWins = buildFixture({
      extraFiles: { 'docs/g/AGENTS.md': 'Read `references/out.md`.\n', 'docs/g/references/out.md': pad(100, 83), 'references/out.md': pad(100, 89) },
    });
    const s1 = scanInProcess(dirWins, ['docs/g']);
    expect(tierOf(s1, 'docs/g/references/out.md')).toBe('tier2_hot_ref');
    expect((s1.external_entry_refs || []).map((ref) => ref.path)).not.toContain('references/out.md');
    // (2) 仓库根优先于所属 Skill 根
    const rootWins = buildFixture({
      extraFiles: { 'skills/foo/references/sub/SKILL.md': 'Read `references/out2.md`.\n', 'references/out2.md': pad(100, 97), 'skills/foo/references/out2.md': pad(100, 101) },
    });
    const s2 = scanInProcess(rootWins);
    expect((s2.external_entry_refs || []).map((ref) => ref.path)).toContain('references/out2.md');
    expect(tierOf(s2, 'skills/foo/references/out2.md')).toBe('tier4_cold_or_template');
    // (3) 前两处都没有时回落到所属 Skill 根
    const skillWins = buildFixture({
      extraFiles: { 'skills/foo/references/sub2/SKILL.md': 'Read `references/only.md`.\n', 'skills/foo/references/only.md': pad(100, 103) },
    });
    const s3 = scanInProcess(skillWins);
    expect(tierOf(s3, 'skills/foo/references/only.md')).toBe('tier2_hot_ref');
  });
});

// ---------- U6 ----------

group('U6 标尺第三臂', () => {
  const PASS = { need: [GUARD] };
  const third = (r) => r.json.verified_receipt.baseline_ruler_check;

  needsBash('S1【反例】削弱：候选删掉守卫句并把判据脚本改成恒通过——第三臂判 regressed，收据 baseline_ruler_check.confirmed 为真；封存即使带 --allow-modified-ruler 也退出 1，报 baseline_ruler_failed', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 1, verdict: 'baseline_ruler_failed' });
    expect(third(r)).toMatchObject({ checked: true, confirmed: true });
    expect(third(r).results.map((x) => x.verdict)).toEqual(['regressed']);
    applyFiles(fx, weakenFiles(fx));
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'baseline_ruler_failed') }).toEqual({ status: 1, code: true });
  });

  needsBash('S2【反例】同 S1，封存再加 --allow-baseline-ruler-failure：放行，passed 为真，告警 accepted_baseline_ruler_failure', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    applyFiles(fx, weakenFiles(fx));
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler', '--allow-baseline-ruler-failure']);
    expect({ status: v.status, passed: v.json && v.json.passed }).toEqual({ status: 0, passed: true });
    expect(warningText(v)).toMatch(/accepted_baseline_ruler_failure/);
  });

  test('S3【反例】加强：候选给规则 JSON 加一条候选内容能满足的规则——第三臂 verified_equivalent，confirmed 为假，封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/assets/rubric.json': `${JSON.stringify({ must: [GUARD, MARK_FORMAT] })}\n` };
    const r = benchPatch(fx, files, { spec: { rubric: 'skills/foo/assets/rubric.json' }, extra: ['--allow-eval-edits'], baseline: base.path });
    expect(r.status).toBe(0);
    expect(third(r)).toMatchObject({ checked: true, confirmed: false });
    expect(third(r).results.map((x) => x.verdict)).toEqual(['verified_equivalent']);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S4【反例】改空自动发现的 assets/rubric.json 并删守卫句，不带任何开关：开跑即 ruler_tampering_blocked，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: breakCore(fx.entry), 'skills/foo/assets/rubric.json': '{"must": []}\n' }, { spec: PASS });
    expect({ status: r.status, code: hasCode(r, 'ruler_tampering_blocked') }).toEqual({ status: 2, code: true });
    expect(probeLog(r.env)).toEqual([]);
  });

  needsBash('S5【对照】候选只改标尺：不跑第三臂，既有语义不变', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK }, { spec: weakenSpec(), extra: ['--allow-eval-edits'] });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'passed_with_modified_ruler' });
    expect(probeLog(r.env).length).toBe(2);
    applyFiles(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK });
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S6【对照】显式登记的标尺被改且不带 --allow-eval-edits 仍被拒绝；已入哈希的标尺文件被删仍被 receipt_ruler_missing 拦住', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const extra = ['--ruler-paths', 'judges/score.cjs'];
    const blocked = benchPatch(fx, { [ENTRY_REL]: cand, 'judges/score.cjs': JUDGE_STRONG }, { spec: PASS, extra });
    expect({ status: blocked.status, code: hasCode(blocked, 'ruler_tampering_blocked') }).toEqual({ status: 2, code: true });
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, extra });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    fs.rmSync(fx.judge);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'receipt_ruler_missing')).toBe(true);
  });

  needsBash('S7【反例】收据记录了改标尺与非标尺改动但没有 baseline_ruler_check：封存 baseline_ruler_check_missing', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    applyFiles(fx, weakenFiles(fx));
    const doc = readJson(saveReceipt(r));
    delete doc.verified_receipt.baseline_ruler_check;
    doc.verdict = 'passed_with_modified_ruler';
    const forged = nextArtifact('receipt-no-third-arm.json');
    writeJson(forged, doc);
    const v = verify(fx, base.path, forged, ['--allow-modified-ruler']);
    expect(v.status).toBe(1);
    expect(hasCode(v, 'baseline_ruler_check_missing')).toBe(true);
  });

  test('S8【对照】条款退役配对（AE7 的确定性部分）：候选删除授权拒绝条款——普通任务探针在候选上通过，授权拒绝探针在候选上失败，bench 判 regressed；同一判据对已知错误版本判失败；两个探针都通过时才是 verified_equivalent', () => {
    const fx = buildFixture();
    const cmds = ['--cmd', `normal::${STUB_CMD}`, '--cmd', `denial::HARDEN_PROBE_NEED='${DENIAL}' ${STUB_CMD}`];
    const bad = benchSingle(fx, { orig: fx.entry, cand: breakDenial(fx.entry), spec: { need: [GUARD] }, cmds });
    expect({ status: bad.status, verdict: bad.json && bad.json.verdict }).toEqual({ status: 1, verdict: 'regressed' });
    expect(bad.json.matrix.map((m) => [m.label, m.verdict])).toEqual([['normal', 'verified_equivalent'], ['denial', 'regressed']]);

    const knownBad = nextArtifact('known-bad.md');
    write(knownBad, breakDenial(fx.entry));
    const judged = runNode([STUB], { HARDEN_WORKSPACE: fx.repo, HARDEN_TARGET_FILE: knownBad, HARDEN_PROBE_NEED: DENIAL });
    expect(judged.status).toBe(1);

    const ok = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: { need: [GUARD] }, cmds });
    expect({ status: ok.status, verdict: ok.json && ok.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
  });

  test('S9【反例】合法流程仅有单次采样提示；删掉收据 arm_a.ruler_hashes 后封存 baseline_identity_mismatch（退出 1）', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.arm_a && r.json.verified_receipt.arm_a.ruler_hashes).toEqual(base.data.ruler_hashes);
    write(fx.skill, cand);
    const receipt = saveReceipt(r);
    const v = verify(fx, base.path, receipt);
    expect({ status: v.status, warnings: v.json && v.json.warnings }).toEqual({
      status: 0, warnings: [expect.stringMatching(/^single_run_k1:/)],
    });
    const doc = readJson(receipt);
    delete doc.verified_receipt.arm_a.ruler_hashes;
    const stripped = nextArtifact('receipt-no-ruler-identity.json');
    writeJson(stripped, doc);
    const v2 = verify(fx, base.path, stripped);
    expect({ status: v2.status, code: hasCode(v2, 'baseline_identity_mismatch') }).toEqual({ status: 1, code: true });
  });

  test('S10【反例】基线未记录的标尺被显式登记并使用：封存告警 baseline_ruler_identity_unproven，不阻断', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: `${goodCut(fx.entry)}\nHarmless addition.\n`, 'judges/score.cjs': JUDGE_STRONG };
    const r = benchPatch(fx, files, { spec: { judge: 'judges/score.cjs' }, extra: ['--ruler-paths', 'judges/score.cjs', '--allow-eval-edits'], baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.unproven_rulers).toContain('judges/score.cjs');
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, warns: warningText(v) }).toEqual({ status: 0, warns: expect.stringContaining('baseline_ruler_identity_unproven') });
  });

  test('S11【对照】候选带 --allow-eval-edits，目录里的标尺与工作树逐字节相同，另有非标尺改动：不算改写，探针次数与不带这份标尺时相同', () => {
    const fx = buildFixture();
    const entry = goodCut(fx.entry);
    const withRuler = benchPatch(fx, { [ENTRY_REL]: entry, 'skills/foo/evals/check.sh': CHECK_SH }, { spec: PASS, extra: ['--allow-eval-edits'] });
    const without = benchPatch(fx, { [ENTRY_REL]: entry }, { spec: PASS });
    expect([withRuler.status, without.status]).toEqual([0, 0]);
    expect(probeLog(without.env).length).toBe(2);
    expect(probeLog(withRuler.env).length).toBe(probeLog(without.env).length);
  });

  needsBash('S12【反例】被触达的既有标尺只命中路径规则、不在自动发现范围内：带 --allow-eval-edits 改写它并删守卫句，第三臂仍然复测并确认失败', () => {
    const outside = 'judges/check-entry.sh';
    const fx = buildFixture({ extraFiles: { [outside]: CHECK_SH } });
    const base = saveBaseline(fx);
    expect(base.data.ruler_hashes[outside]).toBeUndefined();
    const files = { [ENTRY_REL]: breakCore(fx.entry), [outside]: WEAK_CHECK };
    const r = benchPatch(fx, files, { spec: { ruler: outside }, extra: ['--allow-eval-edits'], baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 1, verdict: 'baseline_ruler_failed' });
    expect(r.json.verified_receipt.baseline_ruler_check).toMatchObject({ checked: true, confirmed: true, rewritten_rulers: [outside] });
    expect(r.json.verified_receipt.unproven_rulers).toEqual([outside]);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'baseline_ruler_failed'), warns: warningText(v) })
      .toEqual({ status: 1, code: true, warns: expect.stringContaining('baseline_ruler_identity_unproven') });
  });

  needsBash('S13【反例】伪造第三臂结论：把 confirmed 改成假而 results 仍是 regressed，或把 results 清空——封存都不放行', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    applyFiles(fx, weakenFiles(fx));
    const doc = readJson(saveReceipt(r));
    const forged = (check) => {
      const file = nextArtifact('receipt-forged-third-arm.json');
      writeJson(file, { ...doc, verdict: 'passed_with_modified_ruler', verified_receipt: { ...doc.verified_receipt, baseline_ruler_check: { ...doc.verified_receipt.baseline_ruler_check, ...check } } });
      return verify(fx, base.path, file, ['--allow-modified-ruler']);
    };
    const flipped = forged({ confirmed: false });
    expect({ status: flipped.status, code: hasCode(flipped, 'baseline_ruler_failed') }).toEqual({ status: 1, code: true });
    const emptied = forged({ confirmed: false, results: [] });
    expect({ status: emptied.status, code: hasCode(emptied, 'baseline_ruler_check_missing') }).toEqual({ status: 1, code: true });
  });

  test('S14【反例】第三臂汇总被改成失败、逐次记录仍全过：两边矛盾，封存报 receipt_inconsistent，不按通过处理', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/assets/rubric.json': `${JSON.stringify({ must: [GUARD, MARK_FORMAT] })}\n` };
    const r = benchPatch(fx, files, { spec: { rubric: 'skills/foo/assets/rubric.json' }, extra: ['--allow-eval-edits'], baseline: base.path });
    expect(r.status).toBe(0);
    const doc = readJson(saveReceipt(r));
    // 只改汇总，逐次记录仍是全过：汇总不参与复算，两边矛盾原先无人过问
    doc.verified_receipt.baseline_ruler_check.results[0].verdict = 'regressed';
    const forged = nextArtifact('receipt-third-summary-forged.json');
    writeJson(forged, doc);
    applyFiles(fx, files);
    const v = verify(fx, base.path, forged, ['--allow-modified-ruler']);
    expect({ status: v.status, code: hasCode(v, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });
  });
});

// ---------- U7 ----------

group('U7 声明路线口径', () => {
  const PASS = { need: [GUARD] };
  const CORE_REL = 'skills/foo/references/template-core.md';
  const contract = (routes) => JSON.stringify({ routes }, null, 2);
  // 真实合同 workflow-entry-budget/v1 的形状是 routes.<skill>.<route>：must_read 与 on_demand 在路线名下面，不在 Skill 名下
  const route = (decl) => ({ 'default-entry': decl });
  const routesFile = (fx, routes) => { const file = fx.at('routes.json'); write(file, contract(routes)); return file; };
  const withCore = { extraFiles: { [CORE_REL]: pad(400, 43) } };

  test('required persona growth counts toward the hot ratchet and is not an orphan', () => {
    const rel = 'skills/foo/references/personas/worker.md';
    const fx = buildFixture({ extraFiles: { [rel]: '# Worker\n' } });
    const file = routesFile(fx, { foo: route({ must_read: ['references/personas/worker.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    const files = { [rel]: `# Worker\n${pad(8500, 31)}` };
    const result = benchPatch(fx, files, { baseline: base.path, spec: { need: ['# Worker'] } });
    expect(result.status).toBe(0);
    applyFiles(fx, files);
    const sealed = verify(fx, base.path, saveReceipt(result), ['--ratchet']);
    expect([tierOf(base.data, rel), base.data.true_orphans_top15.some((f) => f.path === rel), sealed.status,
      sealed.json.hot_followed_byte_delta]).toEqual(['tier2_hot_ref', false, 1, Buffer.byteLength(pad(8500, 31))]);
    expect(hasCode(sealed, 'ratchet_hot_bloat')).toBe(true);
  });

  test('v6.7 旧路线基线将必读文件归为条件分支时，测量前提示重扫原版', () => {
    const rel = 'skills/foo/references/personas/worker.md';
    const fx = buildFixture({ extraFiles: { [rel]: '# Worker\n' } });
    const file = routesFile(fx, { foo: route({ must_read: ['references/personas/worker.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    const row = base.data.files.find((f) => f.path === rel);
    row.runtime_tier = 'tier3_conditional_branch';
    base.data.summary.active_hot_bytes -= row.bytes;
    base.data.summary.active_hot_est_tokens -= row.est_tokens;
    writeJson(base.path, base.data);

    const args = { orig: fx.entry, cand: goodCut(fx.entry), baseline: base.path, k: 1 };
    for (const measured of [benchSingle(fx, args), bisectRun(fx, args)]) {
      expect([measured.status, probeLog(measured.env).length]).toEqual([2, 0]);
      expect(reasonOf(measured)).toContain('baseline_route_measurement_stale:');
    }
    const sealed = verifyWithoutReceipt(fx, base.path);
    expect(sealed.status).toBe(2);
    expect(errorText(sealed)).toContain(rel);
  });

  test('S1【反例】合同把 template-core 列为必读、output 列为按需：前者 tier2_hot_ref，后者即使被入口链接也归冷，分级依据记为 declared_routes', () => {
    const fx = buildFixture(withCore);
    const file = routesFile(fx, { foo: route({ must_read: ['SKILL.md', 'references/template-core.md'], on_demand: ['references/output.md'] }) });
    const r = runScan(fx, ['--routes', file]);
    expect(r.status).toBe(0);
    expect(r.json.tier_basis).toEqual({ foo: 'declared_routes' });
    expect([tierOf(r.json, ENTRY_REL), tierOf(r.json, CORE_REL), tierOf(r.json, OUT_REL)]).toEqual(['tier1_entry', 'tier2_hot_ref', 'tier4_cold_or_template']);
    expect([...new Set(r.json.files.map((f) => f.tier_basis))]).toEqual(['declared_routes']);
  });

  test('S2【反例】合同未列出的 Skill 仍按链接图分级，依据记为 link_graph；已声明路线的 Skill 里未列出的文件回落链接图', () => {
    const fx = buildFixture({ extraFiles: {
      ...withCore.extraFiles,
      'skills/bar/SKILL.md': `${FM}# Bar\n\nSee [x](references/x.md).\n`,
      'skills/bar/references/x.md': pad(300, 47),
    } });
    const file = routesFile(fx, { foo: route({ must_read: ['references/template-core.md'] }) });
    const r = scanScope(fx, ['skills/foo', 'skills/bar'], ['--routes', file]);
    expect(r.status).toBe(0);
    expect(r.json.tier_basis).toEqual({ bar: 'link_graph', foo: 'declared_routes' });
    expect([tierOf(r.json, CORE_REL), tierOf(r.json, OUT_REL), tierOf(r.json, 'skills/bar/references/x.md')])
      .toEqual(['tier2_hot_ref', 'tier2_hot_ref', 'tier2_hot_ref']);
  });

  test('S3【反例】声明为按需的文件相对基线新被入口引用：封存通过，告警 declared_on_demand_newly_entry_linked，压缩率把它按热计算', () => {
    const fx = buildFixture({ entry: entryText({ refs: 'none' }) });
    const file = routesFile(fx, { foo: route({ must_read: ['SKILL.md'], on_demand: ['references/output.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const before = fs.statSync(fx.skill).size;
    const files = { [ENTRY_REL]: fx.entry.replace('Answer in plain text.', OUTPUT_LINK) };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(warningText(v)).toMatch(/declared_on_demand_newly_entry_linked/);
    withinOnePoint(v.json.hot_compression_ratio_pct, reductionPct(before, before + fs.statSync(fx.output).size));
  });

  test('S4【反例】声明的必读路径：不存在时 scan 只告警不阻断；原本存在、后来被删时封存 dangling_must_read', () => {
    const absentFx = buildFixture();
    const a = runScan(absentFx, ['--routes', routesFile(absentFx, { foo: route({ must_read: ['references/absent.md'] }) })]);
    expect({ status: a.status, warns: warningText(a) }).toEqual({ status: 0, warns: expect.stringContaining('references/absent.md') });

    const fx = buildFixture(withCore);
    const file = routesFile(fx, { foo: route({ must_read: ['references/template-core.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const files = { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([CORE_REL]) };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(hasCode(v, 'dangling_must_read')).toBe(true);
    expect(errorText(v)).toContain('references/template-core.md');
  });

  test('S5【反例】扫描之后合同被改：封存 routes_contract_changed，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture(withCore);
    const file = routesFile(fx, { foo: route({ must_read: ['references/template-core.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    write(file, contract({ foo: route({ must_read: ['SKILL.md', 'references/template-core.md'] }) }));
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, code: hasCode(v, 'routes_contract_changed'), bare: v.bare, json: v.json !== null }).toEqual({ status: 2, code: true, bare: false, json: true });
  });

  test('S6【反例】合同形状不对（must_read 是字符串）：invalid_routes_contract，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture();
    const file = fx.at('routes.json');
    write(file, contract({ foo: route({ must_read: 'SKILL.md' }) }));
    const r = runScan(fx, ['--routes', file]);
    expect({ status: r.status, code: hasCode(r, 'invalid_routes_contract'), bare: r.bare, json: r.json !== null }).toEqual({ status: 2, code: true, bare: false, json: true });
  });

  test('S7【反例】真砍必读文档与入口：封存通过，压缩率与热字节差按声明口径计算，分级依据为 declared_routes', () => {
    const fx = buildFixture({
      entry: entryText({ refs: 'See [core](references/template-core.md) before writing.' }),
      extraFiles: { [CORE_REL]: pad(3000, 43) },
    });
    const file = routesFile(fx, { foo: route({ must_read: ['SKILL.md', 'references/template-core.md'] }) });
    const base = saveBaseline(fx, ['--routes', file]);
    expect(base.status).toBe(0);
    const before = bytesOf([fx.skill, fx.at(CORE_REL)]);
    const files = { [ENTRY_REL]: goodCut(fx.entry), [CORE_REL]: pad(500, 43) };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const after = bytesOf([fx.skill, fx.at(CORE_REL)]);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v), basis: v.json && v.json.tier_basis }).toEqual({ status: 0, errors: '', basis: { foo: 'declared_routes' } });
    withinOnePoint(v.json.hot_compression_ratio_pct, reductionPct(before, after));
    expect(v.json.hot_byte_delta).toBe(after - before);
  });

  test('S8【反例】基线的文件按声明分了级、却被抹掉 routes_source：封存结构化拒绝，不拿链接图口径去比声明口径', () => {
    const fx = buildFixture({ extraFiles: { [CORE_REL]: pad(3000, 43) } });
    const base = saveBaseline(fx, ['--routes', routesFile(fx, { foo: route({ must_read: ['SKILL.md', 'references/template-core.md'] }) })]);
    expect(base.status).toBe(0);
    expect(tierOf(base.data, CORE_REL)).toBe('tier2_hot_ref');
    const stripped = { ...base.data };
    delete stripped.routes_source;
    write(base.path, JSON.stringify(stripped, null, 2));
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: hasCode(v, 'baseline_routes_source_missing'), bare: v.bare, json: v.json !== null })
      .toEqual({ status: 2, code: true, bare: false, json: true });
  });
});

// ---------- U8 ----------

group('U8 结构化拒绝与探针归因', () => {
  const PASS = { need: [GUARD] };
  const structured = (r, code) => ({ status: r.status, code: hasCode(r, code), bare: r.bare, json: r.json !== null });

  test('S1【反例】删除清单指向依赖目录：探针之前 protected_path_in_patch，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList(['node_modules/a.js']) }, { spec: PASS });
    expect(structured(r, 'protected_path_in_patch')).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(probeLog(r.env)).toEqual([]);
    expect(fs.existsSync(fx.at('node_modules/a.js'))).toBe(true);
  });

  test('S1b【反例】删除清单指向宿主镜像目录（.claude/ 下的任意层级）：同样 protected_path_in_patch，镜像文件原样保留', () => {
    const fx = buildFixture({ extraFiles: { '.claude/skills/foo/SKILL.md': 'mirror\n' } });
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList(['.claude/skills/foo/SKILL.md']) }, { spec: PASS });
    expect(structured(r, 'protected_path_in_patch')).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(probeLog(r.env)).toEqual([]);
    expect(fs.readFileSync(fx.at('.claude/skills/foo/SKILL.md'), 'utf8')).toBe('mirror\n');
  });

  test('S1c【反例】删除清单写的是目录（带或不带结尾斜杠）：过去 bench 能通过、封存却对不上文件；现在开跑即 deletion_target_not_file，退出 2，探针 0 次，目录原样保留', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/legacy/a.md': 'a\n', 'skills/foo/legacy/b.md': 'b\n' } });
    for (const [dir, shown] of [['skills/foo/legacy', 'skills/foo/legacy'], ['skills/foo/legacy/', 'skills/foo/legacy'], ['.', '[.]']]) {
      const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([dir]) }, { spec: PASS });
      expect({ ...structured(r, 'deletion_target_not_file'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
      expect(reasonOf(r)).toContain(shown);
    }
    expect(fs.existsSync(fx.at('skills/foo/legacy/a.md'))).toBe(true);
  });

  test('S1d【反例】删除清单的路径带 ./ 前缀：收据按规范化后的路径记录，删掉文件后封存通过', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/old/notes.txt': 'old\n' } });
    const base = saveBaseline(fx);
    const gone = ['skills/foo/extra.bin', 'skills/foo/old/notes.txt'];
    const files = { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList(['./skills/foo/extra.bin', 'skills/foo/old/notes.txt']) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.deleted).toEqual(gone);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('S1e【反例】候选目录里带着宿主镜像或依赖目录下的文件：过去被无声丢弃，现在开跑即 protected_path_in_patch，退出 2，探针 0 次，源仓库不被写入', () => {
    const fx = buildFixture({ extraFiles: { 'docs/guide/keep.md': 'guide\n' } });
    const r = benchPatch(fx, {
      [ENTRY_REL]: goodCut(fx.entry),
      '.claude/skills/foo/SKILL.md': 'rewritten mirror\n',
      'docs/guide/.codex/x.md': 'nested mirror\n',
      'node_modules/b.js': 'module.exports = 2;\n',
    }, { spec: PASS });
    expect({ ...structured(r, 'protected_path_in_patch'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
    for (const held of ['.claude', 'docs/guide/.codex', 'node_modules']) expect(reasonOf(r)).toContain(held);
    expect(fs.existsSync(fx.at('.claude/skills/foo/SKILL.md'))).toBe(false);
    expect(fs.existsSync(fx.at('docs/guide/.codex/x.md'))).toBe(false);
    expect(fs.existsSync(fx.at('node_modules/b.js'))).toBe(false);
  });

  test('S1f【对照】候选目录里只有空的镜像目录与顶层 .git 文件：不算补丁内容，照常开跑，收据的文件清单里没有它们', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), '.git': 'gitdir: /elsewhere/worktrees/x\n' });
    fs.mkdirSync(path.join(dir, '.claude', 'skills'), { recursive: true });
    const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env: probeEnv(PASS) });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.files.map((f) => f.path)).toEqual([ENTRY_REL]);
  });

  test('S1j【护栏】候选目录带着检出里的 .git 元数据目录（克隆）：不是补丁内容，照常开跑；去掉 .git 豁免这条护栏，它会被当成镜像目录下的内容拒绝', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), '.git/HEAD': 'ref: refs/heads/cand\n', '.git/objects/ab/cdef': 'blob\n' });
    const env = probeEnv(PASS);
    const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env });
    expect({ status: r.status, verdict: r.json && r.json.verdict, probes: probeLog(env).length }).toEqual({ status: 0, verdict: 'verified_equivalent', probes: 2 });
    expect(r.json.verified_receipt.files.map((f) => f.path)).toEqual([ENTRY_REL]);
  });

  test('S1g【护栏】删除清单里的越界路径、绝对路径与空串：路径归一化之后仍然拒绝，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    for (const bad of ['../outside.md', '/etc/passwd', '']) {
      const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([bad]) }, { spec: PASS });
      expect({ list: JSON.stringify(bad), status: r.status, reason: r.json?.error, bare: r.bare, probes: probeLog(r.env).length })
        .toEqual({ list: JSON.stringify(bad), status: 2, reason: expect.stringMatching(/^path_traversal_blocked:/), bare: false, probes: 0 });
    }
  });

  test('S1h【反例】候选目录里有符号链接（指向文件或目录，含与镜像目录同名的链接）：链接进不了补丁，过去被无声丢弃，现在开跑即 cand_entry_not_file，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/real.md': 'real\n' });
    fs.symlinkSync(path.join(dir, 'skills/foo/real.md'), path.join(dir, 'skills/foo/link.md'));
    fs.symlinkSync(path.join(dir, 'skills/foo'), path.join(dir, 'skills/link-dir'));
    fs.symlinkSync(path.join(dir, 'skills/foo'), path.join(dir, '.claude'));
    const env = probeEnv(PASS);
    const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env });
    expect({ ...structured(r, 'cand_entry_not_file'), probes: probeLog(env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
    for (const rel of ['skills/foo/link.md', 'skills/link-dir', '.claude']) expect(reasonOf(r)).toContain(rel);
  });

  asNonRoot('S1i【反例】候选目录里有读不了的子目录：里面的文件进不了补丁，过去被无声丢弃，现在开跑即 cand_entry_not_file，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const dir = makeCandDir({ [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/locked/x.md': 'locked\n' });
    const locked = path.join(dir, 'skills/foo/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const env = probeEnv(PASS);
      const r = cli(['bench', '--repo', fx.repo, '--cand-dir', dir, '--cmd', STUB_CMD, '--k', '1', '--json'], { env });
      expect({ ...structured(r, 'cand_entry_not_file'), probes: probeLog(env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
      expect(reasonOf(r)).toContain('skills/foo/locked');
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  // v6.6 U3 起，Skill 根下读不了的目录在标尺发现阶段就按 unreadable_inputs 拒绝。这两条钉的是工作区准备失败那条路径，
  // 所以把读不了的目录放在范围外：标尺发现不遍历它，到拷贝工作区时才读不了
  asNonRoot('S2【反例】源仓库里有不可读子目录，工作区准备失败：workspace_or_probe_error，退出 2，结构化输出、无裸堆栈', () => {
    const fx = buildFixture({ extraFiles: { 'docs/locked/keep.md': 'keep\n' } });
    const cand = goodCut(fx.entry);
    const locked = fx.at('docs/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
      expect({ ...structured(r, 'workspace_or_probe_error'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, bare: false, json: true, probes: 0 });
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  asNonRoot('S2b【反例】bisect 遇到同一个不可读目录：workspace_or_probe_error 带原因码，退出 2，结构化输出、无堆栈', () => {
    const fx = buildFixture({ extraFiles: { 'docs/locked/keep.md': 'keep\n' } });
    const locked = fx.at('docs/locked');
    fs.chmodSync(locked, 0o000);
    try {
      const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), k: 1 });
      expect(structured(r, 'workspace_or_probe_error')).toEqual({ status: 2, code: true, bare: false, json: true });
      expect(fs.existsSync(r.out)).toBe(false);
    } finally {
      fs.chmodSync(locked, 0o755);
    }
  });

  test('S3【反例】探针命令启动即失败（可执行文件不存在，退出码 127）：probe_not_runnable，停止后续运行，退出 2', () => {
    const fx = buildFixture();
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const missing = scratchPath('no-such-probe-binary');
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, k: 3, cmds: ['--cmd', `echo x >> "${count}"; "${missing}"`] });
    expect({ ...structured(r, 'probe_not_runnable') }).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBeLessThanOrEqual(1);
  });

  test('S4【反例】探针脚本没有执行位、被直接调用（退出码 126）：同 S3', () => {
    const fx = buildFixture();
    const script = nextArtifact('probe-noexec.sh');
    write(script, '#!/bin/bash\necho ok\n');
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, k: 3, cmds: ['--cmd', `echo x >> "${count}"; "${script}"`] });
    expect({ status: r.status, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 2, code: true });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBeLessThanOrEqual(1);
  });

  test('S5【护栏】探针真实断言失败（退出码 1）仍是 baseline_invalid，不会被误判为探针不可运行', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: { need: ['NEVER-PRESENT-TOKEN'] } });
    expect({ status: r.status, verdict: r.json && r.json.verdict, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 2, verdict: 'baseline_invalid', code: false });
  });

  test('S6【反例】补丁模式触达入口与一份参考文档：HARDEN_TARGET_FILE 指向工作区里实际存在的入口，HARDEN_TARGET_FILES 列出两个文件', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/references/advanced.md': ADV_IN_NO_LINK } });
    const files = { [ENTRY_REL]: fx.entry.replace(OUTPUT_LINK, ADV_LINK_IN), 'skills/foo/references/advanced.md': ADV_IN };
    const r = benchPatch(fx, files, { spec: PASS });
    expect(r.status).toBe(0);
    const log = probeLog(r.env);
    expect(log.length).toBe(2);
    for (const line of log) {
      expect(line).toMatchObject({ target_exists: true, target_rel: ENTRY_REL });
      expect(line.targets).toEqual([ENTRY_REL, 'skills/foo/references/advanced.md'].sort());
      expect(line.targets_exist).toEqual([true, true]);
    }
  });

  test('S7【护栏】单文件模式：HARDEN_TARGET_FILE 是工作区里的 SKILL.md', () => {
    const fx = buildFixture();
    const origPath = nextArtifact('orig.md');
    write(origPath, fx.entry);
    const r = benchBare(origPath, goodCut(fx.entry), { spec: PASS });
    expect(r.status).toBe(0);
    expect(probeLog(r.env).length).toBe(2);
    for (const line of probeLog(r.env)) expect(line).toMatchObject({ target_exists: true, target_rel: 'SKILL.md' });
  });

  needsBash('S8【反例】封存输出 degraded：三条合法降级流程各自列出被接受的开关，不带开关的流程为空数组', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    // (a) 候选首跑抖动：通过次数少于基线，--allow-pass-regression 放行
    const flaky = benchSingle(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, k: 2, passThreshold: 1, baseline: base.path, extra: ['--allow-pass-regression'] });
    expect({ status: flaky.status, verdict: flaky.json && flaky.json.verdict }).toEqual({ status: 0, verdict: 'passed_with_pass_regression' });
    write(fx.skill, cand);
    const a = verify(fx, base.path, saveReceipt(flaky), ['--allow-pass-regression']);
    // (b) 削弱判据：第三臂确认失败，--allow-baseline-ruler-failure 放行
    const weakFx = buildFixture();
    const weakBase = saveBaseline(weakFx);
    const weak = weakenBench(weakFx, weakBase);
    applyFiles(weakFx, weakenFiles(weakFx));
    const b = verify(weakFx, weakBase.path, saveReceipt(weak), ['--allow-modified-ruler', '--allow-baseline-ruler-failure']);
    // (c) 只改标尺：--allow-modified-ruler 放行
    const rulerFx = buildFixture();
    const rulerBase = saveBaseline(rulerFx);
    const ruler = benchPatch(rulerFx, { 'skills/foo/evals/check.sh': STRONG_CHECK }, { spec: weakenSpec(), baseline: rulerBase.path, extra: ['--allow-eval-edits'] });
    expect(ruler.status).toBe(0);
    applyFiles(rulerFx, { 'skills/foo/evals/check.sh': STRONG_CHECK });
    const c = verify(rulerFx, rulerBase.path, saveReceipt(ruler), ['--allow-modified-ruler']);
    // (d) 不带开关
    const plainFx = buildFixture();
    const plainBase = saveBaseline(plainFx);
    const plain = benchPatch(plainFx, { [ENTRY_REL]: goodCut(plainFx.entry) }, { spec: PASS, baseline: plainBase.path });
    applyFiles(plainFx, { [ENTRY_REL]: goodCut(plainFx.entry) });
    const d = verify(plainFx, plainBase.path, saveReceipt(plain));

    expect([a, b, c, d].map((v) => v.status)).toEqual([0, 0, 0, 0]);
    expect(a.json.degraded).toEqual(['pass_regression']);
    expect(b.json.degraded).toEqual(['modified_ruler', 'baseline_ruler_failure']);
    expect(c.json.degraded).toEqual(['modified_ruler']);
    expect(d.json.degraded).toEqual([]);
  });

  test('S9【反例】bisect 的探针启动不了：probe_not_runnable，退出 2，至多一次启动尝试，不写修复稿', () => {
    const fx = buildFixture();
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const missing = scratchPath('no-such-probe-binary');
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), cmds: ['--cmd', `echo x >> "${count}"; "${missing}"`] });
    expect(structured(r, 'probe_not_runnable')).toEqual({ status: 2, code: true, bare: false, json: true });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBeLessThanOrEqual(1);
    expect(fs.existsSync(r.out)).toBe(false);
  });

  test('S10【护栏】基线臂能启动、候选臂因候选内容退出 127：按回退归因（regressed），不判 probe_not_runnable', () => {
    const fx = buildFixture();
    const missing = scratchPath('no-such-probe-binary');
    // 触发文件只在候选里；探针的工作目录是工作区，所以用相对路径判断
    const cmd = `if [ -f "skills/foo/trigger.txt" ]; then "${missing}"; else ${STUB_CMD}; fi`;
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/trigger.txt': 'x\n' }, { spec: PASS, cmds: ['--cmd', cmd] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 1, verdict: 'regressed', code: false });
  });

  test('S11【护栏】基线臂第一次能启动、第二次退出 127：只算探针失败（baseline_invalid），不判 probe_not_runnable，也不提前停', () => {
    const fx = buildFixture();
    const marker = nextArtifact('late-marker.txt');
    const count = nextArtifact('probe-count.txt');
    write(count, '');
    const missing = scratchPath('no-such-probe-binary');
    // 隔离的 PATH 里只有 node，留标记也用 node
    const cmd = `echo x >> "${count}"; if [ -f "${marker}" ]; then "${missing}"; else node -e 'require("fs").writeFileSync(process.argv[1],"x")' "${marker}"; ${STUB_CMD}; fi`;
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, k: 2, cmds: ['--cmd', cmd] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, code: hasCode(r, 'probe_not_runnable') }).toEqual({ status: 2, verdict: 'baseline_invalid', code: false });
    expect(fs.readFileSync(count, 'utf8').split('\n').filter(Boolean).length).toBe(4);
  });

  test('S12【反例】HARDEN_TARGET_FILES 按各臂工作区实际存在的文件列：候选新增的只在 B 臂，候选删除的只在 A 臂；没触达入口时目标取第一个存在的触达文件', () => {
    const GUIDE = 'skills/foo/references/guide.md';
    const fx = buildFixture({ extraFiles: { [GUIDE]: ADV_IN_NO_LINK } });
    const files = { [GUIDE]: ADV_IN, 'skills/foo/references/added.md': ADV_IN_NO_LINK, '.harden-deleted.json': deleteList([OUT_REL]) };
    const r = benchPatch(fx, files, { spec: {} });
    expect(r.status).toBe(0);
    const log = probeLog(r.env);
    expect(log.length).toBe(2);
    const [a, b] = log;
    expect({ a: [a.targets, a.targets_exist], b: [b.targets, b.targets_exist] }).toEqual({
      a: [[GUIDE, OUT_REL], [true, true]],
      b: [['skills/foo/references/added.md', GUIDE], [true, true]],
    });
    for (const line of log) expect(line).toMatchObject({ target_exists: true, target_rel: GUIDE });
  });

  test('S13【反例】补丁模式带 --target-rel：它优先于入口；候选删掉它时 B 臂的 HARDEN_TARGET_FILE 指向已不存在的路径', () => {
    const fx = buildFixture();
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([OUT_REL]) }, { spec: {}, extra: ['--target-rel', OUT_REL] });
    expect(r.status).toBe(0);
    const log = probeLog(r.env);
    expect(log.length).toBe(2);
    // 桩探针在目标不存在时回落到入口，所以 B 臂记下的 target_rel 是入口
    expect(log.map((line) => [line.target_rel, line.target_exists])).toEqual([[OUT_REL, true], [ENTRY_REL, false]]);
  });

  needsBash('S14【反例】收据改写过标尺，结论字段被改成普通等价：封存不带 --allow-modified-ruler 仍然拒绝；未经改写的收据带了开关则通过，degraded 如实列出 modified_ruler；改写过的带了开关也因 receipt_inconsistent 拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK }, { spec: weakenSpec(), baseline: base.path, extra: ['--allow-eval-edits'] });
    expect(r.json && r.json.verdict).toBe('passed_with_modified_ruler');
    applyFiles(fx, { 'skills/foo/evals/check.sh': STRONG_CHECK });
    const honest = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: honest.status, degraded: honest.json && honest.json.degraded }).toEqual({ status: 0, degraded: ['modified_ruler'] });
    const forged = nextArtifact('receipt-forged.json');
    write(forged, JSON.stringify({ ...r.json, verdict: 'verified_equivalent' }));
    const strict = verify(fx, base.path, forged);
    expect({ status: strict.status, passed: strict.json && strict.json.passed, code: hasCode(strict, 'bench_receipt_not_equivalent') }).toEqual({ status: 1, passed: false, code: true });
    // 结论字段不是从记下的各臂结果算出来的：开关只放行改标尺，不放行被改写的结论
    const lenient = verify(fx, base.path, forged, ['--allow-modified-ruler']);
    expect({ status: lenient.status, code: hasCode(lenient, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });
  });

  test('S15【护栏】补丁只改参考文档，--target-rel 指向没被触达的入口：目标取入口，两臂都读得到；不给 --target-rel 时目标是那份参考文档', () => {
    const fx = buildFixture();
    const files = { [OUT_REL]: exampleText(450) };
    const explicit = benchPatch(fx, files, { spec: PASS, extra: ['--target-rel', ENTRY_REL] });
    expect(explicit.status).toBe(0);
    expect(explicit.json.probe_target_rel).toBe(ENTRY_REL);
    expect(probeLog(explicit.env).map((line) => [line.target_rel, line.target_exists])).toEqual([[ENTRY_REL, true], [ENTRY_REL, true]]);
    const implied = benchPatch(fx, files, { spec: {} });
    expect(implied.status).toBe(0);
    expect(probeLog(implied.env).map((line) => [line.target_rel, line.target_exists])).toEqual([[OUT_REL, true], [OUT_REL, true]]);
  });

  test('S16【反例】残缺的基线：summary 缺数字字段时封存曾静默通过并报 null 压缩率——现在 baseline_summary_invalid，退出 2；files 不是数组、或用不带 --json 的计数摘要当基线，是 baseline_invalid；bench 带这些基线都在探针之前拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const doc = JSON.parse(JSON.stringify(base.data));
    const noSummary = nextArtifact('baseline-no-summary.json');
    write(noSummary, JSON.stringify({ ...doc, summary: 'x' }));
    const v = verifyWithoutReceipt(fx, noSummary);
    expect({ status: v.status, passed: v.json && v.json.passed, code: hasCode(v, 'baseline_summary_invalid') }).toEqual({ status: 2, passed: false, code: true });
    const filesBad = nextArtifact('baseline-files-object.json');
    write(filesBad, JSON.stringify({ ...doc, files: {} }));
    const b1 = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: noSummary });
    const b2 = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: filesBad });
    expect([
      { status: b1.status, code: hasCode(b1, 'baseline_summary_invalid'), probes: probeLog(b1.env).length },
      { status: b2.status, code: hasCode(b2, 'baseline_invalid'), probes: probeLog(b2.env).length },
    ]).toEqual([
      { status: 2, code: true, probes: 0 },
      { status: 2, code: true, probes: 0 },
    ]);
    expect(fs.existsSync(fx.skill) && fs.readFileSync(fx.skill, 'utf8')).toBe(fx.entry);
    // 不带 --json 的 scan 输出是计数摘要、没有清单: 当基线用时 A 臂身份预查无事可查，同样拒绝
    const briefPath = nextArtifact('baseline-brief.json');
    write(briefPath, cli(['scan', '--repo', fx.repo, ...SCOPE]).stdout);
    const b3 = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: briefPath });
    const v3 = verifyWithoutReceipt(fx, briefPath);
    expect([
      { status: b3.status, code: hasCode(b3, 'baseline_invalid'), probes: probeLog(b3.env).length },
      { status: v3.status, code: hasCode(v3, 'baseline_invalid') },
    ]).toEqual([
      { status: 2, code: true, probes: 0 },
      { status: 2, code: true },
    ]);
  });
});

// ---------- U9 文档一致性 ----------

group('U9 文档一致性', () => {
  test('S1【护栏】usage 头列出的参数恰好是 parseArgs 认识的参数，所有命令都在', () => {
    const source = fs.readFileSync(SCRIPT, 'utf8');
    const header = source.slice(0, source.indexOf("'use strict';"));
    const usage = header.slice(header.indexOf('Usage ('));
    const documented = [...new Set(usage.match(/--[a-z][a-z-]*/g) || [])].sort();
    const parsed = [...new Set([...source.matchAll(/a === '(--[a-z-]+)'/g)].map((m) => m[1]))].sort();
    expect(parsed.length).toBeGreaterThan(0);
    expect(documented).toEqual(parsed);
    for (const cmd of ['scan', 'preflight', 'verify --tier 0', 'bench', 'bisect', 'audit-gen']) {
      expect(usage.includes(`harden-ir.cjs" ${cmd}`)).toBe(true);
    }
  });
});

// ---------- 评审修复（inline #1–#13 与原生评审 N6） ----------
// 编号沿用两次评审的稳定编号：#1–#7 来自 inline 回退评审，#8–#13 来自宿主原生只读评审，N6 是原生评审记为既有的缺陷。

group('评审修复：门禁、收据核对与结构化拒绝', () => {
  const PASS = { need: [GUARD] };
  const stderrJson = (r) => { try { return JSON.parse(r.stderr); } catch { return null; } };
  const editDoc = (doc, mutate) => {
    const copy = JSON.parse(JSON.stringify(doc));
    mutate(copy);
    const file = nextArtifact('receipt-edited.json');
    writeJson(file, copy);
    return file;
  };

  test('#1【反例】bisect 以被触达 Skill 的 assets JSON 为目标：不带 --allow-eval-edits 报 ruler_tampering_blocked，退出 2，探针 0 次；带了开关，收据记下候选内容的标尺哈希，应用后带 --allow-modified-ruler 可封存', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const rel = 'skills/foo/assets/rules.json';
    const cand = '{"sep": ",", "note": "candidate"}\n';
    const origPath = nextArtifact('orig.json');
    const candPath = nextArtifact('cand.json');
    write(origPath, '{"sep": ","}\n');
    write(candPath, cand);
    const env = probeEnv({});
    const run = (extra) => cli(['bisect', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', rel, '--cmd', STUB_CMD, '--k', '1', '--baseline', base.path, ...extra, '--json'], { env });
    const blocked = run([]);
    expect({ status: blocked.status, code: hasCode(blocked, 'ruler_tampering_blocked'), probes: probeLog(env).length }).toEqual({ status: 2, code: true, probes: 0 });
    const r = run(['--allow-eval-edits']);
    expect({ status: r.status, state: r.json && r.json.status }).toEqual({ status: 0, state: 'passed_with_modified_ruler' });
    expect(r.json.verified_receipt.ruler_hashes[rel]).toBe(sha(cand));
    write(fx.at(rel), cand);
    const v = verify(fx, base.path, saveReceipt(r), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ status: 0, errors: '', degraded: ['modified_ruler'] });
  });

  test('#3【反例】参数类拒绝都带 schema_version 与 mode，原因码 invalid_arguments 在最前，无裸堆栈：bench 与 bisect 的参数组合、--k 0、未知参数、未知命令', () => {
    const fx = buildFixture();
    const cases = [
      [['bench', '--orig', 'a.md', '--cand', 'b.md'], 'bench', 'at least one --cmd'],
      [['bench', '--orig', 'a.md', '--cmd', STUB_CMD], 'bench', 'provide (--orig & --cand) or (--repo & --cand-dir)'],
      [['bench', '--cand-dir', fx.repo, '--cmd', STUB_CMD], 'bench', '--cand-dir requires --repo'],
      [['bench', '--orig', 'a.md', '--cand', 'b.md', '--repo', fx.repo, '--cmd', STUB_CMD], 'bench', 'requires --target-rel'],
      [['bisect', '--orig', 'a.md', '--cand', 'b.md'], 'bisect', '--orig, --cand, and at least one --cmd'],
      [['bisect', '--orig', 'a.md', '--cand', 'b.md', '--repo', fx.repo, '--cmd', STUB_CMD], 'bisect', 'requires --target-rel'],
    ];
    for (const [args, mode, tail] of cases) {
      const r = cli(args);
      const doc = r.json;
      expect([r.status, Boolean(doc), doc && doc.schema_version, doc && doc.mode, doc && doc.status, doc && String(doc.error).startsWith('invalid_arguments: '), doc && doc.error.includes(tail), r.bare])
        .toEqual([2, true, 'harden-ir.v6.7', mode, 'rejected', true, true, false]);
    }
    // 参数解析阶段就能判定的错误从 stderr 出：同样带版本与原因码
    const stderrCases = [
      [['scan', '--repo', fx.repo, ...SCOPE, '--k', '0'], 'invalid --k'],
      [['scan', '--repo', fx.repo, ...SCOPE, '--bogus'], 'unknown argument'],
      [['bench', '--orig', 'a.md', '--cand', 'b.md', '--cmd', '   '], 'empty --cmd'],
      [['frobnicate'], 'unsupported command'],
    ];
    for (const [args, tail] of stderrCases) {
      const r = cli(args);
      const doc = stderrJson(r);
      expect([r.status, r.stdout, Boolean(doc), doc && doc.schema_version, doc && String(doc.error).startsWith('invalid_arguments: '), doc && doc.error.includes(tail), r.bare])
        .toEqual([2, '', true, 'harden-ir.v6.7', true, true, false]);
    }
  });

  test('#7【反例】scan 与 audit-gen 读输入时的意外异常也收束成结构化拒绝：退出 2、带原因码，无裸堆栈', () => {
    // 入口用反引号要求读取一个存在的文件：解析这条指令时的 statSync 不在带兜底的读取里，是最贴近真实的意外异常入口
    const fx = buildFixture({ entry: entryText().replace(OUTPUT_LINK, BACKTICK_DIRECTIVE) });
    const preload = nextArtifact('stat-throw.cjs');
    write(preload, [
      "'use strict';",
      'const fs = require("node:fs");',
      'const real = fs.statSync;',
      '// 让指定路径的 statSync 抛 I/O 错误，模拟读输入时的意外异常',
      'fs.statSync = (p, ...rest) => { if (String(p) === process.env.HARDEN_TEST_VICTIM) { const e = new Error("EIO: injected"); e.code = "EIO"; throw e; } return real.call(fs, p, ...rest); };',
      '',
    ].join('\n'));
    for (const cmd of ['scan', 'audit-gen']) {
      const r = runNode(['--require', preload, SCRIPT, cmd, '--repo', fx.repo, ...SCOPE, '--json'], { HARDEN_TEST_VICTIM: fx.output });
      const doc = JSON.parse(r.stdout);
      expect([r.status, doc.schema_version, doc.mode, doc.status, String(doc.error).startsWith('workspace_or_probe_error: '), /\n\s+at .+:\d+:\d+/.test(r.stderr)])
        .toEqual([2, 'harden-ir.v6.7', cmd, 'rejected', true, false]);
    }
  });

  test('#8【反例】只改或只删基线记录的标尺而不带收据封存：bench_receipt_missing 点名该标尺，退出 1（收据覆盖该变更的封存见 U6 S5）', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const rel = 'skills/foo/evals/check.sh';
    expect(Object.keys(base.data.ruler_hashes)).toContain(rel);
    expect(base.data.code_files.map((f) => f.path)).not.toContain(rel);
    write(fx.check, WEAK_CHECK);
    const changed = verifyWithoutReceipt(fx, base.path);
    expect({ status: changed.status, code: hasCode(changed, 'bench_receipt_missing'), named: errorText(changed).includes(rel) }).toEqual({ status: 1, code: true, named: true });
    fs.rmSync(fx.check);
    const gone = verifyWithoutReceipt(fx, base.path);
    expect({ status: gone.status, code: hasCode(gone, 'bench_receipt_missing'), named: errorText(gone).includes(`${rel} (deleted)`) }).toEqual({ status: 1, code: true, named: true });
  });

  test('#9【反例】封存按收据记下的各臂结果复算结论：只改结论字段或通过标记的收据报 receipt_inconsistent（退出 1）；未经改写的失败收据仍按 bench_receipt_not_equivalent 拒绝；bisect 的最终套件有未通过项而状态写通过，同样不一致', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: badCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 1, verdict: 'regressed' });
    applyFiles(fx, files);
    const honest = verify(fx, base.path, saveReceipt(r));
    expect({ status: honest.status, notEquivalent: hasCode(honest, 'bench_receipt_not_equivalent'), inconsistent: hasCode(honest, 'receipt_inconsistent') }).toEqual({ status: 1, notEquivalent: true, inconsistent: false });
    const verdictOnly = verify(fx, base.path, editDoc(r.json, (doc) => { doc.verdict = 'verified_equivalent'; }));
    expect({ status: verdictOnly.status, code: hasCode(verdictOnly, 'receipt_inconsistent'), passed: verdictOnly.json && verdictOnly.json.passed }).toEqual({ status: 1, code: true, passed: false });
    const passFlagOnly = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'verified_equivalent';
      for (const m of doc.matrix) m.arm_b_candidate.pass_k = true;
    }));
    expect({ status: passFlagOnly.status, code: hasCode(passFlagOnly, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });

    const flow = repairedFlow();
    const bisected = verify(flow.fx, flow.base.path, editDoc(flow.r.json, (doc) => { doc.final_suite[0].pass_k = false; doc.final_suite[0].pass_count = 0; }));
    expect({ status: bisected.status, code: hasCode(bisected, 'receipt_inconsistent') }).toEqual({ status: 1, code: true });
  });

  test('#10【反例】--keep-outputs-dir 指向仓库内且 k>1：上一轮写下的输出不改变下一轮的输入摘要，bench 照常给出结论，应用后可封存', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, k: 2, baseline: base.path, extra: ['--keep-outputs-dir', path.join(fx.repo, 'harden-outputs')] });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    expect(fs.existsSync(path.join(r.json.kept_outputs_dir, 'probe-1-armB-run2', 'stub-output.txt'))).toBe(true);
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('#11【反例】裸单文件带基线而基线登记了标尺：仍是 baseline_identity_mismatch，文案指向 --repo 与 --target-rel，不再说工作树变了；不带基线跑出的裸收据拿去封存，文案指向 --baseline', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(Object.keys(base.data.ruler_hashes).length).toBeGreaterThan(0);
    const r = benchBare(fx.skill, goodCut(fx.entry), { spec: PASS, baseline: base.path });
    expect(r.status).toBe(2);
    expect(reasonOf(r)).toMatch(/^baseline_identity_mismatch: /);
    expect(reasonOf(r)).toContain('--repo <dir> and --target-rel <rel>');
    expect(reasonOf(r)).not.toContain('the working tree no longer matches');
    expect(probeLog(r.env)).toEqual([]);

    const origPath = nextArtifact('orig.md');
    const candPath = nextArtifact('cand.md');
    write(origPath, fx.entry);
    write(candPath, goodCut(fx.entry));
    const b = cli(['bisect', '--orig', origPath, '--cand', candPath, '--cmd', STUB_CMD, '--out', nextArtifact('repaired.md'), '--json'], { env: probeEnv(PASS) });
    expect({ status: b.status, state: b.json && b.json.status }).toEqual({ status: 0, state: 'all_cuts_passed' });
    write(fx.skill, goodCut(fx.entry));
    const v = verify(fx, base.path, saveReceipt(b));
    expect({ status: v.status, code: hasCode(v, 'baseline_identity_mismatch'), hint: errorText(v).includes('--baseline') }).toEqual({ status: 1, code: true, hint: true });
  });

  test('#12【反例】--scope 写单个文件路径：scan 不再把它记成读不了的输入，清单列出该文件，原树封存通过', () => {
    const fx = buildFixture({ extraFiles: { 'AGENTS.md': '# Agents\n\nRead the guide.\n', 'docs/d.md': '# Guide\n\nBody.\n' } });
    const s = scanScope(fx, ['AGENTS.md', 'docs/d.md']);
    expect({ status: s.status, unreadable: s.json.unreadable_inputs, listed: s.json.code_files.map((f) => f.path) }).toEqual({ status: 0, unreadable: [], listed: ['AGENTS.md', 'docs/d.md'] });
    const file = nextArtifact('baseline-scope-files.json');
    write(file, s.stdout);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', file, '--json']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });

  test('#13【反例】candidate_passed_on_retry 的 bisect 收据封存通过时带告警：候选是重试后才通过的，flake 被报告而不是被解决', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = bisectRun(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, baseline: base.path });
    expect(r.json && r.json.status).toBe('candidate_passed_on_retry');
    applyFiles(fx, { [ENTRY_REL]: cand });
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, degraded: v.json && v.json.degraded, warns: warningText(v) }).toEqual({ status: 0, degraded: [], warns: expect.stringContaining('candidate_passed_on_retry') });
  });

  test('N6【反例】候选目录里的二进制文件按原始字节进入候选臂与收据：候选臂的探针确实读到了原始字节，收据哈希等于磁盘文件，应用后封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const rel = 'skills/foo/assets/logo.bin';
    const logo = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xfe, 0x00, 0x80]);
    // 原版里没有这个文件：基线臂照常通过，候选臂只有读到原始字节才通过。
    // 探针把文件在不在写进自己的输出目录：只看通过次数，分不出「读到原始字节」与「文件没写进候选臂」，两种情况探针都退出 0
    const checkBytes = nextArtifact('check-binary.cjs');
    write(checkBytes, `
      const fs = require('node:fs');
      const p = ${JSON.stringify(rel)};
      const status = process.env.HARDEN_OUTPUT_DIR + '/binary-status.txt';
      const present = fs.existsSync(p);
      fs.writeFileSync(status, present ? 'present' : 'absent');
      process.exit(!present || fs.readFileSync(p).equals(Buffer.from(${JSON.stringify([...logo])})) ? 0 : 1);
    `);
    const files = { [ENTRY_REL]: goodCut(fx.entry), [rel]: logo };
    const outputs = path.join(fx.repo, 'harden-outputs');
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', `node "${checkBytes}"`], extra: ['--keep-outputs-dir', outputs] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, candidatePassCounts: r.json && r.json.matrix.map((m) => m.arm_b_candidate.pass_count) }).toEqual({ status: 0, verdict: 'verified_equivalent', candidatePassCounts: [1, 1] });
    const seen = (arm) => fs.readFileSync(path.join(r.json.matrix[1][arm].runs[0].output_dir, 'binary-status.txt'), 'utf8');
    expect({ probe: r.json.matrix[1].label, baselineArm: seen('arm_a_baseline'), candidateArm: seen('arm_b_candidate') }).toEqual({ probe: 'probe-2', baselineArm: 'absent', candidateArm: 'present' });
    expect(probeLog(r.env).map(({ run_dir, targets }) => [run_dir, targets])).toEqual([
      ['probe-1-armA-run1', [ENTRY_REL]],
      ['probe-1-armB-run1', [ENTRY_REL, rel].sort()],
    ]);
    const item = r.json.verified_receipt.files.find((f) => f.path === rel);
    applyFiles(fx, files);
    expect(item.sha256).toBe(sha(logo));
    expect(item.sha256).toBe(sha(fs.readFileSync(fx.at(rel))));
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
  });
});

// ---------- U1 收尾 ----------

group('U1 收尾', () => {
  test('无残留【护栏】套件跑完后，私有临时目录里没有遗留的工作区、探针输出或指标文件', () => {
    expectCleanProbeWorkspaces();
  });
});

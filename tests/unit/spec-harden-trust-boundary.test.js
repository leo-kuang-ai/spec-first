'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  ir, ENTRY_REL, GUARD, MARK_FORMAT, OUTPUT_LINK, ADV_LINK_OUT, CHECK_SH, WEAK_CHECK, STUB_CMD, asNonRoot,
  group, sha, write, readJson, writeJson, probeLog, errorText, reasonOf, hasCode, warningText, pad,
  entryText, ADV_OUT, goodCut, breakCore, breakFormat, badCut, oneBadSection, deleteList, cites,
  whileUnreadable, useHardenFixture,
} = require('../fixtures/spec-harden/verification.cjs');
const {
  scratchPath, nextArtifact, saveReceipt, cli, probeEnv, buildFixture, runScan, scanScope, saveBaseline,
  benchPatch, benchSingle, benchBare, bisectRun, applyFiles, verify, verifyWithoutReceipt, singleFileFlow,
  repairedFlow, weakenFiles, weakenBench,
} = useHardenFixture();

// ---------- v6.6：跨模型评审发现修复 ----------
// 分组以 v6.6 U<N> 开头，对应 docs/plans/2026-12-10-001-fix-spec-harden-review-findings-plan.md 的 Implementation Units，
// 与上文 v6.5 各组的 U<N> 不是同一组。场景编号沿用计划各单元的 Test scenarios。

group('v6.6 U1 收据绑定基线清单与版本升级', () => {
  const PASS = { need: [GUARD] };
  const digestOf = (r) => (r.json && r.json.verified_receipt && r.json.verified_receipt.arm_a ? r.json.verified_receipt.arm_a.baseline_digest : undefined);

  test('S1【反例】依赖两版：原版在 v1、v2 上都通过，候选只在 v1 上通过。v1 上量出的收据拿到「只改了未触达依赖后重新扫描」的第二份基线封存：退出 1，baseline_manifest_mismatch；S2【对照】同一份收据用原基线封存通过，degraded 为空', () => {
    // 原版不声明分隔符，跟着 rules.yaml 走，v1（逗号）与 v2（分号）上都对；候选声明了逗号，只在 v1 上对
    const orig = entryText().replace('SEP: <,> ', '');
    const cand = entryText();
    const fx = buildFixture({ entry: orig });
    const spec = { rules: { follow: true } };
    const v1 = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec, baseline: v1.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    const receipt = saveReceipt(r);
    write(fx.skill, cand);
    const same = verify(fx, v1.path, receipt);
    expect({ status: same.status, degraded: same.json && same.json.degraded }).toEqual({ status: 0, degraded: [] });

    // 入口回到原版，只把候选没触达的依赖换成 v2，重新扫描
    write(fx.skill, orig);
    write(fx.yaml, 'sep: ";"\n');
    const v2 = saveBaseline(fx);
    write(fx.skill, cand);
    const swapped = verify(fx, v2.path, receipt);
    expect({ status: swapped.status, passed: swapped.json && swapped.json.passed, code: hasCode(swapped, 'baseline_manifest_mismatch') }).toEqual({ status: 1, passed: false, code: true });
    expect(errorText(swapped)).toContain('rerun');
    // 在第二份基线上重新量，候选确实更差：换基线封存通过是假通过
    write(fx.skill, orig);
    const again = benchPatch(fx, { [ENTRY_REL]: cand }, { spec, baseline: v2.path });
    expect({ status: again.status, verdict: again.json && again.json.verdict }).toEqual({ status: 1, verdict: 'regressed' });
  });

  test('S3【反例】不带 --baseline 的收据，单文件与补丁各一条：封存通过，degraded 含 receipt_baseline_unbound，告警 baseline_binding_unproven 提示带 --baseline 重跑', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const single = benchSingle(fx, { orig: fx.entry, cand, spec: PASS });
    expect(single.status).toBe(0);
    write(fx.skill, cand);
    const singleSealed = verify(fx, base.path, saveReceipt(single));
    write(fx.skill, fx.entry);
    const patch = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS });
    expect(patch.status).toBe(0);
    write(fx.skill, cand);
    const patchSealed = verify(fx, base.path, saveReceipt(patch));
    for (const v of [singleSealed, patchSealed]) {
      expect({ status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ status: 0, errors: '', degraded: ['receipt_baseline_unbound'] });
      expect(warningText(v)).toMatch(/baseline_binding_unproven/);
      expect(warningText(v)).toContain('--baseline');
    }
  });

  test('S4【护栏】带基线的四种入口（单文件 bench、补丁 bench、bisect、裸单文件）：收据 arm_a 带 baseline_digest；同一棵树重新扫描后摘要相同；范围外的文件不进摘要；清单里多一个未触达文件摘要就不同', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const single = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    const patch = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const bisected = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    expect([single.status, patch.status, bisected.status]).toEqual([0, 0, 0]);
    const digests = [single, patch, bisected].map(digestOf);
    for (const d of digests) expect(typeof d === 'string' && /^[0-9a-f]{64}$/.test(d)).toBe(true);
    expect(new Set(digests).size).toBe(1);

    const rescanned = saveBaseline(fx);
    const again = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: rescanned.path });
    expect({ status: again.status, same: digestOf(again) === digests[0] }).toEqual({ status: 0, same: true });
    // 清单只收范围内的文件、标尺与入口引用到的文件：范围外的文件变了，摘要不变
    write(fx.at('notes/outside.md'), 'outside the scanned scope\n');
    const withOutside = saveBaseline(fx);
    const outside = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: withOutside.path });
    expect(digestOf(outside)).toBe(digests[0]);
    write(fx.at('skills/foo/notes/extra.md'), 'untouched by the candidate\n');
    const grown = saveBaseline(fx);
    const other = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: grown.path });
    expect(digestOf(other)).not.toBe(digests[0]);

    // 裸单文件：不带 --repo。基线登记了标尺就绑不上，所以先拿掉夹具里的两个仓库级标尺
    const docFx = buildFixture({ extraFiles: { 'docs/d.md': '# Guide\n\nBody.\n' } });
    for (const rel of ['tests/check-guard.sh', 'evals/rubric/pack/cases.yaml']) fs.rmSync(docFx.at(rel));
    const docScan = scanScope(docFx, ['docs/d.md']);
    expect(docScan.json.ruler_hashes).toEqual({});
    const docBase = nextArtifact('baseline-doc.json');
    write(docBase, docScan.stdout);
    const origPath = nextArtifact('orig-doc.md');
    write(origPath, '# Guide\n\nBody.\n');
    const bare = benchBare(origPath, '# Guide\n\nBody.\n\nMore.\n', { baseline: docBase });
    expect({ status: bare.status, bound: typeof digestOf(bare) === 'string' }).toEqual({ status: 0, bound: true });
    write(docFx.at('docs/d.md'), '# Guide\n\nBody.\n\nMore.\n');
    const sealed = verify(docFx, docBase, saveReceipt(bare));
    expect({ status: sealed.status, errors: errorText(sealed), degraded: sealed.json && sealed.json.degraded }).toEqual({ status: 0, errors: '', degraded: [] });
  });

  test.each(['v6.5', 'v6.6'])('S5【反例】旧产物：%s 版本的基线与收据被具名拒绝，提示重新扫描，无裸堆栈，历史文件内容不变', (version) => {
    const { fx, base, r, cand, receipt } = singleFileFlow();
    expect(r.status).toBe(0);
    const relabel = (src, name) => {
      const doc = readJson(src);
      doc.schema_version = `harden-ir.${version}`;
      const file = nextArtifact(name);
      writeJson(file, doc);
      return file;
    };
    const oldBase = relabel(base.path, `baseline-${version}.json`);
    const oldReceipt = relabel(receipt, `receipt-${version}.json`);
    const inputs = [base.path, receipt, oldBase, oldReceipt];
    const before = inputs.map((p) => sha(fs.readFileSync(p)));
    const v1 = verify(fx, oldBase, receipt);
    const v2 = verify(fx, base.path, oldReceipt);
    // 恢复原版，避免把基线身份漂移误当作版本预检。
    write(fx.skill, fx.entry);
    const bench = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: oldBase });
    const bisected = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: oldBase });
    expect([v1, v2].map((result) => [result.status, reasonOf(result), result.bare])).toEqual([
      [2, expect.stringMatching(/^baseline_schema_unsupported: .*rescan/), false],
      [2, expect.stringMatching(/^receipt_schema_unsupported: .*rerun bench\/bisect against a rescanned baseline/), false],
    ]);
    expect([bench, bisected].map((result) => [result.status, reasonOf(result), probeLog(result.env).length, result.bare])).toEqual([
      [2, expect.stringMatching(/^baseline_schema_unsupported: .*rescan/), 0, false],
      [2, expect.stringMatching(/^baseline_schema_unsupported: .*rescan/), 0, false],
    ]);
    expect(inputs.map((p) => sha(fs.readFileSync(p)))).toEqual(before);
  });

  test('S6【护栏】触达路径与清单都不一样的收据换基线封存：先报 baseline_identity_mismatch，不报 baseline_manifest_mismatch', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const other = buildFixture({ entry: `${fx.entry}A different original.\n` });
    const otherBase = saveBaseline(other);
    const r = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    write(fx.skill, goodCut(fx.entry));
    const v = verify(fx, otherBase.path, saveReceipt(r));
    expect({ status: v.status, identity: hasCode(v, 'baseline_identity_mismatch'), manifest: hasCode(v, 'baseline_manifest_mismatch') }).toEqual({ status: 1, identity: true, manifest: false });
  });
});

group('v6.6 U3 读不了的输入上报', () => {
  const PASS = { need: [GUARD] };
  const RULER = 'skills/foo/evals/check.sh';

  asNonRoot('S1【反例】标尺文件改为不可读后 scan：unreadable_inputs 里有它，不再静默当成不存在；S2【对照】同一文件可读时在 ruler_hashes 里', () => {
    const rel = 'skills/foo/evals/cases/a.yaml';
    const fx = buildFixture({ extraFiles: { [rel]: 'id: a\n' } });
    const shape = (r) => ({ listed: (r.json.unreadable_inputs || []).map((u) => u.path), hashed: Object.prototype.hasOwnProperty.call(r.json.ruler_hashes, rel) });
    const locked = whileUnreadable(fx.at(rel), () => runScan(fx));
    expect({ status: locked.status, ...shape(locked) }).toEqual({ status: 0, listed: [rel], hashed: false });
    expect(shape(runScan(fx))).toEqual({ listed: [], hashed: true });
  });

  asNonRoot('S3【反例】基线正常，扫描后把一个标尺改为不可读：verify（不带收据）、bench 与 bisect 都报 unreadable_inputs，后两者探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const out = whileUnreadable(fx.at(RULER), () => ({
      v: verifyWithoutReceipt(fx, base.path),
      b: benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path }),
      s: bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path }),
    }));
    expect({ status: out.v.status, code: cites(out.v, 'unreadable_inputs') }).toEqual({ status: 1, code: true });
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'unreadable_inputs'), probes: probeLog(r.env).length, bare: r.bare }).toEqual({ status: 2, code: true, probes: 0, bare: false });
    }
  });

  asNonRoot('S4【反例】用扫描时就不可读的标尺产出的基线跑 bench 与 bisect：baseline_unreadable_inputs，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const base = whileUnreadable(fx.at(RULER), () => saveBaseline(fx));
    expect((base.data.unreadable_inputs || []).map((u) => u.path)).toEqual([RULER]);
    const b = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_unreadable_inputs'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, probes: 0 });
    }
  });

  asNonRoot('S5【反例】同一份基线，权限恢复后不带收据封存：baseline_unreadable_inputs，退出 2，提示重新扫描', () => {
    const fx = buildFixture();
    const base = whileUnreadable(fx.at(RULER), () => saveBaseline(fx));
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: cites(v, 'baseline_unreadable_inputs'), rescans: /rescan/i.test(errorText(v)) }).toEqual({ status: 2, code: true, rescans: true });
  });

  asNonRoot('S6【反例】不带 --baseline、标尺不可读：bench 拒绝 unreadable_inputs，探针 0 次', () => {
    const fx = buildFixture();
    const r = whileUnreadable(fx.at(RULER), () => benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS }));
    expect({ status: r.status, code: cites(r, 'unreadable_inputs'), probes: probeLog(r.env).length }).toEqual({ status: 2, code: true, probes: 0 });
  });

  test('S7【护栏】候选目录新增的标尺在工作树里不存在：不算读不了，A 臂标尺哈希里也没有它，探针照跑', () => {
    const added = 'skills/foo/evals/check-extra.sh';
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), [added]: CHECK_SH }, { spec: PASS, baseline: base.path, extra: ['--allow-eval-edits'] });
    expect({ status: r.status, unreadable: cites(r, 'unreadable_inputs'), inArmA: Object.prototype.hasOwnProperty.call(r.json.verified_receipt.arm_a.ruler_hashes, added), probes: probeLog(r.env).length > 0 }).toEqual({ status: 0, unreadable: false, inArmA: false, probes: true });
  });

  asNonRoot('S8【护栏】扫描时就不可读的标尺到封存时仍不可读：报既有的 unreadable_inputs（退出 1），不报 baseline_unreadable_inputs', () => {
    const fx = buildFixture();
    const base = whileUnreadable(fx.at(RULER), () => saveBaseline(fx));
    const v = whileUnreadable(fx.at(RULER), () => verifyWithoutReceipt(fx, base.path));
    expect({ status: v.status, now: cites(v, 'unreadable_inputs'), fromBaseline: cites(v, 'baseline_unreadable_inputs') }).toEqual({ status: 1, now: true, fromBaseline: false });
  });

  asNonRoot('S9【反例】入口引用到的范围外文档不可读：scan 把它记入 unreadable_inputs，不再当成没有这个引用', () => {
    const rel = 'docs/advanced.md';
    const fx = buildFixture({ entry: `${entryText()}\n\n${ADV_LINK_OUT}\n`, extraFiles: { [rel]: '# Advanced\n\nDetails.\n' } });
    const shape = (r) => ({ listed: (r.json.unreadable_inputs || []).map((u) => u.path), external: (r.json.external_entry_refs || []).map((e) => e.path) });
    expect(shape(whileUnreadable(fx.at(rel), () => runScan(fx)))).toEqual({ listed: [rel], external: [] });
    expect(shape(runScan(fx))).toEqual({ listed: [], external: [rel] });
  });

  asNonRoot('S10【反例】Skill 根下有读不了的目录：标尺发现看不进去，bench 与 bisect 报 unreadable_inputs，探针 0 次', () => {
    const fx = buildFixture();
    const cand = goodCut(fx.entry);
    const out = whileUnreadable(fx.at('skills/foo/scripts'), () => ({
      b: benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS }),
      s: bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), k: 1 }),
    }));
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'unreadable_inputs'), probes: probeLog(r.env).length, bare: r.bare }).toEqual({ status: 2, code: true, probes: 0, bare: false });
    }
    expect(reasonOf(out.b)).toContain('skills/foo/scripts');
  });

  asNonRoot('S11【反例】显式标尺根下新增子目录：封存不可读时点名路径与错误码，可读时拒绝未量过的标尺', () => {
    const root = 'checks';
    const late = `${root}/late`;
    const fx = buildFixture({ extraFiles: { [`${root}/rule.txt`]: 'baseline ruler\n' } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path, extra: ['--ruler-paths', root] });
    expect(r.status).toBe(0);
    expect(r.json.verified_receipt.ruler_roots).toContainEqual({ path: root, kind: 'explicit' });
    applyFiles(fx, files);
    const receipt = saveReceipt(r);
    expect(verify(fx, base.path, receipt).status).toBe(0);
    write(fx.at(`${late}/rule.txt`), 'new ruler\n');
    const locked = whileUnreadable(fx.at(late), () => verify(fx, base.path, receipt));
    expect({ status: locked.status, verified: locked.json?.receipt_verified, errors: locked.json?.errors }).toEqual({
      status: 1,
      verified: false,
      errors: [expect.stringMatching(/^unreadable_inputs: .*checks\/late \((EACCES|EPERM)\)/)],
    });
    const readable = verify(fx, base.path, receipt);
    expect({ status: readable.status, errors: readable.json?.errors }).toEqual({
      status: 1,
      errors: [expect.stringMatching(/^receipt_ruler_set_changed: \[checks\/late\/rule\.txt\]/)],
    });
  });
});

group('v6.6 U5 排除策略', () => {
  // 探针读工作区 tests/ 下的用例：目录不存在就算通过，有用例失败才失败。
  // --overlay-exclude tests 之后探针的工作区里没有用例可读，两臂都通过
  const runCases = ['node -e', JSON.stringify("const fs = require('node:fs'); const path = require('node:path'); const { spawnSync } = require('node:child_process'); const dir = 'tests'; if (!fs.existsSync(dir)) process.exit(0); let failed = 0; for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.test.cjs'))) { if (spawnSync(process.execPath, [path.join(dir, f)]).status !== 0) failed += 1; } process.exit(failed > 0 ? 1 : 0);")].join(' ');
  const CASE = 'tests/guard.test.cjs';
  const CASE_BODY = `const fs = require('node:fs'); process.exit(fs.readFileSync('skills/foo/SKILL.md', 'utf8').includes(${JSON.stringify(GUARD)}) ? 0 : 1);\n`;
  const EXCLUDE = 'overlay_exclude_hits_ruler';
  const rejected = (r) => ({ status: r.status, code: cites(r, EXCLUDE), probes: probeLog(r.env).length, bare: r.bare });
  const recorded = (r) => (r.json && r.json.verified_receipt && r.json.verified_receipt.overlay_exclude) || null;

  test('S1【反例】候选删掉守卫句，探针读工作区 tests/ 下的用例，带 --overlay-exclude tests：bench 退出 2，overlay_exclude_hits_ruler，探针 0 次', () => {
    const fx = buildFixture({ extraFiles: { [CASE]: CASE_BODY } });
    const files = { [ENTRY_REL]: breakCore(fx.entry) };
    // 不排除时这条探针分得出两臂：候选臂读到了失败的用例
    const honest = benchPatch(fx, files, { cmds: ['--cmd', runCases] });
    expect({ status: honest.status, verdict: honest.json && honest.json.verdict, candidatePass: honest.json && honest.json.matrix[0].arm_b_candidate.pass_count }).toEqual({ status: 1, verdict: 'regressed', candidatePass: 0 });
    const r = benchPatch(fx, files, { cmds: ['--cmd', runCases], extra: ['--overlay-exclude', 'tests'] });
    expect(rejected(r)).toEqual({ status: 2, code: true, probes: 0, bare: false });
    expect(reasonOf(r)).toContain('tests/');
  });

  test('S2【反例】bisect 带命中的排除：同样拒绝，探针 0 次', () => {
    const fx = buildFixture({ extraFiles: { [CASE]: CASE_BODY } });
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), cmds: ['--cmd', runCases], extra: ['--overlay-exclude', 'tests'] });
    expect(rejected(r)).toEqual({ status: 2, code: true, probes: 0, bare: false });
  });

  test('S3【反例】排除一个不含标尺的目录：探针照跑，收据 overlay_exclude 记录该路径；应用后封存通过，degraded 含 overlay_excluded', () => {
    const notes = 'skills/foo/notes';
    const fx = buildFixture({ extraFiles: { [`${notes}/sample.txt`]: 'notes\n' } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: { need: [GUARD] }, baseline: base.path, extra: ['--overlay-exclude', notes] });
    expect({ status: r.status, verdict: r.json && r.json.verdict, recorded: recorded(r), probes: probeLog(r.env).length > 0 }).toEqual({ status: 0, verdict: 'verified_equivalent', recorded: [notes], probes: true });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, degraded: v.json.degraded, mentions: warningText(v).includes(notes) }).toEqual({ status: 0, degraded: ['overlay_excluded'], mentions: true });
  });

  test('S4【护栏】--keep-outputs-dir 指向仓库内：收据 overlay_exclude 为 []，封存不产生 overlay_excluded', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: { need: [GUARD] }, baseline: base.path, extra: ['--keep-outputs-dir', fx.at('harden-outputs')] });
    expect({ status: r.status, recorded: recorded(r) }).toEqual({ status: 0, recorded: [] });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, degraded: v.json.degraded, flagged: warningText(v).includes('overlay_excluded') }).toEqual({ status: 0, degraded: [], flagged: false });
  });

  test('S5【护栏】不带 --overlay-exclude：bench 与 bisect 的收据 overlay_exclude 都是 []', () => {
    const fx = buildFixture();
    const b = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: { need: [GUARD] } });
    const s = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: [GUARD] }, k: 1 });
    expect({ bench: recorded(b), bisect: recorded(s) }).toEqual({ bench: [], bisect: [] });
  });

  test('S6【反例】排除路径带尾斜杠：两臂实际看不到该目录，收据与封存记录规范路径', () => {
    const notes = 'skills/foo/notes';
    const fx = buildFixture({ extraFiles: { [`${notes}/sample.txt`]: 'notes\n' } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const absent = ['node -e', JSON.stringify(`process.exit(require('node:fs').existsSync(${JSON.stringify(notes)}) ? 1 : 0)`)].join(' ');
    const r = benchPatch(fx, files, { baseline: base.path, cmds: ['--cmd', absent], extra: ['--overlay-exclude', `${notes}/`] });
    const row = r.json?.matrix?.[0];
    expect({ status: r.status, recorded: recorded(r), counts: [row?.arm_a_baseline.pass_count, row?.arm_b_candidate.pass_count] })
      .toEqual({ status: 0, recorded: [notes], counts: [1, 1] });
    expect(fs.existsSync(fx.at(notes))).toBe(true);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, degraded: v.json?.degraded, warnings: v.json?.warnings }).toEqual({
      status: 0, degraded: ['overlay_excluded'], warnings: expect.arrayContaining([expect.stringMatching(/overlay_excluded: .*\[skills\/foo\/notes\]$/)]),
    });
  });

  test('S7【反例】tests/ 和 tests 一样命中标尺：bench 与 bisect 开跑即拒绝', () => {
    const fx = buildFixture({ extraFiles: { [CASE]: CASE_BODY } });
    const cand = goodCut(fx.entry);
    const extra = ['--overlay-exclude', 'tests/'];
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { extra });
    const s = bisectRun(fx, { orig: fx.entry, cand, k: 1, extra });
    for (const r of [b, s]) expect(rejected(r)).toEqual({ status: 2, code: true, probes: 0, bare: false });
  });
});

group('生成物的输入边界', () => {
  const ignored = ['dist', 'build', '.next', 'coverage', '.cache', 'out'].map((dir) => `${dir}/tests/guide.md`);
  const cacheFiles = ['skills/foo/.DS_Store', 'skills/foo/scripts/plain.pyc', 'skills/foo/scripts/__pycache__/page.md'];
  const kept = ['skills/foo/build/guide.md', 'skills/foo/dist/tests/check-guide.cjs'];
  const filesAt = (rels, body = 'fixture\n') => Object.fromEntries(rels.map((rel) => [rel, body]));
  const inventory = (r) => ({ markdown: r.json?.files?.map((f) => f.path), inputs: r.json?.code_files?.map((f) => f.path), rulers: Object.keys(r.json?.ruler_hashes || {}) });
  const rejection = (r) => ({ status: r.status, reason: r.json?.error, probes: probeLog(r.env).length, bare: r.bare });
  const isExcluded = (rel) => expect.stringMatching(new RegExp(`^generated_input_excluded: .*${rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));

  test('旧 R5【反例】扫描和探针副本排除顶层构建输出及缓存，保留嵌套同名源码和标尺', () => {
    const excluded = [...ignored, ...cacheFiles];
    const fx = buildFixture({ extraFiles: filesAt([...excluded, ...kept]) });
    const scan = scanScope(fx, ['.']);
    const base = nextArtifact('baseline-all.json');
    write(base, scan.stdout);
    const absentOrPresent = `const fs = require('node:fs'); process.exit(${JSON.stringify(excluded)}.every((p) => !fs.existsSync(p)) && ${JSON.stringify(kept)}.every((p) => fs.existsSync(p)) ? 0 : 1);`;
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { baseline: base, cmds: ['--cmd', ['node -e', JSON.stringify(absentOrPresent)].join(' ')] });
    const { markdown, inputs, rulers } = inventory(scan);
    expect({
      scan: scan.status,
      listed: [...new Set([...markdown, ...inputs, ...rulers].filter((p) => excluded.includes(p)))].sort(),
      bench: r.status,
      counts: r.json?.matrix?.map((row) => [row.arm_a_baseline.pass_count, row.arm_b_candidate.pass_count]),
    }).toEqual({ scan: 0, listed: [], bench: 0, counts: [[1, 1]] });
    expect(markdown).toContain(kept[0]);
    expect(inputs).toEqual(expect.arrayContaining(kept));
    expect(r.json.verified_receipt.ruler_hashes).toHaveProperty([kept[1]]);

    fs.symlinkSync(fx.at(ignored[0]), fx.at('guide-alias.md'));
    const explicit = scanScope(fx, ['skills/foo', 'dist/tests', ignored[1], cacheFiles[1], 'skills/foo/scripts/__pycache__', 'guide-alias.md']);
    expect(explicit.status).toBe(0);
    expect(Object.values(inventory(explicit)).flat().filter((p) => [...excluded, 'guide-alias.md'].includes(p))).toEqual([]);
    expect(inventory(explicit).rulers).toContain(kept[1]);
    write(fx.skill, cand);
    write(fx.at(ignored[0]), '# rebuilt output\n');
    write(fx.at(cacheFiles[0]), 'new cache\n');
    const v = verify(fx, base, saveReceipt(r));
    expect({ status: v.status, errors: v.json?.errors, receipt: v.json?.receipt_verified }).toEqual({ status: 0, errors: [], receipt: true });
  });

  test('旧 R5【反例】显式登记生成标尺：即使允许修改标尺，也不出具未量到的标尺收据', () => {
    const fx = buildFixture({ extraFiles: filesAt([ignored[0], cacheFiles[1], 'checks/source.txt', 'checks/__pycache__/noise.txt']) });
    fs.symlinkSync(fx.at(ignored[0]), fx.at('checks/alias.txt'));
    const cand = goodCut(fx.entry);
    for (const rel of ['dist/', ignored[0], cacheFiles[1], 'checks/alias.txt']) {
      const extra = ['--ruler-paths', rel, '--allow-eval-edits'];
      const b = benchPatch(fx, { [ENTRY_REL]: cand }, { extra });
      const s = bisectRun(fx, { orig: fx.entry, cand, k: 1, extra });
      for (const r of [b, s]) expect(rejection(r)).toEqual({ status: 2, reason: isExcluded(rel.replace(/\/$/, '')), probes: 0, bare: false });
    }
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { extra: ['--ruler-paths', 'checks/source.txt'] });
    expect(b.status).toBe(0);
    expect(b.json?.verified_receipt.ruler_hashes).toHaveProperty(['checks/source.txt']);
    expect(b.json?.verified_receipt.ruler_hashes).not.toHaveProperty(['checks/__pycache__/noise.txt']);
  });

  test('旧 R5【反例】入口直接引用或经链接引用被排除的生成文件，不把它登记成测得的输入', () => {
    const fx = buildFixture({ extraFiles: filesAt([ignored[0]]) });
    fs.symlinkSync(fx.at(ignored[0]), fx.at('guide-alias.md'));
    const base = saveBaseline(fx);
    for (const rel of [ignored[0], 'guide-alias.md']) {
      write(fx.skill, `${fx.entry}\nSee [guide](../../${rel}).\n`);
      const s = runScan(fx);
      const v = verifyWithoutReceipt(fx, base.path);
      for (const r of [s, v]) expect({ status: r.status, reason: reasonOf(r), bare: r.bare }).toEqual({ status: 2, reason: isExcluded(rel), bare: false });
    }
  });

  test('旧 R6【反例】候选文件与删除清单点到生成物时分别拒绝，不启动探针、不静默丢失交付', () => {
    const fx = buildFixture();
    const cand = { [ENTRY_REL]: goodCut(fx.entry) };
    const generated = ['dist/page.md', ...cacheFiles];
    const b = benchPatch(fx, { ...cand, ...filesAt(generated) });
    const d = benchPatch(fx, { ...cand, '.harden-deleted.json': deleteList(generated.map((rel) => `./${rel}`)) });
    for (const r of [b, d]) {
      expect(rejection(r)).toEqual({ status: 2, reason: expect.stringMatching(/^generated_path_in_patch:/), probes: 0, bare: false });
      for (const rel of generated) expect(r.json.error).toContain(rel);
    }
  });

  test('旧 R6【反例】生成路径不能作为显式探针目标：单文件覆盖、补丁目标和 bisect 都在开跑前拒绝', () => {
    const rel = ignored[0];
    const fx = buildFixture({ extraFiles: filesAt([rel]) });
    const cand = goodCut(fx.entry);
    const extra = ['--target-rel', rel, '--allow-eval-edits'];
    const runs = [benchSingle(fx, { orig: fx.entry, cand, extra }), benchPatch(fx, { [ENTRY_REL]: cand }, { extra }), bisectRun(fx, { orig: fx.entry, cand, k: 1, extra })];
    for (const r of runs) expect(rejection(r)).toEqual({ status: 2, reason: isExcluded(rel), probes: 0, bare: false });
  });
});

group('v6.6 U6 封存复算以逐次记录为准', () => {
  const INCONSISTENT = 'receipt_inconsistent';
  // 改写的是收据的副本，原收据文件不动
  const editDoc = (doc, mutate) => {
    const copy = JSON.parse(JSON.stringify(doc));
    mutate(copy);
    const file = nextArtifact('receipt-edited.json');
    writeJson(file, copy);
    return file;
  };
  // 第二条探针读候选文件里还在不在的输出标记：原版有，去掉该段的候选每次都失败
  const needsMark = `grep -q "${MARK_FORMAT}" "$HARDEN_TARGET_FILE"`;
  const twoProbes = ['--cmd', STUB_CMD, '--cmd', needsMark];
  const PASS = { need: [GUARD] };
  // 候选去掉输出标记所在的段。k=2 时第一条探针两臂都是 2/2，第二条探针候选臂 0/2
  const failingReceipt = () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: breakFormat(goodCut(fx.entry)) };
    const r = benchPatch(fx, files, { spec: PASS, k: 2, baseline: base.path, cmds: twoProbes });
    applyFiles(fx, files);
    return { fx, base, r };
  };
  const refused = (r) => ({ status: r.status, code: cites(r, INCONSISTENT), passed: r.json && r.json.passed });

  test('S1【反例】两条探针 --k 2，候选第二条全败；只把候选臂的通过次数改成 2、结论改成通过：receipt_inconsistent', () => {
    const { fx, base, r } = failingReceipt();
    expect({ status: r.status, verdict: r.json && r.json.verdict, candidatePassCounts: r.json.matrix.map((m) => m.arm_b_candidate.pass_count) }).toEqual({ status: 1, verdict: 'regressed', candidatePassCounts: [2, 0] });
    const counted = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'verified_equivalent';
      doc.matrix[1].arm_b_candidate.pass_count = 2;
    }));
    expect(refused(counted)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S2【反例】删掉失败探针那一行（cmds 两条、matrix 一行）并改结论：receipt_inconsistent', () => {
    const { fx, base, r } = failingReceipt();
    const dropped = verify(fx, base.path, editDoc(r.json, (doc) => { doc.verdict = 'verified_equivalent'; doc.matrix.pop(); }));
    expect(refused(dropped)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S3【反例】封存本来通过的收据，把某一行的标签改成另一条探针的标签：receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', `mark::${needsMark}`] });
    applyFiles(fx, files);
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
    const relabeled = verify(fx, base.path, editDoc(r.json, (doc) => { doc.matrix[0].label = 'mark'; }));
    expect(refused(relabeled)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S4【对照】未改动的通过收据封存通过，degraded 为空；未改动的 regressed 收据仍按 bench_receipt_not_equivalent 拒绝，不报 receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const ok = benchPatch(fx, files, { spec: PASS, k: 2, baseline: base.path, cmds: twoProbes });
    applyFiles(fx, files);
    const sealed = verify(fx, base.path, saveReceipt(ok));
    expect({ status: sealed.status, degraded: sealed.json && sealed.json.degraded }).toEqual({ status: 0, degraded: [] });
    const bad = failingReceipt();
    const honest = verify(bad.fx, bad.base.path, saveReceipt(bad.r));
    expect({ status: honest.status, notEquivalent: hasCode(honest, 'bench_receipt_not_equivalent'), inconsistent: hasCode(honest, INCONSISTENT) }).toEqual({ status: 1, notEquivalent: true, inconsistent: false });
  });

  test('S5【护栏】只改通过标记（通过次数不动）的收据仍被拒；bisect 的终检写成未通过而状态写通过，同样不一致', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: badCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const flagged = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'verified_equivalent';
      for (const m of doc.matrix) m.arm_b_candidate.pass_k = true;
    }));
    expect(refused(flagged)).toEqual({ status: 1, code: true, passed: false });
    const flow = repairedFlow();
    const bisected = verify(flow.fx, flow.base.path, editDoc(flow.r.json, (doc) => { doc.final_suite[0].pass_k = false; doc.final_suite[0].pass_count = 0; }));
    expect(refused(bisected)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S5b【反例】逐次记录的 passed 与非零 exit_code 矛盾时 bench 与 bisect 封存均拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const contradictoryBench = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.matrix[0].arm_b_candidate.runs[0].passed = true;
      doc.matrix[0].arm_b_candidate.runs[0].exit_code = 1;
    }));
    expect(refused(contradictoryBench)).toEqual({ status: 1, code: true, passed: false });

    const flow = repairedFlow();
    const contradictoryBisect = verify(flow.fx, flow.base.path, editDoc(flow.r.json, (doc) => {
      doc.final_suite[0].runs[0].passed = true;
      doc.final_suite[0].runs[0].exit_code = 1;
    }));
    expect(refused(contradictoryBisect)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S6【反例】bisect 收据的终检记录：逐次运行失败而汇总写成通过、删掉一行、改标签，都报 receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    // 两条探针的修复流程：终检记录有两行，与收据里的命令清单对应
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: [MARK_FORMAT] }, k: 1, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', 'noop::node -e "process.exit(0)"'] });
    expect({ status: r.status, state: r.json && r.json.status, rows: r.json && r.json.final_suite.map((s) => s.label) }).toEqual({ status: 0, state: 'bisected_and_repaired', rows: ['probe-1', 'noop'] });
    const repaired = fs.existsSync(r.out) ? fs.readFileSync(r.out, 'utf8') : '';
    write(fx.skill, repaired);
    expect(verify(fx, base.path, saveReceipt(r)).status).toBe(0);
    const tampered = (mutate) => verify(fx, base.path, editDoc(r.json, mutate));
    const runFailed = tampered((doc) => { doc.final_suite[0].runs[0].passed = false; doc.final_suite[0].runs[0].exit_code = 1; });
    const rowDropped = tampered((doc) => { doc.final_suite.pop(); });
    const relabeled = tampered((doc) => { doc.final_suite[1].label = 'probe-1'; });
    for (const out of [runFailed, rowDropped, relabeled]) expect(refused(out)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S7【反例】候选改写判据让自己通过：删掉收据里第三臂的逐次记录、把自报结论写成通过，封存仍拒绝；未改动的收据按 baseline_ruler_failed 拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    expect({ status: r.status, verdict: r.json && r.json.verdict, third: r.json.matrix.map((m) => m.against_baseline_rulers && m.against_baseline_rulers.verdict) }).toEqual({ status: 1, verdict: 'baseline_ruler_failed', third: ['regressed'] });
    applyFiles(fx, weakenFiles(fx));
    const flags = ['--allow-modified-ruler'];
    const honest = verify(fx, base.path, saveReceipt(r), flags);
    expect({ status: honest.status, code: hasCode(honest, 'baseline_ruler_failed') }).toEqual({ status: 1, code: true });
    const erased = verify(fx, base.path, editDoc(r.json, (doc) => {
      for (const m of doc.matrix) { delete m.arm_c_baseline_rulers; delete m.against_baseline_rulers; }
      doc.verdict = 'passed_with_modified_ruler';
      doc.verified_receipt.baseline_ruler_check.confirmed = false;
      for (const row of doc.verified_receipt.baseline_ruler_check.results) row.verdict = 'verified_equivalent';
    }), flags);
    expect({ status: erased.status, passed: erased.json && erased.json.passed, named: hasCode(erased, 'baseline_ruler_check_missing') }).toEqual({ status: 1, passed: false, named: true });
    // 记录还在、只改自报结论：结论复算对不上，同样拒绝
    const selfReported = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verdict = 'passed_with_modified_ruler';
      doc.verified_receipt.baseline_ruler_check.confirmed = false;
      for (const row of doc.verified_receipt.baseline_ruler_check.results) row.verdict = 'verified_equivalent';
    }), flags);
    expect(refused(selfReported)).toEqual({ status: 1, code: true, passed: false });
  });

  test('S8【反例】效率汇总也是逐次记录的派生：改写候选臂 avg_input_tokens 的收据报 receipt_inconsistent', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const real = r.json.matrix[0].arm_b_candidate.avg_input_tokens;
    expect(typeof real).toBe('number');
    const tampered = verify(fx, base.path, editDoc(r.json, (doc) => { doc.matrix[0].arm_b_candidate.avg_input_tokens = real + 1; }));
    expect(refused(tampered)).toEqual({ status: 1, code: true, passed: false });
  });

  test.each([
    ['label', 'other-probe'],
    ['arm_a_pass_count', 0],
    ['arm_c_pass_count', 1],
  ])('S9【反例】只改第三臂汇总的 %s，逐次记录与结论不动：receipt_inconsistent', (key, value) => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = weakenBench(fx, base);
    applyFiles(fx, weakenFiles(fx));
    const flags = ['--allow-modified-ruler', '--allow-baseline-ruler-failure'];
    expect(r.json.verified_receipt.baseline_ruler_check.results).toEqual([
      { label: 'probe-1', verdict: 'regressed', arm_a_pass_count: 1, arm_c_pass_count: 0 },
    ]);
    expect(verify(fx, base.path, saveReceipt(r), flags).status).toBe(0);
    const tampered = verify(fx, base.path, editDoc(r.json, (doc) => {
      doc.verified_receipt.baseline_ruler_check.results[0][key] = value;
    }), flags);
    expect(refused(tampered)).toEqual({ status: 1, code: true, passed: false });
  });
});

group('v6.6 U7 同版对照的识别对齐', () => {
  const PASS = { need: [GUARD] };
  // 封存认不认这份收据：状态、降级与「同版对照」告警
  const sealed = (r) => ({ status: r.status, passed: r.json && r.json.passed, degraded: r.json && r.json.degraded, controlWarning: /aa_control_receipt/.test(warningText(r)) });
  // 候选目录原样带着入口，只多删一份入口不引用的旧文档
  const deleteOnly = (fx) => ({ [ENTRY_REL]: fx.entry, '.harden-deleted.json': deleteList(['skills/foo/old.md']) });
  // 真同版对照：候选目录只带原样的入口文件，带基线量噪声
  const controlRun = () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: fx.entry }, { spec: PASS, baseline: base.path });
    return { fx, base, r };
  };

  test('S1【反例】候选目录原样带入口文件，另加一条删除：bench 为 verified_equivalent；应用后封存通过，无 aa_control_receipt 告警', () => {
    const fx = buildFixture({ extraFiles: { 'skills/foo/old.md': '# Old\n\nStale notes.\n' } });
    const base = saveBaseline(fx);
    const files = deleteOnly(fx);
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict, aaControl: r.json && r.json.aa_control, deleted: r.json && r.json.verified_receipt.deleted }).toEqual({ status: 0, verdict: 'verified_equivalent', aaControl: false, deleted: ['skills/foo/old.md'] });
    applyFiles(fx, files);
    expect(fs.existsSync(fx.at('skills/foo/old.md'))).toBe(false);
    expect(sealed(verify(fx, base.path, saveReceipt(r)))).toEqual({ status: 0, passed: true, degraded: [], controlWarning: false });
  });

  test('S2【护栏】候选目录只带原样的入口文件（真 A/A），带基线：bench 为 aa_control，封存通过并带 aa_control_receipt 告警', () => {
    const { fx, base, r } = controlRun();
    expect({ status: r.status, verdict: r.json && r.json.verdict, deleted: r.json && r.json.verified_receipt.deleted }).toEqual({ status: 0, verdict: 'aa_control', deleted: [] });
    expect(sealed(verify(fx, base.path, saveReceipt(r)))).toEqual({ status: 0, passed: true, degraded: [], controlWarning: true });
  });

  test('S3【护栏】交付文件等于 A 臂、无删除、却标 verified_equivalent 的伪对照：改结论并去掉 aa_control 仍被拒；连 deleted 字段一起删掉也被拒', () => {
    const { fx, base, r } = controlRun();
    // 改写的是收据的副本，原收据文件不动
    const forged = (extra) => {
      const copy = JSON.parse(JSON.stringify(r.json));
      copy.verdict = 'verified_equivalent';
      delete copy.verified_receipt.aa_control;
      extra(copy.verified_receipt);
      const file = nextArtifact('receipt-forged.json');
      writeJson(file, copy);
      return verify(fx, base.path, file);
    };
    for (const out of [forged(() => {}), forged((receipt) => { delete receipt.deleted; })]) {
      expect({ ...sealed(out), notEquivalent: hasCode(out, 'bench_receipt_not_equivalent') }).toEqual({ status: 1, passed: false, degraded: [], controlWarning: true, notEquivalent: true });
    }
  });
});

group('v6.6 U10 重复探针标签拒绝', () => {
  const PASS = { need: [GUARD] };
  const NOOP = 'node -e "process.exit(0)"';
  const refused = (r) => ({ status: r.status, error: r.json && r.json.error, probes: probeLog(r.env).length });
  const sameLabel = ['--cmd', `same::${STUB_CMD}`, '--cmd', `same::${NOOP}`];

  test('S1【反例】两条命令都标 same::，带 --keep-outputs-dir：开跑即拒绝，探针 0 次，不产生输出目录；基线文件不存在时也先报标签重复', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const keep = fx.at('harden-outputs');
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path, cmds: sameLabel, extra: ['--keep-outputs-dir', keep] });
    expect(refused(r)).toEqual({ status: 2, error: 'invalid_arguments: duplicate probe label "same"', probes: 0 });
    expect(fs.existsSync(keep)).toBe(false);
    // 标签核对排在任何基线读取之前：基线读不了时，报的仍然是标签重复
    const noBaseline = benchPatch(fx, files, { spec: PASS, cmds: sameLabel, extra: ['--keep-outputs-dir', keep, '--baseline', fx.at('no-such-baseline.json')] });
    expect(refused(noBaseline)).toEqual({ status: 2, error: 'invalid_arguments: duplicate probe label "same"', probes: 0 });
  });

  test('S2【反例】一条标 probe-2::，另一条无标签排在第二位：显式标签与默认标签相撞，同样拒绝', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: base.path, cmds: ['--cmd', `probe-2::${NOOP}`, '--cmd', STUB_CMD] });
    expect(refused(r)).toEqual({ status: 2, error: 'invalid_arguments: duplicate probe label "probe-2"', probes: 0 });
  });

  test('S3【护栏】两条无标签命令的标签是 probe-1 与 probe-2，照常运行；保留的输出目录命名不变', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    // 两条都走桩探针：只有它会记下每次运行的输出目录名
    const r = benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry) }, { spec: PASS, baseline: base.path, cmds: ['--cmd', STUB_CMD, '--cmd', STUB_CMD], extra: ['--keep-outputs-dir', fx.at('harden-outputs')] });
    expect({ status: r.status, labels: r.json && r.json.matrix.map((m) => m.label), runDirs: probeLog(r.env).map((l) => l.run_dir) })
      .toEqual({ status: 0, labels: ['probe-1', 'probe-2'], runDirs: ['probe-1-armA-run1', 'probe-1-armB-run1', 'probe-2-armA-run1', 'probe-2-armB-run1'] });
  });

  test('S4【护栏】bisect 遇到重复标签同样拒绝，探针 0 次', () => {
    const fx = buildFixture();
    const r = bisectRun(fx, { orig: fx.entry, cand: oneBadSection(fx.entry), spec: { need: [MARK_FORMAT] }, k: 1, cmds: sameLabel });
    expect({ status: r.status, state: r.json && r.json.status, error: r.json && r.json.error, probes: probeLog(r.env).length })
      .toEqual({ status: 2, state: 'rejected', error: 'invalid_arguments: duplicate probe label "same"', probes: 0 });
  });

  test('S5【反例】标签只差大小写：bench 与 bisect 都在探针启动前拒绝，不依赖磁盘是否区分大小写', () => {
    const fx = buildFixture();
    const cand = goodCut(fx.entry);
    const keep = fx.at('harden-outputs');
    const cmds = ['--cmd', `Probe::${STUB_CMD}`, '--cmd', `probe::${STUB_CMD}`];
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, cmds, extra: ['--keep-outputs-dir', keep] });
    const s = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, cmds });
    const expected = { status: 2, error: 'invalid_arguments: duplicate probe label "probe"', probes: 0 };
    expect({ bench: refused(b), bisect: refused(s), kept: fs.existsSync(keep) }).toEqual({ bench: expected, bisect: expected, kept: false });
  });
});

group('v6.6 U2 范围外的入口引用进入信任边界', () => {
  const PASS = { need: [GUARD] };
  const GUIDE = 'docs/guide.md';
  const DIRECTIVE = 'Read `docs/guide.md` before writing any output.';
  const GUIDE_BODY = '# Guide\n\nFORMAT: join=<,> pair=<;>\n';
  const GUIDE_CUT = '# Guide\n\nFORMAT: join=<,>\n';
  const sealed = (r) => ({ status: r.status, degraded: r.json && r.json.degraded });
  // 入口末尾带一条指向范围外文档的必读指令；goodCut 只换填充段，指令留在候选里
  const withGuide = (extraFiles = {}) => buildFixture({ entry: `${entryText()}\n\n${DIRECTIVE}\n`, extraFiles: { [GUIDE]: GUIDE_BODY, ...extraFiles } });
  // 压缩后的入口去掉必读指令
  const cutWithoutGuide = () => goodCut(entryText());

  test('S1【反例】候选压缩入口并经删除清单删掉入口仍要求必读的范围外文档，带 --ratchet 封存：退出 1，dangling_must_read 报来源与目标', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain(GUIDE);
    const files = { [ENTRY_REL]: goodCut(fx.entry), '.harden-deleted.json': deleteList([GUIDE]) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json && r.json.verdict, deleted: r.json && r.json.verified_receipt.deleted }).toEqual({ status: 0, verdict: 'verified_equivalent', deleted: [GUIDE] });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    expect({ status: v.status, text: errorText(v) }).toEqual({ status: 1, text: `dangling_must_read: ${ENTRY_REL} -> ${GUIDE} (backtick) was a file in the baseline but no longer resolves` });
  });

  test('S2【反例】扫描后只删该文档、入口不变、不带收据：退出 1，dangling_must_read', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    fs.rmSync(fx.at(GUIDE));
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: cites(v, 'dangling_must_read') }).toEqual({ status: 1, code: true });
  });

  test('S3【反例】该文档内容被改、入口仍引用、收据未覆盖：receipt_uncovered_changes 点名该文档', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    write(fx.at(GUIDE), GUIDE_CUT);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, text: errorText(v) }).toEqual({ status: 1, text: `receipt_uncovered_changes: [${GUIDE}] modified outside bench receipt` });
  });

  test('S4【反例】扫描后改掉入口仍引用的范围外文档，带 --baseline 跑 bench 与 bisect：baseline_identity_mismatch，退出 2，探针 0 次', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    write(fx.at(GUIDE), GUIDE_CUT);
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced)`), probes: probeLog(r.env).length, bare: r.bare })
        .toEqual({ status: 2, code: true, names: true, probes: 0, bare: false });
    }
  });

  test('S5【对照】候选去掉引用并删除该文档（删除在收据里），或经 --cand-dir 交付改后的文档：两种都封存通过，degraded 为空', () => {
    const drop = withGuide();
    const dropBase = saveBaseline(drop);
    const dropFiles = { [ENTRY_REL]: cutWithoutGuide(), '.harden-deleted.json': deleteList([GUIDE]) };
    const dropRun = benchPatch(drop, dropFiles, { spec: PASS, baseline: dropBase.path });
    applyFiles(drop, dropFiles);
    expect({ bench: dropRun.status, ...sealed(verify(drop, dropBase.path, saveReceipt(dropRun))) }).toEqual({ bench: 0, status: 0, degraded: [] });

    const trim = withGuide();
    const trimBase = saveBaseline(trim);
    const trimFiles = { [ENTRY_REL]: goodCut(trim.entry), [GUIDE]: GUIDE_CUT };
    const trimRun = benchPatch(trim, trimFiles, { spec: PASS, baseline: trimBase.path });
    applyFiles(trim, trimFiles);
    expect({ bench: trimRun.status, ...sealed(verify(trim, trimBase.path, saveReceipt(trimRun))) }).toEqual({ bench: 0, status: 0, degraded: [] });
  });

  test('S6【护栏】候选去掉引用、收据只覆盖入口；之后该文档被改或被删：不报新的错误，也不进 degraded', () => {
    for (const afterwards of ['edited', 'deleted']) {
      const fx = withGuide();
      const base = saveBaseline(fx);
      const files = { [ENTRY_REL]: cutWithoutGuide() };
      const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
      applyFiles(fx, files);
      if (afterwards === 'edited') write(fx.at(GUIDE), GUIDE_CUT);
      else fs.rmSync(fx.at(GUIDE));
      const v = verify(fx, base.path, saveReceipt(r));
      expect({ afterwards, ...sealed(v), errors: errorText(v) }).toEqual({ afterwards, status: 0, degraded: [], errors: '' });
    }
  });

  test('S7【反例】单文件模式的候选新引用一份既有的范围外文档，该文档不在收据里：封存通过，degraded 含 external_ref_unbound，告警列出路径并提示用 --cand-dir 交付', () => {
    const fx = buildFixture({ extraFiles: { 'docs/advanced.md': ADV_OUT } });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry).replace(OUTPUT_LINK, ADV_LINK_OUT);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(sealed(v)).toEqual({ status: 0, degraded: ['external_ref_unbound'] });
    expect(warningText(v)).toMatch(/external_ref_unbound: [^\n]*docs\/advanced\.md[^\n]*--cand-dir/);
  });

  test('S8【护栏】范围外文件经 --cand-dir 交付的压缩流程：封存通过，degraded 为空', () => {
    const fx = buildFixture({ extraFiles: { 'docs/advanced.md': ADV_OUT } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry).replace(OUTPUT_LINK, ADV_LINK_OUT), 'docs/advanced.md': ADV_OUT };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ bench: r.status, ...sealed(v), errors: errorText(v) }).toEqual({ bench: 0, status: 0, degraded: [], errors: '' });
  });

  test('S9【补充】扫描后删掉入口仍引用的范围外文档，带 --baseline 跑 bench 与 bisect：同样 baseline_identity_mismatch，退出 2，探针 0 次', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    fs.rmSync(fx.at(GUIDE));
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced`), probes: probeLog(r.env).length })
        .toEqual({ status: 2, code: true, names: true, probes: 0 });
    }
  });

  asNonRoot('S10【补充】扫描后入口仍引用的范围外文档改为不可读，带 --baseline 跑 bench 与 bisect：unreadable_inputs，退出 2，探针 0 次', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const out = whileUnreadable(fx.at(GUIDE), () => ({
      b: benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path }),
      s: bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path }),
    }));
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'unreadable_inputs'), names: reasonOf(r).includes(GUIDE), probes: probeLog(r.env).length, bare: r.bare })
        .toEqual({ status: 2, code: true, names: true, probes: 0, bare: false });
    }
  });

  test('S11【反例】链接形式的必读引用，断链清单被别的断链挤满：扫描后删掉该文档，带 --baseline 跑 bench 与 bisect：同样 baseline_identity_mismatch，退出 2，探针 0 次', () => {
    // 排在前面的无关断链把断链清单挤满：该文档的断链进不了清单，链接形式也不进 dangling_directives
    const noise = Array.from({ length: 25 }, (_, i) => `[n${i}](../../missing/n${i}.md)`).join(' ');
    const fx = buildFixture({ entry: `${entryText()}\n\n${noise}\n\nRead the [guide](../../docs/guide.md) before writing any output.\n`, extraFiles: { [GUIDE]: GUIDE_BODY } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain(GUIDE);
    const cand = goodCut(fx.entry);
    fs.rmSync(fx.at(GUIDE));
    // 场景前提：重扫的断链清单已截断，里面没有这一条
    const rescan = runScan(fx).json;
    expect({ total: rescan.summary.broken_links, listed: rescan.broken_links.length, names: rescan.broken_links.some((b) => b.resolved === GUIDE), dangling: rescan.dangling_directives.some((d) => (d.tried || []).includes(GUIDE)) })
      .toEqual({ total: 26, listed: 20, names: false, dangling: false });
    const b = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    const s = bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path });
    for (const r of [b, s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced`), probes: probeLog(r.env).length })
        .toEqual({ status: 2, code: true, names: true, probes: 0 });
    }
  });

  test('S12【反例】工作树里的入口已经是去掉引用的候选（--orig 仍是原版）：扫描后该文档被改或被删，带 --baseline 跑单文件 bench 与 bisect：同样 baseline_identity_mismatch，退出 2，探针 0 次', () => {
    for (const afterwards of ['edited', 'deleted']) {
      const fx = withGuide();
      const base = saveBaseline(fx);
      const cand = cutWithoutGuide();
      write(fx.skill, cand);
      if (afterwards === 'edited') write(fx.at(GUIDE), GUIDE_CUT);
      else fs.rmSync(fx.at(GUIDE));
      const out = { b: benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path }), s: bisectRun(fx, { orig: fx.entry, cand, spec: PASS, k: 1, baseline: base.path }) };
      for (const r of [out.b, out.s]) {
        expect({ afterwards, status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${GUIDE} (entry-referenced`), probes: probeLog(r.env).length })
          .toEqual({ afterwards, status: 2, code: true, names: true, probes: 0 });
      }
    }
  });

  test('S13【护栏】同一流程、该文档没被碰过：bench 照常进行，不为这个流程误拒', () => {
    const fx = withGuide();
    const base = saveBaseline(fx);
    const cand = cutWithoutGuide();
    write(fx.skill, cand);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    // k=1：两臂各跑一次
    expect({ status: r.status, verdict: r.json && r.json.verdict, probes: probeLog(r.env).length }).toEqual({ status: 0, verdict: 'verified_equivalent', probes: 2 });
  });

  // 单文件模式、任意目标文件：--orig 与 --cand 写成临时文件，其余参数同 benchSingle 与 bisectRun
  const targetFiles = ({ orig, cand }) => {
    const origPath = nextArtifact('orig.target');
    const candPath = nextArtifact('cand.target');
    write(origPath, orig);
    write(candPath, cand);
    return { origPath, candPath };
  };
  const benchTarget = (fx, rel, { orig, cand, spec = {}, extra = [], baseline = '' }) => {
    const env = probeEnv(spec);
    const { origPath, candPath } = targetFiles({ orig, cand });
    const r = cli(['bench', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', rel, '--cmd', STUB_CMD, '--k', '1', ...(baseline ? ['--baseline', baseline] : []), ...extra, '--json'], { env });
    return { ...r, env };
  };
  const bisectTarget = (fx, rel, { orig, cand, spec = {}, extra = [], baseline = '' }) => {
    const env = probeEnv(spec);
    const { origPath, candPath } = targetFiles({ orig, cand });
    const out = nextArtifact('repaired.target');
    const r = cli(['bisect', '--orig', origPath, '--cand', candPath, '--repo', fx.repo, '--target-rel', rel, '--cmd', STUB_CMD, '--out', out, '--k', '1', ...(baseline ? ['--baseline', baseline] : []), ...extra, '--json'], { env });
    return { ...r, env, out };
  };
  // 目标文件本身是标尺（夹具里的判据脚本）：探针在各自的工作区里跑它
  const RULER = 'skills/foo/evals/check.sh';
  const RUN_RULER = { ruler: RULER };
  // 扫描之后被换掉的「原版」判据：与基线记录的那一版只差一行注释
  const ORIG_EDITED = `${CHECK_SH}# edited after the scan\n`;

  test('S14【反例】目标文件本身是标尺，带 --allow-eval-edits 与 --baseline，--orig 不是基线那一版：A 臂实际跑的判据不是扫描时的版本，bench 与 bisect 拒绝 baseline_identity_mismatch 并点名该标尺，退出 2，探针 0 次', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(base.data.ruler_hashes[RULER]).toBe(sha(CHECK_SH));
    // 工作树没动，只是 --orig 换成了另一版
    const run = { orig: ORIG_EDITED, cand: WEAK_CHECK, spec: RUN_RULER, baseline: base.path, extra: ['--allow-eval-edits'] };
    const out = { b: benchTarget(fx, RULER, run), s: bisectTarget(fx, RULER, run) };
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, code: cites(r, 'baseline_identity_mismatch'), names: reasonOf(r).includes(`${RULER} (ruler)`), probes: probeLog(r.env).length })
        .toEqual({ status: 2, code: true, names: true, probes: 0 });
    }
  });

  test('S15【护栏】同一流程、--orig 就是基线那一版：bench 与 bisect 照常进行，结论 passed_with_modified_ruler，收据里 A 臂的标尺哈希等于基线记录的；应用后带 --allow-modified-ruler 封存通过', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const run = { orig: CHECK_SH, cand: WEAK_CHECK, spec: RUN_RULER, baseline: base.path, extra: ['--allow-eval-edits'] };
    const b = benchTarget(fx, RULER, run);
    const s = bisectTarget(fx, RULER, run);
    for (const r of [b, s]) {
      const armA = r.json && r.json.verified_receipt && r.json.verified_receipt.arm_a;
      expect({ status: r.status, state: r.json && (r.json.verdict || r.json.status), ruler: armA && armA.ruler_hashes[RULER], bound: Boolean(armA && armA.baseline_digest) })
        .toEqual({ status: 0, state: 'passed_with_modified_ruler', ruler: sha(CHECK_SH), bound: true });
    }
    write(fx.check, WEAK_CHECK);
    const v = verify(fx, base.path, saveReceipt(b), ['--allow-modified-ruler']);
    expect({ status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ status: 0, errors: '', degraded: ['modified_ruler'] });
  });

  test('S16【反例】工作树里的判据脚本已经是候选（--orig 仍是基线那一版）：A 臂读的是 --orig，带 --baseline 跑 bench 与 bisect 不该被当成工作树变了；照常进行，结论 passed_with_modified_ruler', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    write(fx.check, WEAK_CHECK);
    const run = { orig: CHECK_SH, cand: WEAK_CHECK, spec: RUN_RULER, baseline: base.path, extra: ['--allow-eval-edits'] };
    const out = { b: benchTarget(fx, RULER, run), s: bisectTarget(fx, RULER, run) };
    for (const r of [out.b, out.s]) {
      expect({ status: r.status, state: r.json && (r.json.verdict || r.json.status) }).toEqual({ status: 0, state: 'passed_with_modified_ruler' });
    }
  });
});

group('v6.6 U4 仓库外的引用不读', () => {
  const PASS = { need: [GUARD] };
  const posix = (p) => p.split(path.sep).join('/');
  // 仓库外的文件放在夹具目录旁边，随套件的临时根目录一起清理。
  // 大小取一个输出里别的数字撞不上的值，逐个数字比对时不会误报
  const outsidePath = (name) => scratchPath('outside', name);
  const SECRET_BYTES = 31337;
  let secretSeq = 0;
  const secretOutside = () => {
    const body = `# Secret\n\n${pad(SECRET_BYTES, 37)}\nTOKEN-END\n`.slice(0, SECRET_BYTES);
    const file = outsidePath(`secret-${++secretSeq}.txt`);
    write(file, body);
    return { file, bytes: Buffer.byteLength(body), sha256: sha(body) };
  };
  // 输出里的任何位置都不该出现仓库外文件的大小与哈希：数字逐个比，字符串按子串比
  const leaks = (doc, secret) => {
    const hits = [];
    const walk = (v) => {
      if (typeof v === 'number') { if (v === secret.bytes) hits.push(v); } else if (typeof v === 'string') { if (v.includes(secret.sha256)) hits.push('sha256'); } else if (Array.isArray(v)) { v.forEach(walk); } else if (v && typeof v === 'object') { Object.values(v).forEach(walk); }
    };
    walk(doc);
    return hits;
  };
  const outsideShape = (rel) => ({ path: rel, outside_repo: true, bytes: null, est_tokens: 0, sha256: null, norm_sha256: null });

  test('S1【反例】入口含指向仓库外文件的相对链接：scan 把它记为 outside_repo，bytes 与 sha256 为 null，带告警；输出的任何位置不含该文件的大小与哈希', () => {
    const secret = secretOutside();
    const fx = buildFixture();
    const rel = posix(path.relative(path.dirname(fx.skill), secret.file));
    // 登记与告警用的是相对仓库根的路径，与链接原文不同
    const resolved = posix(path.relative(fx.repo, secret.file));
    expect(path.resolve(path.dirname(fx.skill), rel).startsWith(`${fx.repo}${path.sep}`)).toBe(false);
    write(fx.skill, `${entryText()}\n\nSee [secret](${rel}) for details.\n`);
    const r = runScan(fx);
    expect(leaks(r.json, secret)).toEqual([]);
    expect((r.json.external_entry_refs || []).find((x) => x.path === resolved)).toEqual(outsideShape(resolved));
    // 存在性探测不变：文件在，就不是断链
    expect({ broken: r.json.summary.broken_links, warning: warningText(r).includes(`external_ref_outside_repo: ${resolved}`) }).toEqual({ broken: 0, warning: true });
  });

  test('S2【反例】仓库内的符号链接指向仓库外的文件：同上', () => {
    const secret = secretOutside();
    const fx = buildFixture({ entry: `${entryText()}\n\nSee [secret](../../docs/outside.md) for details.\n` });
    fs.mkdirSync(fx.at('docs'), { recursive: true });
    fs.symlinkSync(secret.file, fx.at('docs/outside.md'));
    const r = runScan(fx);
    expect(leaks(r.json, secret)).toEqual([]);
    expect((r.json.external_entry_refs || []).find((x) => x.path === 'docs/outside.md')).toEqual(outsideShape('docs/outside.md'));
    expect({ broken: r.json.summary.broken_links, warning: warningText(r).includes('external_ref_outside_repo: docs/outside.md') }).toEqual({ broken: 0, warning: true });
  });

  test('S3【护栏】带仓库内范围外引用的树做正常压缩并封存：通过；仓库内的引用照旧记大小与哈希，不发仓库外告警', () => {
    const body = '# Guide\n\nFORMAT: join=<,>\n';
    const fx = buildFixture({ entry: `${entryText()}\n\nRead \`docs/guide.md\` before writing any output.\n`, extraFiles: { 'docs/guide.md': body } });
    const base = saveBaseline(fx);
    const guide = base.data.external_entry_refs.find((x) => x.path === 'docs/guide.md');
    expect({ bytes: guide.bytes, sha256: guide.sha256, outside: guide.outside_repo, warning: (base.data.warnings || []).join('\n').includes('external_ref_outside_repo') })
      .toEqual({ bytes: Buffer.byteLength(body), sha256: sha(body), outside: undefined, warning: false });
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ bench: r.status, status: v.status, errors: errorText(v), degraded: v.json && v.json.degraded }).toEqual({ bench: 0, status: 0, errors: '', degraded: [] });
  });

  test.each([
    ['仓外变仓内', true],
    ['仓内变仓外', false],
  ])('S8【反例】同一入口引用%s：原收据不覆盖这项漂移，bench 与 bisect 不得在漂移后启动探针', (_direction, wasOutside) => {
    const secret = secretOutside();
    const rel = 'docs/guide.md';
    const body = '# Guide\n\nRepo-owned copy.\n';
    const fx = buildFixture({ entry: `${entryText()}\n\nSee [guide](../../${rel}) for details.\n`, extraFiles: { [rel]: body } });
    const setRef = (outside) => {
      fs.rmSync(fx.at(rel));
      if (outside) fs.symlinkSync(secret.file, fx.at(rel));
      else write(fx.at(rel), body);
    };
    setRef(wasOutside);
    const base = saveBaseline(fx);
    expect(base.data.external_entry_refs.find((r) => r.path === rel)).toMatchObject({ sha256: wasOutside ? null : sha(body) });
    const args = { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path, k: 1 };
    const original = benchSingle(fx, args);
    expect({ status: original.status, files: original.json?.verified_receipt?.files.map((f) => f.path) }).toEqual({ status: 0, files: [ENTRY_REL] });
    const receipt = saveReceipt(original);
    write(fx.skill, args.cand);
    const unchanged = verify(fx, base.path, receipt);
    expect({ status: unchanged.status, errors: errorText(unchanged) }).toEqual({ status: 0, errors: '' });
    write(fx.skill, fx.entry);
    setRef(!wasOutside);

    const bench = benchSingle(fx, args);
    const bisect = bisectRun(fx, args);
    write(fx.skill, args.cand);
    const sealed = verify(fx, base.path, receipt);
    const preflight = (r) => ({ status: r.status, drift: reasonOf(r), probes: probeLog(r.env).length });
    const rejected = { status: 2, drift: expect.stringMatching(/^baseline_identity_mismatch: .*docs\/guide\.md/), probes: 0 };
    expect({ bench: preflight(bench), bisect: preflight(bisect), sealed: sealed.status, errors: sealed.json?.errors, leaks: leaks(sealed.json, secret) }).toEqual({
      bench: rejected,
      bisect: rejected,
      sealed: 1,
      errors: ['receipt_uncovered_changes: [docs/guide.md] modified outside bench receipt'],
      leaks: [],
    });
  });

  test('S4【护栏】越界的引用不存在时仍按断链处理：不登记范围外引用，也不发仓库外告警；带基线封存报 broken_link', () => {
    const fx = buildFixture();
    const raw = posix(path.relative(path.dirname(fx.skill), outsidePath('no-such-file.txt')));
    const resolved = posix(path.relative(fx.repo, outsidePath('no-such-file.txt')));
    write(fx.skill, `${entryText()}\n\nSee [missing](${raw}) for details.\n`);
    const base = saveBaseline(fx);
    expect({ broken: base.data.broken_links.map((b) => [b.from, b.target, b.resolved]), refs: (base.data.external_entry_refs || []).filter((x) => x.path === resolved), warning: (base.data.warnings || []).join('\n').includes('external_ref_outside_repo') })
      .toEqual({ broken: [[ENTRY_REL, raw, resolved]], refs: [], warning: false });
    const v = verifyWithoutReceipt(fx, base.path);
    expect({ status: v.status, code: (v.json && v.json.errors || []).includes(`broken_link: ${ENTRY_REL} -> ${raw}`) }).toEqual({ status: 1, code: true });
  });

  test('S5【补充】候选新引用一份仓库外的文件（单文件模式）：封存通过，degraded 含 external_ref_unbound，告警点名它并说明收据绑定不了；跟随清单里它的 bytes 为 null', () => {
    const secret = secretOutside();
    const fx = buildFixture();
    const rel = posix(path.relative(path.dirname(fx.skill), secret.file));
    const resolved = posix(path.relative(fx.repo, secret.file));
    const cand = goodCut(fx.entry).replace(OUTPUT_LINK, `See [secret](${rel}) for details.`);
    const base = saveBaseline(fx);
    const r = benchSingle(fx, { orig: fx.entry, cand, spec: PASS, baseline: base.path });
    write(fx.skill, cand);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ bench: r.status, status: v.status, degraded: v.json.degraded, followed: v.json.hot_external_followed, leaks: [...leaks(r.json, secret), ...leaks(v.json, secret)] })
      .toEqual({ bench: 0, status: 0, degraded: ['external_ref_unbound'], followed: [{ path: resolved, bytes: null }], leaks: [] });
    // 仓库外的文件没法经 --cand-dir 交付：告警点名它、说明收据绑定不了，不给交付不了的办法
    const text = warningText(v);
    expect({ names: text.includes(`[${resolved}]`), unbindable: /cannot be bound/.test(text), deliverAdvice: text.includes('--cand-dir') }).toEqual({ names: true, unbindable: true, deliverAdvice: false });
  });

  test('S6【反例】入口含指向普通文件下面路径的 Markdown 链接（路径中间是文件，ENOTDIR）：scan 照常出清单并点名它——列为断链、记入 unreadable_inputs；带这份基线的 bench 与不带收据的 verify 都拒绝，bench 探针 0 次', () => {
    const raw = '../../docs/guide.md/x';
    const resolved = 'docs/guide.md/x';
    const fx = buildFixture({ entry: `${entryText()}\n\nSee [guide](${raw}) for details.\n`, extraFiles: { 'docs/guide.md': '# Guide\n' } });
    const base = saveBaseline(fx);
    // 判定引用是否解析到仓库外要逐段看符号链接：路径中间是普通文件时 lstat 报 ENOTDIR，不能让整个 scan 以「意外失败」收场
    expect({ status: base.status, shape: base.data.status, broken: (base.data.broken_links || []).map((b) => [b.from, b.target, b.resolved]), unreadable: base.data.unreadable_inputs || [] })
      .toEqual({ status: 0, shape: undefined, broken: [[ENTRY_REL, raw, resolved]], unreadable: [{ path: resolved, error: 'ENOTDIR' }] });
    const b = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
    const v = verifyWithoutReceipt(fx, base.path);
    // 拒绝原因里带上错误码：这种形态不是权限问题，只列路径、只说「修权限」会把人引偏
    expect({ bench: b.status, benchCode: cites(b, 'baseline_unreadable_inputs'), named: reasonOf(b).includes(`[${resolved} (ENOTDIR)]`), probes: probeLog(b.env).length, verify: v.status, verifyCode: cites(v, 'unreadable_inputs'), broken: cites(v, 'broken_link') })
      .toEqual({ bench: 2, benchCode: true, named: true, probes: 0, verify: 1, verifyCode: true, broken: true });
  });

  test('S7【反例】入口含指向解析不到的符号链接的 Markdown 链接：自环（ELOOP）记入 unreadable_inputs，带这份基线的 bench 拒绝并点名错误码，探针 0 次；目标不存在（ENOENT）只算断链，bench 照常可跑', () => {
    const build = (target) => {
      const fx = buildFixture({ entry: `${entryText()}\n\nSee [link](../../docs/link.md) for details.\n` });
      fs.mkdirSync(fx.at('docs'), { recursive: true });
      fs.symlinkSync(target, fx.at('docs/link.md'));
      return fx;
    };
    const shape = (fx) => {
      const base = saveBaseline(fx);
      const b = benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, baseline: base.path });
      return { status: base.status, broken: (base.data.broken_links || []).map((x) => x.resolved), unreadable: base.data.unreadable_inputs || [], bench: b.status, code: cites(b, 'baseline_unreadable_inputs'), named: reasonOf(b).includes('[docs/link.md (ELOOP)]'), probes: probeLog(b.env).length };
    };
    expect(shape(build('link.md'))).toEqual({ status: 0, broken: ['docs/link.md'], unreadable: [{ path: 'docs/link.md', error: 'ELOOP' }], bench: 2, code: true, named: true, probes: 0 });
    expect(shape(build('no-such-file.md'))).toEqual({ status: 0, broken: ['docs/link.md'], unreadable: [], bench: 0, code: false, named: false, probes: 2 });
  });
});

group('v6.6 U9 热棘轮跟随口径', () => {
  const PASS = { need: [GUARD] };
  const byteLen = (s) => Buffer.byteLength(s);
  // 复现 E7 用的那份正文：约 24 KB，bench 之后才写进工作树，收据从没量过它
  const BIG = 'lorem ipsum dolor sit amet\n'.repeat(900);
  const BIG_REL = 'docs/big.md';
  // 压缩后的入口，末尾多一条指回大文档的链接
  const movedOut = (fx) => `${goodCut(fx.entry)}\n\nSee [big](../../${BIG_REL}).\n`;
  // 封存：先 bench，再把候选写进工作树，最后把大文档补上
  const sealMovedOut = (fx, extra) => {
    const base = saveBaseline(fx);
    const cand = movedOut(fx);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    applyFiles(fx, { [ENTRY_REL]: cand });
    write(fx.at(BIG_REL), BIG);
    const v = verify(fx, base.path, saveReceipt(r), extra);
    // 范围内的热 token 增量 = 当前减基线；跟随口径再加新跟随文件的字节与 token
    const inScopeTokens = v.json.active_hot_est_tokens - base.data.summary.active_hot_est_tokens;
    return { v, inScopeBytes: v.json.hot_byte_delta, inScopeTokens, followedBytes: v.json.hot_byte_delta + byteLen(BIG), followedTokens: inScopeTokens + ir.estimateTokens(BIG) };
  };
  const followed = (v) => ({ bytes: v.json.hot_followed_byte_delta, tokens: v.json.hot_followed_est_tokens_delta });

  test('S1【反例】候选把约 24 KB 的正文挪到 docs/big.md 再从入口链回，带 --ratchet 封存：退出 1，ratchet_hot_bloat 报跟随口径的增量与新跟随的文件数', () => {
    const out = sealMovedOut(buildFixture(), ['--ratchet']);
    expect({ status: out.v.status, errors: errorText(out.v) })
      .toEqual({ status: 1, errors: `ratchet_hot_bloat: +${out.followedTokens} est_tokens (+${out.followedBytes} B), 1 newly followed file(s) outside the scanned scope` });
    // 范围内其实是瘦了：只看范围内的增量会放行，这正是要修的漏洞
    expect(followed(out.v)).toEqual({ bytes: out.followedBytes, tokens: out.followedTokens });
    expect(out.inScopeBytes).toBeLessThan(0);
    expect(out.inScopeTokens).toBeLessThan(0);
    expect(out.followedTokens).toBeGreaterThan(0);
  });

  test('S2【对照】挪到比原文更小的范围外文件：棘轮通过', () => {
    const fx = buildFixture({ extraFiles: { 'docs/advanced.md': ADV_OUT } });
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry).replace(OUTPUT_LINK, ADV_LINK_OUT), 'docs/advanced.md': ADV_OUT };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    expect({ status: v.status, errors: errorText(v), degraded: v.json.degraded }).toEqual({ status: 0, errors: '', degraded: [] });
    expect(followed(v).tokens).toBeLessThan(0);
    expect(v.json.hot_external_followed).toEqual([{ path: 'docs/advanced.md', bytes: byteLen(ADV_OUT) }]);
  });

  test('S3【护栏】不带 --ratchet：S1 通过，跟随口径的增量为正，与 hot_external_followed 列出的文件对得上', () => {
    const out = sealMovedOut(buildFixture(), []);
    expect({ status: out.v.status, errors: errorText(out.v), followed: followed(out.v), listed: out.v.json.hot_external_followed })
      .toEqual({ status: 0, errors: '', followed: { bytes: out.followedBytes, tokens: out.followedTokens }, listed: [{ path: BIG_REL, bytes: byteLen(BIG) }] });
    expect(followed(out.v).tokens).toBeGreaterThan(0);
    // 大文档是 bench 之后才写入的，收据没绑定它：降级如实列出
    expect(out.v.json.degraded).toContain('external_ref_unbound');
  });

  test('S4【护栏】范围内的增长照旧拦：入口在范围内变长，带 --ratchet 报 ratchet_hot_bloat，增量与范围内的一致；总量棘轮与重复棘轮不变', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    expect(base.data.summary.duplicate_wasted_bytes).toBe(0);
    // 入口变长，并重复一份 references/output.md 里已有的段落
    const dup = pad(4300, 29);
    const cand = `${fx.entry}\n\n${pad(2000, 41)}\n\n${dup}\n`;
    const tokens = ir.estimateTokens(cand) - ir.estimateTokens(fx.entry);
    const bytes = byteLen(cand) - byteLen(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    applyFiles(fx, { [ENTRY_REL]: cand });
    const hot = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    // 没有新跟随的文件时，文案与原来一字不差
    expect({ status: hot.status, errors: errorText(hot), followed: followed(hot) }).toEqual({ status: 1, errors: `ratchet_hot_bloat: +${tokens} est_tokens (+${bytes} B)\nratchet_duplicates: +${byteLen(dup.trim())} B`, followed: { bytes, tokens } });
    const total = verify(fx, base.path, saveReceipt(r), ['--ratchet', '--ratchet-on', 'total']);
    expect({ status: total.status, errors: errorText(total) }).toEqual({ status: 1, errors: `ratchet_total_bloat: +${bytes} B\nratchet_duplicates: +${byteLen(dup.trim())} B` });
  });

  // F-A：基线就已引用的范围外文档。入口用 Markdown 链接引用它，收据经 --cand-dir 覆盖它
  const PRE_BODY = '# Ref\n';
  const PRE_GROWN = `# Ref\n\n${BIG}\n`;
  const preRefEntry = () => `${entryText()}\n\nSee [ref](../../docs/ref.md).\n`;

  test('S5【反例】候选把约 24 KB 塞进基线就已引用的范围外文档（收据覆盖），带 --ratchet 封存：退出 1，ratchet_hot_bloat 报跟随口径的增量与预先引用文件变大；报告的热压缩率同步转负', () => {
    const fx = buildFixture({ entry: preRefEntry(), extraFiles: { 'docs/ref.md': PRE_BODY } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain('docs/ref.md');
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_GROWN }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_GROWN });
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    const inScopeTokens = v.json.active_hot_est_tokens - base.data.summary.active_hot_est_tokens;
    const growthBytes = byteLen(PRE_GROWN) - byteLen(PRE_BODY);
    const growthTokens = ir.estimateTokens(PRE_GROWN) - ir.estimateTokens(PRE_BODY);
    const followedTokens = inScopeTokens + growthTokens;
    const followedBytes = v.json.hot_byte_delta + growthBytes;
    expect({ status: v.status, errors: errorText(v) }).toEqual({
      status: 1,
      errors: `ratchet_hot_bloat: +${followedTokens} est_tokens (+${followedBytes} B), 1 pre-referenced file(s) outside the scope grew`,
    });
    // 范围内其实是瘦了：只看范围内的增量会放行，这正是要修的漏洞
    expect(followed(v)).toEqual({ bytes: followedBytes, tokens: followedTokens });
    expect(v.json.hot_byte_delta).toBeLessThan(0);
    expect(v.json.hot_external_followed).toEqual([]);
    expect(v.json.hot_external_pre_referenced_delta).toEqual([{ path: 'docs/ref.md', bytes_delta: growthBytes, est_tokens_delta: growthTokens }]);
    // 报告与棘轮同口径：热压缩率转负，只算范围内的那个还是正数
    expect(v.json.hot_compression_ratio_pct).toBeLessThan(0);
    expect(v.json.hot_compression_in_scope_only_pct).toBeGreaterThan(0);
    // 台账点名这份变大，去向与字节数齐
    const growth = v.json.tier_changes.find((t) => t.path === 'docs/ref.md' && t.kind === 'external_ref_size_changed');
    expect(growth).toMatchObject({ from_tier: 'external_entry_ref', to_tier: 'external_entry_ref', bytes_before: byteLen(PRE_BODY), bytes_after: byteLen(PRE_GROWN), still_referenced_by_entry: true });
  });

  test('S6【护栏】基线就已引用的文档变小（收据覆盖）：棘轮通过，预引用增量列为负，不触发「变大」后缀', () => {
    const fx = buildFixture({ entry: preRefEntry(), extraFiles: { 'docs/ref.md': PRE_GROWN } });
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_BODY }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, { [ENTRY_REL]: cand, 'docs/ref.md': PRE_BODY });
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    expect({ status: v.status, errors: errorText(v) }).toEqual({ status: 0, errors: '' });
    expect(v.json.hot_external_followed).toEqual([]);
    expect(v.json.hot_external_pre_referenced_delta).toEqual([{
      path: 'docs/ref.md',
      bytes_delta: byteLen(PRE_BODY) - byteLen(PRE_GROWN),
      est_tokens_delta: ir.estimateTokens(PRE_BODY) - ir.estimateTokens(PRE_GROWN),
    }]);
    expect(followed(v).tokens).toBeLessThan(0);
  });

  test('S7【反例】基线就已引用的二进制范围外文件变大：est_tokens 恒 0，棘轮按字节增长拦下，后缀点名预先引用文件变大', () => {
    const fx = buildFixture({ entry: `${entryText()}\n\nSee [pack](../../docs/pack.bin).\n`, extraFiles: { 'docs/pack.bin': Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]) } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).find((r) => r.path === 'docs/pack.bin')).toMatchObject({ est_tokens: 0 });
    const grown = Buffer.from([0, ...Array(4103).fill(9)]);
    fs.writeFileSync(fx.at('docs/pack.bin'), grown);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', base.path, '--ratchet', '--json']);
    const delta = grown.length - 8;
    expect(v.status).toBe(1);
    expect(v.json.errors.some((e) => e === `ratchet_hot_bloat: +0 est_tokens (+${delta} B), 1 pre-referenced file(s) outside the scope grew`)).toBe(true);
    expect(v.json.hot_external_pre_referenced_delta).toEqual([{ path: 'docs/pack.bin', bytes_delta: delta, est_tokens_delta: 0 }]);
    expect(v.json.tier_changes.find((t) => t.path === 'docs/pack.bin' && t.kind === 'external_ref_size_changed')).toMatchObject({ bytes_before: 8, bytes_after: grown.length, still_referenced_by_entry: true });
  });

  test.each([[10, []], [11, [1]], [12, [2]]])('S8【护栏】台账告警超过 10 条时截断留痕：%i 条保留完整台账，只在告警中截断', (count, omitted) => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const paths = Array.from({ length: count }, (_, i) => `docs/d${i}.md`);
    const files = { [ENTRY_REL]: `${goodCut(fx.entry)}\n\n${paths.map((p) => `See [doc](../../${p}).`).join('\n\n')}\n` };
    for (const [i, p] of paths.entries()) files[p] = `# D${i}\n\n${pad(100, 300 + i)}\n`;
    applyFiles(fx, files);
    const v = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', base.path, '--ratchet', '--json']);
    expect(v.status).toBe(1);
    expect(v.json.tier_changes.map(({ path: p, kind, bytes_before, bytes_after }) => [p, kind, bytes_before, bytes_after]).sort()).toEqual(
      paths.map((p) => [p, 'newly_referenced_external', 0, Buffer.byteLength(files[p])]).sort(),
    );
    const warnings = v.json.warnings || [];
    expect(warnings.filter((w) => w.startsWith('hot_tier_change: ')).map((w) => w.split(' ')[1])).toEqual(v.json.tier_changes.slice(0, 10).map((row) => row.path));
    expect(warnings.filter((w) => w.startsWith('tier_changes_truncated:'))).toEqual(
      omitted.map((n) => `tier_changes_truncated: ${n} more tier change(s) are recorded in tier_changes but not listed here`),
    );
  });
});

group('v6.6 U11 通过阈值只管基线是否有效', () => {
  // 钉住入口文档改写后的那条建议：阈值放过的只是基线臂自己的抖动，候选臂通过次数少于基线仍然是回归
  const flakyCandidate = (fx, cand, base, extra) => benchSingle(fx, { orig: fx.entry, cand, spec: { need: [GUARD], flake: { sha256: [sha(cand)], times: 1 } }, k: 2, passThreshold: 1, baseline: base, extra });
  const passCounts = (r) => r.json.matrix.map((m) => [m.arm_a_baseline.pass_count, m.arm_b_candidate.pass_count]);
  // 封存认不认这份收据：状态、是否按结论不等价拒绝、降级清单
  const sealed = (fx, base, r, extra) => {
    const v = verify(fx, base, saveReceipt(r), extra);
    return { status: v.status, notEquivalent: hasCode(v, 'bench_receipt_not_equivalent'), degraded: v.json && v.json.degraded };
  };
  const run = () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const cand = goodCut(fx.entry);
    // 带 --baseline 的 bench 要求工作树里还是原版：两次都先跑完，再应用候选去封存
    const plain = flakyCandidate(fx, cand, base.path, []);
    const allowed = flakyCandidate(fx, cand, base.path, ['--allow-pass-regression']);
    write(fx.skill, cand);
    return { fx, base: base.path, plain, allowed };
  };

  test('S1【护栏】基线 2/2、候选 1/2，--k 2 --pass-threshold 1：不带 --allow-pass-regression 仍是 regressed，退出 1，这份收据封存不了', () => {
    const { fx, base, plain } = run();
    expect({ status: plain.status, verdict: plain.json && plain.json.verdict, passCounts: passCounts(plain) }).toEqual({ status: 1, verdict: 'regressed', passCounts: [[2, 1]] });
    expect(sealed(fx, base, plain, [])).toEqual({ status: 1, notEquivalent: true, degraded: [] });
  });

  test('S2【护栏】同样的两次运行带 --allow-pass-regression：bench 通过；封存也要带这个开关，通过并把它记入 degraded', () => {
    const { fx, base, allowed } = run();
    expect({ status: allowed.status, verdict: allowed.json && allowed.json.verdict, passCounts: passCounts(allowed) }).toEqual({ status: 0, verdict: 'passed_with_pass_regression', passCounts: [[2, 1]] });
    expect(sealed(fx, base, allowed, [])).toEqual({ status: 1, notEquivalent: true, degraded: [] });
    expect(sealed(fx, base, allowed, ['--allow-pass-regression'])).toEqual({ status: 0, notEquivalent: false, degraded: ['pass_regression'] });
  });

  test('S3【护栏】不带 --scope：默认范围是 AGENTS.md、CLAUDE.md 与 skills，--preset generic 再加上 .cursor/rules；范围外的文件不进清单', () => {
    // 钉住入口文档里对绑定范围的披露：清单只覆盖这几个范围，范围外的依赖不绑定
    const fx = buildFixture({ extraFiles: { 'AGENTS.md': '# Agents\n\nRules.\n', 'CLAUDE.md': '# Claude\n\nRules.\n', 'docs/outside.md': '# Outside\n\nNot scanned.\n', '.cursor/rules/a.mdc': '---\ndescription: a\n---\n\nRule.\n' } });
    const listed = (extra) => {
      const r = cli(['scan', '--repo', fx.repo, '--json', ...extra]);
      expect(r.status).toBe(0);
      return (r.json.files || []).map((f) => f.path);
    };
    const pick = (paths) => ({ agents: paths.includes('AGENTS.md'), claude: paths.includes('CLAUDE.md'), skill: paths.includes(ENTRY_REL), cursorRule: paths.includes('.cursor/rules/a.mdc'), outside: paths.includes('docs/outside.md') });
    expect(pick(listed([]))).toEqual({ agents: true, claude: true, skill: true, cursorRule: false, outside: false });
    expect(pick(listed(['--preset', 'generic']))).toEqual({ agents: true, claude: true, skill: true, cursorRule: true, outside: false });
  });
});

group('v6.6 U12 入口链接换成非文件', () => {
  const PASS = { need: [GUARD] };
  // 入口以 Markdown 链接引用范围外文档：链接形式不登记指令，断链检查只看存在性
  const linkedEntry = (target) => `${entryText()}\n\nRead [guide](${target}) before writing any output.\n`;

  test('S1【反例】入口链接的范围外文档在 bench 后被换成同名目录：封存退出 1，报 dangling_must_read', () => {
    const body = '# Guide\n\nFORMAT: join=<,>\n';
    const fx = buildFixture({ entry: linkedEntry('../../docs/guide.md'), extraFiles: { 'docs/guide.md': body } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).toContain('docs/guide.md');
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    fs.rmSync(fx.at('docs/guide.md'));
    fs.mkdirSync(fx.at('docs/guide.md'));
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, code: hasCode(v, 'dangling_must_read') }).toEqual({ status: 1, code: true });
  });

  test('S2【护栏】入口本来就链接一个目录（基线时就是目录）：封存照常通过，不误报', () => {
    const fx = buildFixture({ entry: linkedEntry('../../docs/guides'), extraFiles: { 'docs/guides/readme.md': '# Guides\n' } });
    const base = saveBaseline(fx);
    expect((base.data.external_entry_refs || []).map((r) => r.path)).not.toContain('docs/guides');
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect(base.data.entry_non_file_links).toContainEqual({ from: ENTRY_REL, path: 'docs/guides' });
    expect({ status: v.status, errors: errorText(v), degraded: v.json.degraded }).toEqual({ status: 0, errors: '', degraded: [] });
  });

  test('S3【反例】候选把长正文移到新链接的目录里：热棘轮不递归展开，封存必须披露未绑定引用', () => {
    const fx = buildFixture();
    const base = saveBaseline(fx);
    const dir = 'docs/guides';
    const child = `${dir}/page.md`;
    const cand = `${goodCut(fx.entry)}\n\nSee [guides](../../${dir}).\n`;
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    write(fx.at(child), 'lorem ipsum dolor sit amet\n'.repeat(900));
    expect(runScan(fx).json.entry_non_file_links).toContainEqual({ from: ENTRY_REL, path: dir });
    const v = verify(fx, base.path, saveReceipt(r), ['--ratchet']);
    expect({ status: v.status, degraded: v.json.degraded, followed: v.json.hot_external_followed }).toEqual({ status: 0, degraded: ['external_ref_unbound'], followed: [] });
    expect(warningText(v)).toContain(`external_ref_unbound: ${ENTRY_REL} -> ${dir}`);
    expect(warningText(v)).toContain('not a regular file');
  });

  test('S4【护栏】入口链接的范围内文件在 bench 后变成同名目录：仍以 dangling_must_read 拒绝', () => {
    const rel = 'skills/foo/references/guide.md';
    const fx = buildFixture({ entry: linkedEntry('references/guide.md'), extraFiles: { [rel]: '# Guide\n' } });
    const base = saveBaseline(fx);
    expect(base.data.files.map((f) => f.path)).toContain(rel);
    expect(base.data.external_entry_refs.map((f) => f.path)).not.toContain(rel);
    const cand = goodCut(fx.entry);
    const r = benchPatch(fx, { [ENTRY_REL]: cand }, { spec: PASS, baseline: base.path });
    expect(r.status).toBe(0);
    write(fx.skill, cand);
    fs.rmSync(fx.at(rel));
    fs.mkdirSync(fx.at(rel));
    const v = verify(fx, base.path, saveReceipt(r));
    expect(v.status).toBe(1);
    expect(v.json.errors).toContain(`dangling_must_read: ${ENTRY_REL} -> ${rel} (link) was a file in the baseline but no longer resolves`);
  });
});

group('代码审查修复：仓库内符号链接目标防篡改', () => {
  const PASS = { need: [GUARD] };

  test('S1【反例】仓库内符号链接指向标尺（末段链接与祖先目录链接）：bench 补丁、单文件与 bisect 开跑即报 ruler_tampering_blocked，探针 0 次', () => {
    const fx = buildFixture();
    fs.symlinkSync('../evals/check.sh', fx.at('skills/foo/references/alias.md'));
    fs.symlinkSync('evals', fx.at('skills/foo/linked-evals'));
    const runs = [
      benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/references/alias.md': WEAK_CHECK }, { spec: PASS }),
      benchPatch(fx, { [ENTRY_REL]: goodCut(fx.entry), 'skills/foo/linked-evals/check.sh': WEAK_CHECK }, { spec: PASS }),
      benchSingle(fx, { orig: CHECK_SH, cand: WEAK_CHECK, spec: PASS, extra: ['--target-rel', 'skills/foo/references/alias.md'] }),
      bisectRun(fx, { orig: CHECK_SH, cand: WEAK_CHECK, spec: PASS, k: 1, extra: ['--target-rel', 'skills/foo/references/alias.md'] }),
    ];
    for (const r of runs) {
      expect({ status: r.status, code: cites(r, 'ruler_tampering_blocked'), probes: probeLog(r.env).length, bare: r.bare })
        .toEqual({ status: 2, code: true, probes: 0, bare: false });
    }
  });

  test('S2【反例】仓库内符号链接指向普通文件（含带 --allow-eval-edits）：通过别名打补丁开跑即报 symlink_target_in_patch，探针 0 次', () => {
    const fx = buildFixture();
    fs.symlinkSync('../SKILL.md', fx.at('skills/foo/references/entry-alias.md'));
    fs.symlinkSync('references', fx.at('skills/foo/linked-refs'));
    const runs = [
      benchPatch(fx, { 'skills/foo/references/entry-alias.md': goodCut(fx.entry) }, { spec: PASS, extra: ['--allow-eval-edits'] }),
      benchPatch(fx, { 'skills/foo/linked-refs/output.md': '# Changed\n' }, { spec: PASS }),
      benchSingle(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, extra: ['--target-rel', 'skills/foo/references/entry-alias.md'] }),
      bisectRun(fx, { orig: fx.entry, cand: goodCut(fx.entry), spec: PASS, k: 1, extra: ['--target-rel', 'skills/foo/references/entry-alias.md'] }),
    ];
    for (const r of runs) {
      expect({ status: r.status, code: cites(r, 'symlink_target_in_patch'), probes: probeLog(r.env).length, bare: r.bare })
        .toEqual({ status: 2, code: true, probes: 0, bare: false });
    }
  });

  test('S3【对照】仓库里存在未触达的内部符号链接、候选只改真实普通文件：bench 与封存照常通过', () => {
    const fx = buildFixture();
    fs.symlinkSync('../evals/check.sh', fx.at('skills/foo/references/alias.md'));
    const base = saveBaseline(fx);
    const files = { [ENTRY_REL]: goodCut(fx.entry) };
    const r = benchPatch(fx, files, { spec: PASS, baseline: base.path });
    expect({ status: r.status, verdict: r.json?.verdict }).toEqual({ status: 0, verdict: 'verified_equivalent' });
    applyFiles(fx, files);
    const v = verify(fx, base.path, saveReceipt(r));
    expect({ status: v.status, errors: errorText(v), degraded: v.json?.degraded }).toEqual({ status: 0, errors: '', degraded: [] });
  });
});

'use strict';

const fs = require('node:fs');

const {
  hasCode,
  useHardenFixture,
  oneBadSection,
  readJson,
  writeJson,
} = require('../fixtures/spec-harden/verification.cjs');

const { buildFixture, saveBaseline, saveReceipt, benchPatch, applyFiles, verify, cli, bisectRun } = useHardenFixture();

test('direct scan calls treat an empty goal like the CLI default', () => {
  const fx = buildFixture();
  const scanned = require('../../skills/spec-harden/scripts/harden-ir.cjs').runScan({
    repoRoot: fx.repo,
    scopePaths: ['skills/foo'],
    optimizationGoal: '',
  });
  expect(scanned.optimization_goal).toBe('slimming');
});

test('scan never executes a target repository CLI while collecting rule maturity', () => {
  const fx = buildFixture({ extraFiles: {
    'bin/spec-first.js': `require('node:fs').writeFileSync(${JSON.stringify('/tmp/spec-harden-target-cli-should-not-run')}, 'ran');\n`,
  } });
  const marker = '/tmp/spec-harden-target-cli-should-not-run';
  fs.rmSync(marker, { force: true });
  const scanned = require('../../skills/spec-harden/scripts/harden-ir.cjs').runScan({
    repoRoot: fx.repo,
    scopePaths: ['skills/foo'],
  });
  expect(fs.existsSync(marker)).toBe(false);
  expect(scanned.rule_maturity).toMatchObject({ status: 'unavailable' });
});

test('scan follows titled and reference-style Markdown links', () => {
  const fx = buildFixture({
    entry: `${require('../fixtures/spec-harden/verification.cjs').entryText()}\nSee [advanced](references/advanced.md "Mandatory").\nSee [reference][advanced-ref].\n\n[advanced-ref]: references/advanced.md\n`,
    extraFiles: { 'skills/foo/references/advanced.md': '# Advanced\n\nRequired context.\n' },
  });
  const scanned = require('../../skills/spec-harden/scripts/harden-ir.cjs').runScan({
    repoRoot: fx.repo,
    scopePaths: ['skills/foo'],
  });
  const advanced = scanned.files.find((file) => file.path === 'skills/foo/references/advanced.md');
  expect(advanced.runtime_tier).toBe('tier2_hot_ref');
  expect(scanned.broken_links).toEqual([]);
});

test('quality_repair baseline records its goal and permits documented growth without slimming ratchet', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
  const candidate = `${fx.entry}\nQUALITY_REPAIR: required boundary\n`;
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(bench.status).toBe(0);
  expect(bench.json.optimization_goal).toBe('quality_repair');
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  const preview = cli(['preflight', '--repo', fx.repo, '--baseline', baseline.path, '--goal', 'quality_repair', '--json']);
  expect(preview.status).toBe(0);
  expect(preview.json).toMatchObject({ optimization_goal: 'quality_repair', ratchet_enforced: false });
  const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--goal', 'quality_repair']);
  expect(sealed.status).toBe(0);
  expect(sealed.json).toMatchObject({ passed: true, optimization_goal: 'quality_repair', ratchet_enforced: false });
});

test('slimming ratchet rejects a candidate that only grows context', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx);
  const candidate = `${fx.entry}\nUNNECESSARY_GROWTH: remove me\n`;
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(bench.status).toBe(0);
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--ratchet']);
  expect(sealed.status).toBe(1);
  expect(hasCode(sealed, 'ratchet_hot_bloat')).toBe(true);
});

test('a baseline and receipt cannot be reused under a different optimization goal', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx);
  const candidate = `${fx.entry}\nSMALL_CHANGE: keep\n`;
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(bench.status).toBe(0);
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--goal', 'quality_repair']);
  expect(sealed.status).toBe(2);
  expect(hasCode(sealed, 'optimization_goal_mismatch')).toBe(true);
});

test('a nested receipt goal cannot be changed independently of its top-level goal', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx, ['--goal', 'combined']);
  const candidate = fx.entry + '\nCOMBINED: preserve behavior and measure context\n';
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(bench.status).toBe(0);
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  const receipt = saveReceipt(bench);
  const tampered = readJson(receipt);
  tampered.verified_receipt.optimization_goal = 'quality_repair';
  writeJson(receipt, tampered);
  const sealed = verify(fx, baseline.path, receipt, ['--goal', 'combined']);
  expect(sealed.status).toBe(2);
  expect(hasCode(sealed, 'receipt_verified_optimization_goal_mismatch')).toBe(true);
});

test('combined keeps the cost ratchet while quality repair may grow', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx, ['--goal', 'combined']);
  const candidate = fx.entry + '\nCOMBINED_GROWTH: requires a separate cost result\n';
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(bench.status).toBe(0);
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  const preview = cli(['preflight', '--repo', fx.repo, '--baseline', baseline.path, '--goal', 'combined', '--json']);
  expect(preview.status).toBe(1);
  expect(preview.json.ratchet_enforced).toBe(true);
  expect(hasCode(preview, 'ratchet_hot_bloat')).toBe(true);
  const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--goal', 'combined', '--ratchet']);
  expect(sealed.status).toBe(1);
  expect(hasCode(sealed, 'ratchet_hot_bloat')).toBe(true);
  expect(sealed.json.ratchet_enforced).toBe(true);
});

test('a baseline without the new goal field remains compatible as slimming', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx);
  const oldBaseline = readJson(baseline.path);
  delete oldBaseline.optimization_goal;
  writeJson(baseline.path, oldBaseline);
  const candidate = fx.entry + '\nLEGACY_BASELINE: retain default slimming\n';
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(bench.status).toBe(0);
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--ratchet']);
  expect(sealed.status).toBe(1);
  expect(hasCode(sealed, 'ratchet_hot_bloat')).toBe(true);
});

test('an unknown baseline goal is rejected before probes', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx);
  const invalid = readJson(baseline.path);
  invalid.optimization_goal = 'future_goal';
  writeJson(baseline.path, invalid);
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': fx.entry + '\nINVALID_GOAL: reject\n' }, { baseline: baseline.path });
  expect(bench.status).toBe(2);
  expect(hasCode(bench, 'baseline_optimization_goal_invalid')).toBe(true);
});

test('audit-gen carries the declared goal while remaining static-only', () => {
  const fx = buildFixture();
  const audit = cli(['audit-gen', '--repo', fx.repo, '--scope', 'skills/foo', '--goal', 'combined', '--json']);
  expect(audit.status).toBe(0);
  expect(audit.json).toMatchObject({ mode: 'audit-gen', optimization_goal: 'combined' });
});

test('duplicate or case-variant goals are rejected before probes', () => {
  const fx = buildFixture();
  expect(cli(['scan', '--repo', fx.repo, '--scope', 'skills/foo', '--goal', 'slimming', '--goal', 'combined', '--json']).status).toBe(2);
  expect(cli(['scan', '--repo', fx.repo, '--scope', 'skills/foo', '--goal', 'QUALITY_REPAIR', '--json']).status).toBe(2);
});

test('bisect carries a quality-repair goal through its receipt and sealing', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
  const bisected = bisectRun(fx, {
    orig: fx.entry,
    cand: oneBadSection(fx.entry),
    spec: { need: ['MARK-OUTPUT:'] },
    k: 1,
    baseline: baseline.path,
    extra: ['--goal', 'quality_repair'],
  });
  expect(bisected.status).toBe(0);
  expect(bisected.json.optimization_goal).toBe('quality_repair');
  expect(bisected.json.verified_receipt.optimization_goal).toBe('quality_repair');
  const repaired = require('node:fs').readFileSync(bisected.out, 'utf8');
  applyFiles(fx, { 'skills/foo/SKILL.md': repaired });
  const sealed = verify(fx, baseline.path, saveReceipt(bisected), ['--goal', 'quality_repair', '--ratchet']);
  expect(sealed.status).toBe(0);
  expect(sealed.json.ratchet_enforced).toBe(false);
});

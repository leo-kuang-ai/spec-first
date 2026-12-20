'use strict';

const fs = require('node:fs');

const {
  hasCode,
  useHardenFixture,
  oneBadSection,
  readJson,
  writeJson,
} = require('../fixtures/spec-harden/verification.cjs');

const { buildFixture, saveBaseline, saveReceipt, benchPatch, applyFiles, verify, cli, bisectRun, nextArtifact } = useHardenFixture();

function writeCompleteModelProfile(nextArtifact, writeJson, overrides = {}) {
  const file = nextArtifact('model-profile.json');
  writeJson(file, {
    provider: 'openai',
    model: 'gpt-5',
    model_snapshot: 'gpt-5-2026-12-01',
    reasoning_effort: 'high',
    host_runtime: 'codex-cli-test',
    tool_manifest_sha256: 'tool-manifest-test',
    context_policy: 'progressive-disclosure-v1',
    prompt_revision: 'spec-harden-test-1',
    ...overrides,
  });
  return file;
}

test('direct scan calls treat an empty goal like the CLI default', () => {
  const fx = buildFixture();
  const scanned = require('../../skills/spec-harden/scripts/harden-ir.cjs').runScan({
    repoRoot: fx.repo,
    scopePaths: ['skills/foo'],
    optimizationGoal: '',
  });
  expect(scanned.optimization_goal).toBe('slimming');
});

test('model profile is recorded and hashed without entering the scanned scope', () => {
  const fx = buildFixture();
  const profile = writeCompleteModelProfile(nextArtifact, writeJson);
  const scanned = cli(['scan', '--repo', fx.repo, '--scope', 'skills/foo', '--profile', profile, '--json']);
  expect(scanned.status).toBe(0);
  expect(scanned.json).toMatchObject({
    model_profile: expect.objectContaining({ provider: 'openai', model: 'gpt-5' }),
    model_profile_completeness: 'complete',
  });
  expect(scanned.json.model_profile_sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(scanned.json.files.some((file) => file.path === profile)).toBe(false);
});

test('model profile requires provider and model before scanning', () => {
  const fx = buildFixture();
  const profile = nextArtifact('invalid-model-profile.json');
  writeJson(profile, { model: 'gpt-5' });
  const scanned = cli(['scan', '--repo', fx.repo, '--scope', 'skills/foo', '--profile', profile, '--json']);
  expect(scanned.status).toBe(2);
  expect(hasCode(scanned, 'invalid_model_profile')).toBe(true);
});

test('baseline profile is inherited by bench and mismatched command profiles are rejected', () => {
  const fx = buildFixture();
  const profile = writeCompleteModelProfile(nextArtifact, writeJson);
  const baseline = saveBaseline(fx, ['--profile', profile]);
  expect(baseline.data.model_profile_sha256).toMatch(/^[a-f0-9]{64}$/);
  const candidate = `${fx.entry}\nPROFILE_BOUND_CHANGE: keep\n`;
  const inherited = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(inherited.status).toBe(0);
  expect(inherited.json.model_profile_sha256).toBe(baseline.data.model_profile_sha256);

  const otherProfile = writeCompleteModelProfile(nextArtifact, writeJson, { model: 'claude-opus-4-1' });
  const mismatch = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path, extra: ['--profile', otherProfile] });
  expect(mismatch.status).toBe(2);
  expect(hasCode(mismatch, 'model_profile_mismatch')).toBe(true);
});

test('verify rejects a receipt that drops the baseline model profile', () => {
  const fx = buildFixture();
  const profile = writeCompleteModelProfile(nextArtifact, writeJson);
  const baseline = saveBaseline(fx, ['--profile', profile]);
  const candidate = `${fx.entry}\nPROFILE_RECEIPT_CHANGE: keep\n`;
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  expect(bench.status).toBe(0);
  const receipt = saveReceipt(bench);
  const tampered = readJson(receipt);
  delete tampered.model_profile;
  delete tampered.model_profile_sha256;
  delete tampered.model_profile_completeness;
  delete tampered.verified_receipt.model_profile;
  delete tampered.verified_receipt.model_profile_sha256;
  delete tampered.verified_receipt.model_profile_completeness;
  writeJson(receipt, tampered);
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  const sealed = verify(fx, baseline.path, receipt);
  expect(sealed.status).toBe(2);
  expect(hasCode(sealed, 'receipt_model_profile_mismatch')).toBe(true);
});

test.each(['top', 'nested', 'both', 'digest-only', 'nested-missing', 'invalid-profile'])(
  'profile consistency rejects a %s receipt mutation', (mutation) => {
    const fx = buildFixture();
    const profile = writeCompleteModelProfile(nextArtifact, writeJson);
    const baseline = saveBaseline(fx, ['--profile', profile]);
    const candidate = fx.entry + ' PROFILE_CONSISTENCY ';
    const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
    expect(bench.status).toBe(0);
    const receipt = saveReceipt(bench);
    const changed = readJson(receipt);
    if (mutation === 'top' || mutation === 'both') changed.model_profile.model = 'other-model';
    if (mutation === 'nested' || mutation === 'both') changed.verified_receipt.model_profile.model = 'other-model';
    if (mutation === 'digest-only') delete changed.model_profile;
    if (mutation === 'invalid-profile') changed.model_profile = false;
    if (mutation === 'nested-missing') {
      delete changed.verified_receipt.model_profile;
      delete changed.verified_receipt.model_profile_sha256;
    }
    writeJson(receipt, changed);
    applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
    const sealed = verify(fx, baseline.path, receipt);
    expect(sealed.status).toBe(2);
    expect(String(sealed.json.errors)).toMatch(/receipt.*model_profile/);
  },
);

test('profile consistency accepts reordered profiles and missing derived digests', () => {
  const fx = buildFixture();
  const profile = writeCompleteModelProfile(nextArtifact, writeJson);
  const baseline = saveBaseline(fx, ['--profile', profile]);
  const candidate = fx.entry + ' PROFILE_REORDERED ';
  baseline.data.model_profile = Object.fromEntries(Object.entries(baseline.data.model_profile).reverse());
  writeJson(baseline.path, baseline.data);
  const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
  const receipt = saveReceipt(bench);
  const changed = readJson(receipt);
  changed.model_profile = Object.fromEntries(Object.entries(changed.model_profile).reverse());
  delete changed.model_profile_sha256;
  delete changed.verified_receipt.model_profile_sha256;
  writeJson(receipt, changed);
  applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
  expect(verify(fx, baseline.path, receipt).status).toBe(0);
});

test('profile consistency rejects an inconsistent baseline before bench runs', () => {
  const fx = buildFixture();
  const profile = writeCompleteModelProfile(nextArtifact, writeJson);
  const baseline = saveBaseline(fx, ['--profile', profile]);
  baseline.data.model_profile.model = 'other-model';
  writeJson(baseline.path, baseline.data);
  const result = benchPatch(fx, { 'skills/foo/SKILL.md': fx.entry + ' CHANGE ' }, { baseline: baseline.path });
  expect(result.status).toBe(2);
  expect(hasCode(result, 'baseline_model_profile_inconsistent')).toBe(true);
});

test.each(['same', 'model', 'unbound-profile', 'baseline', 'commands', 'rulers', 'files', 'unbound-baseline'])(
  'A/A calibration checks %s binding before probes', (binding) => {
    const fx = buildFixture();
    const profile = writeCompleteModelProfile(nextArtifact, writeJson);
    const baseline = saveBaseline(fx, ['--profile', profile]);
    const aa = benchPatch(fx, { 'skills/foo/SKILL.md': fx.entry }, { baseline: baseline.path });
    expect(aa.status).toBe(0);
    expect(aa.json.verdict).toBe('aa_control');
    const receipt = saveReceipt(aa);
    const calibration = readJson(receipt);
    if (binding === 'model') {
      calibration.model_profile.model = 'other-model';
      calibration.verified_receipt.model_profile.model = 'other-model';
      delete calibration.model_profile_sha256;
      delete calibration.verified_receipt.model_profile_sha256;
    }
    if (binding === 'unbound-profile') {
      delete calibration.model_profile;
      delete calibration.model_profile_sha256;
      delete calibration.verified_receipt.model_profile;
      delete calibration.verified_receipt.model_profile_sha256;
    }
    if (binding === 'baseline') calibration.verified_receipt.arm_a.baseline_digest = 'different-baseline';
    if (binding === 'commands') calibration.verified_receipt.cmds = ['different-command'];
    if (binding === 'rulers') calibration.verified_receipt.arm_a.ruler_hashes = {};
    if (binding === 'files') calibration.verified_receipt.arm_a.files = {};
    if (binding === 'unbound-baseline') delete calibration.verified_receipt.arm_a.baseline_digest;
    writeJson(receipt, calibration);
    const result = benchPatch(fx, { 'skills/foo/SKILL.md': fx.entry + ' AA_CHANGE ' },
      { baseline: baseline.path, extra: ['--aa-receipt', receipt] });
    expect(result.status).toBe(binding === 'same' ? 0 : 2);
    if (binding !== 'same') expect(String(result.json.error)).toMatch(/aa_receipt/);
    if (binding !== 'same') expect(fs.existsSync(result.env.HARDEN_PROBE_LOG)).toBe(false);
  },
);

test('A/A calibration accepts profile-free baselines from existing callers', () => {
  const fx = buildFixture();
  const baseline = saveBaseline(fx);
  const aa = benchPatch(fx, { 'skills/foo/SKILL.md': fx.entry }, { baseline: baseline.path });
  expect(aa.status).toBe(0);
  const result = benchPatch(fx, { 'skills/foo/SKILL.md': fx.entry + ' LEGACY_AA ' },
    { baseline: baseline.path, extra: ['--aa-receipt', saveReceipt(aa)] });
  expect(result.status).toBe(0);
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

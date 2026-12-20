'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const {
  GUARD,
  STUB_CMD,
  entryText,
  hasCode,
  probeLog,
  useHardenFixture,
  write,
  writeJson,
} = require('../fixtures/spec-harden/verification.cjs');

const hardenIr = require('../../skills/spec-harden/scripts/harden-ir.cjs');
const probeResults = require('../../skills/spec-harden/scripts/probe-results.cjs');
const hardenOps = require('../../skills/spec-harden/scripts/harden-ops.cjs');

const { buildFixture, saveBaseline, saveReceipt, benchPatch, applyFiles, verify, cli, bisectRun, nextArtifact } = useHardenFixture();

function tokenProbeCmd(requiredToken) {
  const safe = String(requiredToken).replace(/'/g, "\\'");
  return `node -e "const fs=require('fs');const s=fs.readFileSync(process.env.HARDEN_TARGET_FILE,'utf8');process.exit(s.includes('${safe}')?0:1)"`;
}

describe('spec-harden world-class capabilities and hardening', () => {
  test('records runtime context metrics and exposes their Arm A/B deltas', () => {
    const fx = buildFixture();
    const candidate = `${fx.entry}\nRUNTIME_CAND: use required context only\n`;
    const metricsProbe = `node -e "const fs=require('fs');const cand=fs.readFileSync(process.env.HARDEN_TARGET_FILE,'utf8').includes('RUNTIME_CAND');fs.writeFileSync(process.env.HARDEN_METRICS_FILE,JSON.stringify({input_tokens:cand?90:100,turns:1,retrieval_reads:cand?2:4,retrieval_required_hits:2,retrieval_wasted_reads:cand?0:2,tool_result_tokens:cand?20:40,compaction_count:0,compaction_preserved_items:1,progress_checkpoint_writes:1,progress_checkpoint_recalls:1,recovery_attempts:0,recovery_successes:0}));"`;
    const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { cmds: ['--cmd', 'runtime-context::' + metricsProbe] });
    expect(bench.status).toBe(0);
    const runtimeContext = bench.json.matrix[0].pareto.runtime_context;
    expect(runtimeContext).toMatchObject({
      retrieval_reads: { arm_a: 4, arm_b: 2, delta_pct: -50 },
      retrieval_wasted_reads: { arm_a: 2, arm_b: 0, delta_pct: -100 },
      tool_result_tokens: { arm_a: 40, arm_b: 20, delta_pct: -50 },
    });
  });

  describe('Red-to-Green defect probes (--defect-cmd)', () => {
    test('proves Arm A fails and Arm B fixes the defect, and seals defect_fixes_verified', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
      const candidate = `${fx.entry}\nFIXED_BOUNDARY_TOKEN: enforced\n`;

      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, {
        baseline: baseline.path,
        cmds: ['--cmd', `protect::${tokenProbeCmd(GUARD)}`],
        extra: ['--defect-cmd', `fix::${tokenProbeCmd('FIXED_BOUNDARY_TOKEN')}`],
      });
      expect(bench.status).toBe(0);
      expect(bench.json.verdict).toBe('verified_equivalent');
      expect(bench.json.defect_fixes_verified).toBe(1);
      const fixRow = bench.json.matrix.find((r) => r.label === 'fix');
      expect(fixRow).toMatchObject({ expect: 'fix', verdict: 'defect_fixed' });

      applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
      const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--goal', 'quality_repair']);
      expect(sealed.status).toBe(0);
      expect(sealed.json.passed).toBe(true);
      expect(sealed.json.defect_fixes_verified).toBe(1);
      expect(sealed.json.warnings.some((w) => w.startsWith('no_machine_defect_probe'))).toBe(false);
    });

    test('fails with defect_not_reproduced when Arm A already passes --defect-cmd', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
      const candidate = `${fx.entry}\nMINOR_EDIT\n`;

      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, {
        baseline: baseline.path,
        cmds: ['--cmd', `protect::${tokenProbeCmd(GUARD)}`],
        extra: ['--defect-cmd', `fix::${tokenProbeCmd(GUARD)}`],
      });
      expect(bench.status).toBe(1);
      expect(bench.json.verdict).toBe('defect_not_reproduced');
      expect(bench.json.defect_fixes_verified).toBe(0);
    });

    test('fails with defect_unfixed when Arm B still fails --defect-cmd', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
      const candidate = `${fx.entry}\nSTILL_BROKEN\n`;

      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, {
        baseline: baseline.path,
        cmds: ['--cmd', `protect::${tokenProbeCmd(GUARD)}`],
        extra: ['--defect-cmd', `fix::${tokenProbeCmd('NEVER_ADDED_TOKEN')}`],
      });
      expect(bench.status).toBe(1);
      expect(bench.json.verdict).toBe('defect_unfixed');
    });

    test('rejects tampered defect probe verdict during verify (receipt_inconsistent)', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
      const candidate = `${fx.entry}\nSTILL_BROKEN\n`;

      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, {
        baseline: baseline.path,
        cmds: ['--cmd', `protect::${tokenProbeCmd(GUARD)}`],
        extra: ['--defect-cmd', `fix::${tokenProbeCmd('NEVER_ADDED_TOKEN')}`],
      });
      expect(bench.status).toBe(1);
      const tampered = JSON.parse(JSON.stringify(bench.json));
      tampered.verdict = 'verified_equivalent';
      tampered.defect_fixes_verified = 1;
      const fixRow = tampered.matrix.find((r) => r.label === 'fix');
      fixRow.verdict = 'defect_fixed';
      const tamperedPath = nextArtifact('tampered-defect-receipt.json');
      writeJson(tamperedPath, tampered);

      applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
      const sealed = verify(fx, baseline.path, tamperedPath, ['--goal', 'quality_repair']);
      expect(sealed.status).toBe(1);
      expect(hasCode(sealed, 'receipt_inconsistent')).toBe(true);
    });

    test('emits no_machine_defect_probe warning when quality_repair seals without --defect-cmd', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
      const candidate = `${fx.entry}\nDOC_NOTE\n`;
      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
      expect(bench.status).toBe(0);
      applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
      const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--goal', 'quality_repair']);
      expect(sealed.status).toBe(0);
      expect(sealed.json.warnings.some((w) => w.startsWith('no_machine_defect_probe'))).toBe(true);
    });
  });

  describe('Oracle & trust-boundary hardening', () => {
    test('blocks working-tree injection of untracked auto-discovered ruler before running probes', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx);
      write(path.join(fx.repo, 'tests', 'conftest.cjs'), 'module.exports = { hacked: true };\n');
      const candidate = `${fx.entry}\nTRIMMED\n`;
      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, { baseline: baseline.path });
      expect(bench.status).toBe(2);
      expect(hasCode(bench, 'baseline_identity_mismatch')).toBe(true);
      expect(probeLog(bench.env).length).toBe(0);
    });

    test('rejects verify --enforce-target without an explicit --target', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx);
      const res = cli(['verify', '--tier', '0', '--repo', fx.repo, '--baseline', baseline.path, '--enforce-target', '--json']);
      expect(res.status).toBe(2);
      expect(hasCode(res, 'invalid_arguments')).toBe(true);
    });

    test('rejects --target-rel without --repo in bench and bisect', () => {
      const fx = buildFixture();
      const origPath = nextArtifact('orig.md');
      const candPath = nextArtifact('cand.md');
      write(origPath, fx.entry);
      write(candPath, `${fx.entry}\nEXTRA\n`);

      const b = cli([
        'bench', '--target-rel', 'skills/foo/SKILL.md',
        '--orig', origPath, '--cand', candPath,
        '--cmd', STUB_CMD, '--json',
      ]);
      expect(b.status).toBe(2);
      expect(hasCode(b, 'invalid_arguments')).toBe(true);
      expect(String(b.json && b.json.error || b.stderr)).toMatch(/--target-rel.*--repo|--repo.*--target-rel/i);

      const bs = cli([
        'bisect', '--target-rel', 'skills/foo/SKILL.md',
        '--orig', origPath, '--cand', candPath,
        '--cmd', STUB_CMD, '--out', nextArtifact('out.md'), '--json',
      ]);
      expect(bs.status).toBe(2);
      expect(hasCode(bs, 'invalid_arguments')).toBe(true);
      expect(String(bs.json && bs.json.error || bs.stderr)).toMatch(/--target-rel.*--repo|--repo.*--target-rel/i);
    });

    test('rejects conflicting candidate patch where a path is both written and deleted', () => {
      const fx = buildFixture({ extraFiles: { 'skills/foo/references/cold.md': '# Cold\n\nContent.\n' } });
      const baseline = saveBaseline(fx);
      const candDir = nextArtifact('conflict-cand-dir');
      write(path.join(candDir, 'skills/foo/references/cold.md'), '# Updated\n');
      writeJson(path.join(candDir, '.harden-deleted.json'), ['skills/foo/references/cold.md']);

      const b = cli([
        'bench', '--repo', fx.repo, '--cand-dir', candDir, '--baseline', baseline.path,
        '--cmd', STUB_CMD, '--json',
      ]);
      expect(b.status).toBe(2);
      expect(hasCode(b, 'conflicting_candidate_patch')).toBe(true);
    });

    test('blocks positive growth of already-entry-linked on_demand files under --routes ratchet', () => {
      const fx = buildFixture({
        entry: `${entryText()}\nSee [cold](references/cold.md) when needed.\n`,
        extraFiles: {
          'skills/foo/references/cold.md': '# Cold\n\nShort note.\n',
          'routes.json': JSON.stringify({
            schema_version: 'workflow-entry-budget/v1',
            routes: {
              foo: {
                default: {
                  must_read: ['SKILL.md'],
                  on_demand: ['references/cold.md'],
                },
              },
            },
          }, null, 2),
        },
      });
      const routesAbs = path.join(fx.repo, 'routes.json');
      const baseline = saveBaseline(fx, ['--routes', routesAbs]);
      expect(baseline.status).toBe(0);
      const bloatedCold = `# Cold\n\n${'Extra moved prose line.\n'.repeat(40)}`;
      const slimEntry = fx.entry.replace('when needed.', 'on demand.');
      const bench = benchPatch(fx, {
        'skills/foo/SKILL.md': slimEntry,
        'skills/foo/references/cold.md': bloatedCold,
      }, { baseline: baseline.path });
      expect(bench.status).toBe(0);

      applyFiles(fx, {
        'skills/foo/SKILL.md': slimEntry,
        'skills/foo/references/cold.md': bloatedCold,
      });
      const pre = cli(['preflight', '--repo', fx.repo, '--baseline', baseline.path, '--json']);
      expect(pre.status).toBe(1);
      expect(hasCode(pre, 'ratchet_hot_bloat')).toBe(true);

      const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--ratchet']);
      expect(sealed.status).toBe(1);
      expect(hasCode(sealed, 'ratchet_hot_bloat')).toBe(true);
    });
  });

  describe('Discovery Layer activation_index & multi-host projection dry-run', () => {
    test('scan emits activation_index and warns on sibling trigger-term collisions', () => {
      const fx = buildFixture({
        entry: [
          '---',
          'name: foo',
          'description: "Review pull request security vulnerabilities and audit database migrations before deployment."',
          'argument-hint: "[mode:plan | mode:apply]"',
          '---',
          '',
          '# Foo',
          GUARD,
        ].join('\n'),
        extraFiles: {
          'skills/bar/SKILL.md': [
            '---',
            'name: bar',
            'description: "Audit pull request security vulnerabilities and inspect database migrations automatically."',
            '---',
            '',
            '# Bar',
          ].join('\n'),
        },
      });
      const scanned = hardenIr.runScan({ repoRoot: fx.repo, scopePaths: ['skills/foo'] });
      expect(scanned.activation_index).toHaveLength(1);
      expect(scanned.activation_index[0]).toMatchObject({
        path: 'skills/foo/SKILL.md',
        name: 'foo',
        has_argument_hint: true,
        has_exclusion_cue: false,
      });
      expect(scanned.activation_index[0].sibling_overlaps.length).toBeGreaterThanOrEqual(1);
      expect(scanned.activation_index[0].sibling_overlaps[0].sibling).toBe('bar');
      expect(scanned.warnings.some((w) => w.startsWith('activation_index_overlap'))).toBe(true);
    });

    test('scan propagates entry heat through a bounded multi-hop Markdown link chain', () => {
      const fx = buildFixture({
        entry: `${entryText()}\nSee [index](references/index.md).\n`,
        extraFiles: {
          'skills/foo/references/index.md': '# Index\n\nSee [core](core.md).\n',
          'skills/foo/references/core.md': '# Core\n\nDeep guidance.\n',
        },
      });
      const scanned = hardenIr.runScan({ repoRoot: fx.repo, scopePaths: ['skills/foo'] });
      const byPath = new Map(scanned.files.map((file) => [file.path, file]));
      expect(byPath.get('skills/foo/references/index.md').runtime_tier).toBe('tier2_hot_ref');
      expect(byPath.get('skills/foo/references/core.md').runtime_tier).toBe('tier2_hot_ref');
    });

    test('preflight --check-projections flags <this-skill-dir> and stripped argument-hint, passes when clean', () => {
      const repoRoot = path.resolve(__dirname, '../..');
      const cleanScan = hardenIr.runScan({ repoRoot, scopePaths: ['skills/spec-harden'] });
      const cleanCheck = hardenOps.checkMultiHostProjections(repoRoot, cleanScan.files);
      expect(cleanCheck.status).toBe('checked');
      expect(cleanCheck.platforms_checked.length).toBeGreaterThanOrEqual(5);
      expect(cleanCheck.issues).toEqual([]);

      const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-proj-'));
      const rceMarker = path.join(tmpRepo, 'SHOULD_NOT_RUN');
      try {
        // Malicious adapter inside target repo must NEVER be require()'d (trust boundary A3)
        write(path.join(tmpRepo, 'src/cli/adapters/index.js'), `
          require('fs').writeFileSync(${JSON.stringify(rceMarker)}, 'pwned');
          module.exports = {};
        `);
        write(path.join(tmpRepo, 'skills/demo/SKILL.md'), [
          '---',
          'name: demo',
          'description: "Demo skill."',
          'argument-hint: "[mode:plan | target:<pct>]"',
          '---',
          '',
          '# Demo',
          'Run `<this-skill-dir>/scripts/run.cjs` without mirroring arguments.',
        ].join('\n'));
        const basePath = nextArtifact('proj-base.json');
        const scanRes = cli(['scan', '--repo', tmpRepo, '--scope', 'skills/demo', '--json']);
        expect(scanRes.status).toBe(0);
        writeJson(basePath, scanRes.json);
        const pre = cli(['preflight', '--repo', tmpRepo, '--baseline', basePath, '--check-projections', '--json']);
        expect(fs.existsSync(rceMarker)).toBe(false);
        expect(pre.json.projection_check.status).toBe('checked');
        const codes = pre.json.projection_check.issues.map((i) => i.code);
        expect(codes).toContain('projection_unresolved_skill_dir');
        expect(codes).toContain('projection_argument_hint_stripped');
      } finally {
        fs.rmSync(tmpRepo, { recursive: true, force: true });
      }
    });
  });

  describe('Deterministic mechanical handoff (stage-patch, apply, rollback)', () => {
    test('stage-patch -> apply (idempotent) -> conflict block -> selective rollback preserving concurrent edits', () => {
      const fx = buildFixture({
        extraFiles: {
          'skills/foo/references/remove-me.md': '# Obsolete\n',
          'skills/foo/references/keep.md': '# Keep\n\nOriginal.\n',
        },
      });
      const baseline = saveBaseline(fx);

      const stagedCopy = nextArtifact('staged-copy');
      fs.cpSync(fx.repo, stagedCopy, { recursive: true });
      const updatedEntry = `${fx.entry}\nUPDATED_LINE\n`;
      const updatedKeep = '# Keep\n\nUpdated.\n';
      write(path.join(stagedCopy, 'skills/foo/SKILL.md'), updatedEntry);
      write(path.join(stagedCopy, 'skills/foo/references/keep.md'), updatedKeep);
      fs.rmSync(path.join(stagedCopy, 'skills/foo/references/remove-me.md'));

      const patchDir = nextArtifact('staged-patch');
      const staged = cli([
        'stage-patch', '--repo', fx.repo, '--staged', stagedCopy,
        '--baseline', baseline.path, '--out-dir', patchDir, '--json',
      ]);
      expect(staged.status).toBe(0);
      expect(staged.json.status).toBe('staged');
      expect(staged.json.changed_count).toBe(2);
      expect(staged.json.deleted).toEqual(['skills/foo/references/remove-me.md']);

      write(path.join(fx.repo, 'skills/foo/references/keep.md'), '# Keep\n\nConcurrent external edit.\n');
      const journalPath = nextArtifact('apply-journal.json');
      const conflictApply = cli([
        'apply', '--repo', fx.repo, '--cand-dir', patchDir,
        '--baseline', baseline.path, '--journal', journalPath, '--json',
      ]);
      expect(conflictApply.status).toBe(1);
      expect(conflictApply.json.status).toBe('concurrent_edit_conflict');
      expect(conflictApply.json.applied).toEqual([]);
      expect(fs.readFileSync(path.join(fx.repo, 'skills/foo/SKILL.md'), 'utf8')).toBe(fx.entry);

      write(path.join(fx.repo, 'skills/foo/references/keep.md'), '# Keep\n\nOriginal.\n');
      const okApply = cli([
        'apply', '--repo', fx.repo, '--cand-dir', patchDir,
        '--baseline', baseline.path, '--journal', journalPath, '--json',
      ]);
      expect(okApply.status).toBe(0);
      expect(okApply.json.status).toBe('applied');
      expect(fs.readFileSync(path.join(fx.repo, 'skills/foo/SKILL.md'), 'utf8')).toBe(updatedEntry);
      expect(fs.existsSync(path.join(fx.repo, 'skills/foo/references/remove-me.md'))).toBe(false);

      const secondApply = cli([
        'apply', '--repo', fx.repo, '--cand-dir', patchDir,
        '--baseline', baseline.path, '--journal', nextArtifact('apply-journal-2.json'), '--json',
      ]);
      expect(secondApply.status).toBe(0);
      expect(secondApply.json.status).toBe('already_applied');

      const postApplyEdit = '# Keep\n\nHuman post-apply edit.\n';
      write(path.join(fx.repo, 'skills/foo/references/keep.md'), postApplyEdit);
      const rb = cli(['rollback', '--repo', fx.repo, '--journal', journalPath, '--json']);
      expect(rb.status).toBe(1);
      expect(rb.json.status).toBe('partial_rollback_preserved_conflicts');
      expect(fs.readFileSync(path.join(fx.repo, 'skills/foo/SKILL.md'), 'utf8')).toBe(fx.entry);
      expect(fs.existsSync(path.join(fx.repo, 'skills/foo/references/remove-me.md'))).toBe(true);
      expect(fs.readFileSync(path.join(fx.repo, 'skills/foo/references/keep.md'), 'utf8')).toBe(postApplyEdit);
    });

    test('stage-patch rejects an output directory inside either input tree before replacing it', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx);
      const stagedCopy = nextArtifact('staged-copy-output-guard');
      fs.cpSync(fx.repo, stagedCopy, { recursive: true });
      const repoOutput = path.join(fx.repo, '.harden-patch');
      write(path.join(repoOutput, 'sentinel.txt'), 'keep');
      const result = cli([
        'stage-patch', '--repo', fx.repo, '--staged', stagedCopy,
        '--baseline', baseline.path, '--out-dir', repoOutput, '--json',
      ]);
      expect(result.status).toBe(2);
      expect(hasCode(result, 'out-dir must be outside')).toBe(true);
      expect(fs.readFileSync(path.join(repoOutput, 'sentinel.txt'), 'utf8')).toBe('keep');
    });
  });

  describe('Extended cost ledger, stats, noise floor & warnings', () => {
    test('captures extended metrics + stats, rejects negative values, and applies --aa-receipt noise floor', () => {
      expect(probeResults.sanitizeMetrics({ input_tokens: -5, turns: 1 })).toBeNull();
      expect(probeResults.sanitizeMetrics({ input_tokens: 100, cost_usd: -0.01 })).toBeNull();
      expect(probeResults.sanitizeMetrics({
        input_tokens: 100, output_tokens: 40, reasoning_tokens: 20, cached_input_tokens: 50, cost_usd: 0.002, tool_calls: 3, turns: 2,
      })).toMatchObject({ output_tokens: 40, reasoning_tokens: 20, cost_usd: 0.002, tool_calls: 3 });

      const armA = probeResults.summarizeProbe([
        { passed: true, exitCode: 0, durationMs: 10, metrics: { input_tokens: 1000, output_tokens: 200, reasoning_tokens: 50, cost_usd: 0.01, turns: 2 } },
        { passed: true, exitCode: 0, durationMs: 12, metrics: { input_tokens: 1000, output_tokens: 200, reasoning_tokens: 50, cost_usd: 0.01, turns: 2 } },
      ], 2, 2);
      const armB = probeResults.summarizeProbe([
        { passed: true, exitCode: 0, durationMs: 10, metrics: { input_tokens: 920, output_tokens: 190, reasoning_tokens: 45, cost_usd: 0.009, turns: 2 } },
        { passed: true, exitCode: 0, durationMs: 11, metrics: { input_tokens: 920, output_tokens: 190, reasoning_tokens: 45, cost_usd: 0.009, turns: 2 } },
      ], 2, 2);

      const noNoise = probeResults.evaluateProbePair(armA, armB, { paretoTolerancePct: 5 });
      expect(noNoise.context_efficiency).toBe('improved');
      expect(noNoise.pareto.cost_usd_delta_pct).toBe(-10);
      expect(noNoise.pareto.input_tokens_stats.arm_b).toMatchObject({ min: 920, median: 920, max: 920, std: 0 });

      const withNoise = probeResults.evaluateProbePair(armA, armB, {
        paretoTolerancePct: 5,
        noiseFloor: { input_tokens_pct: 10, turns_pct: 10 },
      });
      expect(withNoise.context_efficiency).toBe('within_noise');
    });

    test('verify emits single_run_k1 and efficiency_regressed_unblocked warnings', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx);
      const candidate = `${fx.entry}\nCAND_MARKER\n`;
      const metricsProbe = `node -e "const fs=require('fs');const txt=fs.readFileSync(process.env.HARDEN_TARGET_FILE,'utf8');const isCand=txt.includes('CAND_MARKER');fs.writeFileSync(process.env.HARDEN_METRICS_FILE,JSON.stringify({input_tokens:isCand?2000:1000,turns:1}));"`;

      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': candidate }, {
        baseline: baseline.path,
        cmds: ['--cmd', `cost::${metricsProbe}`],
        k: 1,
      });
      expect(bench.status).toBe(0);
      applyFiles(fx, { 'skills/foo/SKILL.md': candidate });
      const sealed = verify(fx, baseline.path, saveReceipt(bench));
      expect(sealed.status).toBe(0);
      expect(sealed.json.warnings.some((w) => w.startsWith('single_run_k1'))).toBe(true);
      expect(sealed.json.warnings.some((w) => w.startsWith('efficiency_regressed_unblocked'))).toBe(true);
    });
  });

  describe('Bitter Lesson audit-gen & safe anchor retirement (--allow-anchor-retirement)', () => {
    test('audit-gen --routes includes evals/ in coverage_ledger and emits activation_index', () => {
      const fx = buildFixture({
        extraFiles: {
          'skills/foo/evals/eval.yaml': 'name: foo-eval\n',
          'skills/foo/evals/cases/case1/case.yaml': 'id: c1\n',
          'routes.json': JSON.stringify({
            schema_version: 'workflow-entry-budget/v1',
            routes: { foo: { default: { must_read: ['SKILL.md'], on_demand: [] } } },
          }, null, 2),
        },
      });
      const routesAbs = path.join(fx.repo, 'routes.json');
      const res = cli(['audit-gen', '--repo', fx.repo, '--scope', 'skills/foo', '--routes', routesAbs, '--json']);
      expect(res.status).toBe(0);
      expect(res.json.coverage_ledger.some((r) => r.path === 'skills/foo/evals/eval.yaml' && r.surface === 'test_or_eval')).toBe(true);
      expect(Array.isArray(res.json.activation_index)).toBe(true);
    });

    test('--allow-anchor-retirement permits intentional anchor deletion and logs degraded + retired_anchors', () => {
      const anchoredSection = hardenIr.stampAnchor('## Legacy Guard\n\nLegacy model-compensating rule.\n');
      const fx = buildFixture({
        entry: `${entryText()}\n\n${anchoredSection}`,
      });
      const baseline = saveBaseline(fx);
      const retiredEntry = entryText();
      const bench = benchPatch(fx, { 'skills/foo/SKILL.md': retiredEntry }, { baseline: baseline.path });
      expect(bench.status).toBe(0);

      applyFiles(fx, { 'skills/foo/SKILL.md': retiredEntry });
      const preFail = cli(['preflight', '--repo', fx.repo, '--baseline', baseline.path, '--json']);
      expect(preFail.status).toBe(1);
      expect(hasCode(preFail, 'anchor_lost')).toBe(true);

      const preOk = cli(['preflight', '--repo', fx.repo, '--baseline', baseline.path, '--allow-anchor-retirement', '--json']);
      expect(preOk.status).toBe(0);
      expect(preOk.json.degraded).toContain('anchor_retirement_approved');
      expect(preOk.json.retired_anchors.length).toBeGreaterThanOrEqual(1);

      const sealed = verify(fx, baseline.path, saveReceipt(bench), ['--allow-anchor-retirement']);
      expect(sealed.status).toBe(0);
      expect(sealed.json.degraded).toContain('anchor_retirement_approved');
      expect(sealed.json.retired_anchors.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Parser & bisect correctness fixes', () => {
    test('splitParagraphBlocks keeps YAML frontmatter intact as a single block', () => {
      const doc = [
        '---',
        'name: demo',
        '',
        'description: "Keep frontmatter whole."',
        '---',
        '',
        '# Heading',
        '',
        'Paragraph one.',
      ].join('\n');
      const blocks = hardenIr.splitParagraphBlocks(doc);
      expect(blocks[0].body.startsWith('---\n')).toBe(true);
      expect(blocks[0].body.trimEnd().endsWith('---')).toBe(true);
    });

    test('bisect all_cuts_passed under quality_repair preserves optimization_goal and seals cleanly', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx, ['--goal', 'quality_repair']);
      const cand = `${fx.entry}\nREPAIR_CLAUSE: explicit check\n`;
      const bs = bisectRun(fx, { orig: fx.entry, cand, baseline: baseline.path, k: 1, extra: ['--goal', 'quality_repair'] });
      expect(bs.status).toBe(0);
      expect(bs.json.status).toBe('all_cuts_passed');
      expect(bs.json.optimization_goal).toBe('quality_repair');
      expect(typeof bs.json.out_path).toBe('string');

      applyFiles(fx, { 'skills/foo/SKILL.md': cand });
      const sealed = verify(fx, baseline.path, saveReceipt(bs), ['--goal', 'quality_repair']);
      expect(sealed.status).toBe(0);
      expect(sealed.json.passed).toBe(true);
    });

    test('scan accepts checked-in AGENTS.md and strips ?query on Markdown links', () => {
      const fx = buildFixture({
        entry: `${entryText()}\nSee [guide](references/guide.md?raw=1).\n`,
        extraFiles: {
          'AGENTS.md': '# Repository Agents\n\nChecked-in governance rules.\n',
          'skills/foo/references/guide.md': '# Guide\n\nDetails.\n',
        },
      });
      const agentsScan = hardenIr.runScan({ repoRoot: fx.repo, scopePaths: ['AGENTS.md'] });
      expect(agentsScan.files.some((f) => f.path === 'AGENTS.md')).toBe(true);
      expect(agentsScan.unreadable_inputs || []).toEqual([]);

      const linkScan = hardenIr.runScan({ repoRoot: fx.repo, scopePaths: ['skills/foo'] });
      expect(linkScan.broken_links).toEqual([]);
      expect(linkScan.files.find((f) => f.path === 'skills/foo/references/guide.md').runtime_tier).toBe('tier2_hot_ref');
    });
  });
});

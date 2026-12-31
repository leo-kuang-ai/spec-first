'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const {
  GUARD,
  STUB_CMD,
  entryText,
  useHardenFixture,
  write,
  writeJson,
  readJson,
} = require('../fixtures/spec-harden/verification.cjs');

const hardenEvolve = require('../../skills/spec-harden/scripts/harden-evolve.cjs');

const { buildFixture, saveBaseline, verify, cli, nextArtifact } = useHardenFixture();
const REPO_ROOT = path.resolve(__dirname, '../..');

describe('spec-harden evolution engines (blind-eval, mine-traces, catalog-audit, rule-decay, evolve)', () => {
  describe('1. Fresh-Source Blind A/B Runner (blind-eval)', () => {
    test('prepares anonymized packets + sealed blind-key and detects both honest wins and position bias under --swap-order', () => {
      const origFile = nextArtifact('blind-orig.md');
      const candFile = nextArtifact('blind-cand.md');
      const casesFile = nextArtifact('blind-cases.json');
      write(origFile, '# Skill\nOLD_VERSION\n');
      write(candFile, '# Skill\nIMPROVED_VERSION\n');
      writeJson(casesFile, [
        { id: 'c1', category: 'known_failure', prompt: 'Fix defect', rubric: 'Must contain IMPROVED_VERSION' },
        { id: 'c2', category: 'adjacent_positive', prompt: 'Normal flow', rubric: 'Must contain IMPROVED_VERSION' },
      ]);
      const modelProfile = nextArtifact('blind-model-profile.json');
      writeJson(modelProfile, {
        provider: 'openai',
        model: 'gpt-5',
        model_snapshot: 'gpt-5-2026-12-01',
        reasoning_effort: 'high',
        host_runtime: 'codex-cli-test',
      });

      // 1) Prepare-only mode
      const prepOut = nextArtifact('blind-prep');
      const prep = cli(['blind-eval', '--orig', origFile, '--cand', candFile, '--cases', casesFile, '--profile', modelProfile, '--seed', 'fixed-seed', '--out-dir', prepOut, '--json']);
      expect(prep.status).toBe(0);
      expect(prep.json.verdict).toBe('packets_prepared');
      expect(prep.json).toMatchObject({ model_profile_completeness: 'complete' });
      expect(fs.existsSync(path.join(prepOut, 'blind-packets.json'))).toBe(true);
      expect(fs.existsSync(path.join(prepOut, 'blind-key.json'))).toBe(true);

      // 2) Honest judge prefers whichever slot has IMPROVED_VERSION + reports metrics
      const honestJudge = nextArtifact('honest-judge.cjs');
      write(honestJudge, `
        const fs = require('fs');
        if (!process.env.HARDEN_MODEL_PROFILE_JSON || !process.env.HARDEN_MODEL_PROFILE_SHA256) process.exit(4);
        const pkt = JSON.parse(fs.readFileSync(process.env.HARDEN_BLIND_PACKET, 'utf8'));
        const xBetter = pkt.candidate_x.includes('IMPROVED_VERSION');
        fs.writeFileSync(process.env.HARDEN_BLIND_RESULT, JSON.stringify({
          winner: xBetter ? 'x' : 'y',
          score_x: xBetter ? 1 : 0,
          score_y: xBetter ? 0 : 1,
          metrics_x: { input_tokens: xBetter ? 800 : 1000, output_tokens: 150, turns: 1, cost_usd: 0.008 },
          metrics_y: { input_tokens: xBetter ? 1000 : 800, output_tokens: 180, turns: 2, cost_usd: 0.010 },
        }));
      `);
      const bridgedMetrics = nextArtifact('bridged-metrics.json');
      const evalRes = cli([
        'blind-eval', '--orig', origFile, '--cand', candFile, '--cases', casesFile,
        '--seed', 's1', '--swap-order', '--profile', modelProfile, '--runner-cmd', `node "${honestJudge}"`, '--json',
      ], { env: { HARDEN_METRICS_FILE: bridgedMetrics } });
      expect(evalRes.status).toBe(0);
      expect(evalRes.json.verdict).toBe('arm_b_preferred');
      expect(evalRes.json.evidence_kind).toBe('prompt_preference');
      expect(evalRes.json.behavior_verified).toBe(false);
      expect(evalRes.json.summary.arm_b_wins).toBe(2);
      expect(evalRes.json.summary.position_bias_count).toBe(0);
      expect(evalRes.json.summary.arm_b_metrics.input_tokens).toBe(800);
      expect(readJson(bridgedMetrics).input_tokens).toBe(800);

      // 3) Biased judge always picks slot X -> --swap-order flags position bias!
      const biasedJudge = nextArtifact('biased-judge.cjs');
      write(biasedJudge, `
        const fs = require('fs');
        fs.writeFileSync(process.env.HARDEN_BLIND_RESULT, JSON.stringify({ winner: 'x', reason: 'always first' }));
      `);
      const biasRes = cli([
        'blind-eval', '--orig', origFile, '--cand', candFile, '--cases', casesFile,
        '--seed', 's2', '--swap-order', '--runner-cmd', `node "${biasedJudge}"`, '--json',
      ]);
      expect(biasRes.status).toBe(0);
      expect(biasRes.json.summary.position_bias_count).toBe(2);
      expect(biasRes.json.results.every((r) => r.position_bias_detected && r.winner === 'position_bias_inconclusive')).toBe(true);
    });
  });

  describe('2. Trace-to-Regression Miner (mine-traces)', () => {
    test('mines git fix history and docs/solutions into advisory_draft regression cases', () => {
      const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-mine-'));
      try {
        execFileSync('git', ['-C', tmpRepo, 'init'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.email', 'test@example.com'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.name', 'Test'], { stdio: 'ignore' });

        write(path.join(tmpRepo, 'skills/demo/SKILL.md'), '# Demo\n\nInitial version.\n');
        execFileSync('git', ['-C', tmpRepo, 'add', '.'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'commit', '-m', 'feat(demo): initial skill'], { stdio: 'ignore' });

        write(path.join(tmpRepo, 'skills/demo/SKILL.md'), '# Demo\n\nMUST NEVER write files in read-only mode.\n');
        write(path.join(tmpRepo, 'docs/solutions/demo-readonly-leak.md'), '# Prevent demo read-only write leak\n\nThe demo skill must stay read-only.\n');
        execFileSync('git', ['-C', tmpRepo, 'add', '.'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'commit', '-m', 'fix(demo): enforce read-only boundary'], { stdio: 'ignore' });

        const outDir = nextArtifact('mined-out');
        const res = cli(['mine-traces', '--repo', tmpRepo, '--scope', 'skills/demo', '--out-dir', outDir, '--max-cases', '5', '--json'], { env: { PATH: process.env.PATH } });
        expect(res.status).toBe(0);
        expect(res.json.advisory_only).toBe(true);
        expect(res.json.mined_count).toBeGreaterThanOrEqual(2);
        expect(res.json.cases.every((c) => c.status === 'advisory_draft')).toBe(true);
        expect(res.json.cases.some((c) => c.source === 'git_fix_commit' && c.protected_clauses.some((l) => l.includes('MUST NEVER')))).toBe(true);
        expect(res.json.cases.some((c) => c.source === 'docs_solutions')).toBe(true);
        expect(fs.existsSync(path.join(outDir, 'mined-cases.json'))).toBe(true);
      } finally {
        fs.rmSync(tmpRepo, { recursive: true, force: true });
      }
    });
  });

  describe('3. Catalog-Level Routing & Deduplication Audit (catalog-audit)', () => {
    test('computes global token budget, N x N confusion matrix, cross-skill boilerplate, and enforces --max-catalog-tokens', () => {
      const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-cat-'));
      const repeatedPara = 'Always verify authorization boundaries before mutating any workspace file and never edit generated host runtime mirrors directly.';
      try {
        write(path.join(tmpRepo, 'skills/alpha/SKILL.md'), [
          '---',
          'name: alpha',
          'description: "Audit database migrations and review pull request security vulnerabilities before shipping."',
          '---',
          '',
          '# Alpha',
          '',
          repeatedPara,
        ].join('\n'));
        write(path.join(tmpRepo, 'skills/beta/SKILL.md'), [
          '---',
          'name: beta',
          'description: "Review pull request security vulnerabilities and inspect database migrations automatically."',
          '---',
          '',
          '# Beta',
          '',
          repeatedPara,
        ].join('\n'));
        write(path.join(tmpRepo, 'skills/gamma/SKILL.md'), [
          '---',
          'name: gamma',
          'description: "Generate release notes and changelog summaries. Do not use for code review."',
          '---',
          '',
          '# Gamma',
          '',
          repeatedPara,
        ].join('\n'));

        const okRes = cli(['catalog-audit', '--repo', tmpRepo, '--max-catalog-tokens', '500', '--json']);
        expect(okRes.status).toBe(0);
        expect(okRes.json.summary.total_skills).toBe(3);
        expect(okRes.json.high_confusion_pairs.length).toBeGreaterThanOrEqual(1);
        expect(okRes.json.high_confusion_pairs[0]).toMatchObject({ skill_a: 'alpha', skill_b: 'beta' });
        expect(okRes.json.cross_skill_boilerplate_top10).toHaveLength(1);
        expect(okRes.json.cross_skill_boilerplate_top10[0].skill_count).toBe(3);

        // Exceeding --max-catalog-tokens exits 1
        const overRes = cli(['catalog-audit', '--repo', tmpRepo, '--max-catalog-tokens', '5', '--json']);
        expect(overRes.status).toBe(1);
        expect(overRes.json.status).toBe('budget_exceeded');
      } finally {
        fs.rmSync(tmpRepo, { recursive: true, force: true });
      }
    });

    test('dogfoods catalog-audit cleanly on this repository (all 36 skills)', () => {
      const res = cli(['catalog-audit', '--repo', REPO_ROOT, '--json']);
      expect(res.status).toBe(0);
      expect(res.json.summary.total_skills).toBeGreaterThanOrEqual(30);
      expect(res.json.summary.total_description_est_tokens).toBeGreaterThan(0);
    });
  });

  describe('4. Rule Decay & Model-Generation Registry (audit-gen --target-model)', () => {
    test('ranks cross-generation compensating rules for ablation while excluding invariants and fenced examples', () => {
      const content = [
        '---',
        'name: foo',
        'description: "Foo skill."',
        '---',
        '',
        '# Foo',
        GUARD,
        '',
        '<!-- harden-rule: class=compensating added_for=gpt-5.4 recheck=next_model -->',
        'Step-by-step micro-checklist added for older model weaknesses.',
        '',
        '<!-- harden-rule: class=invariant added_for=gpt-5.4 -->',
        'Never mutate generated host runtime mirrors.',
        '',
        '```markdown',
        '<!-- harden-rule: class=compensating added_for=example-ignore -->',
        'Inside code fence should be ignored.',
        '```',
      ].join('\n');

      const parsed = hardenEvolve.parseRuleDecayAnnotations(content, 'skills/foo/SKILL.md');
      expect(parsed).toHaveLength(2);
      expect(parsed.map((r) => r.rule_class)).toEqual(['compensating', 'invariant']);

      const fx = buildFixture({ entry: content });
      const res = cli(['audit-gen', '--repo', fx.repo, '--scope', 'skills/foo', '--target-model', 'gpt-6.3', '--json']);
      expect(res.status).toBe(0);
      expect(res.json.target_model).toBe('gpt-6.3');
      expect(res.json.ablation_candidates).toHaveLength(1);
      expect(res.json.ablation_candidates[0]).toMatchObject({
        rule_class: 'compensating',
        added_for: 'gpt-5.4',
        cross_generation: null,
        model_changed: true,
        evidence_status: 'ablation_not_run',
      });
    });
  });

  describe('5. Bounded Pareto Evolution Loop (evolve)', () => {
    test.each([
      ['input_tokens', 100, 50, 90, 20, '01-first', 'tradeoff_requires_review'],
      ['turns', 10, 5, 9, 20, '01-first', 'tradeoff_requires_review'],
      ['cost_usd', 0.03, 0.01, 0.02, 20, '01-first', 'tradeoff_requires_review'],
      ['output_tokens', 100, 50, 90, 20, '01-first', 'tradeoff_requires_review'],
      ['reasoning_tokens', 100, 50, 90, 20, '01-first', 'tradeoff_requires_review'],
      ['tool_calls', 10, 5, 9, 20, '01-first', 'tradeoff_requires_review'],
      ['input_tokens', 100, 50, 40, 100, '02-next', 'dominates'],
      ['input_tokens', 100, 50, 51, 20, '02-next', 'dominates'],
      ['cost_usd', 0.03, 0.01, null, 20, '01-first', 'incomparable_metric_coverage'],
      ['input_tokens', 100, 50, 40, 20, '01-first', 'incomparable_metric_coverage', true],
    ])('compares incumbent %s costs and coverage (%s/%s/%s)', (metric, baselineCost, firstCost, nextCost, nextPadding, winner, reason, caseDrift = false) => {
      const entry = entryText();
      const fx = buildFixture({ entry: entry + ' BASE ' + 'filler '.repeat(200) });
      const baseline = saveBaseline(fx);
      const candidates = nextArtifact('runtime-candidates');
      write(path.join(candidates, '01-first/skills/foo/SKILL.md'), entry + ' FIRST ' + 'filler '.repeat(100));
      write(path.join(candidates, '02-next/skills/foo/SKILL.md'), entry + ' NEXT_ ' + 'filler '.repeat(nextPadding));
      const runner = nextArtifact('runtime-cost.cjs');
      write(runner, [
        'const fs = require("node:fs");',
        'const text = fs.readFileSync(process.env.HARDEN_TARGET_FILE, "utf8");',
        'const value = text.includes("FIRST") ? ' + firstCost + ' : text.includes("NEXT_") ? ' + nextCost + ' : ' + baselineCost + ';',
        'const metrics = {input_tokens:100, turns:1};',
        'metrics.skill_up_case_ids_sha256 = ' + (caseDrift ? 'text.includes("NEXT_") ? "other-case" : "same-case";' : '"same-case";'),
        'if (value !== null) metrics[' + JSON.stringify(metric) + '] = value;',
        'fs.writeFileSync(process.env.HARDEN_METRICS_FILE, JSON.stringify(metrics));',
      ].join(' '));
      const result = cli(['evolve', '--repo', fx.repo, '--baseline', baseline.path,
        '--candidates-dir', candidates, '--cmd', 'node "' + runner + '"', '--k', '1', '--json']);
      expect(result.status).toBe(0);
      expect(result.json.winner.candidate).toBe(winner);
      expect(result.json.rounds[1].reason).toBe(reason);
    });

    test('forbids holdout candidate search before any probe executes', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx);
      const candidatesDir = nextArtifact('holdout-candidates');
      write(path.join(candidatesDir, 'one/skills/foo/SKILL.md'), entryText());
      const res = cli(['evolve', '--repo', fx.repo, '--baseline', baseline.path,
        '--candidates-dir', candidatesDir, '--cmd', STUB_CMD,
        '--evaluation-split', 'holdout', '--json']);
      expect(res.status).toBe(2);
      expect(res.json.error).toContain('holdout_search_forbidden');
    });

    test('evaluates atomic candidates, rejects regressed/bloated rounds, promotes Pareto winner, and seals cleanly', () => {
      const baseEntry = `${entryText()}\n\nVerbose filler paragraph one that repeats instructions unnecessarily.\n\nVerbose filler paragraph two that also repeats instructions unnecessarily.\n`;
      const fx = buildFixture({ entry: baseEntry });
      const baseline = saveBaseline(fx);

      const candidatesDir = nextArtifact('evolve-cands');
      // Round 1: breaks GUARD -> bench_failed
      write(path.join(candidatesDir, '01-regressed/skills/foo/SKILL.md'), baseEntry.replace(GUARD, 'BROKEN'));
      // Round 2: bloats hot bytes -> preflight_failed (ratchet_hot_bloat)
      write(path.join(candidatesDir, '02-bloated/skills/foo/SKILL.md'), `${baseEntry}\n${'Extra bloat.\n'.repeat(20)}`);
      // Round 3: valid slimming (-1 paragraph) -> kept_new_incumbent
      const cand3 = baseEntry.replace('\n\nVerbose filler paragraph one that repeats instructions unnecessarily.', '');
      write(path.join(candidatesDir, '03-good-slim/skills/foo/SKILL.md'), cand3);
      // Round 4: even better slimming (-2 paragraphs) -> Pareto dominates round 3!
      const cand4 = cand3.replace('\n\nVerbose filler paragraph two that also repeats instructions unnecessarily.', '');
      write(path.join(candidatesDir, '04-better-slim/skills/foo/SKILL.md'), cand4);

      const outDir = nextArtifact('evolve-out');
      const protectCmd = `node -e "const fs=require('fs');const s=fs.readFileSync(process.env.HARDEN_TARGET_FILE,'utf8');process.exit(s.includes('${GUARD}')?0:1)"`;
      const evo = cli([
        'evolve', '--repo', fx.repo, '--baseline', baseline.path,
        '--candidates-dir', candidatesDir,
        '--cmd', `protect::${protectCmd}`,
        '--k', '1', '--max-rounds', '5', '--out-dir', outDir, '--json',
      ]);
      expect(evo.status).toBe(0);
      expect(evo.json.status).toBe('evolved');
      expect(evo.json.rounds_evaluated).toBe(4);
      expect(evo.json.rounds[0].decision).toBe('discarded');
      expect(evo.json.rounds[1].decision).toBe('discarded');
      expect(evo.json.rounds[1].bench_verdict).toBe('not_run');
      expect(evo.json.rounds[2].decision).toBe('kept_new_incumbent');
      expect(evo.json.rounds[3].decision).toBe('kept_new_incumbent');
      expect(evo.json.winner.candidate).toBe('04-better-slim');
      expect(evo.json.winner.hot_followed_byte_delta).toBeLessThan(0);

      // Apply the winning patch mechanically and seal with the winning receipt!
      const journal = nextArtifact('evolve-journal.json');
      const applied = cli([
        'apply', '--repo', fx.repo,
        '--cand-dir', path.join(outDir, 'winning-patch'),
        '--baseline', baseline.path,
        '--journal', journal, '--json',
      ]);
      expect(applied.status).toBe(0);

      const sealed = verify(fx, baseline.path, path.join(outDir, 'winning-receipt.json'), ['--ratchet']);
      expect(sealed.status).toBe(0);
      expect(sealed.json.passed).toBe(true);
    });
  });

  describe('6. Frontier Prompt Hygiene Sensors (scanPromptHygiene)', () => {
    test('detects cache-busting prefix, read-only vs mutation contradiction, legacy CoT, and zero-temp without false positives', () => {
      const badSkill = [
        '---',
        'name: bad',
        'description: "Bad skill."',
        '---',
        '',
        '# Bad Skill',
        'Session started at {{timestamp}}.',
        'This skill is strictly read-only.',
        'Always think step by step and set temperature=0.',
        'Finish by running git commit -m "done".',
        '',
        '```bash',
        '# Fenced examples must be ignored:',
        'echo $(date) && git push',
        '```',
      ].join('\n');

      const fx = buildFixture({ entry: badSkill });
      const scanRes = cli(['scan', '--repo', fx.repo, '--scope', 'skills/foo', '--json']);
      expect(scanRes.status).toBe(0);
      const codes = (scanRes.json.prompt_hygiene || []).map((f) => f.code);
      expect(codes).toContain('cache_busting_static_prefix');
      expect(codes).toContain('instruction_contradiction_readonly_mutation');
      expect(codes).toContain('legacy_overthinking_prompt');
      expect(codes).toContain('reasoning_zero_temperature');
      // Verify frontmatter line offset: line 7 is "Session started at {{timestamp}}."
      const cacheFinding = scanRes.json.prompt_hygiene.find((f) => f.code === 'cache_busting_static_prefix');
      expect(cacheFinding.line).toBe(7);
      expect(scanRes.json.warnings.some((w) => w.startsWith('cache_busting_static_prefix'))).toBe(true);
      expect(scanRes.json.warnings.some((w) => w.startsWith('instruction_contradiction_readonly_mutation'))).toBe(true);

      // Negative control: skills/spec-harden itself must have zero prompt_hygiene findings
      const selfScan = cli(['scan', '--repo', REPO_ROOT, '--scope', 'skills/spec-harden', '--json']);
      expect(selfScan.status).toBe(0);
      expect(selfScan.json.prompt_hygiene || []).toEqual([]);
      expect(selfScan.json.warnings).toEqual([]);
    });
  });

  describe('7. Security & Code Review Regression Guards', () => {
    test('evolve blocks path-traversal .harden-deleted.json without deleting host files and rejects overlapping --out-dir', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx);
      const victim = path.join(os.tmpdir(), `harden-victim-${Date.now()}.txt`);
      write(victim, 'DO NOT DELETE');
      try {
        const candidatesDir = nextArtifact('evolve-traversal');
        write(path.join(candidatesDir, '01-evil/skills/foo/SKILL.md'), `${fx.entry}\nEVIL\n`);
        writeJson(path.join(candidatesDir, '01-evil/.harden-deleted.json'), [`../../../../../../../..${victim}`]);

        // Overlapping --out-dir rejected before running
        const badOut = cli([
          'evolve', '--repo', fx.repo, '--baseline', baseline.path,
          '--candidates-dir', candidatesDir, '--cmd', STUB_CMD,
          '--out-dir', path.dirname(candidatesDir), '--json',
        ]);
        expect(badOut.status).toBe(2);
        expect(String(badOut.json && badOut.json.error)).toMatch(/unsafe_out_dir/);

        // Path-traversal candidate discarded cleanly without touching host victim file
        const evo = cli([
          'evolve', '--repo', fx.repo, '--baseline', baseline.path,
          '--candidates-dir', candidatesDir, '--cmd', STUB_CMD, '--k', '1', '--json',
        ]);
        expect(evo.status).toBe(1);
        expect(fs.existsSync(victim)).toBe(true);
      } finally {
        fs.rmSync(victim, { force: true });
      }
    });

    test('stage-patch rejects overlapping --out-dir; apply idempotency preserves original rollback journal', () => {
      const fx = buildFixture();
      const baseline = saveBaseline(fx);
      const stagedCopy = nextArtifact('staged-safe');
      fs.cpSync(fx.repo, stagedCopy, { recursive: true });
      const updated = `${fx.entry}\nSAFE_UPDATE\n`;
      write(path.join(stagedCopy, 'skills/foo/SKILL.md'), updated);

      // Passing parent of stagedCopy as --out-dir must be rejected
      const badStage = cli([
        'stage-patch', '--repo', fx.repo, '--staged', stagedCopy,
        '--baseline', baseline.path, '--out-dir', path.dirname(stagedCopy), '--json',
      ]);
      expect(badStage.status).toBe(2);
      expect(String(badStage.json && badStage.json.error)).toMatch(/unsafe_out_dir/);

      // Stage cleanly, apply, then re-apply with SAME journal path -> journal must stay intact for rollback!
      const patchDir = nextArtifact('staged-patch-ok');
      expect(cli(['stage-patch', '--repo', fx.repo, '--staged', stagedCopy, '--baseline', baseline.path, '--out-dir', patchDir, '--json']).status).toBe(0);
      const journalPath = nextArtifact('keep-journal.json');
      expect(cli(['apply', '--repo', fx.repo, '--cand-dir', patchDir, '--baseline', baseline.path, '--journal', journalPath, '--json']).status).toBe(0);
      const firstJournal = readJson(journalPath);
      expect(firstJournal.entries).toHaveLength(1);

      const secondApply = cli(['apply', '--repo', fx.repo, '--cand-dir', patchDir, '--baseline', baseline.path, '--journal', journalPath, '--json']);
      expect(secondApply.status).toBe(0);
      expect(secondApply.json.status).toBe('already_applied');
      // Journal must NOT have been wiped to entries: []
      expect(readJson(journalPath).entries).toHaveLength(1);
    });

    test('catalog-audit strips ./ prefix on --scope and rejects non-skill scopes instead of scanning everything', () => {
      const okOne = cli(['catalog-audit', '--repo', REPO_ROOT, '--scope', './skills/spec-harden', '--json']);
      expect(okOne.status).toBe(0);
      expect(okOne.json.summary.total_skills).toBe(1);

      const badScope = cli(['catalog-audit', '--repo', REPO_ROOT, '--scope', 'docs/user-guide', '--json']);
      expect(badScope.status).toBe(2);
      expect(String(badScope.json && badScope.json.error)).toMatch(/invalid_arguments/);
    });
  });

  describe('8. Worktree-First Workspace Lifecycle (workspace-init, workspace-clean)', () => {
    test('creates isolated git worktree under .worktrees/, excludes .worktrees/.harden from scan, syncs dirty files, runs stage-patch into .harden/patch, and guards dirty clean', () => {
      const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-wt-'));
      try {
        execFileSync('git', ['-C', tmpRepo, 'init'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.email', 'test@example.com'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.name', 'Test'], { stdio: 'ignore' });
        write(path.join(tmpRepo, 'skills/demo/SKILL.md'), `---\nname: demo\ndescription: "Demo skill."\n---\n\n# Demo\n${GUARD}\nFiller line.\n`);
        execFileSync('git', ['-C', tmpRepo, 'add', '.'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'commit', '-m', 'init'], { stdio: 'ignore' });

        // Create an uncommitted local edit in scope before workspace-init
        const dirtyContent = `---\nname: demo\ndescription: "Demo skill."\n---\n\n# Demo\n${GUARD}\nDirty baseline line.\n`;
        write(path.join(tmpRepo, 'skills/demo/SKILL.md'), dirtyContent);

        const init = cli(['workspace-init', '--repo', tmpRepo, '--scope', 'skills/demo', '--slug', 'demo-opt', '--json'], { env: { PATH: process.env.PATH } });
        expect(init.status).toBe(0);
        expect(init.json.workspace_mode).toBe('git_worktree');
        expect(init.json.branch).toBe('harden/demo-opt');
        expect(init.json.synced_dirty_files).toContain('skills/demo/SKILL.md');
        expect(fs.readFileSync(path.join(init.json.worktree_path, 'skills/demo/SKILL.md'), 'utf8')).toBe(dirtyContent);
        expect(fs.existsSync(init.json.artifacts_dir)).toBe(true);

        // Running scan on main repo must NOT include .worktrees/ or .harden/
        const scanRes = cli(['scan', '--repo', tmpRepo, '--scope', 'skills/demo', '--json'], { env: { PATH: process.env.PATH } });
        expect(scanRes.status).toBe(0);
        expect(scanRes.json.files.some((f) => f.path.includes('.worktrees') || f.path.includes('.harden'))).toBe(false);
        writeJson(init.json.baseline_path, scanRes.json);

        // Edit inside worktree and run stage-patch directly into <worktree>/.harden/patch!
        const slimContent = `---\nname: demo\ndescription: "Demo skill."\n---\n\n# Demo\n${GUARD}\n`;
        write(path.join(init.json.worktree_path, 'skills/demo/SKILL.md'), slimContent);
        const staged = cli([
          'stage-patch', '--repo', tmpRepo, '--staged', init.json.worktree_path,
          '--baseline', init.json.baseline_path, '--out-dir', init.json.patch_dir, '--json',
        ], { env: { PATH: process.env.PATH } });
        expect(staged.status).toBe(0);
        expect(staged.json.changed_count).toBe(1);

        // Calling workspace-init inside the linked worktree reuses it instead of nesting
        const nested = cli(['workspace-init', '--repo', init.json.worktree_path, '--json'], { env: { PATH: process.env.PATH } });
        expect(nested.status).toBe(0);
        expect(nested.json.workspace_mode).toBe('existing_worktree');

        // workspace-clean without --force refuses because worktree has uncommitted changes
        const dirtyClean = cli(['workspace-clean', '--repo', tmpRepo, '--staged', init.json.worktree_path, '--json'], { env: { PATH: process.env.PATH } });
        expect(dirtyClean.status).toBe(1);
        expect(dirtyClean.json.status).toBe('worktree_dirty');

        // workspace-clean with --force removes worktree and deletes harden/demo-opt branch
        const forceClean = cli(['workspace-clean', '--repo', tmpRepo, '--staged', init.json.worktree_path, '--force', '--json'], { env: { PATH: process.env.PATH } });
        expect(forceClean.status).toBe(0);
        expect(forceClean.json.status).toBe('removed');
        expect(forceClean.json.branch_deleted).toBe('harden/demo-opt');
        expect(fs.existsSync(init.json.worktree_path)).toBe(false);
      } finally {
        fs.rmSync(tmpRepo, { recursive: true, force: true });
      }
    });

    test('falls back honestly to tmp_fallback on non-git repos and cleans up safely', () => {
      const nonGit = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-nongit-'));
      let fallbackWs = '';
      try {
        write(path.join(nonGit, 'skills/demo/SKILL.md'), '# Demo\n');
        const init = cli(['workspace-init', '--repo', nonGit, '--scope', 'skills/demo', '--json'], { env: { PATH: process.env.PATH } });
        expect(init.status).toBe(0);
        expect(init.json.workspace_mode).toBe('tmp_fallback');
        expect(init.json.degraded).toContain('worktree_unavailable_tmp_fallback');
        fallbackWs = init.json.worktree_path;
        expect(fs.existsSync(fallbackWs)).toBe(true);

        const cleaned = cli(['workspace-clean', '--repo', nonGit, '--staged', fallbackWs, '--json'], { env: { PATH: process.env.PATH } });
        expect(cleaned.status).toBe(0);
        expect(fs.existsSync(fallbackWs)).toBe(false);
      } finally {
        if (fallbackWs) fs.rmSync(fallbackWs, { recursive: true, force: true });
        fs.rmSync(nonGit, { recursive: true, force: true });
      }
    });
  });

  describe('9. Brittle Literal-Test Coupling Sensor (scanBrittleTestCoupling)', () => {
    test('flags tests that literally grep target SKILL.md prose while ignoring pure structural tests', () => {
      const fx = buildFixture({
        extraFiles: {
          'tests/unit/foo-prose.test.js': [
            "const fs = require('fs');",
            "const text = fs.readFileSync('skills/foo/SKILL.md', 'utf8');",
            "expect(text).toContain('Exact old phrasing that breaks on slimming');",
            "expect(text).toMatch(/legacy heading text here/);",
          ].join('\n'),
          'tests/unit/foo-contract.test.js': [
            "const res = runCli();",
            "expect(res.status).toBe(0);",
            "expect(res.json.verdict).toBe('verified_equivalent');",
          ].join('\n'),
        },
      });
      const scanRes = cli(['scan', '--repo', fx.repo, '--scope', 'skills/foo', '--json']);
      expect(scanRes.status).toBe(0);
      expect(scanRes.json.brittle_test_coupling).toHaveLength(1);
      expect(scanRes.json.brittle_test_coupling[0]).toMatchObject({
        test_path: 'tests/unit/foo-prose.test.js',
        referenced_skills: ['foo'],
        literal_assertion_count: 2,
        risk: 'brittle_literal_coupling',
      });
    });
  });

  describe('10. Code review hardening regressions', () => {
    const { parseFrontmatterFields } = require('../../skills/spec-harden/scripts/harden-ops.cjs');
    const { scanPromptHygiene } = require('../../skills/spec-harden/scripts/harden-evolve.cjs');
    const { evaluateProbePair } = require('../../skills/spec-harden/scripts/probe-results.cjs');

    test('stage-patch captures evals/ ruler modifications and deletions', () => {
      const fx = buildFixture({
        extraFiles: {
          'skills/foo/evals/eval.yaml': 'name: foo-eval\ncases:\n  - evals/cases/c1.yaml\n',
          'skills/foo/evals/cases/c1.yaml': 'id: c1\nprompt: verify original ruler behavior\n',
          'skills/foo/evals/cases/c2.yaml': 'id: c2\nprompt: verify deleted ruler behavior\n',
        },
      });
      const baseline = saveBaseline(fx);
      const stagedCopy = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-stage-eval-'));
      const patchDir = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-patch-eval-'));
      try {
        fs.cpSync(fx.repo, stagedCopy, { recursive: true });
        write(path.join(stagedCopy, 'skills/foo/evals/cases/c1.yaml'), 'id: c1\nprompt: updated ruler behavior\n');
        fs.rmSync(path.join(stagedCopy, 'skills/foo/evals/cases/c2.yaml'));

        const staged = cli([
          'stage-patch', '--repo', fx.repo, '--staged', stagedCopy,
          '--baseline', baseline.path, '--out-dir', patchDir, '--json',
        ]);
        expect(staged.status).toBe(0);
        expect(staged.json.files.map((f) => f.path)).toContain('skills/foo/evals/cases/c1.yaml');
        expect(staged.json.deleted).toContain('skills/foo/evals/cases/c2.yaml');
      } finally {
        fs.rmSync(stagedCopy, { recursive: true, force: true });
        fs.rmSync(patchDir, { recursive: true, force: true });
      }
    });

    test('workspace-init syncs non-ASCII dirty files and git renames into the worktree', () => {
      const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-wt-unicode-'));
      try {
        write(path.join(tmpRepo, 'skills/demo/SKILL.md'), '---\nname: demo\ndescription: Demo skill.\n---\n# Demo\n');
        write(path.join(tmpRepo, 'skills/demo/references/旧说明.md'), '# 旧说明\n原始内容\n');
        write(path.join(tmpRepo, 'skills/demo/references/old-name.md'), '# Old\n');
        execFileSync('git', ['-C', tmpRepo, 'init', '-b', 'main'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.email', 'test@example.com'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.name', 'Test'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'add', '.'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'commit', '-m', 'init'], { stdio: 'ignore' });

        // Modify non-ASCII file and stage a git mv rename
        write(path.join(tmpRepo, 'skills/demo/references/旧说明.md'), '# 旧说明\n本地未提交改动\n');
        execFileSync('git', ['-C', tmpRepo, 'mv', 'skills/demo/references/old-name.md', 'skills/demo/references/new-name.md'], { stdio: 'ignore' });

        const init = cli(['workspace-init', '--repo', tmpRepo, '--scope', 'skills/demo', '--slug', 'unicode-sync', '--json'], { env: { PATH: process.env.PATH } });
        expect(init.status).toBe(0);
        expect(init.json.degraded).toEqual([]);
        expect(fs.readFileSync(path.join(init.json.worktree_path, 'skills/demo/references/旧说明.md'), 'utf8')).toContain('本地未提交改动');
        expect(fs.existsSync(path.join(init.json.worktree_path, 'skills/demo/references/new-name.md'))).toBe(true);
        expect(fs.existsSync(path.join(init.json.worktree_path, 'skills/demo/references/old-name.md'))).toBe(false);

        const cleaned = cli(['workspace-clean', '--repo', tmpRepo, '--staged', init.json.worktree_path, '--force', '--json'], { env: { PATH: process.env.PATH } });
        expect(cleaned.status).toBe(0);
      } finally {
        fs.rmSync(tmpRepo, { recursive: true, force: true });
      }
    });

    test('parseFrontmatterFields parses multiline YAML folded/literal descriptions', () => {
      const md = [
        '---',
        'name: multiline-skill',
        'description: >',
        '  Audit and repair existing skills',
        '  against real tasks with isolated probes.',
        'argument-hint: "[mode:plan]"',
        '---',
        '# Body',
      ].join('\n');
      const fm = parseFrontmatterFields(md);
      expect(fm.name).toBe('multiline-skill');
      expect(fm.description).toBe('Audit and repair existing skills against real tasks with isolated probes.');
      expect(fm.argumentHint).toBe('[mode:plan]');
    });

    test('blind-eval rejects invalid winner values instead of silently treating them as tie', () => {
      const fx = buildFixture();
      const origFile = path.join(fx.repo, 'orig.md');
      const candFile = path.join(fx.repo, 'cand.md');
      const casesFile = path.join(fx.repo, 'cases.json');
      write(origFile, '# Orig\n');
      write(candFile, '# Cand\n');
      write(casesFile, JSON.stringify([{ id: 'c1', prompt: 'test' }]));
      const badRunner = `node -e "const fs=require('fs'); fs.writeFileSync(process.env.HARDEN_BLIND_RESULT, JSON.stringify({ winner: 'candidate_x' }));"`;

      const res = cli([
        'blind-eval', '--orig', origFile, '--cand', candFile, '--cases', casesFile,
        '--runner-cmd', badRunner, '--json',
      ]);
      expect(res.status).toBe(2);
      expect(res.json.error).toMatch(/^blind_runner_invalid_winner:/);
    });

    test('scanPromptHygiene detects readonly/mutation contradiction regardless of line order', () => {
      const content = [
        '# Reverse Order Skill',
        'Run `git commit -m "auto"` after checking.',
        'This skill is strictly read-only.',
      ].join('\n');
      const findings = scanPromptHygiene(new Map([['skills/rev/SKILL.md', content]]));
      expect(findings.some((f) => f.code === 'instruction_contradiction_readonly_mutation')).toBe(true);
    });

    test('evaluateProbePair flags metrics_missing_on_candidate when candidate drops cost_usd under strictPareto', () => {
      const armA = { pass_k: true, pass_count: 1, avg_elapsed_ms: 100, avg_uplift_score: null, runs: [{ metrics: { input_tokens: 1000, turns: 2, cost_usd: 0.02 } }] };
      const armB = { pass_k: true, pass_count: 1, avg_elapsed_ms: 90, avg_uplift_score: null, runs: [{ metrics: { input_tokens: 900, turns: 2 } }] };
      const ev = evaluateProbePair(armA, armB, { strictPareto: true });
      expect(ev.verdict).toBe('metrics_missing_on_candidate');
    });

    test('workspace-init --routes syncs dirty routes contract and stage-patch excludes out-of-scope dirty tests/', () => {
      const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), 'harden-wt-routes-'));
      try {
        write(path.join(tmpRepo, 'skills/demo/SKILL.md'), '---\nname: demo\ndescription: Demo skill.\n---\n# Demo\nOld prose.\n');
        write(path.join(tmpRepo, 'routes.json'), JSON.stringify({ routes: { demo: { default: { must_read: [], on_demand: [] } } } }, null, 2));
        write(path.join(tmpRepo, 'tests/unit/unrelated.test.js'), 'test("v1", () => {});\n');
        execFileSync('git', ['-C', tmpRepo, 'init', '-b', 'main'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.email', 'test@example.com'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'config', 'user.name', 'Test'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'add', '.'], { stdio: 'ignore' });
        execFileSync('git', ['-C', tmpRepo, 'commit', '-m', 'init'], { stdio: 'ignore' });

        // Uncommitted edits outside scope: routes.json and unrelated test
        write(path.join(tmpRepo, 'routes.json'), JSON.stringify({ routes: { demo: { default: { must_read: [], on_demand: [] } }, extra: {} } }, null, 2));
        write(path.join(tmpRepo, 'tests/unit/unrelated.test.js'), 'test("v2-dirty", () => {});\n');

        const init = cli(['workspace-init', '--repo', tmpRepo, '--scope', 'skills/demo', '--routes', 'routes.json', '--slug', 'routes-sync', '--json'], { env: { PATH: process.env.PATH } });
        expect(init.status).toBe(0);
        expect(init.json.synced_dirty_files).toContain('routes.json');

        const scan = cli(['scan', '--repo', tmpRepo, '--scope', 'skills/demo', '--routes', path.join(tmpRepo, 'routes.json'), '--json'], { env: { PATH: process.env.PATH } });
        expect(scan.status).toBe(0);
        write(init.json.baseline_path, JSON.stringify(scan.json, null, 2));

        // Edit in-scope file inside worktree
        write(path.join(init.json.worktree_path, 'skills/demo/SKILL.md'), '---\nname: demo\ndescription: Demo skill.\n---\n# Demo\nTrimmed.\n');

        const pre = cli(['preflight', '--repo', init.json.worktree_path, '--baseline', init.json.baseline_path, '--json'], { env: { PATH: process.env.PATH } });
        expect(pre.status).toBe(0);
        expect(pre.json.static_ok).toBe(true);

        const staged = cli(['stage-patch', '--repo', tmpRepo, '--staged', init.json.worktree_path, '--baseline', init.json.baseline_path, '--out-dir', init.json.patch_dir, '--json'], { env: { PATH: process.env.PATH } });
        expect(staged.status).toBe(0);
        expect(staged.json.files.map((f) => f.path)).toEqual(['skills/demo/SKILL.md']);

        const cleaned = cli(['workspace-clean', '--repo', tmpRepo, '--staged', init.json.worktree_path, '--force', '--json'], { env: { PATH: process.env.PATH } });
        expect(cleaned.status).toBe(0);
      } finally {
        fs.rmSync(tmpRepo, { recursive: true, force: true });
      }
    });
  });
});

describe('evolution dimensions', () => {
  test('rejects tradeoffs and inconsistent metric coverage', () => {
    const compare = hardenEvolve.compareEvolutionDimensions;
    expect(compare({ fixes: -2, bytes: -10 }, { fixes: -1, bytes: -20 })).toBe('tradeoff_requires_review');
    expect(compare({ fixes: -2 }, { fixes: -1, bytes: -20 })).toBe('incomparable_metric_coverage');
    expect(compare({ fixes: -2, bytes: -20 }, { fixes: -1, bytes: -10 })).toBe('dominates');
  });
});

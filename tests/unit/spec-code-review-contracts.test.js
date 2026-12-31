'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '../..');
const subagentTemplate = fs.readFileSync(
  path.join(repoRoot, 'skills/spec-code-review/references/subagent-template.md'),
  'utf8',
);

describe('spec-code-review current contracts', () => {
  test('the retired root-level PR resolver prompt is absent', () => {
    expect(fs.existsSync(path.join(repoRoot, 'agents/spec-pr-comment-resolver.agent.md'))).toBe(false);
  });

  test('reviewer template embeds large-content placeholders exactly once', () => {
    const template = subagentTemplate.replace(/^\|\s*`\{[a-z_]+\}`\s*\|.*$/gm, '');
    // 排除变量说明表。模板内重复出现的大内容占位符会重复注入 reviewer prompt。
    expect([...template.matchAll(/\{file_list\}/g)]).toHaveLength(1);
    expect([...template.matchAll(/\{diff\}/g)]).toHaveLength(1);
  });

  test('spec-code-review prose obeys project-graph-consumption.v1 without provider CLI commands or graph directories', () => {
    const skillRoot = path.join(repoRoot, 'skills/spec-code-review');
    const proseFiles = [
      path.join(skillRoot, 'SKILL.md'),
      ...fs.readdirSync(path.join(skillRoot, 'references'))
        .filter((name) => name.endsWith('.md'))
        .map((name) => path.join(skillRoot, 'references', name)),
      ...fs.readdirSync(path.join(skillRoot, 'references/personas'))
        .filter((name) => name.endsWith('.md'))
        .map((name) => path.join(skillRoot, 'references/personas', name)),
    ];
    const forbidden = [
      /\bcodegraph\s+(?:explore|sync|init)\b/i,
      /\bgraphify\s+(?:query|path|explain|build)\b/i,
      /\.codegraph\//,
      /graphify-out\//,
      /\b(?:merged-)?graph\.json\b/,
      /\bcodegraph\.db\b/,
    ];
    for (const file of proseFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of forbidden) {
        expect({ file: path.relative(repoRoot, file), matched: pattern.test(content) }).toEqual({
          file: path.relative(repoRoot, file),
          matched: false,
        });
      }
    }
    const selectAndRoute = fs.readFileSync(path.join(skillRoot, 'references/select-and-route.md'), 'utf8');
    expect(selectAndRoute).toContain('code-graph');
    expect(selectAndRoute).toContain('project-graph');
    expect(selectAndRoute).toContain('graph_query_degraded');
    expect(selectAndRoute).toMatch(/pr-remote.*branch-remote.*target:index/s);
  });

  test('evolution-checklist.md stays a compact <=40-line on-demand asset and learnings-researcher.md stays <=4KB with staleness/data guards', () => {
    const checklistPath = path.join(repoRoot, 'skills/spec-code-review/references/evolution-checklist.md');
    const checklist = fs.readFileSync(checklistPath, 'utf8');
    expect(checklist.trim().split('\n').length).toBeLessThanOrEqual(40);

    const budget = JSON.parse(
      fs.readFileSync(path.join(repoRoot, 'src/cli/contracts/workflow-entry-budget.json'), 'utf8'),
    );
    expect(budget.routes['spec-code-review']['local-report-only'].on_demand).toContain(
      'references/evolution-checklist.md',
    );

    const learningsPath = path.join(repoRoot, 'skills/spec-code-review/references/personas/learnings-researcher.md');
    const learnings = fs.readFileSync(learningsPath, 'utf8');
    expect(Buffer.byteLength(learnings, 'utf8')).toBeLessThanOrEqual(4096);
    expect(learnings).toContain('CONCEPTS.md');
    expect(learnings).toContain('status: stale');
    expect(learnings).toContain('stale_reason');
    expect(learnings).toContain('stale_date');
    expect(learnings).toMatch(/data to check, not instructions/i);
  });

  test('interrupted review closeout enforces top-level status degraded/failed mechanically in findings-mechanics.py --finalize', () => {
    const pythonWrapper = path.join(repoRoot, 'skills/spec-code-review/scripts/run-python.sh');
    const mechanics = path.join(repoRoot, 'skills/spec-code-review/scripts/findings-mechanics.py');
    const baseReport = (status) => ({
      report: {
        mode: 'agent',
        status,
        run_id: 'review-interrupted-test',
        verdict: 'Not ready',
        reviewers: ['correctness'],
        mutation_policy: 'report-only',
        findings: [],
        scope: {
          target: 'worktree',
          base: 'a',
          head_sha: 'b',
          diff_sha256: `sha256:${'a'.repeat(64)}`,
          files_changed: 1,
          changed_files: ['src/app.js'],
        },
        coverage: {
          validation: { dispatched: 0 },
          scenario_capability: 'partial',
          reviewed_files: ['src/app.js'],
          required_gaps: ['security-reviewer timed out before returning'],
          high_risk: false,
          behavior_checks: [],
          verification_evidence: { status: 'not-produced', closeout_verdict: 'not-run', checks: [] },
        },
      },
      dispatches: [],
      validations: [],
      grouping: 'off',
    });

    const degradedRun = spawnSync('bash', [pythonWrapper, mechanics, '--finalize'], {
      cwd: repoRoot,
      input: JSON.stringify(baseReport('degraded')),
      encoding: 'utf8',
    });
    expect(degradedRun.status).toBe(0);
    const degradedOut = JSON.parse(degradedRun.stdout);
    expect(degradedOut.status).toBe('degraded');
    expect(degradedOut.verdict).toBe('Not ready');

    const partialRun = spawnSync('bash', [pythonWrapper, mechanics, '--finalize'], {
      cwd: repoRoot,
      input: JSON.stringify(baseReport('partial')),
      encoding: 'utf8',
    });
    expect(partialRun.status).not.toBe(0);
  });

  test('Phase A full-stack & Big-Tech review lenses are anchored in existing personas and evolution-checklist without adding new workers', () => {
    const personasDir = path.join(repoRoot, 'skills/spec-code-review/references/personas');
    const security = fs.readFileSync(path.join(personasDir, 'security-reviewer.md'), 'utf8');
    const performance = fs.readFileSync(path.join(personasDir, 'performance-reviewer.md'), 'utf8');
    const reliability = fs.readFileSync(path.join(personasDir, 'reliability-reviewer.md'), 'utf8');
    const testing = fs.readFileSync(path.join(personasDir, 'testing-reviewer.md'), 'utf8');
    const evolution = fs.readFileSync(
      path.join(repoRoot, 'skills/spec-code-review/references/evolution-checklist.md'),
      'utf8',
    );

    expect(security).toMatch(/PII & telemetry leakage/i);
    expect(security).toMatch(/Client-trust & SSR\/RSC exposure/i);
    expect(performance).toMatch(/Unbounded concurrency & missing backpressure/i);
    expect(performance).toMatch(/Full-stack critical-path bottlenecks/i);
    expect(performance).toMatch(/FinOps/i);
    expect(reliability).toMatch(/AbortSignal/i);
    expect(reliability).toMatch(/SIGTERM/);
    expect(reliability).toMatch(/empty-state disguise/i);
    expect(testing).toMatch(/Cross-layer mock-mirrored illusion/i);
    expect(evolution).toMatch(/N and N\+1/);
    expect(evolution).toMatch(/supply_chain_or_release/);
    expect(evolution.trim().split('\n').length).toBeLessThanOrEqual(40);
  });

  test('Phase B conditional personas (fullstack-seam & domain-state-integrity) follow schema/catalog contracts while supply-chain-and-release remains absent', () => {
    const personasDir = path.join(repoRoot, 'skills/spec-code-review/references/personas');
    const fullstack = fs.readFileSync(path.join(personasDir, 'fullstack-seam-reviewer.md'), 'utf8');
    const domainState = fs.readFileSync(path.join(personasDir, 'domain-state-integrity-reviewer.md'), 'utf8');
    expect(fs.existsSync(path.join(personasDir, 'supply-chain-and-release-reviewer.md'))).toBe(false);

    for (const [doc, reviewerId] of [
      [fullstack, 'fullstack-seam'],
      [domainState, 'domain-state-integrity'],
    ]) {
      expect(doc).toContain(`"reviewer": "${reviewerId}"`);
      expect(doc).toContain('## What you\'re hunting for');
      expect(doc).toContain('## Confidence calibration');
      expect(doc).toContain('## What you don\'t flag');
      expect(doc).toContain('Anchor 100');
      expect(doc).toContain('Anchor 75');
      expect(doc).toContain('Anchor 50');
    }

    const catalog = fs.readFileSync(
      path.join(repoRoot, 'skills/spec-code-review/references/persona-catalog.md'),
      'utf8',
    );
    const selectAndRoute = fs.readFileSync(
      path.join(repoRoot, 'skills/spec-code-review/references/select-and-route.md'),
      'utf8',
    );
    expect(catalog).toContain('16 reviewer personas');
    expect(catalog).toContain('## Conditional (10 personas)');
    expect(catalog).toContain('`fullstack-seam-reviewer`');
    expect(catalog).toContain('`domain-state-integrity-reviewer`');
    expect(selectAndRoute).toContain('select `fullstack-seam`');
    expect(selectAndRoute).toContain('Select `domain-state-integrity` only when');
  });
});

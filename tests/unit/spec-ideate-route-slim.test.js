'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '../..');
const SKILL_ROOT = path.join(REPO_ROOT, 'skills/spec-ideate');

function read(relPath) {
  return fs.readFileSync(path.join(SKILL_ROOT, relPath), 'utf8');
}

describe('spec-ideate default-ideate route slimming', () => {
  test('one-hop on-demand references exist and are pointed to from must-read files', () => {
    expect(read('references/ideation-sections.md')).toContain('references/ideation-visual-guidance.md');
    expect(read('references/scope-gates.md')).toContain('references/elsewhere-and-optional-grounding.md');
    expect(read('references/grounding.md')).toContain('references/elsewhere-and-optional-grounding.md');
    expect(read('references/post-ideation-workflow.md')).toContain('references/post-ideation-refine-and-finish.md');

    for (const ref of [
      'references/ideation-visual-guidance.md',
      'references/elsewhere-and-optional-grounding.md',
      'references/post-ideation-refine-and-finish.md',
    ]) {
      expect(read(ref).length).toBeGreaterThan(500);
    }
  });

  test('offloaded on-demand references preserve extracted rules', () => {
    const visual = read('references/ideation-visual-guidance.md');
    expect(visual).toContain('Concrete-vs-abstract is the wrong axis');
    expect(visual).toContain('Stay at the idea\'s altitude — illustrative, not a spec');

    const optionalGrounding = read('references/elsewhere-and-optional-grounding.md');
    expect(optionalGrounding).toContain('Phase 0.4: Context-Substance Gate');
    expect(optionalGrounding).toContain('Surprise-Me Grounding Depth');
    expect(optionalGrounding).toContain('Web Research (V5, V15)');
    expect(optionalGrounding).toContain('User-Supplied Research Artifacts');
    expect(optionalGrounding).toContain('Slack Context');

    const refineAndFinish = read('references/post-ideation-refine-and-finish.md');
    expect(refineAndFinish).toContain('5.3 Discuss or Refine the Ideas First');
    expect(refineAndFinish).toContain('5.4 Done');
    expect(refineAndFinish).toContain('5.5 Discard');
  });
});

'use strict';

const fs = require('node:fs');
const path = require('node:path');

function read(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

describe('spec-resolve-pr-feedback contracts', () => {
  test('helper scripts are packaged in the skill', () => {

    for (const scriptName of [
      'get-pr-comments',
      'get-thread-for-comment',
      'reply-to-pr-thread',
      'resolve-pr-thread',
    ]) {
      expect(fs.existsSync(path.join('skills/spec-resolve-pr-feedback/scripts', scriptName))).toBe(true);
    }
  });

  test('resolver prompt is a skill-local reference, not the retired repo-level agent path', () => {
    const resolverPromptPath = 'skills/spec-resolve-pr-feedback/references/agents/pr-comment-resolver.md';
    const retiredAgentPath = path.join('agents', 'spec-pr-comment-resolver.agent.md');

    expect(fs.existsSync(resolverPromptPath)).toBe(true);
    expect(fs.existsSync(retiredAgentPath)).toBe(false);
  });

  test('comment fetch keeps author and viewer identities', () => {
    const getComments = read('skills/spec-resolve-pr-feedback/scripts/get-pr-comments');

    expect(getComments).toContain('pr_author: ($author.login // null)');
    expect(getComments).toContain('viewer: ($viewer // null)');
    expect(getComments).not.toContain('select(.author.login != $author.login)');
    expect(getComments).toContain('excludes only blank bodies');
  });

  test('helper scripts preserve friendly owner repo fallback under set -e', () => {
    const getComments = read('skills/spec-resolve-pr-feedback/scripts/get-pr-comments');
    const getThread = read('skills/spec-resolve-pr-feedback/scripts/get-thread-for-comment');

    expect(getComments).toContain('OWNER=$(gh repo view --json owner -q .owner.login 2>/dev/null || true)');
    expect(getComments).toContain('REPO=$(gh repo view --json name -q .name 2>/dev/null || true)');
    expect(getComments).toContain('could not resolve owner/repo');
    expect(getComments).toContain('pass OWNER/REPO as the second argument');

    expect(getThread).toContain('OWNER=$(gh repo view --json owner -q .owner.login 2>/dev/null || true)');
    expect(getThread).toContain('REPO=$(gh repo view --json name -q .name 2>/dev/null || true)');
    expect(getThread).toContain('could not resolve owner/repo');
    expect(getThread).toContain('pass OWNER/REPO as the third argument');
  });

  test('streams large GraphQL payloads privately and blocks invisible pending-review replies', () => {
    const getComments = read('skills/spec-resolve-pr-feedback/scripts/get-pr-comments');
    const reply = read('skills/spec-resolve-pr-feedback/scripts/reply-to-pr-thread');

    expect(getComments).toContain('mktemp "${TMPDIR:-/tmp}/spec-pr-threads.XXXXXX"');
    expect(getComments).toContain('chmod 600');
    expect(getComments).toContain("trap 'rm -f");
    expect(getComments).toContain('--slurpfile threads');
    expect(getComments).toContain('pending_review:');
    expect(getComments).toContain('data.viewer.login');
    expect(reply).toContain('select(.state == "PENDING")');
  });
});

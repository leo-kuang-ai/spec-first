'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { getAdapter, getSupportedPlatforms } = require('../../src/cli/adapters');
const plugin = require('../../src/cli/plugin');
const handoffArtifact = require('../../skills/spec-handoff/scripts/handoff-artifact.cjs');

function payload(root) {
  return {
    title: 'Next area handoff',
    summary: 'Preserves verified context for a fresh session.',
    keywords: ['handoff', 'next-area'],
    cwd: root,
    resume_focus: 'Choose and plan the next coherent area.',
    repository: 'spec-first',
    branch: 'feature/example',
    head: '0123456789abcdef',
    worktree_path: root,
    source_refs: ['docs/plans/example.md'],
    freshness: ['Source refs re-read during creation.'],
    limitations: ['Artifact is machine-local.'],
    sections: [
      {
        heading: 'Objective and current intent',
        body: 'Continue from the canonical plan without extending it.',
      },
    ],
  };
}

describe('spec-handoff contracts', () => {
  test('writes private immutable artifacts and discovers bounded metadata only', () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-handoff-contract-'));
    const input = path.join(target, 'payload.json');

    try {
      fs.writeFileSync(input, `${JSON.stringify(payload(target), null, 2)}\n`, { mode: 0o600 });
      const first = handoffArtifact.writeArtifact({ inputPath: input, targetRepo: target });
      const second = handoffArtifact.writeArtifact({ inputPath: input, targetRepo: target });

      expect(first.status).toBe('written');
      expect(first.artifact_contract).toBe('spec-handoff/v1');
      expect(first.artifact_path).not.toBe(second.artifact_path);
      expect(first.sha256).toMatch(/^[a-f0-9]{64}$/);

      const firstPath = path.join(target, first.artifact_path);
      const contents = fs.readFileSync(firstPath, 'utf8');
      expect(contents).toContain('artifact_contract: "spec-handoff/v1"');
      expect(contents).toContain('source_refs: ["docs/plans/example.md"]');
      if (process.platform !== 'win32') {
        expect(fs.statSync(firstPath).mode & 0o777).toBe(0o600);
        expect(fs.statSync(path.dirname(firstPath)).mode & 0o777).toBe(0o700);
      }

      const discovered = handoffArtifact.discoverArtifacts({
        targetRepo: target,
        keywords: 'next-area',
        limit: 1,
      });
      expect(discovered.status).toBe('discovered');
      expect(discovered.reason_code).toBe('candidates-found');
      expect(discovered.candidates).toHaveLength(1);
      expect(discovered.candidates[0]).toEqual(expect.objectContaining({
        title: 'Next area handoff',
        summary: 'Preserves verified context for a fresh session.',
        resume_focus: 'Choose and plan the next coherent area.',
      }));
      expect(discovered.candidates[0]).not.toHaveProperty('body');
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
    }
  });

  test('rejects unsafe payload paths and symlinked managed roots without writing artifacts', () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-handoff-unsafe-'));
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-handoff-outside-'));
    const input = path.join(target, 'payload.json');

    try {
      const unsafe = payload(target);
      unsafe.source_refs = ['../outside.md'];
      fs.writeFileSync(input, JSON.stringify(unsafe), { mode: 0o600 });
      expect(() => handoffArtifact.writeArtifact({ inputPath: input, targetRepo: target }))
        .toThrow('repository-relative path');

      unsafe.source_refs = ['https://example.com/handoff.md'];
      fs.writeFileSync(input, JSON.stringify(unsafe), { mode: 0o600 });
      expect(() => handoffArtifact.writeArtifact({ inputPath: input, targetRepo: target }))
        .toThrow('repository-relative path');

      fs.symlinkSync(outside, path.join(target, '.spec-first'));
      fs.writeFileSync(input, JSON.stringify(payload(target)), { mode: 0o600 });
      expect(() => handoffArtifact.writeArtifact({ inputPath: input, targetRepo: target }))
        .toThrow('traverses a symlink');
      expect(fs.readdirSync(outside)).toEqual([]);
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  test('discovery stops reading at metadata boundaries and retains unindexed candidates', () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-handoff-metadata-'));
    const input = path.join(target, 'payload.json');
    try {
      fs.writeFileSync(input, JSON.stringify(payload(target)));
      const written = handoffArtifact.writeArtifact({ inputPath: input, targetRepo: target });
      const directory = path.dirname(path.join(target, written.artifact_path));
      fs.rmSync(path.join(target, written.artifact_path));
      const prefixes = {
        'plain.md': '# Plain handoff\n',
        'indexed.md': '---\ntitle: "Indexed"\n---\n',
        'crlf.md': '---\r\ntitle: "CRLF"\r\n---\r\n',
        'yaml.md': '---\ntitle: Bare YAML\n---\n',
        'long.md': `---\n${'title: "Long"\n'.repeat(63)}`,
        'bytes.md': `---\n${'x'.repeat(16 * 1024 - 4)}`,
      };
      for (const [name, prefix] of Object.entries(prefixes)) {
        fs.writeFileSync(path.join(directory, name), `${prefix}PRIVATE_BODY_SENTINEL\n`);
      }
      const originalRead = fs.readSync;
      const readChunks = [];
      const spy = jest.spyOn(fs, 'readSync').mockImplementation((fd, buffer, offset, length, position) => {
        const count = originalRead(fd, buffer, offset, length, position);
        readChunks.push(buffer.subarray(offset, offset + count).toString());
        return count;
      });
      let result;
      try {
        result = handoffArtifact.discoverArtifacts({ targetRepo: target, limit: 10 });
      } finally {
        spy.mockRestore();
      }
      expect(readChunks.join('')).not.toContain('PRIVATE_BODY_SENTINEL');
      expect(result.candidates).toHaveLength(6);
      expect(result.candidates.find((entry) => entry.title === 'Indexed').indexed).toBe(true);
      expect(result.candidates.find((entry) => entry.title === 'CRLF').indexed).toBe(true);
      for (const name of ['plain.md', 'long.md', 'bytes.md', 'yaml.md']) {
        expect(result.candidates.find((entry) => entry.artifact_path.endsWith(name)).indexed).toBe(false);
      }
      expect(result.candidates.every((entry) => !Object.hasOwn(entry, 'body'))).toBe(true);
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
    }
  });

  test('an explicit discovery folder is bounded and never follows symlink candidates', () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-handoff-folder-'));
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-handoff-foreign-'));
    try {
      fs.writeFileSync(path.join(outside, 'selected-notes.md'), '# Untyped notes\nprivate body');
      fs.symlinkSync(path.join(outside, 'selected-notes.md'), path.join(outside, 'linked.md'));
      const result = handoffArtifact.run(['discover', '--target-repo', target, '--source-dir', outside, '--keywords', 'selected']);
      expect(result.status).toBe('discovered');
      expect(result.candidates).toEqual([expect.objectContaining({
        artifact_path: path.join(outside, 'selected-notes.md'),
        indexed: false,
      })]);
      expect(result.searched_root).toBe(outside);
      expect(fs.existsSync(path.join(target, '.spec-first'))).toBe(false);
      expect(handoffArtifact.run(['discover', '--target-repo', target, '--source-dir']).status).toBe('rejected');
      expect(handoffArtifact.run(['write', '--target-repo', target, '--source-dir', outside]).status).toBe('rejected');
      const linkedRoot = path.join(target, 'linked-root');
      fs.symlinkSync(outside, linkedRoot);
      expect(handoffArtifact.run(['discover', '--target-repo', target, '--source-dir', linkedRoot]).reason_code).toBe('source-directory-unsafe');
      // 不存在的 --source-dir（拼写错误/已被清理）同样按 source-directory-structured 拒绝，而非裸 ENOENT。
      expect(handoffArtifact.run([
        'discover', '--target-repo', target, '--source-dir', path.join(target, 'never-existed'),
      ]).reason_code).toBe('source-directory-unsafe');
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  test('discovery reports an entry cap without reading beyond it', () => {
    const target = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-handoff-cap-'));
    try {
      for (let index = 0; index < 205; index += 1) {
        fs.writeFileSync(path.join(target, `${index}.md`), '# Notes\n');
      }
      const result = handoffArtifact.discoverArtifacts({ targetRepo: target, sourceDir: target, limit: 1000 });
      expect(result.scanned_entries).toBe(200);
      expect(result.scan_truncated).toBe(true);
      expect(result.candidates).toHaveLength(20);
      expect(result.candidates.every((entry) => entry.indexed === false)).toBe(true);
    } finally {
      fs.rmSync(target, { recursive: true, force: true });
    }
  });

  test('projects the complete standalone package to every supported host', () => {
    for (const platform of getSupportedPlatforms()) {
      const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), `spec-handoff-${platform}-`));
      try {
        const adapter = getAdapter(platform);
        const { plan, syncedAssets } = plugin.planBundledAssetSync(projectRoot, adapter);
        const expectedPaths = [
          'SKILL.md',
          'references/artifact-contract.md',
          'references/create.md',
          'references/resume.md',
          'scripts/handoff-artifact.cjs',
        ].map((relativePath) => path.posix.join(
          adapter.skillsRoot.replace(/\\/g, '/'),
          'spec-handoff',
          relativePath,
        ));

        expect(syncedAssets.skills).toContain('spec-handoff');
        expect(syncedAssets.workflowSkills).not.toContain('spec-handoff');
        expect(syncedAssets.internalSkills).not.toContain('spec-handoff');
        for (const expectedPath of expectedPaths) {
          expect(plan.operations.find((operation) => operation.path === expectedPath)).toBeDefined();
        }
        expect(plan.operations.some((operation) => operation.path.includes('/spec-handoff/evals/')))
          .toBe(false);
      } finally {
        fs.rmSync(projectRoot, { recursive: true, force: true });
      }
    }
  });
});

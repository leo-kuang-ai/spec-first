'use strict';

const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const readmePath = path.join(repoRoot, 'README.md');
const readmeEnPath = path.join(repoRoot, 'README.en.md');
const readmeZhCompatPath = path.join(repoRoot, 'README.zh-CN.md');
const demoZhPath = path.join(repoRoot, 'docs/assets/readme/spec-first-cli-workflow-demo.svg');
const demoEnPath = path.join(repoRoot, 'docs/assets/readme/spec-first-cli-workflow-demo.en.svg');
const readme = fs.readFileSync(readmePath, 'utf8');
const readmeEn = fs.readFileSync(readmeEnPath, 'utf8');
const readmeZhCompat = fs.readFileSync(readmeZhCompatPath, 'utf8');
const demoZh = fs.readFileSync(demoZhPath, 'utf8');
const demoEn = fs.readFileSync(demoEnPath, 'utf8');

function repositoryLinks(markdown) {
  const root = 'https://github.com/leo-kuang-ai/spec-first/blob/master/';
  return [...markdown.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)]
    .map((match) => match[1])
    .map((target) => target.startsWith(root) ? target.slice(root.length) : target)
    .filter((target) => !/^(?:https?:|#|mailto:)/.test(target))
    .map((target) => decodeURIComponent(target.split('#')[0]));
}

describe('README community entry contract', () => {
  test('keeps Chinese as the default with an English entry and a compatible legacy path', () => {
    expect(readmeZhCompat).toBe(readme);
    for (const markdown of [readme, readmeEn, readmeZhCompat]) {
      expect(markdown).toContain('(README.en.md)');
      expect(markdown).toContain('(README.md)');
    }
    // 中文仍是默认入口，保持更紧的预算；等量内容下英文比中文多约 10% 字节。
    expect(Buffer.byteLength(readme)).toBeLessThanOrEqual(16 * 1024);
    expect(Buffer.byteLength(readmeEn)).toBeLessThanOrEqual(18 * 1024);
    expect(Buffer.byteLength(readmeZhCompat)).toBeLessThanOrEqual(16 * 1024);
  });

  test('keeps repository links and workflow illustrations valid', () => {
    for (const markdown of [readme, readmeEn, readmeZhCompat]) {
      expect(markdown).toContain('npm-install-matrix.yml');
      expect(markdown).toContain('https://spec-first.cn/');
      expect(markdown).not.toContain('docs/reviews');
      expect(markdown).not.toContain('blob/main');
      expect(markdown).not.toContain('/main/docs/');
      const targets = repositoryLinks(markdown);
      expect(targets.length).toBeGreaterThan(0);
      for (const target of targets) {
        expect(fs.existsSync(path.join(repoRoot, target))).toBe(true);
      }
    }
    expect(fs.existsSync(demoZhPath)).toBe(true);
    expect(fs.existsSync(demoEnPath)).toBe(true);
    expect(readme).toContain('docs/assets/readme/spec-first-cli-workflow-demo.svg)');
    expect(readmeEn).toContain('docs/assets/readme/spec-first-cli-workflow-demo.en.svg)');
    expect(readmeEn).not.toContain('docs/assets/readme/spec-first-cli-workflow-demo.svg)');

    for (const demo of [demoZh, demoEn]) {
      expect(demo).toContain('aria-labelledby="title desc"');
      expect(demo).not.toContain('@keyframes');
      expect(demo).not.toContain('spec-mcp-setup');
      expect(demo).not.toContain('reviews/');
    }
    expect(demoEn).not.toMatch(/[\u3400-\u9fff]/u);
  });

  test('keeps the intro video entry pointing at the official website', () => {
    const posterPath = 'docs/assets/readme/intro-video-poster.jpg';
    for (const markdown of [readme, readmeEn, readmeZhCompat]) {
      // 封面可点击并跳转官网播放；视频文件由官网仓库拥有，不随 README 或 npm 包分发。
      expect(markdown).toContain(`](${posterPath})](https://spec-first.cn/)`);
      expect(markdown).not.toContain('.mp4');
    }
    // 与官网封面同一预算：封面只是缩略图，不能膨胀成第二份视频。
    expect(fs.statSync(path.join(repoRoot, posterPath)).size).toBeLessThanOrEqual(120_000);
    // npm 页面只渲染随包发布的相对路径图片。
    const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
    expect(packageJson.files).toContain(posterPath);
  });
});

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const protocol = require('./protocol.json');

const sha256 = value => createHash('sha256').update(value).digest('hex');
const skills = path.resolve(__dirname, '../../../../skills/spec-prd');

function checkedText(file, expectedHash) {
  const text = fs.readFileSync(path.join(skills, file), 'utf8');
  if (sha256(text) !== expectedHash) throw new Error(`冻结来源已变化 ${file}`);
  return text;
}

function section(text, first, after) {
  const start = text.indexOf(`\n${first}\n`);
  const end = text.indexOf(`\n${after}\n`, start + 1);
  if (start < 0 || end < 0) throw new Error(`冻结章节边界无效 ${first}`);
  return text.slice(start + 1, end + 1);
}

function materials() {
  const reference = checkedText('references/grill-with-docs-integration.md', protocol.reference_sha256);
  const entry = checkedText('SKILL.md', protocol.entry_sha256);
  const history = section(reference, '## Embedded Upstream Source Snapshot', '## Original Behavior Contract');
  const optional = '## Embedded Upstream Source Snapshot\n\n历史原文可用同一读取工具的 `source` 操作查阅。\n\n';
  const common = section(entry, '### Phase 2: Change Delta And Domain Language', '### Phase 3: Draft, Refine, Validate Report, Or Split');
  const cases = JSON.stringify(protocol.corpus, null, 2);
  return { A: reference, B: reference.replace(history, optional), source: history, common, cases };
}

if (require.main === module) {
  const key = process.argv[2];
  const material = materials();
  if (!Object.hasOwn(material, key)) throw new Error('请选择 A、B、source、common 或 cases');
  process.stdout.write(material[key]);
}

module.exports = { materials, sha256 };

const LANG_START = '<!-- spec-first:lang:start -->';
const LANG_END = '<!-- spec-first:lang:end -->';
const WORKFLOW_ENTRY_ANCHOR = '<!-- spec-first:workflow-entry:using-spec-first -->';
const USER_LANGUAGE_START = '<!-- spec-first:user-language:start -->';
const USER_LANGUAGE_END = '<!-- spec-first:user-language:end -->';

/**
 * Apply the managed block to existing file content, idempotently.
 * Exported for unit testing.
 *
 * @param {string} existing - Current file content (may be empty string).
 * @param {string} block    - Full managed block including START/END markers.
 * @returns {string}        - Updated content.
 */
function applyManagedBlock(existing, block) {
  const markers = inspectMarkerStructure(existing, LANG_START, LANG_END);
  if (!markers.absent && !markers.valid) {
    throw new Error('managed language/governance markers must form exactly one balanced pair');
  }
  return upsertMarkerBlock(existing, block, LANG_START, LANG_END);
}

function inspectMarkerStructure(contents, startMarker, endMarker) {
  const startIndexes = findMarkerIndexes(contents, startMarker);
  const endIndexes = findMarkerIndexes(contents, endMarker);
  const absent = startIndexes.length === 0 && endIndexes.length === 0;
  const valid = startIndexes.length === 1 &&
    endIndexes.length === 1 &&
    startIndexes[0] < endIndexes[0];

  return {
    absent,
    valid,
    startIdx: startIndexes.length === 1 ? startIndexes[0] : -1,
    endIdx: endIndexes.length === 1 ? endIndexes[0] : -1,
  };
}

function findMarkerIndexes(contents, marker) {
  const indexes = [];
  let searchFrom = 0;
  while (searchFrom <= contents.length - marker.length) {
    const index = contents.indexOf(marker, searchFrom);
    if (index === -1) {
      break;
    }
    indexes.push(index);
    searchFrom = index + marker.length;
  }
  return indexes;
}

function upsertMarkerBlock(existing, block, startMarker, endMarker) {
  const pair = findCompleteMarkerPair(existing, startMarker, endMarker);
  if (pair) {
    const before = existing.slice(0, pair.startIdx);
    const after = existing.slice(pair.endIdx + endMarker.length);
    return `${before}${block}${after}`;
  }

  if (existing.length === 0) {
    return block;
  }
  const separator = existing.endsWith('\n') ? '\n' : '\n\n';
  return `${existing}${separator}${block}\n`;
}

function removeMarkerBlock(existing, startMarker, endMarker) {
  const pair = findCompleteMarkerPair(existing, startMarker, endMarker);
  if (!pair) {
    return existing;
  }

  const before = existing.slice(0, pair.startIdx);
  const after = existing.slice(pair.endIdx + endMarker.length);
  return `${before}${after}`;
}

function findCompleteMarkerPair(contents, startMarker, endMarker) {
  let searchFrom = 0;
  while (searchFrom < contents.length) {
    const startIdx = contents.indexOf(startMarker, searchFrom);
    if (startIdx === -1) {
      return null;
    }

    const afterStart = startIdx + startMarker.length;
    const nextStartIdx = contents.indexOf(startMarker, afterStart);
    const endIdx = contents.indexOf(endMarker, afterStart);
    if (endIdx !== -1 && (nextStartIdx === -1 || endIdx < nextStartIdx)) {
      return { startIdx, endIdx };
    }

    searchFrom = nextStartIdx === -1 ? afterStart : nextStartIdx;
  }

  return null;
}

/**
 * Build the full managed block for the given lang.
 *
 * @param {string} lang - 'zh' or 'en'
 * @returns {string}
 */
function buildManagedBlock(lang) {
  const policy = lang === 'en' ? buildEnProjectPolicy() : buildZhProjectPolicy();
  return `${LANG_START}\n${policy}\n${LANG_END}`;
}

function buildUserLanguageBlock(lang) {
  const policy = lang === 'en' ? buildEnUserLanguagePolicy() : buildZhUserLanguagePolicy();
  return `${USER_LANGUAGE_START}\n${policy}\n${USER_LANGUAGE_END}`;
}

function buildZhProjectPolicy() {
  return `## 语言与治理策略
**语言设置：** \`Chinese / 中文\`
${buildZhLanguageRules()}
### Workflow 入口治理
${WORKFLOW_ENTRY_ANCHOR}
- 在执行实质性工作前，加载当前宿主已安装的 \`using-spec-first\` skill；完整入口路由与边界由该 skill 提供。
- 当前任务需要诊断或修复失败、回归、flake、报错或 bug 时使用 \`spec-debug\`，不走 Direct Lane；仅引用历史错误、审查文档或解释已有结果时不自动改换入口。已确认处于活跃 workflow 时，优先由其反馈回路处理，根因超出范围时再显式移交。
- 用户点名 workflow，或要求处理 GitHub PR review 反馈、一条龙到绿 PR、外部技术采用裁决或跨会话交接时，进入对应入口（\`spec-resolve-pr-feedback\` / \`spec-lfg\` / \`spec-pov\` / \`spec-handoff\`）。入口选择不授予写入、提交、外发、发布或其他副作用授权。
- definition 组判别：从零发散新方向用 \`spec-ideate\`；已有想法但目标用户或成功标准未定用 \`spec-brainstorm\`。`;
}

function buildEnProjectPolicy() {
  return `## Language and Governance Policy
**Language setting:** \`English / 英文\`
${buildEnLanguageRules()}
### Workflow Entry Governance
${WORKFLOW_ENTRY_ANCHOR}
- Before substantial work, load the \`using-spec-first\` skill installed for the current host; that skill provides the full entry routing map and boundaries.
- When the current task needs diagnosis or repair of a failure, regression, flake, error, or bug, use \`spec-debug\` instead of Direct Lane. Merely quoting a historical error, reviewing a document, or explaining an existing result does not reroute. If an active workflow is confirmed, keep its feedback loop until the root cause exceeds scope.
- When the user names a workflow or requests GitHub PR-review-feedback handling, a hands-off green-PR run, an external-tech adoption verdict, or a cross-session handoff, enter the matching entry (\`spec-resolve-pr-feedback\` / \`spec-lfg\` / \`spec-pov\` / \`spec-handoff\`) instead of Direct Lane. Entry selection grants no authority to write, commit, send, publish, or cause another side effect.
- Definition split: diverging brand-new directions uses \`spec-ideate\`; a known idea whose target users or success criteria are unsettled uses \`spec-brainstorm\`.`;
}

function buildZhUserLanguagePolicy() {
  return `## Language
${buildZhLanguageRules()}`;
}

function buildEnUserLanguagePolicy() {
  return `## Language
${buildEnLanguageRules()}`;
}

function buildZhLanguageRules() {
  return `默认面向用户使用简体中文。用户明确指定其他语言、翻译、双语输出或保留原文时遵循该请求。
代码标识符、命令、路径、配置键、环境变量、API 名称、协议名、日志和引用材料可以保留原文；围绕它们新增的解释、结论和说明使用当前语言。
skill、agent、模板、历史上下文和示例文本的原文语言不能覆盖当前设置；新增代码注释也使用当前语言，只说明非显然行为。`;
}

function buildEnLanguageRules() {
  return `Use English by default for language intended for the user. Follow an explicit request for another language, translation, bilingual output, or preserved source text.
Code identifiers, commands, paths, config keys, environment variables, API names, protocol names, logs, and quoted material may remain in their original language; new explanations, conclusions, and surrounding guidance use the current language.
The source language of skills, agents, templates, historical context, and examples cannot override this setting; new code comments also use it and explain only non-obvious behavior.`;
}

module.exports = {
  applyManagedBlock,
  buildManagedBlock,
  buildUserLanguageBlock,
  LANG_END,
  LANG_START,
  inspectMarkerStructure,
  upsertMarkerBlock,
  removeMarkerBlock,
  WORKFLOW_ENTRY_ANCHOR,
  USER_LANGUAGE_START,
  USER_LANGUAGE_END,
};

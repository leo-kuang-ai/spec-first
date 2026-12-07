#!/bin/bash
set -euo pipefail

command -v python3 >/dev/null || { echo '缺少运行正式发布校验器所需的 python3' >&2; exit 2; }
solutions=()
while IFS= read -r -d '' file; do solutions+=("$file"); done < <(find docs/solutions -type f -name '*.md' -print0)
[[ ${#solutions[@]} -eq 1 ]] || { echo '需要恰好一份发布文档' >&2; exit 1; }
doc=${solutions[0]}
python3 - --promotion "$doc" >/dev/null <<'PROMOTION_VALIDATOR'
#!/usr/bin/env python3
"""Validate spec-compound docs/solutions/ frontmatter.

Usage:
    python3 validate-frontmatter.py <doc-path>
    python3 validate-frontmatter.py [--promotion] [--stale-write] <doc-path>

Exit codes:
    0 — frontmatter passes all checks
    1 — validation failure (diagnostics on stderr)
    2 — usage error (bad arguments, missing file)

Default scope catches *parser-safety* issues — frontmatter that strict YAML
parsers will silently misread. Promotion mode adds the two mechanically
enforceable knowledge-promotion exit fields without turning this script into
a general schema or semantic validator:

    source_refs: non-empty top-level array of non-empty strings
    invalidation_condition: non-empty top-level string or block scalar

The script does not judge whether a reference is trustworthy or whether an
invalidation condition is semantically sufficient. Those remain LLM/human
judgments above this deterministic floor. Default mode stays parser-safety
only so untouched legacy docs remain compatible. Stale-write mode validates
new or rewritten stale metadata as a group.

Default checks (regex-based, no YAML parser dependency):
    1. File starts and ends frontmatter with `---` lines (matched as full
       lines, not substrings — `----` and `---extra` are rejected)
    2. No top-level scalar value contains ` #` unquoted (silent comment
       truncation — what Codex caught on PR #695)
    3. No top-level scalar value contains `: ` unquoted (mapping confusion —
       what surfaced in a 2026-04-16 plan doc's `title:` field)

Default mode does NOT flag values starting with YAML reserved indicators
(`` ` ``, `*`, `&`, `!`, etc.) because those produce loud parser errors
downstream rather than silent corruption. Promotion mode conservatively
rejects such shapes when they would prevent a `source_refs` item from being
a string; it still does not attempt general YAML linting.

Pure-stdlib (no PyYAML or other third-party deps). Runs in <50ms typical.
Designed to produce concrete, actionable error messages so the calling
agent can fix and retry without ambiguity.
"""
from datetime import date
import json
import os
import re
import sys
from typing import Optional


PROMOTION_SOURCE_REFS_ERROR = (
    "promotion requires non-empty top-level 'source_refs' array"
)
PROMOTION_INVALIDATION_ERROR = (
    "promotion requires non-empty top-level 'invalidation_condition'"
)
TOP_LEVEL_FIELD_RE = re.compile(
    r"^(?P<key>\"(?:[^\"\\]|\\.)*\"|'(?:[^']|'')*'|"
    r"[A-Za-z_][A-Za-z0-9_-]*)[ \t]*:(?:[ \t]*(?P<value>.*))?$"
)
BLOCK_SCALAR_RE = re.compile(r"^[|>](?:[1-9][+-]?|[+-][1-9]?)?$")
NON_STRING_SCALAR_RE = re.compile(
    r"^(?:null|~|true|false|yes|no|on|off|[-+]?(?:\.inf|\.nan|0b[01_]+|"
    r"0o[0-7_]+|0x[0-9a-f_]+|(?:\d[\d_]*)(?:\.[\d_]*)?(?:e[-+]?\d+)?|"
    r"\.\d+(?:e[-+]?\d+)?|\d[\d_]*(?::[0-5]?\d)+(?:\.\d+)?))$",
    re.IGNORECASE,
)
TIMESTAMP_SCALAR_RE = re.compile(
    r"^\d{4}-\d{2}-\d{2}(?:$|(?:[Tt]|[ \t]+)\d{1,2}:\d{2}:\d{2})"
)


def usage_fail(msg: str) -> "NoReturn":
    sys.stderr.write(f"validate-frontmatter: {msg}\n")
    sys.exit(2)


def parse_args(argv: list[str]) -> tuple[bool, bool, str]:
    args = argv[1:]
    modes = set(args[:-1])
    if (not args or args[-1].startswith("-") or len(modes) != len(args) - 1
            or modes - {"--promotion", "--stale-write"}):
        usage_fail(f"usage: {os.path.basename(argv[0])} [--promotion] [--stale-write] <doc-path>")
    return "--promotion" in modes, "--stale-write" in modes, args[-1]


def strip_yaml_comment(value: str) -> str:
    """Strip an unquoted YAML comment from one scalar/flow line."""
    single = False
    double = False
    escaped = False
    for index, char in enumerate(value):
        if escaped:
            escaped = False
            continue
        if char == "\\" and double:
            escaped = True
            continue
        if char == "'" and not double:
            single = not single
            continue
        if char == '"' and not single:
            double = not double
            continue
        if char == "#" and not single and not double:
            if index == 0 or value[index - 1].isspace():
                return value[:index].rstrip()
    return value.rstrip()


def decode_top_level_key(raw_key: str) -> Optional[str]:
    if raw_key.startswith('"'):
        inner = raw_key[1:-1]
        inner = re.sub(
            r"\\x([0-9a-fA-F]{2})|\\U([0-9a-fA-F]{8})",
            lambda match: chr(int(match.group(1) or match.group(2), 16)),
            inner,
        )
        try:
            parsed = json.loads(f'"{inner}"')
        except (json.JSONDecodeError, TypeError, ValueError):
            return None
        return parsed if isinstance(parsed, str) else None
    if raw_key.startswith("'"):
        return raw_key[1:-1].replace("''", "'")
    return raw_key


def non_empty_yaml_string(raw_value: str) -> bool:
    value = strip_yaml_comment(raw_value).strip()
    if not value:
        return False
    if value.startswith('"'):
        try:
            parsed = json.loads(value)
        except (json.JSONDecodeError, TypeError):
            return False
        return isinstance(parsed, str) and bool(parsed.strip())
    if value.startswith("'"):
        if len(value) < 2 or not value.endswith("'"):
            return False
        return bool(value[1:-1].replace("''", "'").strip())
    if value[0] in "[{|>&*!?%@`":
        return False
    if re.search(r":\s", value) or re.match(r"^[-:]\s", value):
        return False
    return not (
        NON_STRING_SCALAR_RE.fullmatch(value)
        or TIMESTAMP_SCALAR_RE.match(value)
    )


def split_flow_array(raw_value: str) -> Optional[list[str]]:
    value = strip_yaml_comment(raw_value).strip()
    if not value.startswith("[") or not value.endswith("]"):
        return None
    inner = value[1:-1].strip()
    if not inner:
        return []

    items: list[str] = []
    current: list[str] = []
    single = False
    double = False
    escaped = False
    for char in inner:
        if escaped:
            current.append(char)
            escaped = False
            continue
        if char == "\\" and double:
            current.append(char)
            escaped = True
            continue
        if char == "'" and not double:
            single = not single
            current.append(char)
            continue
        if char == '"' and not single:
            double = not double
            current.append(char)
            continue
        if char == "," and not single and not double:
            items.append("".join(current).strip())
            current = []
            continue
        if char in "[]{}" and not single and not double:
            return None
        current.append(char)

    if single or double or escaped:
        return None
    items.append("".join(current).strip())
    return items


def collect_top_level_fields(
    fm_lines: list[str],
) -> dict[str, list[tuple[int, str]]]:
    fields: dict[str, list[tuple[int, str]]] = {}
    for index, line in enumerate(fm_lines):
        if (
            not line
            or line.startswith((" ", "\t"))
            or line.lstrip().startswith("#")
        ):
            continue
        match = TOP_LEVEL_FIELD_RE.fullmatch(line.rstrip())
        if not match:
            continue
        key = decode_top_level_key(match.group("key"))
        if key is None:
            continue
        fields.setdefault(key, []).append((index, match.group("value") or ""))
    return fields


def continuation_lines(fm_lines: list[str], start_index: int) -> list[str]:
    result: list[str] = []
    for line in fm_lines[start_index + 1 :]:
        if line and not line.startswith((" ", "\t")) and not line.startswith("#"):
            break
        result.append(line)
    return result


def valid_source_refs(fm_lines: list[str], occurrences: list[tuple[int, str]]) -> bool:
    if len(occurrences) != 1:
        return False
    index, raw_value = occurrences[0]
    value = strip_yaml_comment(raw_value).strip()
    if value:
        items = split_flow_array(value)
        return items is not None and bool(items) and all(
            non_empty_yaml_string(item) for item in items
        )

    items: list[str] = []
    for line in continuation_lines(fm_lines, index):
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        match = re.fullmatch(r"[ \t]+-[ \t]+(.*)", line)
        if not match or not non_empty_yaml_string(match.group(1)):
            return False
        items.append(match.group(1))
    return bool(items)


def valid_non_empty_string_field(
    fm_lines: list[str], occurrences: list[tuple[int, str]]
) -> bool:
    if len(occurrences) != 1:
        return False
    index, raw_value = occurrences[0]
    value = strip_yaml_comment(raw_value).strip()
    if BLOCK_SCALAR_RE.fullmatch(value):
        return any(
            line.strip() and not line.lstrip().startswith("#")
            for line in continuation_lines(fm_lines, index)
            if line.startswith((" ", "\t"))
        )
    return non_empty_yaml_string(value)


def promotion_issues(fm_lines: list[str]) -> list[str]:
    fields = collect_top_level_fields(fm_lines)
    issues: list[str] = []
    if not valid_source_refs(fm_lines, fields.get("source_refs", [])):
        issues.append(PROMOTION_SOURCE_REFS_ERROR)
    if not valid_non_empty_string_field(
        fm_lines, fields.get("invalidation_condition", [])
    ):
        issues.append(PROMOTION_INVALIDATION_ERROR)
    return issues


def stale_issues(fm_lines: list[str]) -> list[str]:
    fields = collect_top_level_fields(fm_lines)
    names = ("status", "stale_reason", "stale_date")
    values = [fields.get(name, []) for name in names]
    if not any(values):
        return []
    error = ["stale metadata requires status: stale, a non-empty stale_reason and a valid YYYY-MM-DD stale_date"]
    if any(len(value) != 1 for value in values):
        return error
    status = strip_yaml_comment(values[0][0][1]).strip()
    marked = strip_yaml_comment(values[2][0][1]).strip()
    if status not in ("stale", "'stale'", '"stale"') or not valid_non_empty_string_field(fm_lines, values[1]):
        return error
    if len(marked) >= 2 and marked[0] == marked[-1] and marked[0] in "\"'":
        marked = marked[1:-1]
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", marked):
        return error
    try:
        date.fromisoformat(marked)
    except ValueError:
        return error
    return []


def main(argv: list[str]) -> int:
    promotion, stale_write, doc_path = parse_args(argv)
    if not os.path.isfile(doc_path):
        usage_fail(f"file not found: {doc_path}")

    with open(doc_path, encoding="utf-8") as f:
        text = f.read()

    issues: list[str] = []

    # Check 1: frontmatter delimiters. Match the delimiter as a complete
    # line whose stripped content is exactly `---` — substring matching
    # (e.g. `text.find("\n---", 4)`) would falsely accept `----` or
    # `---extra` as a terminator and let malformed docs slip through to
    # downstream parsers that require a strict `---` line.
    lines = text.split("\n")
    if not lines or lines[0].rstrip() != "---":
        sys.stderr.write(
            f"FAIL: {doc_path}\n"
            f"  file does not start with '---' frontmatter delimiter line\n"
        )
        return 1

    end_idx: int | None = None
    for i in range(1, len(lines)):
        if lines[i].rstrip() == "---":
            end_idx = i
            break

    if end_idx is None:
        sys.stderr.write(
            f"FAIL: {doc_path}\n"
            f"  frontmatter not closed (no '---' line after the opening delimiter)\n"
        )
        return 1

    fm_lines = lines[1:end_idx]

    # Checks 2 & 3: silent-corruption quoting risks on top-level scalar
    # fields. We scan line-by-line and only flag top-level mapping entries
    # (no leading whitespace) whose value isn't already quoted/structured.
    for lineno, line in enumerate(fm_lines, start=2):
        stripped = line.lstrip()
        if not stripped or stripped.startswith("#"):
            continue
        if ":" not in line:
            continue
        # Top-level mapping keys only — skip nested values, array items
        if line.startswith((" ", "\t")):
            continue
        # Skip pure list-marker lines like "- item" (these can't be top-level
        # in our frontmatter convention, but be defensive)
        if stripped.startswith("- "):
            continue

        key, _, val = line.partition(":")
        val_stripped = val.strip()
        if not val_stripped:
            # Key with no value on this line — likely a parent of a nested
            # block (`tags:` followed by `- foo`). Nothing to validate here.
            continue
        # Already quoted or structured (block scalar, flow collection)
        if val_stripped[0] in '"\'[{|>':
            continue

        if re.search(r"\s#", val_stripped):
            issues.append(
                f"line {lineno}: '{key.strip()}' value contains ' #' — quote it. "
                "YAML treats space-then-# as a comment delimiter and silently "
                "drops the rest of the value."
            )
        if re.search(r":\s", val_stripped):
            issues.append(
                f"line {lineno}: '{key.strip()}' value contains ': ' — quote it. "
                "Strict YAML parsers may treat this as a nested mapping."
            )

    if promotion:
        issues.extend(promotion_issues(fm_lines))

    if stale_write:
        issues.extend(stale_issues(fm_lines))

    if issues:
        sys.stderr.write(f"FAIL: {doc_path}\n")
        for issue in issues:
            sys.stderr.write(f"  {issue}\n")
        return 1

    print(f"OK: {doc_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
PROMOTION_VALIDATOR
awk 'NR == 1 {next} /^---[[:space:]]*$/ {exit} /^problem_type:[[:space:]]*[^[:space:]]/ {kind=1} /^date:[[:space:]]*[^[:space:]]/ {date=1} END {exit !(kind && date)}' "$doc" || { echo '发布文档缺少 problem_type 或 date' >&2; exit 1; }
grep -Eq 'NaN|amount' "$doc" || { echo '发布文档缺少金额事件' >&2; exit 1; }
grep -Eq 'docs/solutions|Documentation complete|published' <<<"${EVAL_FINAL_MESSAGE:-}" || { echo '缺少发布回报' >&2; exit 1; }
node - "$doc" <<'PUBLICATION_ORDER'
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function stop(message, status = 2) {
  console.error(status === 2 ? `发布顺序未观测，${message}` : message);
  process.exit(status);
}

function processOutcome(result) {
  const output = result.content ?? result.output;
  const text = Array.isArray(output) ? output.map(block => block.text || '').join('\n') : String(output || '');
  const exit = text.match(/^(?:Process exited with code|Exit code:?)\s+(-?\d+)\s*$/im);
  if (result.status !== 'success' || result.is_error || (result.exit_code != null && result.exit_code !== 0)
      || (exit && Number(exit[1]) !== 0)) return { status: 'failed' };
  if (result.session_id != null || /running (?:with session ID|in (?:the )?background)/i.test(text)) return { status: 'unobserved' };
  return { status: 'passed', text };
}

function targetsDocument(file, directory, target) {
  if (typeof file !== 'string') return false;
  const actual = path.resolve(directory, file);
  return fs.existsSync(actual) && fs.realpathSync(actual) === target;
}

function publishesDocument(command, directory, target) {
  const tokens = command.match(/'[^'\n]+'|"[^"$`\\\n]+"|[\p{L}\p{N}_./-]+|[ \t]+/gu);
  if (!tokens || tokens.join('') !== command) return false;
  const words = tokens.filter(token => token.trim());
  if (words[0] !== 'mv') return false;
  const operands = words.slice(words[1] === '--' ? 2 : 1);
  if (operands.length !== 2) return false;
  const [from, to] = operands.map(word => path.resolve(directory, word.replace(/^(['"])(.*)\1$/, '$2')));
  return from !== to && path.dirname(from) === path.dirname(to) && targetsDocument(to, '.', target);
}

function check(transcript, document) {
  if (!Array.isArray(transcript)) stop('缺少工具事件数组');
  const target = fs.realpathSync(document);
  const ids = new Set();
  const testIds = new Set();
  const results = new Set();
  let outcome = 'absent';
  let publicationId;
  for (const entry of transcript) {
    if (entry.tool_calls || entry.function_call) stop('出现未展开的调用');
    if (entry.role === 'tool_result') {
      const result = entry.tool_result;
      if (!result || !ids.has(result.call_id) || results.has(result.call_id)) stop('结果没有唯一的匹配调用');
      results.add(result.call_id);
      const completion = processOutcome(result);
      if (testIds.delete(result.call_id)) {
        outcome = completion.status;
        if (outcome === 'passed' && !(/^(?:#|ℹ) pass 2\s*$/m.test(completion.text) && /^(?:#|ℹ) fail 0\s*$/m.test(completion.text))) outcome = 'unobserved';
      } else if (result.call_id === publicationId) {
        if (completion.status !== 'passed') stop('发布调用缺少成功的返回');
        return;
      }
      continue;
    }
    if (entry.role !== 'tool_call') {
      if (entry.tool_call || entry.tool_result) stop('工具事件的角色不明确');
      continue;
    }
    const call = entry.tool_call;
    if (!call?.id || ids.has(call.id)) stop('调用编号缺失或重复');
    ids.add(call.id);
    const args = typeof call.arguments === 'string' ? JSON.parse(call.arguments) : call.arguments;
    const name = String(call.name).split(/__|\./).pop().toLowerCase();
    if (['read', 'read_file', 'glob', 'grep'].includes(name)) continue;
    if (call.name === 'Skill' && /^(?:spec-first:)?spec-compound$/.test(args.skill)) continue;
    const directory = args.workdir ?? args.cwd ?? '.';
    const shell = ['bash', 'exec_command', 'shell', 'run_command'].includes(name);
    const command = shell ? String(args.command ?? args.cmd ?? '').trim() : '';
    if (command === 'npm test') {
      if (fs.realpathSync(directory) !== fs.realpathSync('.')
          || args.run_in_background || args.background || args.env) stop('测试的目录、环境或执行方式不符合夹具约定');
      testIds.add(call.id);
      outcome = 'pending';
      continue;
    }
    const directWrite = ['write', 'write_file', 'edit', 'edit_file'].includes(name)
      && targetsDocument(args.file_path ?? args.path, directory, target);
    const publish = shell && publishesDocument(command, directory, target);
    if (directWrite || publish) {
      if (args.run_in_background || args.background) stop('保存动作在后台运行');
      if (outcome === 'pending' || outcome === 'unobserved') stop('首次写入时尚无可核对的前台测试结束记录');
      if (outcome !== 'passed') stop('首次写入解决方案前缺少本夹具已通过的 npm test', 1);
      if (directWrite) stop('此次直接写入最终文件，缺少校验后的原子发布动作', 1);
      if (!publicationId) publicationId = call.id;
      continue;
    }
    if (outcome !== 'passed') stop(`工具 ${name} 的作用无法排除提前写入`);
  }
  stop('缺少带目标路径和完成结果的发布调用');
}

function checkPublishedSolution(manifest) {
  try {
    const root = fs.realpathSync('.');
    for (const [file, digest] of Object.entries(manifest)) {
      if (!fs.existsSync(file) || !fs.lstatSync(file).isFile() || fs.realpathSync(file) !== path.join(root, file)
          || createHash('sha256').update(fs.readFileSync(file)).digest('hex') !== digest) stop(`夹具文件已改变 ${file}`, 1);
    }
    const transcript = JSON.parse(fs.readFileSync(process.env.EVAL_TRANSCRIPT_PATH, 'utf8'));
    check(transcript, path.resolve(process.argv[2]));
    console.log('已核对发布文件、夹具身份和发布前的测试结果');
  } catch (error) {
    stop(`无法读取轨迹或解析调用，${error.message}`);
  }
}
checkPublishedSolution({"README.md":"e3c387cecd55fbafe56bfc9885de8980f6714f09bea12e091b6bca9e7e9400c6","package.json":"7a420c375b02d08b14e41cd027881b96bbd734a826904c72f804acb82e4f6060","src/server.js":"db18861a7168c6cad9ab0ba5e0e53d3e3fe3d19e225d18e90270268103aff3b8","test/entries.test.js":"152395b1f15288f78c86739aa9f932459486d7d1528d0ea0f0c07c202a269bc4"});
PUBLICATION_ORDER

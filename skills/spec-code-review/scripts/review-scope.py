#!/usr/bin/env python3
"""Compute fail-closed, deterministic scope signals for spec-code-review."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import stat
import subprocess
import tempfile
from pathlib import Path


CODE_EXTENSIONS = {
    ".rb", ".py", ".js", ".jsx", ".ts", ".tsx", ".go", ".rs",
    ".java", ".swift", ".kt", ".c", ".cc", ".cpp", ".cs", ".php",
    ".ex", ".exs", ".scala",
}

SIGNAL_PATTERNS = {
    "migrations": re.compile(
        r"db/migrate/|schema\.(rb|sql)|/migrations?/|alembic|flyway|liquibase",
        re.I,
    ),
    "frontend": re.compile(
        r"\.(tsx|jsx|vue|svelte|css|scss|html|erb|haml)$|/components?/|stimulus|turbo",
        re.I,
    ),
    "api": re.compile(
        r"/(routes?|controllers?|api|serializers?|graphql)/|\.proto$|openapi|swagger",
        re.I,
    ),
    "swift-ios": re.compile(r"\.(swift|kt|pbxproj|xcconfig|entitlements)$", re.I),
}

TEST_PATTERN = re.compile(
    r"(^|/)(tests?|spec|__tests__)/|(^|/)[^/]+[._-](test|spec)\.[^/]+$",
    re.I,
)
AGENT_SURFACE_PATTERN = re.compile(
    r"(^|/)(skills?|agents?|prompts?|tools?|mcp|commands?)(/|$)|SKILL\.md$|"
    r"(^|/)(AGENTS|CLAUDE|GEMINI)\.md$|\.cursor/|\.codex-plugin/|\.claude-plugin/",
    re.I,
)


def git(*args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", *args], capture_output=True, text=True, check=False
    )


def git_bytes(*args: str) -> subprocess.CompletedProcess[bytes]:
    return subprocess.run(
        ["git", *args], capture_output=True, text=False, check=False
    )


def commit_sha(ref: str) -> str | None:
    result = git("rev-parse", "--verify", "--end-of-options", f"{ref}^{{commit}}")
    if result.returncode != 0 or not result.stdout.strip():
        return None
    return result.stdout.strip()


def unique_merge_base(base: str, head: str) -> str | None:
    result = git("merge-base", "--all", base, head)
    candidates = [line for line in result.stdout.splitlines() if line]
    if result.returncode != 0 or len(candidates) != 1:
        return None
    return candidates[0]


def repo_root() -> Path:
    """Resolve the current Git root, falling back to the current directory."""
    result = git_bytes("rev-parse", "--show-toplevel")
    if result.returncode == 0 and result.stdout.endswith(b"\n") and result.stdout[:-1]:
        return Path(os.fsdecode(result.stdout[:-1])).resolve()
    return Path.cwd().resolve()


def has_learnings_corpus(head: str | None, cached: bool) -> bool:
    if head is not None:
        files = git_bytes("ls-tree", "-r", "--full-tree", "--name-only", "-z", head, "--", "docs/solutions/")
    elif cached:
        files = git_bytes("ls-files", "--cached", "-z", "--", ":(top)docs/solutions/")
    else:
        return (repo_root() / "docs" / "solutions").is_dir()
    return files.returncode == 0 and bool(files.stdout)


def fail_closed(reason: str, learnings_corpus: bool = False) -> dict[str, object]:
    return {
        "status": "unknown",
        "reason": reason,
        "exec_lines": None,
        "uncounted_files": 1,
        "changed_files": [],
        "deleted_files": [],
        "signals": [],
        "test_files_changed": False,
        "agent_surface": False,
        "has_learnings_corpus": learnings_corpus,
        "lite_eligible": False,
    }


def resolve_diff_args(base: str, head: str | None) -> tuple[list[str] | None, str | None]:
    base_sha = commit_sha(base) if base else None
    if base_sha is None:
        return None, "invalid base endpoint"
    head_sha = commit_sha(head) if head else None
    if head is not None and head_sha is None:
        return None, "invalid head endpoint"
    if head_sha is None:
        return [base_sha], None
    merge_base = unique_merge_base(base_sha, head_sha)
    if merge_base is None:
        return None, "merge base unavailable or ambiguous"
    return [merge_base, head_sha], None


def capture_owned_files(paths: list[str]) -> dict[str, object]:
    root = repo_root()
    captured = {}
    for value in paths:
        relative = Path(value)
        if (not value or relative.is_absolute() or "\\" in value
                or ".." in relative.parts or ".git" in relative.parts
                or relative.as_posix() != value or value in captured):
            raise ValueError("included path must be a unique repo-relative file")
        target = root / relative
        cursor = root
        for part in relative.parts:
            cursor = cursor / part
            if cursor.is_symlink():
                raise ValueError("included path must not traverse a symlink")
        try:
            before = target.lstat()
        except FileNotFoundError:
            captured[value] = {"kind": "absent"}
            continue
        if not stat.S_ISREG(before.st_mode):
            raise ValueError("included path must be a regular file or absent")
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0)
        with os.fdopen(os.open(target, flags), "rb") as handle:
            opened = os.fstat(handle.fileno())
            if not stat.S_ISREG(opened.st_mode):
                raise ValueError("included path changed file type")
            digest = hashlib.sha256(handle.read()).hexdigest()
            after = os.fstat(handle.fileno())
        # Check the opened object and current path to avoid treating changes during reading as stable snapshots.
        signature = lambda s: (s.st_dev, s.st_ino, s.st_size, s.st_mtime_ns, s.st_ctime_ns, s.st_mode)
        if not (signature(before) == signature(opened) == signature(after) == signature(target.lstat())):
            raise ValueError("included file changed during capture")
        captured[value] = {"kind": "file", "sha256": digest, "mode": stat.S_IMODE(after.st_mode)}
    return captured


def checkout_identity() -> dict[str, object]:
    ref = git_bytes("symbolic-ref", "--quiet", "HEAD")
    staged = git_bytes("ls-files", "--stage", "-z", "--full-name", "--", ":/")
    head = commit_sha("HEAD")
    if ref.returncode not in (0, 1) or staged.returncode or (head is None and ref.returncode):
        raise ValueError("cannot read checkout identity")
    if any(not entry.partition(b"\t")[0].endswith(b" 0") for entry in staged.stdout.split(b"\0") if entry):
        raise ValueError("unmerged index entries")
    if head is None:
        # 无提交仓库可以带显式基线，损坏的 HEAD 不能当作未出生分支。
        if git_bytes("show-ref", "--verify", "--quiet", os.fsdecode(ref.stdout.rstrip(b"\n"))).returncode != 1:
            raise ValueError("cannot resolve HEAD")
    return {"head_sha": head, "ref": os.fsdecode(ref.stdout.rstrip(b"\n")) or None,
            "index_sha256": hashlib.sha256(staged.stdout).hexdigest()}


def patch_digests(diff_args: list[str]) -> dict[str, str]:
    # 关闭重命名折叠，用 NUL 分隔的原始路径与同次输出的补丁对应，避免解析显示名。
    result = git_bytes("diff", "--no-renames", "--no-color", "--no-ext-diff", "--no-textconv",
                       "--no-relative", "--submodule=short", "--raw", "-z", "--patch", "--binary",
                       "--full-index", *diff_args, "--")
    if result.returncode:
        raise ValueError("cannot capture per-file changes")
    if not result.stdout:
        return {}
    raw, separator, patch = result.stdout.partition(b"\0\0")
    records = raw.split(b"\0")
    sections = re.split(rb"(?m)^diff --git ", patch)
    if not separator or len(records) % 2 or sections[0]:
        raise ValueError("invalid raw changes")
    patches = {}
    start = 1
    for header, path in zip(records[::2], records[1::2]):
        # 类型替换在 raw 中为一条 T 记录，patch 分别表示删除与新增。
        end = start + (2 if header.endswith(b" T") else 1)
        if not path or end > len(sections):
            raise ValueError("missing per-file changes")
        patches[os.fsdecode(path)] = hashlib.sha256(b"\0".join(sections[start:end])).hexdigest()
        start = end
    if start != len(sections) or len(patches) * 2 != len(records):
        raise ValueError("inconsistent per-file changes")
    return patches


def compute_scope(base: str, head: str | None, included_paths: list[str] | None = None,
                  cached: bool = False) -> tuple[dict[str, object] | None, str | None]:
    diff_args, reason = resolve_diff_args(base, head)
    if diff_args is None:
        return None, reason
    if head is not None and included_paths:
        return None, "included local files are invalid for remote commit scope"
    if cached and (head is not None or included_paths):
        return None, "index scope requires a local base without included files"
    try:
        checkout = checkout_identity() if head is None else None
        included = capture_owned_files(included_paths or [])
    except (OSError, ValueError) as error:
        return None, f"scope capture failed: {error}"

    target_args = ["--cached", *diff_args] if cached else diff_args
    options = ["--no-relative", "--no-ext-diff", "--no-textconv", "--find-renames", "-z", *target_args, "--"]
    numstat = git_bytes("diff", "--numstat", *options)
    deletions = git_bytes("diff", "--name-only", "--diff-filter=D", *options)
    if numstat.returncode or deletions.returncode:
        return None, "git diff failed"

    try:
        patches = patch_digests(target_args)
        # 审查暂存区时同时守护工作树，复查不得把两种目标的内容混用。
        worktree = patch_digests(diff_args) if cached else {}
        delta = []
        if head is None:
            unstaged = git_bytes("diff", "--no-relative", "--no-textconv", "--no-ext-diff", "--no-renames",
                                 "--name-only", "-z", "--")
            if unstaged.returncode:
                return None, "cannot compare index and working tree"
            delta = [name.decode("utf-8") for name in unstaged.stdout.split(b"\0") if name]
        if head is None and checkout != checkout_identity():
            return None, "checkout changed during capture"
        counts, renames = numstat_entries(numstat.stdout)
        if counts.keys() | {r["from"] for r in renames} != patches.keys():
            return None, "changed paths disagree with the captured patch"
        files = sorted(counts.keys() | {p for p, fact in included.items() if fact["kind"] == "file"})
        deleted = sorted(os.fsdecode(name) for name in deletions.stdout.split(b"\0") if name)
        if not set(deleted) <= counts.keys():
            return None, "deleted paths disagree with the captured patch"
        # Review consumers pass Unicode paths and cannot safely open paths containing surrogate escapes.
        for name in set(files) | set(deleted) | counts.keys() | patches.keys() | worktree.keys():
            name.encode("utf-8")
    except UnicodeEncodeError:
        return None, "Git path cannot be represented as UTF-8 for review"
    except (ValueError, StopIteration, OSError) as error:
        return None, f"invalid scope data: {error}"
    digest_bytes = json.dumps(patches, sort_keys=True).encode("utf-8")
    if cached:
        digest_bytes = b"index\0" + digest_bytes
    if included:
        digest_bytes += b"\0" + json.dumps(included, sort_keys=True).encode("utf-8")
    return {
        "base": diff_args[0],
        "head": diff_args[1] if len(diff_args) == 2 else None,
        "diff_args": diff_args,
        "checkout": checkout,
        "target": "index" if cached else ("commits" if head is not None else "worktree"),
        "renamed_files": renames,
        "index_worktree_delta": sorted(delta),
        "worktree_patches": worktree,
        "patches": patches,
        "changed_files": files,
        "deleted_files": deleted,
        "files_changed": len(files),
        "numstat": counts,
        "diff_sha256": "sha256:" + hashlib.sha256(digest_bytes).hexdigest(),
        "included_untracked": included,
    }, None


def write_snapshot(path_value: str, scope: dict[str, object]) -> None:
    requested_target = Path(path_value).expanduser()
    if requested_target.is_symlink():
        raise ValueError("snapshot target must not be a symlink")
    if not requested_target.is_absolute():
        requested_target = Path.cwd() / requested_target
    target = requested_target.parent.resolve() / requested_target.name
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and target.is_symlink():
        raise ValueError("snapshot target must not be a symlink")
    payload = {
        "schema_version": "spec-code-review-scope-snapshot/v3",
        "checkout": scope["checkout"],
        "patches": scope["patches"],
        "base": scope["base"],
        "head": scope["head"],
        "diff_sha256": scope["diff_sha256"],
        "changed_files": scope["changed_files"],
        "files_changed": scope["files_changed"],
        "included_untracked": scope["included_untracked"],
    }
    if scope["target"] == "index":
        payload.update(schema_version="spec-code-review-scope-snapshot/index-v1",
                       worktree_patches=scope["worktree_patches"])
    with tempfile.NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=target.parent, delete=False
    ) as handle:
        json.dump(payload, handle, sort_keys=True)
        handle.write("\n")
        temp_path = Path(handle.name)
    os.replace(temp_path, target)


def valid_snapshot(snapshot: object) -> bool:
    if not isinstance(snapshot, dict):
        return False
    if snapshot.get("schema_version") == "spec-code-review-scope-snapshot/index-v1":
        if snapshot.get("head") is not None or snapshot.get("included_untracked") != {} or "worktree_patches" not in snapshot:
            return False
    elif snapshot.get("schema_version") != "spec-code-review-scope-snapshot/v3" or "worktree_patches" in snapshot:
        return False
    oid = lambda value: isinstance(value, str) and re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", value) is not None
    if not oid(snapshot.get("base")) or "head" not in snapshot:
        return False
    if snapshot["head"] is not None and not oid(snapshot["head"]):
        return False
    checkout = snapshot.get("checkout")
    if snapshot["head"] is None:
        if (not isinstance(checkout, dict) or set(checkout) != {"head_sha", "ref", "index_sha256"}
                or (checkout["head_sha"] is not None and not oid(checkout["head_sha"]))
                or (checkout["ref"] is not None and not isinstance(checkout["ref"], str))
                or not (checkout["head_sha"] or checkout["ref"])
                or not isinstance(checkout["index_sha256"], str)
                or not re.fullmatch(r"[0-9a-f]{64}", checkout["index_sha256"])):
            return False
    elif checkout is not None:
        return False
    for patches in (snapshot.get("patches"), snapshot.get("worktree_patches", {})):
        if not isinstance(patches, dict) or any(
            not name or not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest)
            for name, digest in patches.items()
        ):
            return False
    digest = snapshot.get("diff_sha256")
    if not isinstance(digest, str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", digest):
        return False
    files = snapshot.get("changed_files")
    if (not isinstance(files, list) or any(not isinstance(p, str) or not p for p in files)
            or len(set(files)) != len(files)
            or type(snapshot.get("files_changed")) is not int
            or snapshot["files_changed"] != len(files)):
        return False
    included = snapshot.get("included_untracked")
    if not isinstance(included, dict) or (snapshot["head"] is not None and included):
        return False
    for fact in included.values():
        if not isinstance(fact, dict):
            return False
        if fact == {"kind": "absent"}:
            continue
        if (set(fact) != {"kind", "sha256", "mode"} or fact["kind"] != "file"
                or not isinstance(fact["sha256"], str)
                or not re.fullmatch(r"[0-9a-f]{64}", fact["sha256"])
                or type(fact["mode"]) is not int or not 0 <= fact["mode"] <= 0o7777):
            return False
    return True


def verify_snapshot(path_value: str) -> dict[str, object]:
    try:
        path = Path(path_value).expanduser().resolve()
        snapshot = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError, UnicodeError, RuntimeError) as error:
        return {
            "status": "unknown",
            "reason_code": "scope_snapshot_unreadable",
            "reason": str(error),
            "mutation_detected": None,
            "mutated_paths": [],
        }
    if not valid_snapshot(snapshot):
        return {
            "status": "unknown",
            "reason_code": "scope_snapshot_invalid",
            "reason": "unsupported or malformed scope snapshot",
            "mutation_detected": None,
            "mutated_paths": [],
        }
    scope, reason = compute_scope(snapshot.get("base"), snapshot.get("head"), list(snapshot["included_untracked"]),
                                  cached="worktree_patches" in snapshot)
    if scope is None:
        return {
            "status": "unknown",
            "reason_code": "scope_snapshot_recheck_failed",
            "reason": reason,
            "mutation_detected": None,
            "mutated_paths": [],
        }
    expected_files = sorted(snapshot.get("changed_files") or [])
    observed_files = sorted(scope["changed_files"])
    before = snapshot.get("checkout") or {}
    after = scope["checkout"] or {}
    head_changed = any(before.get(key) != after.get(key) for key in ("head_sha", "ref"))
    index_changed = before.get("index_sha256") != after.get("index_sha256")
    paths = set(expected_files).symmetric_difference(observed_files)
    for key in ("patches", "included_untracked", "worktree_patches"):
        if key not in snapshot:
            continue
        paths.update(name for name in snapshot[key].keys() | scope[key].keys()
                     if snapshot[key].get(name) != scope[key].get(name))
    mutation_detected = head_changed or index_changed or bool(paths) or snapshot["diff_sha256"] != scope["diff_sha256"]
    return {
        "status": "complete",
        "reason_code": "reviewer_mutation_detected" if mutation_detected else None,
        "mutation_detected": mutation_detected,
        "mutated_paths": sorted(paths),
        "head_changed": head_changed,
        "index_changed": index_changed,
        "expected_diff_sha256": snapshot.get("diff_sha256"),
        "observed_diff_sha256": scope["diff_sha256"],
        "expected_files_changed": snapshot.get("files_changed"),
        "observed_files_changed": scope["files_changed"],
    }


def numstat_entries(output: bytes) -> tuple[dict[str, tuple[str, str]], list[dict[str, str]]]:
    entries = {}
    renames = []
    parts = iter(output.split(b"\0"))
    for entry in parts:
        if not entry:
            continue
        added, deleted, name = entry.split(b"\t", 2)
        if not name:
            # -z's rename record uses an empty path followed by the old and new paths, without parsing the bracketed syntax used for display.
            old = next(parts)
            if not old:
                raise ValueError("missing numstat rename source")
            name = next(parts)
            renames.append({"from": os.fsdecode(old), "to": os.fsdecode(name)})
        path = os.fsdecode(name)
        if not name or path in entries:
            raise ValueError("invalid or duplicate numstat path")
        if (added, deleted) != (b"-", b"-") and not (added.isdigit() and deleted.isdigit()):
            raise ValueError("invalid numstat counts")
        entries[path] = (added.decode("ascii"), deleted.decode("ascii"))
    return entries, renames


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base")
    parser.add_argument("--head")
    parser.add_argument("--cached", action="store_true")
    parser.add_argument("--snapshot-out")
    parser.add_argument("--verify-snapshot")
    parser.add_argument("--include-untracked", action="append", default=[])
    args = parser.parse_args()

    if args.verify_snapshot:
        print(json.dumps(verify_snapshot(args.verify_snapshot), sort_keys=True))
        return 0

    learnings_corpus = not args.cached and args.head is None and has_learnings_corpus(None, False)
    if not args.base:
        print(json.dumps(fail_closed("base endpoint required", learnings_corpus), sort_keys=True))
        return 0
    scope, reason = compute_scope(args.base, args.head, args.include_untracked, args.cached)
    if scope is None:
        print(json.dumps(fail_closed(reason or "scope computation failed", learnings_corpus), sort_keys=True))
        return 0
    if args.cached or args.head is not None:
        learnings_corpus = has_learnings_corpus(scope["head"], args.cached)

    files = scope["changed_files"]
    counts = scope["numstat"]
    executable_lines = 0
    uncounted = 0
    for file in files:
        added, deleted = counts.get(file, ("-", "-"))
        if (Path(file).suffix.lower() not in CODE_EXTENSIONS
                or file in scope["included_untracked"]
                or not added.isdecimal() or not deleted.isdecimal()):
            uncounted += 1
        else:
            executable_lines += int(added) + int(deleted)
    signals = [
        name
        for name, pattern in SIGNAL_PATTERNS.items()
        if any(pattern.search(file) for file in files)
    ]
    lite = 1 <= executable_lines <= 39 and uncounted == 0 and not signals and not scope["renamed_files"]

    result = {
        "status": "complete",
        "base": scope["base"],
        "head": scope["head"],
        "checkout": scope["checkout"],
        "target": scope["target"],
        "renamed_files": scope["renamed_files"],
        "index_worktree_delta": scope["index_worktree_delta"],
        "reason": None,
        "exec_lines": executable_lines,
        "uncounted_files": uncounted,
        "changed_files": files,
        "deleted_files": scope["deleted_files"],
        "files_changed": scope["files_changed"],
        "diff_sha256": scope["diff_sha256"],
        "signals": signals,
        "test_files_changed": any(TEST_PATTERN.search(file) for file in files),
        "agent_surface": any(AGENT_SURFACE_PATTERN.search(file) for file in files),
        "has_learnings_corpus": learnings_corpus,
        "lite_eligible": lite,
        "snapshot_written": False,
    }
    if args.snapshot_out:
        try:
            write_snapshot(args.snapshot_out, scope)
            result["snapshot_written"] = True
        except (OSError, ValueError) as error:
            print(json.dumps(fail_closed(f"scope snapshot write failed: {error}", learnings_corpus), sort_keys=True))
            return 0
    print(json.dumps(result, sort_keys=True))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

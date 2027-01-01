#!/bin/bash
#
# Create a new git worktree or attach an existing ref with optional environment
# files and dev-tool trust guidance.
#
# The distinctive work this script does (vs. raw `git worktree add`):
#   1. Optionally copies .env* files from the main repo with --copy-env
#   2. Reports mise/direnv review commands without changing trust state
#   3. Ensures .worktrees is gitignored (via `git check-ignore`)
#
# List / remove / switch operations are NOT provided here. Use git directly:
#   git worktree list
#   git worktree remove <path>
#   cd <worktree-path>   # switching is just `cd`

set -euo pipefail

DETECT_SCHEMA_VERSION="spec-worktree-detect.v1"
DETECT_STATE=""
DETECT_REASON_CODE=""
DETECT_WORKTREE_ROOT=""
DETECT_MAIN_WORKTREE_ROOT=""
DETECT_GIT_DIR=""
DETECT_COMMON_DIR=""
DETECT_BRANCH=""
GIT_ROOT=""
WORKTREE_DIR=""

realpath_existing() {
  local target_path="${1:?Error: path required}"
  node -e 'const fs = require("fs"); const realpath = fs.realpathSync.native || fs.realpathSync; console.log(realpath(process.argv[1]).replace(/\\/g, "/"));' "$target_path"
}

realpath_for_new_path() {
  local target_path="${1:?Error: path required}"
  node -e 'const fs = require("fs"); const path = require("path"); const target = process.argv[1]; const realpath = fs.realpathSync.native || fs.realpathSync; const resolved = path.join(realpath(path.dirname(target)), path.basename(target)); console.log(resolved.replace(/\\/g, "/"));' "$target_path"
}

path_within() {
  local child_path="${1:?Error: child path required}"
  local root_path="${2:?Error: root path required}"
  [[ "$child_path" == "$root_path" || "$child_path" == "$root_path"/* ]]
}

assert_worktree_path() {
  node - "$GIT_ROOT" "$1" <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const [root, target] = process.argv.slice(2).map(value => path.resolve(value));
const container = path.join(root, '.worktrees');
const relative = path.relative(container, target);
try {
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error('Target escapes .worktrees');
  }
  let current = root;
  for (const part of path.relative(root, target).split(path.sep)) {
    current = path.join(current, part);
    let stat;
    try { stat = fs.lstatSync(current); } catch (error) {
      if (error.code === 'ENOENT') continue;
      throw error;
    }
    if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error(`Refusing symlink or non-directory: ${current}`);
    const real = fs.realpathSync(current);
    const suffix = path.relative(fs.realpathSync(root), real);
    if (suffix === '..' || suffix.startsWith(`..${path.sep}`) || path.isAbsolute(suffix)) throw new Error('Physical path escapes repository');
  }
} catch (error) {
  console.error(`reason_code=worktree-path-unsafe ${error.message}`);
  process.exitCode = 1;
}
NODE
}

validated_worktree_root() {
  local candidate_path="${1:-}"
  [[ -n "$candidate_path" ]] || return 1

  local candidate_real candidate_top_raw candidate_top
  candidate_real=$(realpath_existing "$candidate_path" 2>/dev/null) || return 1
  candidate_top_raw=$(git -C "$candidate_real" rev-parse --show-toplevel 2>/dev/null) || return 1
  candidate_top=$(realpath_existing "$candidate_top_raw" 2>/dev/null) || return 1
  [[ "$candidate_top" == "$candidate_real" ]] || return 1
  printf '%s\n' "$candidate_real"
}

# Pass nullable fields through verbatim. An empty value stays empty and the node
# emitter maps empty -> null. No in-band sentinel: a real branch or path name
# could collide with it.
json_arg() {
  printf '%s\n' "${1:-}"
}

# Positional args (order matters; the four path slots are easy to transpose):
#   1:state 2:reason_code 3:worktree_root 4:main_worktree_root 5:git_dir 6:common_dir 7:branch
set_detect_facts() {
  DETECT_STATE="${1:-unknown}"
  DETECT_REASON_CODE="${2:-output-contract-failed}"
  DETECT_WORKTREE_ROOT="${3:-}"
  DETECT_MAIN_WORKTREE_ROOT="${4:-}"
  DETECT_GIT_DIR="${5:-}"
  DETECT_COMMON_DIR="${6:-}"
  DETECT_BRANCH="${7:-}"
}

emit_detect_json() {
  node -e '
const [
  schema_version,
  state,
  reason_code,
  worktree_root,
  main_worktree_root,
  git_dir,
  common_dir,
  branch,
] = process.argv.slice(1);
// An empty value means "absent" for every nullable field here: a path field is
// only empty when that fact does not exist, and an empty branch means detached
// HEAD. Mapping empty -> null avoids an in-band sentinel that a real branch or
// path name could collide with. Fields are passed positionally via argv, which
// is already an out-of-band boundary, so no sentinel is needed.
const nullable = (value) => !value ? null : value;
process.stdout.write(`${JSON.stringify({
  schema_version,
  state,
  reason_code,
  worktree_root: nullable(worktree_root),
  main_worktree_root: nullable(main_worktree_root),
  git_dir: nullable(git_dir),
  common_dir: nullable(common_dir),
  branch: nullable(branch),
}, null, 2)}\n`);
' \
    "$DETECT_SCHEMA_VERSION" \
    "$DETECT_STATE" \
    "$DETECT_REASON_CODE" \
    "$(json_arg "$DETECT_WORKTREE_ROOT")" \
    "$(json_arg "$DETECT_MAIN_WORKTREE_ROOT")" \
    "$(json_arg "$DETECT_GIT_DIR")" \
    "$(json_arg "$DETECT_COMMON_DIR")" \
    "$(json_arg "$DETECT_BRANCH")"
}

detect_worktree_facts() {
  local cwd_real
  cwd_real=$(pwd -P 2>/dev/null || pwd)

  if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    # worktree_root is null here: cwd is not a git checkout, so there is no
    # git root to report. Emitting cwd would mislead consumers reading the field.
    set_detect_facts "unknown" "not-git-repo" "" "" "" "" ""
    return 1
  fi

  local worktree_root_raw worktree_root git_dir_raw git_dir common_raw common_dir
  local worktree_listing main_root_raw main_root branch superproject

  if ! worktree_root_raw=$(git rev-parse --show-toplevel 2>/dev/null); then
    set_detect_facts "unknown" "git-query-failed" "$cwd_real" "" "" "" ""
    return 1
  fi
  if ! worktree_root=$(realpath_existing "$worktree_root_raw" 2>/dev/null); then
    set_detect_facts "unknown" "output-contract-failed" "$worktree_root_raw" "" "" "" ""
    return 1
  fi

  if ! git_dir_raw=$(git rev-parse --absolute-git-dir 2>/dev/null); then
    set_detect_facts "unknown" "git-query-failed" "$worktree_root" "" "" "" ""
    return 1
  fi
  if ! git_dir=$(realpath_existing "$git_dir_raw" 2>/dev/null); then
    set_detect_facts "unknown" "output-contract-failed" "$worktree_root" "" "$git_dir_raw" "" ""
    return 1
  fi

  if ! common_raw=$(git rev-parse --git-common-dir 2>/dev/null); then
    set_detect_facts "unknown" "git-query-failed" "$worktree_root" "" "$git_dir" "" ""
    return 1
  fi
  if ! common_dir=$(realpath_existing "$common_raw" 2>/dev/null); then
    set_detect_facts "unknown" "output-contract-failed" "$worktree_root" "" "$git_dir" "$common_raw" ""
    return 1
  fi

  if ! worktree_listing=$(git worktree list --porcelain 2>/dev/null); then
    set_detect_facts "unknown" "git-query-failed" "$worktree_root" "" "$git_dir" "$common_dir" ""
    return 1
  fi
  main_root_raw=$(printf '%s\n' "$worktree_listing" | sed -n 's/^worktree //p' | head -n 1)
  if [[ -z "$main_root_raw" ]]; then
    set_detect_facts "unknown" "output-contract-failed" "$worktree_root" "" "$git_dir" "$common_dir" ""
    return 1
  fi
  main_root=$(validated_worktree_root "$main_root_raw" 2>/dev/null || true)

  branch=$(git branch --show-current 2>/dev/null || true)
  superproject=$(git rev-parse --show-superproject-working-tree 2>/dev/null || true)

  if [[ "$git_dir" == "$common_dir" ]]; then
    main_root="${main_root:-$worktree_root}"
    set_detect_facts "ordinary-checkout" "same-git-dir" "$worktree_root" "$main_root" "$git_dir" "$common_dir" "$branch"
  elif [[ -n "$superproject" ]]; then
    set_detect_facts "submodule" "submodule-superproject" "$worktree_root" "$main_root" "$git_dir" "$common_dir" "$branch"
  else
    set_detect_facts "linked-worktree" "linked-worktree" "$worktree_root" "$main_root" "$git_dir" "$common_dir" "$branch"
  fi
}

detect_command() {
  if [[ "${1:-}" != "--json" ]]; then
    echo "Error: detect requires --json" >&2
    usage >&2
    return 1
  fi
  # The detect --json contract promises that every non-zero exit still carries a
  # parseable reason_code on stdout. emit_detect_json shells to node, so if node
  # is missing we must emit the failure JSON by hand rather than aborting under
  # set -e with empty stdout.
  if ! command -v node >/dev/null 2>&1; then
    printf '{\n  "schema_version": "%s",\n  "state": "unknown",\n  "reason_code": "output-contract-failed",\n  "worktree_root": null,\n  "main_worktree_root": null,\n  "git_dir": null,\n  "common_dir": null,\n  "branch": null\n}\n' "$DETECT_SCHEMA_VERSION"
    echo "Error: detect requires node to emit JSON facts" >&2
    return 1
  fi
  local status
  if detect_worktree_facts; then
    status=0
  else
    status=$?
  fi
  emit_detect_json
  return "$status"
}

init_worktree_paths_from_detect() {
  # Anchor on the current working tree (--show-toplevel), not main_worktree_root.
  # create only runs for ordinary-checkout/submodule (linked-worktree is refused
  # above), so the current checkout IS the working tree the user wants .worktrees
  # under. main_worktree_root comes from `git worktree list` and points at the
  # GIT DIR (not the working tree) for --separate-git-dir repos and submodules,
  # which would otherwise place .worktrees/.gitignore inside the git dir.
  GIT_ROOT="${DETECT_WORKTREE_ROOT}"
  WORKTREE_DIR="$GIT_ROOT/.worktrees"
}

usage() {
  cat <<'EOF'
Usage:
  worktree-manager.sh detect --json
  worktree-manager.sh create [--copy-env] <branch-name> [from-branch]
  worktree-manager.sh isolate [--copy-env] <target-ref|pr:<number>|#<number>> [worktree-slug]
  worktree-manager.sh audit [--base <ref>] [--fetch] [--pretty] [--repo <path>]

Creates .worktrees/<branch-name> with <branch-name> branched from
[from-branch] (default: origin's default branch, or main).

The primary checkout branch is preserved while from-branch is fetched.
Setup may add .worktrees to the caller checkout .gitignore.

isolate attaches .worktrees/<slug> to an existing branch, tag, commit, or PR
head. A branch can be checked out in only one worktree at a time; if the target
branch is already checked out, the command reports already_checked_out and exits
0 without creating a duplicate checkout.

By default, .env* files are not copied. Pass --copy-env to opt in.

detect --json emits schema_version spec-worktree-detect.v1 with state:
ordinary-checkout | linked-worktree | submodule | unknown
and reason_code:
same-git-dir | linked-worktree | submodule-superproject | not-git-repo | git-query-failed | output-contract-failed

Exit code: 0 when the state was determined (ordinary-checkout, linked-worktree,
or submodule) -- always parse the state field to choose the next action, since
exit 0 alone does not mean "safe to create". Non-zero (state=unknown) means
detection failed; read reason_code. node is required to emit the JSON.

audit is read-only: it classifies every linked worktree (buckets hold-wip |
hold-open-pr | hold-locked | review | safe), prints JSON by default or a table
with --pretty, and exits 0 (2 invalid arguments, 1 git/repo errors). Buckets
are advice, not permission: audit never deletes worktrees or branches. --fetch
opts in to refreshing origin/<base>; live session usage is not observable, so
confirm nothing active uses a worktree before removal. node is required.
EOF
}

slugify_ref() {
  local value="${1:?Error: ref required}"
  local slug
  slug=$(printf '%s' "$value" | sed -E 's#[^A-Za-z0-9._-]+#-#g; s#^-+##; s#-+$##')
  if [[ -z "$slug" ]]; then
    slug="target"
  fi
  printf '%s\n' "$slug"
}

# The slug becomes a path segment under $WORKTREE_DIR. slugify_ref permits dots, so `..` passes
# through it unchanged and a caller-supplied slug could otherwise escape the worktree root.
validate_worktree_slug() {
  local value="${1:-}"
  if [[ ! "$value" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ || "$value" == *..* ]]; then
    echo "Error: unsafe worktree slug; use letters, numbers, dot, underscore, and dash without path traversal: ${value:-<empty>}" >&2
    return 1
  fi
}

checked_out_path_for_branch() {
  local branch_name="${1:?Error: branch name required}"
  local branch_ref="refs/heads/$branch_name"
  git worktree list --porcelain 2>/dev/null | awk -v ref="$branch_ref" '
    /^worktree / { path = substr($0, 10) }
    /^branch / {
      if (substr($0, 8) == ref) {
        print path
        exit
      }
    }
  '
}

report_already_checked_out() {
  local branch_name="${1:?Error: branch name required}"
  local checkout_path="${2:?Error: checkout path required}"
  echo "already_checked_out branch=$branch_name path=$checkout_path"
  echo "Use that checkout for this target; git will not allow one branch in two worktrees."
}

# Ensure .worktrees is ignored in the main repo. Runs `git check-ignore` from
# the main repo root so it sees the main repo's .gitignore (which is not
# inherited by linked worktrees). Falls back to a grep guard to avoid
# duplicate entries when check-ignore misses an uncommitted gitignore rule.
ensure_gitignore() {
  local gitignore_path="$GIT_ROOT/.gitignore"
  if [[ -L "$gitignore_path" ]]; then
    echo "Error: refusing to modify symlinked .gitignore" >&2
    return 1
  fi
  if [[ -e "$gitignore_path" && ! -f "$gitignore_path" ]]; then
    echo "Error: refusing to modify non-file .gitignore" >&2
    return 1
  fi
  if (cd "$GIT_ROOT" && git check-ignore -q .worktrees) 2>/dev/null; then
    return
  fi
  if grep -Fxq ".worktrees" "$gitignore_path" 2>/dev/null; then
    return
  fi
  echo ".worktrees" >> "$gitignore_path"
  echo "Added .worktrees to .gitignore"
}

ensure_env_copy_log_excluded() {
  local worktree_path="$1"
  local exclude_file
  exclude_file=$(git -C "$worktree_path" rev-parse --git-path info/exclude)
  mkdir -p "$(dirname "$exclude_file")"
  if ! grep -Fxq ".env-copy.log" "$exclude_file" 2>/dev/null; then
    echo ".env-copy.log" >> "$exclude_file"
  fi
}

validate_env_copy_log_path() {
  local worktree_path="$1"
  local worktree_real="${2:-}"
  local log_file="$worktree_path/.env-copy.log"
  local log_real

  if [[ -z "$worktree_real" ]]; then
    worktree_real=$(realpath_existing "$worktree_path")
  fi
  if [[ -L "$log_file" ]]; then
    echo "Error: refusing to write env copy log through symlink destination" >&2
    return 1
  fi
  log_real=$(realpath_for_new_path "$log_file")
  if ! path_within "$log_real" "$worktree_real"; then
    echo "Error: env copy log destination escapes the worktree" >&2
    return 1
  fi
}

append_env_copy_log() {
  local worktree_path="$1" source="$2" dest="$3"
  local size timestamp log_file file_name
  size=$(wc -c < "$source" | tr -d '[:space:]')
  file_name=$(basename "$source")
  timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
  log_file="$worktree_path/.env-copy.log"
  validate_env_copy_log_path "$worktree_path"
  umask 077
  touch "$log_file"
  chmod 600 "$log_file"
  printf 'timestamp=%s file_name=%s size_bytes=%s\n' \
    "$timestamp" "$file_name" "$size" >> "$log_file"
}

is_env_example_file() {
  case "$1" in
    .env.example|.env.template|.env.sample) return 0 ;;
    *) return 1 ;;
  esac
}

# When the caller explicitly opts in, copy the .env* files from the main repository to the worktree.
# Skip documentation examples/templates and backup existing target files.
copy_env_files() {
  local worktree_path="$1"
  local copied=0
  local worktree_real
  worktree_real=$(realpath_existing "$worktree_path")

  ensure_env_copy_log_excluded "$worktree_path"
  validate_env_copy_log_path "$worktree_path" "$worktree_real"
  shopt -s nullglob

  local sources=()
  for source in "$GIT_ROOT"/.env*; do
    [[ -f "$source" ]] || continue
    local name
    name=$(basename "$source")
    is_env_example_file "$name" && continue
    [[ "$name" == ".env-copy.log" ]] && continue
    sources+=("$source")
  done

  if [[ ${#sources[@]} -eq 0 ]]; then
    echo "  No .env files in main repo"
    shopt -u nullglob
    return
  fi

  echo "  Copying env files by explicit --copy-env opt-in:"
  for source in "${sources[@]}"; do
    local name
    name=$(basename "$source")
    echo "  - $name"
  done

  for source in "${sources[@]}"; do
    local name
    name=$(basename "$source")
    local dest="$worktree_path/$name"
    local dest_real backup_real
    if [[ -L "$dest" ]]; then
      echo "Error: refusing to copy env file through symlink destination: $name" >&2
      return 1
    fi
    if [[ -L "${dest}.backup" ]]; then
      echo "Error: refusing to overwrite symlinked env backup destination: ${name}.backup" >&2
      return 1
    fi
    dest_real=$(realpath_for_new_path "$dest")
    backup_real=$(realpath_for_new_path "${dest}.backup")
    if ! path_within "$dest_real" "$worktree_real" || ! path_within "$backup_real" "$worktree_real"; then
      echo "Error: env copy destination escapes the worktree: $name" >&2
      return 1
    fi
    if [[ -f "$dest" ]]; then
      cp "$dest" "${dest}.backup"
      echo "  Backed up existing $name to ${name}.backup"
    fi
    cp "$source" "$dest"
    append_env_copy_log "$worktree_path" "$source" "$dest"
    echo "  Copied $name"
    copied=$((copied + 1))
  done
  shopt -u nullglob

  if [[ $copied -eq 0 ]]; then
    echo "  No .env files in main repo"
  fi
}

get_default_branch() {
  local head_ref
  head_ref=$(git symbolic-ref refs/remotes/origin/HEAD 2>/dev/null || true)
  if [[ -n "$head_ref" ]]; then
    echo "${head_ref#refs/remotes/origin/}"
  else
    echo "main"
  fi
}

# Trust is user-owned state. Report commands only after creation so the user can
# review the exact worktree contents before choosing whether to run them.
report_dev_tool_trust() {
  local worktree_path="$1"
  local manual=()

  if command -v mise &>/dev/null; then
    for f in .mise.toml mise.toml .tool-versions; do
      [[ -f "$worktree_path/$f" ]] || continue
      manual+=("mise trust $f")
      break
    done
  fi

  if command -v direnv &>/dev/null && [[ -f "$worktree_path/.envrc" ]]; then
    manual+=("direnv allow")
  fi

  if [[ ${#manual[@]} -gt 0 ]]; then
    echo "  Manual review required for: ${manual[*]}"
    echo "  Review the diff, then run from $worktree_path"
  else
    echo "  No installed dev-tool trust command applies."
  fi
}

create_worktree() {
  local copy_env="false"
  if [[ "${1:-}" == "--copy-env" ]]; then
    copy_env="true"
    shift
  fi

  local branch_name="${1:-}"
  local from_branch="${2:-}"

  if [[ -z "$branch_name" ]]; then
    echo "Error: branch name required" >&2
    usage >&2
    exit 1
  fi

  if ! detect_worktree_facts; then
    echo "Error: cannot create worktree; detection failed reason_code=$DETECT_REASON_CODE" >&2
    return 1
  fi
  if [[ "$DETECT_STATE" == "linked-worktree" ]]; then
    echo "Error: already in an isolated worktree; work in place instead of creating a nested worktree." >&2
    echo "reason_code=linked-worktree worktree_root=$DETECT_WORKTREE_ROOT branch=${DETECT_BRANCH:-detached}" >&2
    return 1
  fi
  case "$DETECT_STATE" in
    ordinary-checkout|submodule) ;;
    *)
      echo "Error: cannot create worktree; unknown detection state=$DETECT_STATE reason_code=$DETECT_REASON_CODE" >&2
      return 1
      ;;
  esac
  init_worktree_paths_from_detect

  git check-ref-format --branch "$branch_name" >/dev/null || return 1
  local worktree_path="$WORKTREE_DIR/$branch_name"
  assert_worktree_path "$worktree_path" || return 1

  local default_branch
  default_branch=$(get_default_branch)
  from_branch="${from_branch:-$default_branch}"

  git check-ref-format "refs/heads/$from_branch" || return 1
  local base_ref base_oid
  if git fetch --quiet origin "refs/heads/$from_branch"; then
    base_ref="refs/remotes/origin/$from_branch"
    base_oid=$(git rev-parse --verify 'FETCH_HEAD^{commit}') || return 1
    # Custom fetch mapping may not update tracking branches; tracking behavior is applied only when the branch indeed points to the current commit.
    if [[ $(git rev-parse --verify "$base_ref^{commit}" 2>/dev/null) != "$base_oid" ]]; then
      base_ref="$base_oid"
    fi
  else
    base_ref="refs/heads/$from_branch"
    echo "Warning: could not fetch origin/$from_branch; trying $base_ref" >&2
    base_oid=$(git rev-parse --verify "$base_ref^{commit}" 2>/dev/null) || base_oid=''
  fi

  # Empty/unborn repository: no ref resolves to a commit. Fail with a structured
  # reason instead of surfacing an opaque `git worktree add` error or inviting a
  # raw-wrapper fallback (eval it-1, 2026-09-21).
  if [[ -z "$base_oid" ]]; then
    echo "Error: base ref '$base_ref' does not resolve to a commit (empty or unborn repository); make an initial commit before creating a worktree." >&2
    echo "reason_code=base-ref-unresolvable base_ref=$base_ref" >&2
    return 1
  fi

  if [[ -d "$worktree_path" ]]; then
    echo "Error: worktree already exists at $worktree_path" >&2
    echo "Use 'cd $worktree_path' to switch, or 'git worktree remove' first." >&2
    exit 1
  fi

  echo "Creating worktree $branch_name from $base_ref ($base_oid)"

  mkdir -p "$WORKTREE_DIR"
  assert_worktree_path "$worktree_path" || return 1
  ensure_gitignore

  git worktree add -b "$branch_name" "$worktree_path" "$base_ref"
  if [[ $(git -C "$worktree_path" rev-parse HEAD) != "$base_oid" ]]; then
    echo "reason_code=worktree-base-drift path=$worktree_path expected=$base_oid" >&2
    return 1
  fi

  echo "Environment files:"
  if [[ "$copy_env" == "true" ]]; then
    copy_env_files "$worktree_path"
  else
    echo "  Not copied by default. Re-run create with --copy-env to opt in."
  fi

  echo "Dev tool trust:"
  report_dev_tool_trust "$worktree_path"

  echo ""
  echo "Worktree ready: $worktree_path"
  echo "Switch with: cd $worktree_path"
}

isolate_existing_ref() {
  local copy_env="false"
  if [[ "${1:-}" == "--copy-env" ]]; then
    copy_env="true"
    shift
  fi

  local target_ref="${1:-}"
  local requested_slug="${2:-}"

  if [[ -z "$target_ref" ]]; then
    echo "Error: target ref required" >&2
    usage >&2
    exit 1
  fi

  if ! detect_worktree_facts; then
    echo "Error: cannot isolate ref; detection failed reason_code=$DETECT_REASON_CODE" >&2
    return 1
  fi
  case "$DETECT_STATE" in
    ordinary-checkout|submodule|linked-worktree) ;;
    *)
      echo "Error: cannot isolate ref; unknown detection state=$DETECT_STATE reason_code=$DETECT_REASON_CODE" >&2
      return 1
      ;;
  esac
  init_worktree_paths_from_detect

  local checkout_ref="$target_ref"
  local branch_name=""
  local worktree_slug="${requested_slug:-}"
  local add_mode="ref"

  case "$target_ref" in
    pr:[0-9]*)
      branch_name="pr-${target_ref#pr:}"
      checkout_ref="$branch_name"
      worktree_slug="${worktree_slug:-$branch_name}"
      add_mode="branch"
      ;;
    \#[0-9]*)
      branch_name="pr-${target_ref#\#}"
      checkout_ref="$branch_name"
      worktree_slug="${worktree_slug:-$branch_name}"
      add_mode="branch"
      ;;
  esac

  if [[ -n "$branch_name" ]]; then
    local existing_checkout
    existing_checkout=$(checked_out_path_for_branch "$branch_name")
    if [[ -n "$existing_checkout" ]]; then
      report_already_checked_out "$branch_name" "$existing_checkout"
      return 0
    fi
    validate_worktree_slug "$worktree_slug" || return 1
    if [[ "$DETECT_STATE" != "linked-worktree" ]]; then
      assert_worktree_path "$WORKTREE_DIR/$worktree_slug" || return 1
    fi
    if ! git fetch origin "pull/${branch_name#pr-}/head:refs/heads/$branch_name" --quiet; then
      echo "Error: could not fetch PR ${branch_name#pr-} from origin" >&2
      return 1
    fi
  elif git show-ref --verify --quiet "refs/heads/$target_ref"; then
    branch_name="$target_ref"
    checkout_ref="$target_ref"
    worktree_slug="${worktree_slug:-$(slugify_ref "$target_ref")}"
    add_mode="branch"
    local existing_checkout
    existing_checkout=$(checked_out_path_for_branch "$branch_name")
    if [[ -n "$existing_checkout" ]]; then
      report_already_checked_out "$branch_name" "$existing_checkout"
      return 0
    fi
  elif git rev-parse --verify "origin/$target_ref" >/dev/null 2>&1; then
    branch_name="$target_ref"
    checkout_ref="origin/$target_ref"
    worktree_slug="${worktree_slug:-$(slugify_ref "$target_ref")}"
    add_mode="remote-branch"
    local existing_checkout
    existing_checkout=$(checked_out_path_for_branch "$branch_name")
    if [[ -n "$existing_checkout" ]]; then
      report_already_checked_out "$branch_name" "$existing_checkout"
      return 0
    fi
  elif git rev-parse --verify "$target_ref^{commit}" >/dev/null 2>&1; then
    checkout_ref="$target_ref"
    worktree_slug="${worktree_slug:-$(slugify_ref "$target_ref")}"
    add_mode="detached"
  else
    echo "Error: target ref does not resolve: $target_ref" >&2
    return 1
  fi

  if [[ "$DETECT_STATE" == "linked-worktree" ]]; then
    if [[ -n "$branch_name" && "${DETECT_BRANCH:-}" == "$branch_name" ]]; then
      echo "already_checked_out branch=$branch_name path=$DETECT_WORKTREE_ROOT"
      return 0
    fi
    echo "Already in an isolated worktree; checking out $target_ref in place."
    case "$add_mode" in
      remote-branch) git checkout --no-overwrite-ignore --track -b "$branch_name" "$checkout_ref" ;;
      detached) git checkout --no-overwrite-ignore --detach "$checkout_ref" ;;
      *) git checkout --no-overwrite-ignore "$checkout_ref" ;;
    esac
    echo "Worktree ready: $DETECT_WORKTREE_ROOT"
    return 0
  fi

  validate_worktree_slug "$worktree_slug" || exit 1
  local worktree_path="$WORKTREE_DIR/$worktree_slug"
  assert_worktree_path "$worktree_path" || return 1
  if [[ -d "$worktree_path" ]]; then
    echo "Error: worktree already exists at $worktree_path" >&2
    echo "Use 'cd $worktree_path' to switch, or 'git worktree remove' first." >&2
    exit 1
  fi

  echo "Isolating $target_ref at $worktree_path"

  mkdir -p "$WORKTREE_DIR"
  assert_worktree_path "$worktree_path" || return 1
  ensure_gitignore

  case "$add_mode" in
    branch)
      git worktree add "$worktree_path" "$checkout_ref"
      ;;
    remote-branch)
      git worktree add --track -b "$branch_name" "$worktree_path" "$checkout_ref"
      ;;
    detached)
      git worktree add --detach "$worktree_path" "$checkout_ref"
      ;;
    *)
      git worktree add "$worktree_path" "$checkout_ref"
      ;;
  esac

  echo "Environment files:"
  if [[ "$copy_env" == "true" ]]; then
    copy_env_files "$worktree_path"
  else
    echo "  Not copied by default. Re-run isolate with --copy-env to opt in."
  fi

  echo "Dev tool trust:"
  report_dev_tool_trust "$worktree_path"

  echo ""
  echo "Worktree ready: $worktree_path"
  echo "Switch with: cd $worktree_path"
}

audit_command() {
  local script_dir
  script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
  exec node "$script_dir/worktree-audit.cjs" "$@"
}

main() {
  local command="${1:-}"
  shift || true
  case "$command" in
    detect) detect_command "$@" ;;
    create) create_worktree "$@" ;;
    isolate) isolate_existing_ref "$@" ;;
    audit) audit_command "$@" ;;
    ""|help|-h|--help) usage ;;
    *)
      echo "Error: unknown command '$command'" >&2
      usage >&2
      exit 1
      ;;
  esac
}

main "$@"

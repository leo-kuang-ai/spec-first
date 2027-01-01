# Third-Party Notice — `worktree-audit.cjs`

`worktree-audit.cjs` is adapted from the PStack worktree prune audit:

- Upstream: PStack (`backnotprop/pstack`, plugin version `0.15.51`)
- Baseline commit: `b5c32a3cc6cf2cefbaf1e5c35b933d614635ad5f`
- Adapted source files: `skills/poteto-mode/scripts/worktree-audit.sh` and its playbook
  `skills/poteto-mode/playbooks/worktree-cleanup.md` (bucket advice and cleanup ordering only)
- License: MIT (reproduced below)

## Local differences from upstream

1. **Runtime and output.** Rewritten from Bash/awk to a Node.js >= 20 CommonJS script with
   no external dependencies. Output is a structured `spec-worktree-audit.v1` JSON document
   by default (`--pretty` renders a tab-separated table). `--repo` selects the repository
   path instead of a positional argument.
2. **No chat/transcript scanning.** Upstream reads local agent chat transcripts to fill
   `LAST_CHAT` and the `verify-recent-chat` bucket. This port never reads session or
   transcript files, keeping spec-first's no-cross-session-transcript boundary. A clean,
   unmerged worktree that upstream might mark `verify-recent-chat` lands in `review`;
   callers must confirm no live session uses a worktree before removal.
3. **No implicit network.** Upstream always fetches the base ref before the merge check.
   This port is offline by default; `--fetch` opts in to refreshing `origin/<base>` and
   reports failures as `fetch_warning` instead of aborting.
4. **Stricter safe bucket.** Untracked files always classify as `review` (never `safe`),
   and `git worktree lock` entries classify as `hold-locked`. Upstream's `safe` could
   include clean worktrees whose chat state could not be verified.
5. **Additional facts.** Every row records `reasons[]`, `head_committed_at`, `age_days`,
   `size_kb`, `remote` (`pushed | ahead | behind | diverged | no_remote | detached |
   unknown` with ahead/behind counts), `locked`, `prunable`, and `detached`. PR lookup
   (`gh pr list --state all --limit 300`) is GitHub-only; when unavailable the output says
   so and never promotes an unmerged worktree to `safe`.
6. **Error contract.** Invalid arguments exit `2`; git/repo/base errors exit `1`; both
   print a structured JSON error with `reason_code`. Read-only behaviour is unchanged:
   the script never runs `git worktree remove`, `git branch -d`, or any worktree/branch
   mutation, and every git call runs with `GIT_OPTIONAL_LOCKS=0`. `--fetch` is the only
   network/ref-updating operation and only updates the `origin/<base>` remote-tracking ref.
7. **Scope of what is unchanged.** Base-ref auto-selection order (origin/HEAD, origin/main,
   origin/master, then local main/master), classification inputs (merge ancestry, dirty
   work, remote/PR state, size/age), bucket-as-advice semantics, and the rule that
   deletion is a separate human-gated step.

## MIT License

Copyright (c) 2026 Lauren Tan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

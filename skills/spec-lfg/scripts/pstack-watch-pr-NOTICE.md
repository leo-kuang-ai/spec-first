# Third-Party Notice — `pr-queue-watch.cjs`

`pr-queue-watch.cjs` is adapted from the PStack `watch-pr` watcher:

- Upstream: PStack (`backnotprop/pstack`, plugin version `0.15.51`)
- Baseline commit: `b5c32a3cc6cf2cefbaf1e5c35b933d614635ad5f`
- Adapted source files: `skills/poteto-mode/scripts/watch-pr/{cli,github,policy,render,types}.ts`
  and their test fixtures (`policy.test.ts`, `github.test.ts`, `cli.test.ts`, `fakes.test-helper.ts`)
- License: MIT (reproduced below)

## Local differences from upstream

1. **Runtime and dependencies.** Rewritten from TypeScript/Bun + `commander` to a single
   Node.js >= 20 CommonJS script with no external dependencies. Flags, defaults, exit codes,
   NDJSON output, and pretty rendering follow upstream; the argument parser is hand-written.
2. **Process error handling.** A missing or unreadable `gh`/`git` binary becomes a structured
   retryable `command-exit` query failure (detail is the spawn error) instead of rejecting
   outside the retry budget.
3. **Optional head/base identity facts.** `parsePullRequest` and the `gh pr view --json`
   field list additionally read `baseRefOid`, `headRepository` (owner/name), and
   `isCrossRepository`. Payloads and fixtures that omit them still parse (value `null`).
4. **Per-row observation time.** Every emitted PR row carries its own `observedAt` ISO
   timestamp read after the row's facts were fetched. The verdict envelope keeps its
   emission `observedAt` and sequence.
5. **Repository segment validation.** Explicit `--owner` and `--repo` values must be
   GitHub owner/repository segments; invalid values exit `64` as usage errors.
6. **Scope of what is unchanged.** Read-only command surface (`git remote get-url origin`,
   `gh pr view|list|checks`, `gh api graphql`), readiness truth table, tier-major stack
   decisions, queue state machine, retry backoff formula, `Code Review Gate` handling,
   Bugbot pass counting, and the `schemaVersion: 1` verdict envelope are preserved.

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

# Preview

Resolve ONE safe canonical private run root once (no pre-created temp fallback). Prefer `.context/compound-engineering/ce-prototype` ONLY when `git -C <repo-root> check-ignore -q .context/compound-engineering/` succeeds AND every path segment from repo root is non-symlink, directory, and current-user-owned (propose appending `.context/compound-engineering/` to `.gitignore` only if user wants repo persistence and authorizes write); otherwise use OS tmp (`mkdtempSync`, never chmod an unsafe path).

```javascript
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const preferredRoot = path.join(repoRoot, '.context', 'compound-engineering', 'ce-prototype');
if (preferredRootIsIgnoredAndSafe) {
  fs.mkdirSync(preferredRoot, { recursive: true, mode: 0o700 });
}
const prefix = preferredRootIsIgnoredAndSafe
  ? path.join(fs.realpathSync(preferredRoot), 'run-')
  : path.join(fs.realpathSync(os.tmpdir()), 'spec-first-ce-prototype-');
const runDir = fs.mkdtempSync(prefix);
process.stdout.write(`${fs.realpathSync(runDir)}\n`);
```

Pass `RUN_DIR` to preview server `--root`, re-verifying user ownership + non-symlink before start/status/stop (report best-effort survival for tmp without deleting kept files on ordinary cleanup). Bind strictly to `127.0.0.1` or `--host ::1` with same-origin CSP + private instance token; stop ONLY via token-bound loopback close endpoint (never kill a PID directly). After edits, reopen root URL in browser and inspect actual state (`Cache-Control: no-store`, no live reload; `/version` shows newest screen name only, not edit digests).

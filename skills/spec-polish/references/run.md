# Prepare The Live Page

Read before workspace, startup, or browser steps. Set `SKILL_DIR` inline on every script call (bare `scripts/<name>` does not resolve from project cwd).

- **Workspace:** Stay in current checkout unless authorized for a PR/branch switch (`branch_mutation_authorization`); reuse existing worktree instead of duplicating checkouts, reject detached HEAD / `main` / `master` / default branch, and block before edits if existing dirty files overlap intended edits.
- **Startup tuple (`command`, `cwd`, `env`, `1..65535 port`):**
  1. Probe launch config (`__NO_LAUNCH_JSON__`/`__MISSING_CONFIGURATIONS__` fall through; `__MULTIPLE_CONFIGS__` asks selection; `__INVALID_LAUNCH_JSON__`/`__CONFIG_NOT_FOUND__` stops to fix):
```bash
SKILL_DIR="<absolute directory containing spec-polish SKILL.md>"
bash "$SKILL_DIR/scripts/read-launch-json.sh"
```
  2. Detect project type (`multiple*` asks selection; `unknown` asks unresolved facts directly), load only matching `references/dev-server-<type>.md`, and if needed resolve package manager + port (`references/dev-server-detection.md`):
```bash
SKILL_DIR="<absolute directory containing spec-polish SKILL.md>"
bash "$SKILL_DIR/scripts/detect-project-type.sh" "<repo-bounded-root>"
```
```bash
SKILL_DIR="<absolute directory containing spec-polish SKILL.md>"
bash "$SKILL_DIR/scripts/resolve-package-manager.sh" "<project-root>"
```
```bash
SKILL_DIR="<absolute directory containing spec-polish SKILL.md>"
bash "$SKILL_DIR/scripts/resolve-port.sh" "<project-root>" --type "<base-type>"
```
  3. Offer once to persist derived tuple via `references/launch-json-schema.md` (write resolved values only with consent).
- **Server attribution & verify:** Reuse port ONLY if process/cwd/checkout identity matches (never kill colliding listeners). Start unattributed server in background with private temp log, probe `http://localhost:<port>` (or server-reported HTTPS/URL) <=30s confirming process attribution (on failure show last 20 log lines only if run-owned). Open browser if available else print URL; keep non-loopback targets human-only without guessing loopback URLs; re-verify build/server identity on resume.

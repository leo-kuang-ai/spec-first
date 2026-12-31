# Procfile / Overmind Dev-Server Recipe

- **Signature:** `Procfile.dev` or `Procfile` at root WITHOUT `bin/dev` (Rails `bin/dev` takes precedence).
- **Command:** Prefer `Procfile.dev`; if using `Procfile`, verify its `web:` entry is intended for local dev. Run `overmind start -f "$selected_procfile"` (fallback `foreman start -f "$selected_procfile"`; ask if neither exists). Default port `3000` (parse `web:` `-p`/`--port` first). Never delete `.overmind.sock` or kill colliding owners automatically; multi-web Procfiles should use explicit `.claude/launch.json`.

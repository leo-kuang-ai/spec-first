# Dev-Server Port Detection (`scripts/resolve-port.sh`)

Run only when port is still unresolved (exit 1 `ERROR:` on invalid `--port`). Keeps already selected startup facts untouched; valid outputs `1..65535`. Never greps `AGENTS.md`/`CLAUDE.md` (or passes port selection to `spec-test-browser`).

1. Explicit `--port <n>` (`1..65535`)
2. Lexically scanned framework configs (`next.config.*`, `vite.config.*`, `nuxt.config.*`, `astro.config.*`; Vite for SvelteKit/modern Remix; requires `node`)
3. `Procfile.dev` then `Procfile` (`-p`/`--port` on `web:`)
4. Rails `config/puma.rb` (`port <n>`)
5. `docker-compose.yml` (`"<n>:<n>"`)
6. `package.json` `dev`/`start` scripts (`--port`/`-p`)
7. `.env.local` -> `.env.development` -> `.env` (`PORT=<n>`, intentionally stripping surrounding quotes `"`/`'` and `#` inline comments — preserve both parser behaviors!)
8. Defaults: `rails`/`next`/`nuxt`/`remix`/`procfile`/`unknown`=`3000`, `vite`/`sveltekit`=`5173`, `astro`=`4321`.

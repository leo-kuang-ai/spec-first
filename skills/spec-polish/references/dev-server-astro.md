# Astro Dev-Server Recipe

- **Signature:** `astro.config.{js,mjs,ts}` + `astro` in `package.json` (takes precedence over `vite.config.*` when both exist).
- **Command:** Lockfile PM (`npm run dev` / `pnpm dev` / `yarn dev` / `bun run dev`). Default port `4321` (`--port`/`server.port`). Runs identically across SSR and SSG; ignore Astro 4+ dev toolbar overlay.

# SvelteKit Dev-Server Recipe

- **Signature:** `svelte.config.{js,mjs,ts}` + `@sveltejs/kit` in `package.json` (distinguishes SvelteKit from plain Vite).
- **Command:** Lockfile PM (`npm run dev` / `pnpm dev` / `yarn dev` / `bun run dev`). Default port `5173` (`--port` or `vite.config.ts` `server.port`). Dev behavior is adapter-agnostic.

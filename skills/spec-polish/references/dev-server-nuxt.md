# Nuxt Dev-Server Recipe

- **Signature:** `nuxt.config.{js,mjs,ts}` + `nuxt` in `package.json`.
- **Command:** Lockfile PM (`npm run dev` / `pnpm dev` / `yarn dev` / `bun run dev`). Default port `3000` (`--port`/`PORT`). Probe only the Nuxt port (ignore internal Nitro server ports; use server-printed URL if incremented). Supports Nuxt 2 and Nuxt 3.

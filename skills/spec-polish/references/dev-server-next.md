# Next.js Dev-Server Recipe

- **Signature:** `next.config.{js,mjs,ts,cjs}` + `next` in `package.json`.
- **Command:** Lockfile package manager (`npm run dev` / `pnpm dev` / `yarn dev` / `bun run dev`; preserve `--turbo` if in script). Default port `3000` (`-p`/`--port`/`PORT`). In monorepos, set `cwd` in `.claude/launch.json` to the specific Next app; `.env.local` loads natively.

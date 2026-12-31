# Vite Dev-Server Recipe

- **Signature:** `vite.config.{js,ts,mjs,cjs}`.
- **Command:** `<pkg> run dev` (`package.json` lockfile PM). Default port `5173` (`--port`/`VITE_PORT`); reuse attributed instances only and respect server-printed port if auto-incremented (`--strictPort` fails on collision). Use `--host 0.0.0.0` in devcontainers/WSL; `server.hmr.port` overrides affect browser HMR only.

# `.claude/launch.json` Schema

Top-level JSON (`version: "0.2.0"`, `configurations: [...]`) consumed by `scripts/read-launch-json.sh`. Ignored extra VS Code keys are harmless; stub writer emits only active resolved fields (`name`, `runtimeExecutable`, `runtimeArgs`, `port`, optional repo-relative `cwd`, optional `env`). Replace template defaults with actual resolved command/cwd/env/port before saving.

| Type | Stub `name` | `runtimeExecutable` | `runtimeArgs` | Default `port` |
|---|---|---|---|---|
| Rails | `Rails dev` | `bin/dev` | `[]` | `3000` |
| Next.js | `Next dev` | `<pkg>` | `["run", "dev"]` | `3000` |
| Vite | `Vite dev` | `<pkg>` | `["run", "dev"]` | `5173` |
| Nuxt | `Nuxt dev` | `<pkg>` | `["run", "dev"]` | `3000` |
| Astro | `Astro dev` | `<pkg>` | `["run", "dev"]` | `4321` |
| Remix | `Remix dev` | `<pkg>` | `["run", "dev"]` | `3000` |
| SvelteKit | `SvelteKit dev` | `<pkg>` | `["run", "dev"]` | `5173` |
| Procfile | `Overmind dev` | `overmind` / `foreman` | `["start", "-f", "<selected_procfile>"]` | `3000` |

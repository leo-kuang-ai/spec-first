# Setup And Build

Read before preparing an Xcode test run; the entrypoint owns mutation and evidence boundaries.

1. **Readiness:** Require Xcode CLT, valid project/workspace, simulator, and active XcodeBuildMCP (`list_simulators`). On missing/failed probe, stop before discovery/builds and report the actual failure without editing host config (external host setup requires separate setup authorization).
2. **Select Project, Scheme, Simulator:** Use `discover_projs` and `list_schemes` (named arg selects scheme; blank/`current` selects known default/last scheme; ask on genuine ambiguity). Record pre-build source identity. Pick a compatible simulator via `list_simulators` (prefer already-booted unless user chose otherwise), note prior boot state, and `boot_simulator` only when needed.
3. **Build, Install, Launch:** Call `build_ios_sim_app` (preserve errors and stop on failure; capture actual app path, build log handle, and bundle ID from artifact/`Info.plist` — never infer bundle ID). Call `install_app_on_simulator`, `launch_app_on_simulator` (actual bundle ID), and `capture_sim_logs` (retain capture handle), then verify visible running UI via screenshot/observation before proceeding to [Test and report](test-and-report.md).

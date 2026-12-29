# Composing the PR Title and Body

Read `references/pr-description-writing.md` before composing Steps Pre-A through H.

- **Evidence by runtime purpose:** UI, CLI, API, workflows (including runtime MD/YAML), scoring, and config changes need concise validation notes or preserved existing Demo/Screenshots (inert docs, tests, metadata, and pure internal refactors do not; never label test output a demo or invent screenshots/captures — surface missing visual limits in pipeline mode).
- **Local teaching/archive config:** Parse `<repo-root>/.spec-first/config.local.yaml` (`uncommented` keys only): `pr_teaching_section:` (`false` disables Step B2/section/trailer/archival, else on); `pr_teaching_archive:` (`true` enables eligibility, else off). Requires separate `archive_authorization: authorized` (`archive:on` or visible handoff with exact paths; `archive:off` disables; description-only/update never archives).
- **Precedence:** Respect project PR templates and exact-template limits first; zero CE branding/model slugs/external image fetches; pass final body cleanly via temp file `--body-file <path>`.

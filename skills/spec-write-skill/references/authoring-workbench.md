# Authoring Workbench

Loaded for confirmed single-owner `base_operation=create|revise` + `effect=apply`.

## Tier A Short Path vs. Full Apply

- **Tier A:** typos, counts, metadata/terminology, unreachable pruning, or behavior-preserving restructure (no trigger/schema/contract/threshold/gate/roster/model-routing change). Waives Design Record & full pre-patch eval plan, but STILL requires owner check, authorization, preview/write-set binding, narrowest structural checks, and for restructures [Size Restructure Checkpoints](authoring-method.md#size-restructure-checkpoints) + [Restructure Coverage](evaluation-design.md#restructure-coverage).
- **Full apply:** write compact `Skill Design Record` (job/outcome, inputs, outputs/consumers, positive & negative/near-neighbor cases, owner, authority/side effects, primary failure mode, first verification target, invalidation) + pre-patch eval plan (`protected_behavior -> source carrier -> contract assertion -> semantic eval case`). Expand `Desired Capability Map` (`keep|extract|remove|add`), shape/module decision (multi-agent only when subproblems have distinct evidence, merge fails, benefit > coordination cost, single owner holds), or package topology preview ONLY when owners/consumers/carriers/architecture/risk change.
- **Restructure placement:** place moved blocks in the reference read by the executing step; keep pre-read rules in body; place required-read pointers before consumers; audit all moved blocks if one is misplaced.

## Preview Handoff & Atomic Write Receipt

Save run-local `manifest.json`, `scope.json`, and `write-set.json` in a canonical (`fs.realpathSync`, no symlink segments—note macOS `/var/folders`) `0700` private temp dir with `0600` exclusive-create files and run:
```bash
node "$SKILL_DIR/scripts/validate-authoring-preview.cjs" <manifest.json> \
  --authorized-root <confirmed-root> --allowed-paths <scope.json> --write-set <write-set.json> --json
```
- `manifest` (`schema_version: 'spec-write-skill.authoring-preview/v1'`): `target_repo_root`, `authorized_root`, `canonical_source_root`, `requested_effect: 'apply'`, `authorization_claim: 'ready'`, `source_snapshot` (covering `SKILL.md`, all declared/supporting paths, and parent dir entry hash for new files), `would_change` (`path`, `before_sha256`, `after_sha256`, `collision_disposition`, optional `supporting: true` for repo-level tests/docs/CHANGELOG inside `authorized_root`), `preserve`, `generated`, `not_touch`, `planned_side_effects`, `residual_risks`. Any dirty path being overwritten must record its current hash + explicit confirmation.
- Write canonical source ONLY when the host provides an atomic conditional patch primitive (`atomic-expected-hash` / expected-nonexistence) rejecting symlink/ancestor substitution (else `mutation: not-ready` and stop). Verify the post-write receipt via `verifyWriteReceipt({ preview, root, writeSet, patch_receipt })` (missing receipt → `actual_change_list_unavailable`, `completion_claim_allowed: false`); on partial failure report diff, reason, and rollback preview without auto-rolling back.

**Single-file preview example** (constructs inputs only; does not establish authorization or replace a real write receipt):
```js
const path = 'example-skill/SKILL.md';
const sha = bytes => require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const change = { path, before_sha256: sha(before), after_sha256: sha(after) };
const writeSet = [change];
const scope = { paths: [path], dirty_paths: [], pre_write_binding: true, conditional_patch_primitive: 'atomic-expected-hash' };
const manifest = {
  schema_version: 'spec-write-skill.authoring-preview/v1', target_repo_root: root,
  authorized_root: '.', canonical_source_root: 'example-skill', requested_effect: 'apply', authorization_claim: 'ready',
  source_snapshot: { files: [{ path, sha256: change.before_sha256 }] },
  would_change: [{ ...change, collision_disposition: 'replace' }], preserve: [], generated: [], not_touch: [],
  planned_side_effects: [], residual_risks: [],
};
({ manifest, scope, writeSet });
```

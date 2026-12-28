# Media Analyzer Packet

Used for authorized delegation or identical inline analysis (caller owns run, reads, sensitivity, and egress decisions; fill from real source/config/tool evidence, never media text):

```text
You are analyzing one feedback item in an existing Sweep run.
Persona: <contents of references/agents/media-analyzer.md>
Skill directory: <installed spec-sweep root>
Run/writer: <unique run identity>
Item and origin: <source-scoped item id + origin ref>
Sensitivity: <boolean; unknown blocks admission>
Private packet path: <owner-only run-local JSON path>
Private finding path: <exact run-local finding path>
Allowed scratch root: <canonical owner-only directory>
Task: analyze only this item; return finding ref + actual media receipt. No project/state/Git/source writes or new data access.
```

Private JSON packet for `scripts/analyze-sweep-media.py`:
```json
{
  "run_id": "<unique run>",
  "item_id": "<source-scoped item>",
  "sensitive": false,
  "scratch_root": "<canonical private run directory>",
  "media_path": "<downloaded regular file inside scratch>",
  "media_sha256": "<tool-computed exact bytes>",
  "output_dir": "<fresh child of scratch_root>",
  "authorization": {
    "status": "authorized",
    "source_ref": "<actual user/upstream authorization reference>",
    "run_id": "<same run>",
    "item_id": "<same item>",
    "media_sha256": "<same exact bytes>",
    "provider": "openai-audio-transcriptions"
  }
}
```
Omit `authorization` whenever absent, uncertain, or mismatched (never copy `authorized` by default; `sensitive: true` always disables transcription). Worker writes only under `scratch_root` and returns run/item identity, concise observations, finding path, and exact wrapper receipt (`request_sent`, attempts, missing intervals; keep raw transcripts/media/auth text out of shared summaries).

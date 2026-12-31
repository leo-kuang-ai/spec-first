# Judge Evaluation Prompt Template

Orchestrator samples outputs using fixed `sample_seed`, splits into `metric.judge.batch_size` chunks, dispatches `ceil(sample_size / batch_size)` authorized isolated judges (recording requested vs serving model identity), validates exact `item_id` coverage (missing/duplicate/extra = incomplete evidence), and aggregates `metric.judge.scoring.primary` + `scoring.secondary`. Never cache across differing rubric/model/context keys or treat uncalibrated labels as calibrated.

## Item Evaluation Template (`{rubric}`, `{items_json}`)

```text
Score each sampled item independently against the rubric. Return ONLY a valid JSON array (no prose/markdown), preserving every input item once.

<rubric>{rubric}</rubric>
<items>{items_json}</items>

Required keys per element: "item_id", all fields requested by {rubric} (matching metric.judge.scoring.primary), and "ambiguous" (boolean; provide best score and flag borderline/low-context items).
Example: [{"item_id": "cluster-42", "score": 4, "distinct_topics": 1, "outlier_count": 0, "ambiguous": false}]
```

## Singleton Evaluation Template (`{singleton_rubric}`, `{singletons_json}`, `{cluster_summaries}`)

```text
Evaluate whether each ungrouped singleton belongs in an existing cluster. Return ONLY a valid JSON array covering every input item once.

<rubric>{singleton_rubric}</rubric>
<singletons>{singletons_json}</singletons>
<existing-clusters>{cluster_summaries}</existing-clusters>

Required keys per element: "item_id", all fields requested by {singleton_rubric} (e.g. "should_cluster": boolean, "best_cluster_id": string|null, "confidence": 1..5).
Example: [{"item_id": "issue-1234", "should_cluster": true, "best_cluster_id": "cluster-42", "confidence": 4}]
```

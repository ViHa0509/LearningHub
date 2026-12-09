# Design

1. **Learned** node = has a lesson of the user, or at least one non-archived linked note (same counts as `list_roadmap`).
2. **Ranking** of unlearned nodes of the domain, ties broken by roadmap (YAML) order:
   1. children of a learned node (reason "Builds on <parent title>, which you have learned"),
   2. top-level nodes with no learned node yet in their subtree, in roadmap order (reason "Next main topic of the roadmap"),
   3. every other unlearned node (reason "Not learned yet").
   When the review queue exists, nodes are not affected by it (keep the rule simple).
3. **Tool** `suggest_next` args `{domain: str, limit?: int 1-10, default 5}` -> `{domain, title, learned: n, total: n, suggestions: [{node_id, title, parent, reason}]}`; unknown domain -> the same error as `list_roadmap`; every node learned -> empty suggestions and summary "Every topic of <title> is learned". Read-only: added wherever `list_roadmap` is listed as a read tool, so per-agent tool settings treat it alike. Summary line "Suggested N next topics for <title>".
4. **Assistant instructions** (`agents.py`): when asked what to learn next, call `suggest_next` and answer with the list and reasons; do not invent topics outside the roadmap.
5. **UI**: `RoadmapMap` gets an optional `onSuggestNext`; when set (agent available) it shows a "What next?" button in the roadmap header beside the existing actions, same button class. `AppShell` passes `() => askAgent(\`What should I learn next in this roadmap (${route.domain})?\`)`.
6. **Evals**: two golden questions in `evals/test_golden.py` (marked `live`): a domain with one learned parent expects a `suggest_next` call and the child topic named; a fully unlearned domain expects the first top-level node.

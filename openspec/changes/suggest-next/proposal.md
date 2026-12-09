# What next? (next-topic suggestions)

## Why

Vision goals 2 and 4: "know what to learn next" and "an agent that suggests next topics". The agent can list a roadmap with progress but has no rule for what comes next, so the user reasons it out by hand (backlog idea "Next-topic suggestion tool for the agent", 2026-11-07). Learning apps rank next steps from what the learner already covered; a deterministic rule keeps it testable.

## What Changes

- New read-only agent tool `suggest_next(domain, limit?)`: unlearned nodes of a roadmap, ranked deterministically (see design), each with a short reason.
- A "What next?" button on a roadmap page that asks the assistant, which answers with the tool's ranking.
- Two golden questions for the live evals.

## Capabilities

### Modified Capabilities

- `agent-chat`: one new requirement, "Suggest what to learn next".

## Impact

- Backend: `app/agent/tools.py` (spec and handler, read-only tool list), `app/agent/agents.py` (assistant instructions mention it), `evals/test_golden.py`.
- Frontend: `RoadmapMap.tsx` (button), `AppShell.tsx` (wires `askAgent`), their tests; `e2e/fake_llm.py` script for the e2e.
- No migration, no backup change.

# Tasks

Contract: `design.md` and `specs/agent-observability/spec.md`.

- [x] 1.1 `langfuse==5.2.0`; `app/agent/tracing.py`; startup/shutdown in `app/main.py`; `LANGFUSE_*` removed in `tests/conftest.py` and emptied in `E2E_ENV`. Verify: pytest (not configured -> no client; raising client -> answer unchanged); ruff; mypy.
- [x] 1.2 `Turn.usage` from Anthropic (summed over paused turns) and non-streamed OpenAI-compatible answers. Verify: pytest with fake responses.
- [x] 1.3 Observations in `AgentModel.run`, `AgentModel._call` (complete and Claude Code own run) and `tool_loop`. Verify: pytest with an in-memory span exporter (run + generations + tool spans, error level, standalone complete, no content in any exported attribute).
- [x] 2.1 Full checks and e2e suite unchanged (no UI change). Verifier report.
- [x] 3.1 Serverless delivery (design 8): client built in `create_app`; flush after each root observation when `VERCEL` is set. Verify: pytest (with VERCEL set, flush is called once after an agent run and once after a standalone complete; without it, no flush; a raising flush does not change the answer); ruff; mypy.

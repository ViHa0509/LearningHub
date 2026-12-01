# Proposal: monitor agents with Langfuse (metadata only)

## Why
There is no view of how the agents behave over time: which models and providers run, how long a call takes, how many steps and tool calls a run uses, where errors and fallbacks happen, how many tokens are spent. Logs (`learninghub.llm`) hold single records only. Langfuse (cloud, `LANGFUSE_BASE_URL`) shows traces, latency and token use per agent and user.

## What changes
- When `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` are both set, the backend sends a trace per agent run to Langfuse: the run, each model call (provider type, model, duration, tokens when the provider reports them, error category, fallback) and each tool call (tool name, duration, ok/error). Without the keys nothing is sent and nothing changes.
- **Metadata only.** No prompt, answer, message, tool input or tool output text, note content, key or token ever goes to Langfuse (owner decision 2026-12-01; keeps the rule "never log prompt or answer text").
- `Turn` carries token usage when the provider reports it.
- Tests and e2e never send to Langfuse.

## Not in this change
- Prompt/answer text in traces (any user), Langfuse prompt management, datasets, scores or evals.
- Spans inside the Claude Code CLI's own loop (its run is one model observation).
- Token usage of streamed OpenAI-compatible answers (no `stream_options` change).
- Any UI or admin setting; configuration is environment only.

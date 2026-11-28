# Tasks

Contract: `design.md` and `specs/agent-chat/spec.md`.

- [x] 1.1 `read_news` tool, prompt lines, tool lists. Verify: pytest with an injected fetch (by id, by URL, unknown id/URL makes no request, malformed id, fetch error, closing marker escaped, not offered to other agents).
- [x] 2.1 News page "Ask the agent" text with the news id. Verify: Vitest; lint; build.
- [x] 3.1 Fake LLM `[[news:<id>]]` trigger; e2e for the scenarios that e2e can reach. Verify: `npm run e2e` passes.
- [x] 3.2 Verifier report.

# Tasks

Contract: `design.md`.

## 1. Backend

- [x] 1.1 `suggest_next` tool (design 1-4) and two golden eval questions (design 6, not run: they need a real provider); pytest for "Builds on a learned topic", "Nothing learned yet", "Everything learned", "Only the user's own progress" and unknown domain; backend tests, lint and types pass

## 2. Frontend

- [x] 2.1 "What next?" button (design 5); Vitest for "What next? button" and "No agent"; `npm test`, `npm run lint`, `npm run build` pass

## 3. E2E and verification

- [x] 3.1 qc-e2e: in an e2e file, "What next?" on a roadmap sends the question to the fake LLM and the answer shows; the button is absent without an agent; the touched e2e files pass
- [x] 3.2 Every check in `CLAUDE.md` passes and `openspec validate suggest-next --strict` passes; verifier report

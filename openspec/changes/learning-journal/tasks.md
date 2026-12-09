# Tasks

Contract: `design.md`.

## 1. Backend

- [x] 1.1 `GET /api/journal` (design 1-3) in `app/routes/journal.py`, registered in `main.py`; pytest for every scenario of "Activity comes from the user's own data", "Days follow the user's time zone" and "Streaks"; backend tests, lint and types pass

## 2. Frontend

- [x] 2.1 `#/journal` route, top-bar "Journal" link, `JournalPage.tsx` with heatmap, streaks, day list and empty state (design 4-5), `api.ts` and `fakeApi.ts`; Vitest for "Open the journal", "Empty journal", "A day with mixed activity" and the route; `npm test`, `npm run lint`, `npm run build` pass

## 3. E2E and verification

- [x] 3.1 qc-e2e: `e2e/journal.e2e.ts` (open from the top bar, a day with an imported note links to it, empty state) and the phone scenario in `e2e/responsive.e2e.ts`; screenshots light and dark; the touched e2e files pass
- [x] 3.2 Every check in `CLAUDE.md` passes and `openspec validate learning-journal --strict` passes; verifier report

# Tasks

Contract: `design.md`. Frontend only.

## 1. Frontend

- [x] 1.1 Remove the Lab link, route, page and lab-only files (design 1-5, 7); update `TopBar.test.tsx` (no Lab link) and `route.test.ts` (`#/a2ui-lab` parses to home); `npm test`, `npm run lint`, `npm run build` pass

## 2. E2E and verification

- [x] 2.1 qc-e2e: delete `e2e/a2ui-lab.e2e.ts`; in `e2e/responsive.e2e.ts` remove the Lab tests and check the phone top bar has no Lab link and no sideways scroll (design 6); the A2UI chat e2e still passes; `npm run e2e` passes
- [x] 2.2 Every check in `CLAUDE.md` passes and `openspec validate remove-a2ui-lab --strict` passes; verifier report

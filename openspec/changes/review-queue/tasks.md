# Tasks

Contract: `design.md`. Depends on `learning-journal` (task 1.2 and 2.1 touch the journal).

## 1. Backend

- [x] 1.1 Migration `0030_node_reviews.py` and model (design 1); `alembic upgrade head` on dev and test; backend tests pass
- [x] 1.2 `next_review` and the review routes (design 2-4), journal kind `review` (design 7), backup and restore of `node_reviews` (design 8); pytest for every scenario of "Review topics", "Mark a review", "Reviews are kept in backups" and "Reviews in the journal"; backend tests, lint and types pass

## 2. Frontend

- [x] 2.1 `#/review` route, top-bar "Review" link with due badge, `ReviewPage.tsx` (design 5-6), journal review kind; Vitest for "A new note makes a topic", "Remembered", "Quiz me", "Badge", "Nothing due"; `npm test`, `npm run lint`, `npm run build` pass

## 3. E2E and verification

- [x] 3.1 qc-e2e: `e2e/review.e2e.ts` (a due topic, Remembered moves it out with "Next review in 1 day" or the right interval, Forgot, badge count, Quiz me sends to the fake LLM) and a phone check in `e2e/responsive.e2e.ts`; screenshots light and dark; the touched e2e files pass
- [x] 3.2 Every check in `CLAUDE.md` passes and `openspec validate review-queue --strict` passes; verifier report

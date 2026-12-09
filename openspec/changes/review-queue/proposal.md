# Review queue (spaced repetition)

## Why

Vision goal 1: "never lose past learning". Notes and lessons are kept but never revisited, so older topics fade. Spaced-repetition apps (Anki, RemNote) show that reviewing at growing intervals keeps knowledge. A simple fixed-interval scheduler (SM-2-lite, no ease factor) is enough here and easy to test (backlog idea "Review queue for past lessons", 2026-11-07).

## What Changes

- New page `#/review`, reached from a "Review" link in the top bar with a badge showing how many topics are due.
- Every roadmap node that has a lesson or a linked note is a review topic. A topic is first due 1 day after the user first learned it (earliest note or lesson date).
- On each due topic the user can open its lesson, ask the agent "Quiz me" on it, and mark it **Remembered** (next interval: 1, 3, 7, 21, 60 days, then stays at 60) or **Forgot** (back to 1 day).
- Reviews appear in the Journal (`learning-journal`) as a fourth kind of activity.

## Capabilities

### New Capabilities

- `review-queue`

### Modified Capabilities

- `learning-journal`: reviews are counted as activity.

## Impact

- Migration `0030_node_reviews.py`: new table `node_reviews` (user_id, node_id, step, due_at, last_reviewed_at), RLS like every table.
- Backend: `app/routes/review.py`, `main.py`, `app/routes/journal.py`, backup and restore (`app/data_sync/`) include `node_reviews`.
- Frontend: `lib/route.ts`, `TopBar.tsx`, new `ReviewPage.tsx`, `api.ts`, `fakeApi.ts`, `index.css`, `JournalPage.tsx` (review kind).

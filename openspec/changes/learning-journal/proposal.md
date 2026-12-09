# Learning journal and activity heatmap

## Why

Vision goal 3: "a learning journal that shows what was learned and when". Notes, lessons and exams already carry dates, but nothing shows learning over time. roadmap.sh shows a per-day activity heatmap on its profiles; a heatmap plus a day list gives the same at-a-glance view here (backlog idea "Learning journal timeline", 2026-11-07).

## What Changes

- New page `#/journal`, reached from a "Journal" link in the top bar.
- A yearly activity heatmap (last 53 weeks, one cell per day, darker = more activity), the current and the longest streak (days in a row with activity), and the list of the selected day's activity with links.
- Activity is derived from existing data, no events table: notes imported or saved (`notes.created_at`, archived notes excluded), lessons written or edited (`lessons.updated_at`, last edit only), submitted mock exams (`exam_attempts.submitted_at`). Days follow the user's time zone.
- `GET /api/journal` answers the per-day counts and items for the signed-in user only.

## Capabilities

### New Capabilities

- `learning-journal`

## Impact

- Backend: new route module `app/routes/journal.py`, registered in `main.py`; no migration.
- Frontend: `lib/route.ts` (`journal` page), `TopBar.tsx`, new `JournalPage.tsx`, `api.ts`, `test/fakeApi.ts`, `index.css`.
- No backup change (nothing new is stored).

# Design

1. **API** `GET /api/journal?days=371` (default 371, max 371; needs a session). Answer:
   `{ "timezone": "<IANA>", "days": [{"date": "YYYY-MM-DD", "count": n, "items": [{"kind": "note"|"lesson"|"exam", "title": str, "href": str, "at": iso}]}], "current_streak": n, "longest_streak": n }`.
   Only days with activity are listed, newest first. Items per day newest first.
   - note: user's notes with `archived_at IS NULL`, by `created_at`; title = note title; href `#/note/<id>`.
   - lesson: user's lessons by `updated_at`; title = the node title from the roadmap (fallback node id); href `#/lesson/<domain>/<node>`.
   - exam: user's `exam_attempts` with `submitted_at` set; title = "<bank name>: <score>%" (score as stored); href `#/exam/<id>`.
   Every query filters by the current user (`app/auth/current.py`).
2. **Days** are counted in the user's time zone (the profile time zone; UTC when unset). The window ends today in that zone.
3. **Streaks**: current = days in a row with activity ending today, or ending yesterday when today has none yet; longest = the longest run in the window.
4. **Page** `#/journal` (`JournalPage.tsx`): heading "Journal", streak line ("Current streak: N days · Longest: M days"), a heatmap grid of 53 columns (weeks, Monday first) x 7 rows; each cell is a button with `aria-label` "<date>: <n> activities" and 5 levels (0, 1, 2-3, 4-6, 7+) using theme tokens so light and dark both read. Clicking a cell (or the default: the latest active day) shows that day's items below as `session-list` / `session-row` rows linking to `href`. Empty state: "No learning activity yet. Import a note or write a lesson to start your journal."
5. **Top bar**: a "Journal" link with an icon next to "News", same pattern. Under 640 px the top-bar link is hidden and the avatar Account menu shows a "Journal" menuitem (class `account-nav`) instead; that item is hidden at 640 px and above. Phone: the heatmap scrolls inside its own box (`overflow-x: auto`), never the page; it starts scrolled to the newest week.
6. Tests: pytest for the route (empty, each kind, archived excluded, other user's data excluded, time zone day boundary, streaks); Vitest for the page (cells, levels, select a day, empty state) and the route parser.

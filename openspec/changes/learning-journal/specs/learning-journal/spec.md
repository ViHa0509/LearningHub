# Spec Delta

## Purpose

Shows what the user learned and when: a yearly activity heatmap, streaks, and the items of each day.

## ADDED Requirements

### Requirement: Journal page
The app SHALL have a Journal page at `#/journal`, reached from a "Journal" link in the top bar, for every signed-in user. It shows a heatmap of the last 53 weeks with one cell per day, the current and the longest streak, and the activity of one selected day.

#### Scenario: Open the journal
- **WHEN** a signed-in user clicks "Journal" in the top bar
- **THEN** the address is `#/journal` and the heatmap, the streaks and the latest active day's items are shown

#### Scenario: Empty journal
- **GIVEN** a user with no notes, lessons or submitted exams
- **WHEN** they open the journal
- **THEN** the heatmap has no active day, both streaks are 0 and the page says "No learning activity yet. Import a note or write a lesson to start your journal."

### Requirement: Activity comes from the user's own data
The journal SHALL count, per day: notes imported or saved (not archived), lessons written or edited (their last edit), and submitted mock exams. It MUST show only the signed-in user's data.

#### Scenario: A day with mixed activity
- **GIVEN** the user imported a note and edited a lesson on the same day
- **WHEN** they select that day
- **THEN** the day's count is 2 and both items are listed, each linking to its note or lesson page

#### Scenario: Archived notes are left out
- **GIVEN** a note that is archived
- **WHEN** the user opens the journal
- **THEN** that note is not counted or listed

#### Scenario: Another user's activity
- **GIVEN** another user imported notes today
- **WHEN** the user opens the journal
- **THEN** those notes are not counted or listed

### Requirement: Days follow the user's time zone
The journal SHALL group activity by day in the user's profile time zone, or UTC when none is set.

#### Scenario: Late evening import
- **GIVEN** a user in time zone `Asia/Ho_Chi_Minh` who imported a note at 23:30 local time (16:30 UTC)
- **WHEN** they open the journal
- **THEN** the note is counted on that local date

### Requirement: Streaks
The current streak SHALL be the number of days in a row with activity ending today, or ending yesterday when today has no activity yet. The longest streak SHALL be the longest such run in the shown year.

#### Scenario: Streak kept until today ends
- **GIVEN** activity on each of the last 3 days before today and none today
- **WHEN** the user opens the journal
- **THEN** the current streak is 3

#### Scenario: Streak broken
- **GIVEN** no activity yesterday or today
- **WHEN** the user opens the journal
- **THEN** the current streak is 0 and the longest streak still shows the best run

### Requirement: Journal on small screens
On a phone the heatmap SHALL scroll sideways inside its own box, starting at the newest week; the page itself MUST NOT scroll sideways.

#### Scenario: Phone
- **GIVEN** a 390 x 844 viewport
- **WHEN** the user opens the journal
- **THEN** the newest week is visible and the page has no sideways scroll

# Spec Delta

## Purpose

Brings past learning back at growing intervals so it is not forgotten.

## ADDED Requirements

### Requirement: Review topics
Every roadmap node with a lesson or a linked, non-archived note of the user SHALL be a review topic. A topic never reviewed SHALL be due one day after it was first learned (its earliest note or lesson date).

#### Scenario: A new note makes a topic
- **GIVEN** the user linked a note to `backend/http` two days ago and never reviewed it
- **WHEN** they open the Review page
- **THEN** `backend/http` is in "Due now" with "Never reviewed"

#### Scenario: Not yet due
- **GIVEN** a lesson on `frontend/css` written today
- **WHEN** the user opens the Review page
- **THEN** `frontend/css` is not in "Due now" and is listed under "Upcoming" for tomorrow

### Requirement: Mark a review
On a due topic the user SHALL be able to mark **Remembered** or **Forgot**. Remembered moves the topic to the next interval of 1, 3, 7, 21, 60 days (60 stays 60); Forgot sets it back to 1 day. The row leaves "Due now" and the page says when the next review is.

#### Scenario: Remembered
- **GIVEN** a due topic reviewed once before (interval 1 day)
- **WHEN** the user clicks Remembered
- **THEN** the topic is due again in 3 days and the page says "Next review in 3 days"

#### Scenario: Forgot
- **GIVEN** a due topic at the 21-day interval
- **WHEN** the user clicks Forgot
- **THEN** the topic is due again in 1 day

#### Scenario: Not the user's topic
- **WHEN** a request marks a node that is not one of the user's topics
- **THEN** the answer is 404 and nothing is stored

### Requirement: Quiz me
Each due topic SHALL offer "Quiz me" when the agent is available. It opens the agent panel and asks the agent to quiz the user on that topic from their lesson and notes.

#### Scenario: Quiz me
- **GIVEN** the agent is available
- **WHEN** the user clicks Quiz me on `backend/http`
- **THEN** the agent panel opens and a question naming `backend/http` is sent

### Requirement: Due count in the top bar
The top bar SHALL show a "Review" link with the number of due topics when there are any.

#### Scenario: Badge
- **GIVEN** 2 topics are due
- **WHEN** the user opens any page
- **THEN** the Review link shows 2

#### Scenario: Nothing due
- **GIVEN** no topic is due
- **WHEN** the user opens the Review page
- **THEN** the link shows no number and the page says "Nothing to review today."

### Requirement: Reviews are kept in backups
The user's review schedule SHALL be included in the data backup and come back on restore.

#### Scenario: Backup and restore
- **GIVEN** a user with a reviewed topic
- **WHEN** they back up and restore their data
- **THEN** the topic keeps its next review date

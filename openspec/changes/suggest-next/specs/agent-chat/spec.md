# Spec Delta

## ADDED Requirements

### Requirement: Suggest what to learn next
The agent SHALL have a read-only `suggest_next` tool that ranks a roadmap's unlearned topics: children of learned topics first, then main topics not started, then the rest, each in roadmap order with a short reason. A roadmap page SHALL have a "What next?" button that asks the assistant when the agent is available.

#### Scenario: Builds on a learned topic
- **GIVEN** the user has a lesson on `backend/http` and nothing on its children
- **WHEN** the agent calls `suggest_next` for `backend`
- **THEN** the first suggestions are the children of `backend/http`, each with the reason "Builds on HTTP, which you have learned"

#### Scenario: Nothing learned yet
- **GIVEN** the user has no notes or lessons in `devops`
- **WHEN** the agent calls `suggest_next` for `devops`
- **THEN** the first suggestion is the first top-level node of the devops roadmap

#### Scenario: Everything learned
- **GIVEN** every node of a roadmap has a note or a lesson
- **WHEN** the agent calls `suggest_next` for it
- **THEN** the suggestions are empty and the summary says every topic is learned

#### Scenario: Only the user's own progress
- **GIVEN** another user has lessons in `backend`
- **WHEN** the agent calls `suggest_next` for `backend` for this user
- **THEN** those lessons do not count as learned

#### Scenario: What next? button
- **GIVEN** the agent is available and the user is on the `backend` roadmap page
- **WHEN** they click "What next?"
- **THEN** the agent panel opens and a question asking what to learn next in `backend` is sent

#### Scenario: No agent
- **GIVEN** the agent is not available
- **WHEN** the user opens a roadmap page
- **THEN** no "What next?" button is shown

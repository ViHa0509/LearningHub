# Spec Delta

## ADDED Requirements

### Requirement: Reviews in the journal
The journal SHALL count a topic's latest review on the day it was made, as "Reviewed <topic title>", linking to the topic's lesson page.

#### Scenario: A review shows in the journal
- **GIVEN** the user marked `backend/http` Remembered today
- **WHEN** they open the journal and select today
- **THEN** "Reviewed HTTP" (the node's title) is listed and today's count includes it

## ADDED Requirements

### Requirement: The assistant reads an item of the News list
The assistant SHALL have a tool that reads the article of one item of the News list, chosen by its news id or its exact URL. It MUST request only URLs stored for News items, through the safe fetch, and give the text to the model marked as untrusted data. Nothing is stored. "Ask the agent" on the News page SHALL put the item's news id in the message.

#### Scenario: Explain a news item
- **GIVEN** an item of the News list whose page can be read
- **WHEN** the user presses "Ask the agent" on it and sends the message
- **THEN** the assistant reads the article with read_news and the trace shows "Read news '<title>'"

#### Scenario: Only News items are read
- **WHEN** the model asks read_news for a URL that is not a News item
- **THEN** no request is made and the tool answers an error naming the rule

#### Scenario: Page cannot be read
- **GIVEN** a News item whose page refuses or fails
- **THEN** the tool answers "could not read <url>: <reason>" and the assistant says it could not read the article

#### Scenario: Ask the agent names the item
- **WHEN** the user presses "Ask the agent" on a News item
- **THEN** the chat input holds the title, the URL and the news id, and nothing is sent yet

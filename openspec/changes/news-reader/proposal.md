# Proposal: the assistant reads a news article

## Why
"Ask the agent" on the News page sends only the title and URL. The assistant has no tool that reads a page by URL (`fetch_reference` reads only links stored for a roadmap topic), so it answers "I could not read this article".

## What changes
- A new assistant tool `read_news` reads the article of one item of the News list, chosen by its news id (or its exact URL). Only links stored in `news_items` (from the configured feeds) are ever requested; the model cannot pick any other URL. The page text goes to the model inside `<untrusted_news_content>`; nothing is stored.
- "Ask the agent" puts the news id in the message, and the prompt tells the assistant to read the item with `read_news` before it explains it.

## Not in this change
- Reading arbitrary URLs the user pastes (only News list items).
- Storing the article or importing it as a note.

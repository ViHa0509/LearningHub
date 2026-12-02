## ADDED Requirements

### Requirement: Agent runs are traced to Langfuse when configured
The backend SHALL send a trace for each agent run and each standalone model call to Langfuse when both `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` are set, and SHALL send nothing when either is missing. A trace holds the run, each model call (model, provider type, duration, token usage when reported, error category) and each tool call (tool name, duration, ok or error), with the user's id as the trace user.

#### Scenario: Run with tools is traced
- **GIVEN** Langfuse keys are set
- **WHEN** the assistant answers with one tool call
- **THEN** one trace holds an agent observation, two generation observations and one tool observation named after the tool

#### Scenario: Provider error is traced
- **GIVEN** Langfuse keys are set and the provider fails
- **THEN** the generation observation has level ERROR and the error category only

#### Scenario: Not configured
- **GIVEN** no Langfuse keys
- **THEN** no Langfuse client is built and agent answers are unchanged

### Requirement: Traces carry metadata only
Traces MUST NOT contain prompt, system prompt, message, answer, tool input or tool output text, note or lesson content, keys or tokens.

#### Scenario: No content leaves the app
- **WHEN** an agent run is traced
- **THEN** no exported observation has an input or output, and no attribute contains the user's message, the answer or a tool result

### Requirement: Tracing never breaks a request
A failure of the tracing client SHALL be logged without message text and MUST NOT change or fail the agent's answer.

#### Scenario: Langfuse fails
- **GIVEN** the tracing client raises
- **WHEN** the user sends a message
- **THEN** the answer is the same as without tracing

### Requirement: Traces are delivered from a serverless host
On a serverless host (Vercel) the backend SHALL send each trace before the request ends, because the function may be frozen afterwards.

#### Scenario: Agent run on Vercel
- **GIVEN** Langfuse keys are set and the backend runs on Vercel
- **WHEN** an agent run ends
- **THEN** the traces are flushed to Langfuse before the answer is returned

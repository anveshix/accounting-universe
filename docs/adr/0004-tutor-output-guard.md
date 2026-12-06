# The AI tutor explains the engine; it never overrides it

The optional AI tutor is reached through a server-side proxy that holds the API key, and its reply is refused if it contains any figure of three or more digits that is not already in the engine's facts or the student's question. The model is told to explain, never compute; the guard enforces that in code, not only in the prompt.

## Considered Options

- *Let the model answer freely*: the most flexible, but a model that rounds or invents a figure would contradict the exact **paise** figures the student is learning — undermining the app's core guarantee.
- *No AI tutor at all*: the safest, but the tutor is purely additive — if it is not configured or a reply is withheld, the app is unchanged, so the guarded version adds help without risking the numbers.

## Consequences

A withheld reply is replaced with a fixed message; the tutor can never introduce a new number. The proxy also rate-limits per IP and caps daily cost, and sends no student name or progress — only the question, the chapter and the engine facts.

# Local-first, no accounts or sync

Progress lives on the student's own device (IndexedDB, with a memory fallback) and nothing about a student ever leaves it: there are no accounts, no sign-in and no central teacher view. Teachers work from files students hand over. This is a deliberate boundary decision — the users are school students, so no personal data is collected or transmitted.

## Considered Options

- *Accounts + server sync*: enables a live teacher dashboard, but requires collecting and storing data about minors and a backend to operate — a compliance and trust cost the app is not willing to pay for a classroom tool.
- *Local-only with no export*: simplest, but a student who clears browser data loses all progress; a self-contained export/import keeps the local-first promise while being recoverable.

## Consequences

The app works fully offline and needs no backend; "teacher report" and progress backup are file-based. Any future server-side feature must justify collecting student data and will not default to it.

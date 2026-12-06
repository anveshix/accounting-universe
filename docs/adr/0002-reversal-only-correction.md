# Reversal-only correction of a posted entry

A posted **journal entry** is frozen and can never be edited or deleted; the only way to correct a mistake is to post a single, equal-and-opposite **reversal**, which itself cannot be reversed. This makes the journal an immutable audit trail: every balance, **trial balance** and T-account is derived from the journal, so there is no second copy of state that can drift.

## Considered Options

- *Edit or delete the entry*: feels natural for a learning app, but destroys the audit trail and lets a student (or a bug) silently rewrite history — the opposite of what accounting requires.
- *Allow multiple reversals or edit-after-reverse*: adds states with no accounting meaning; one reversal per entry is the smallest model that preserves the record.

## Consequences

Corrections cost an extra entry and a reason; `Ledger.reverse` enforces the lifecycle (POSTED → REVERSED, REVERSAL is final). The audit trail (`auditTrail()`) records every post and reversal in sequence.

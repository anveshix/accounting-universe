# Exercises

Hand-verified, canonical worked exercises that complement the app's auto-generated practice. Each
exercise is a small, self-contained accounting problem with three parts:

```
<section>/<exercise>/
  explainer/readme.md   — the concept a student needs first (no TODOs)
  problem/readme.md     — the question, with concrete numbers
  solution/readme.md    — the worked answer
```

## Naming

- **Sections**: `XX-section-name/` (e.g. `01-double-entry-basics`).
- **Exercises**: `XX.YY-exercise-name/` inside a section (e.g. `01.01-journal-entry-and-ledger`).
- Names are dash-case.

## Validation

Every solution is recomputed with the engine and asserted by
`packages/curriculum/test/exercises.test.ts`, so the documented figures can never drift from the code
they teach. Add a test for each new exercise before writing its solution readme.

| Exercise | Topic | Covers |
|---|---|---|
| `01.01` | Journal entry and ledger | debit/credit, posting, trial balance |
| `01.02` | Trial balance and reversal | correction by reversal, audit trail |
| `02.01` | SLM and WDV depreciation | the two depreciation methods |
| `03.01` | Profit-sharing ratio | exact allocation of profit |

# Spec: refresh the legacy bank fingerprint after the anti-clone shield

Lifecycle: **stage 1 (spec, approved by Paras on 2026-12-20) and stage 2 (design)**.

## Problem (समस्या)
`ci` and `Deploy to GitHub Pages` fail on `main` at 73cfb0d (PR #88, anti-clone shield). Both stop on one test,
`packages/curriculum/test/legacy-banks.test.ts` → "were extracted from the current legacy file". The test compares the
SHA-256 of the root `index.html` with `LEGACY_V1.source.sha256` in the generated file
`packages/curriculum/src/banks/legacy-v1.ts`. PR #88 added 11 lines to the `<head>` of `index.html` and the generator
was not re-run, so the saved hash and the recorded line numbers went stale. All other 3,268 tests passed.

## Fix (सुधार)
Re-run `node tools/extract-legacy-banks.mjs`. The anti-clone shield, `index.html` and every question stay unchanged.

## Design (डिज़ाइन)
- **Files:** `packages/curriculum/src/banks/legacy-v1.ts` (generated, refreshed), this spec, `docs/CHANGELOG.md`.
- **Interfaces:** none change.
- **Data changes:** `source.sha256` and the seven `source.arrays` line numbers (each +11). Item counts are unchanged:
  m1 50, m2 69, m4 49, m5 25, TB_POOL 25, TB_ITEMS 41, BAL 14.
- **Dependencies:** none added.
- **Risks (जोखिम):** any later edit to the root `index.html` (for example changing the shield or its allowed hosts)
  trips this test again. Re-run the generator in the same commit as the edit.

## Tests (परीक्षण)
The existing test is the check: red on `main`, green once the generated file matches `index.html`. CI runs the full
`npm run check` on the PR.

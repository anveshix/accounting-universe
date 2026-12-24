# CLAUDE.md — Accounting Universe

CBSE Class XI–XII Accountancy (055), 2026–27, learned by doing. Live: https://anveshix.github.io/accounting-universe/

**Read `AGENTS.md` first.** It is the full contract (map, commands, rules, state machines). This file only adds
what a new session needs in its first minute, so it does not re-read the whole repo.

@AGENTS.md

## Start of every session
- Read `docs/RELEASE_READINESS.md` (what is honestly done) and `docs/CHANGELOG.md` (last changes). Do not open
  the audit and plan files in `docs/` unless the task names them.
- Owner priority (Dec 2026): Class XII first (board relevance), then the simulator and interactive layer. Notes
  and lesson plans come later.
- One task = one branch = one PR. Run `npm run check` before every push; run `npm run check:all` only before a PR.

## Content rule (most important)
- Every new or changed question, answer key or worked figure must be checked against the CBSE 2026–27 syllabus
  (`docs/CBSE_2026_27_SYLLABUS_MATRIX.md`) and marked **teacher review needed** in the PR description.
  Nothing AI-written reaches students as final until the owner (a PGT Commerce teacher) has checked it.

## Style
- Bilingual UI: English with the Hindi term in brackets, e.g. Depreciation (मूल्यह्रास).
- Credit line where credit is shown: "© PP Creations - Paras Pranav - PGT Comm." Do not add a school name or town.
- PR descriptions: Before / After in plain words, then How. Keep this file under 40 lines.

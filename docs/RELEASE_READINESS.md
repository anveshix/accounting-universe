# Release Readiness — 2026-11-07

**Verdict: ready for a supervised classroom pilot. Not ready to be called "complete" or "production".** Every syllabus topic now has a lab, a page or a concept card, and everything that is
claimed is tested — but the items under "Not done" matter before a wide release.


**V1 slice fixed (2026-11-23):** the five failures in `e2e/web-app-v1.cjs` are gone — 63 passed/5 failed became **68 passed/0 failed**. They were not two vague "practice page" findings: four axe checks (practice EN, practice HI, lab learn tab, teacher) all failed on the same `label-content-name-mismatch` (serious) at `header .brand`, whose `aria-label` omitted its visible tagline, and the fifth was a 6px horizontal scroll at 320px with 0.12em letter-spacing caused by `white-space: nowrap` on the footer credit. The `aria-label` is removed (name = visible text) and the credit wraps on phones. Reproduced and verified locally with Chromium 153 through Playwright, and all 15 browser suites were re-run: web-app 260, extra 55, labs 17, states 63, tutor 8, **V1 68**, crisis 35, polish 54, lang 65, study 110, paper 41, restore 17, bloom 234, site 11, legacy smoke + simulator (all 0 failed). Not yet re-verified: CI's own Chromium 159 run, real phones, screen readers.

**Spaced review + Journal Builder (2026-11-23):** two learning upgrades, both derived from data the app already has. (1) *Spaced review* (`packages/curriculum/src/review.ts`): stored attempts are replayed through SM-2 to produce due cards, a seven-day forecast and an overdue queue; the home page gains a **Today** panel (due count, streak, daily goal, one action) and My Progress gains the queue itself. Nothing extra is stored, so it cannot drift from real work. 14 unit tests use a hand-worked interval oracle (1 → 6 → 17 → 49 → 147 days) plus lapse, cap and ordering cases. (2) *Journal Builder* (`#/build`): students post compound entries themselves — pick accounts, choose the side, type amounts, live Dr/Cr totals must balance, then each line is explained by the account's rule. Its eight curated Class XI cases live in `packages/curriculum/src/journal.ts` and 24 tests prove every case balances, uses only real chart accounts, and that marking rejects wrong amounts/sides/missing/extra lines. Honest limits: the scheduler is SM-2, **not** FSRS (adopting `ts-fsrs` is the planned upgrade); the builder has 8 curated cases only and currently records a *seen* event, not an attempt, so it earns no XP; browser verification of the new panels and the build page, plus teacher review of the new copy, remain pending.

**2026-11-16 audit update:** Step 1 addresses depreciation part-year rounding, capped working notes and zero-value disposal entries. See `AUDIT_STEP_1_DEPRECIATION.md` for test evidence, remaining limitations and review status. This targeted engineering review is not a teacher sign-off or a fresh verification of live deployment; the historical counts and statuses below have not all been re-audited.

**Lab audit (2026-11-16):** every one of the 30 labs is now named in a test with hand-worked figures (`packages/curriculum/test/lab-oracles.test.ts`; worked from textbook method, not from engine output). Select inputs are validated centrally (`guarded()` in `labs/index.ts`) and a fuzz-style test proves no field can make a lab throw anything but an `InputError`. Fixes found by that audit: the Ratio lab's worked example did not balance (fixed + current assets ₹10,00,000 vs funds + liabilities ₹12,00,000) — the example is corrected and the lab now warns when a student's balance sheet does not balance; Cash-flow stream totals no longer drop the sign of an outflow. Depreciation now accepts decimal rates (12.5%), a scrap value and an asset name. Try-tab UX: live recompute, focus and `aria-describedby` on the invalid field, in-place Reset/Clear, per-tab persistence, copy-a-link to share the numbers, and "What if…" experiments that highlight the figures that changed (`e2e/web-app-labs.cjs`). **Interactive coverage, stated separately from cards:** Class XI 18 of 24 clauses (6 are concept-card only), Class XII 30 of 30. Hindi explanations now exist for 4 labs (depreciation, bank reconciliation, final accounts, admission of a partner) as an unreviewed DRAFT, labelled as such; field labels and computed tables stay English. Remaining limits: 26 labs are English only, non-integer partnership ratios are not accepted, `namedAmounts` rejects negative amounts, and no teacher has reviewed the new what-if wording or the Hindi text. The pre-existing browser failures `home: Option II route explained` (web-app.cjs) and two axe findings on the practice page (web-app-v1.cjs) are unchanged by this work.

**Class XII share-capital audit step:** Issue arrears are now bounded by the amount due after application adjustment; the lab checks forfeiture counts and receipts, and withholds the share-capital note if arrears remain without enough information for a reliable breakdown. Reissue assumes uniform receipts per forfeited share; non-uniform cases and a full partly-paid disclosure workflow remain future work. Independent examples are in `packages/engine/test/company.test.ts` and `packages/curriculum/test/share-lab-audit.test.ts`. Browser verification and independent CBSE teacher review remain pending.

**Class XI visual labs, step 1:** signed balances in the Journal → Ledger view now use a textual fallback rather than an inaccurate positive-only tank; see `AUDIT_XI_VISUAL_LABS.md`. Engine and minimal-DOM tests pass. The added browser scenario, live deployment, accessibility and independent teacher review remain unverified.

**Class XI visual labs, step 2:** the Debit & Credit Trainer now supports retrying missed transactions and gives targeted feedback; see `AUDIT_XI_VISUAL_LABS.md`. Automated unit tests pass; browser verification and independent teacher review remain pending.

## Works and is tested
| Area | Evidence |
|---|---|
| Engine: exact money, journal/ledger/reversal/audit, partnership, company, depreciation, final accounts, ratios, cash flow, and the later calculators | 222 tests; mutation 25/25 + 10/10 |
| Curriculum, 40 practice skills, learning outcomes, migrated legacy banks, mastery levels, rescue plan, assignments/tests, teacher report/heat-map + by outcome | 348 tests |
| Web app: 32 labs/pages incl. Computerised Accounting Simulator, 15 bilingual concept cards, practice (3 modes), progress, teacher, project assistants, offline/PWA | 425 browser checks (desktop + mobile) incl. axe on the V1 views |
| Tutor proxy | 9 tests against a mock upstream |
| Legacy single-file app still ships | 14/14, 12/12 |

Coverage as shown in the app: Class XI — 18 of 24 topics interactive, 6 theory-only (cards); Class XII — 30 of 30 interactive.

## P0 vertical V1 status (2026-11-15)
Implemented and tested: T0.2 learning outcomes, T0.3 V1 generators + typology, T0.4 Hindi **draft**, T0.5 bank migration with engine re-verification,
T0.6 rule-based feedback, T0.7 teacher report by outcome, T0.8 review templates + axe on the new views. **No V1 clause is "Done"** under Appendix B:
the review files are unsigned (D11) and the Hindi is unreviewed (D10).
Also done since: four more skills (`ledger-side` RU, `tb-side` RU, `journal-error` AEC, `case-ledger` AEC competency case), so every V1 clause has items in at
least two typology bands and ledger has all three; the Debit & Credit Trainer now draws on the migrated bank (hand-written items + verified legacy scenes whose
accounts exist in the starter chart); the Hinglish-card toggle no longer switches the whole app to Hindi.
T0.1 is done except one item: npm workspaces, ESLint, Prettier (ratchet), symlink removal (D9) and the CI workflow (D12) are in and verified locally from a clean copy; the workflow has not yet been observed running on GitHub, and deleting the old per-package lockfiles still waits for your approval. Not done: T0.1 remainder, T0.9 preview deploy (D8a), a multi-line `ENTRY` part kind (journal items are
single debit / single credit; `journal-error` tests recognising mistakes instead), the Equation Visualizer reading the migrated m1 bank (the practice
skill `eq-impact` does), Hindi for labs, concept text and the wrong-answer explanations, rules and equation clauses still have only one or two bands
(rules = RU only; equation = RU + AP), 5 legacy items held for an inventory-model decision.

## Trial Balance Crisis challenge (2026-11-16)
Built and tested (13 unit tests with independent oracles, 35 browser checks incl. axe and 390 px). Not verified: a teacher's review of the wording, the
rectification convention and the what-if answers (D11); the Hindi text is an unreviewed draft (D10); the 3D scale is decorative and was only checked in headless Chromium;
classroom use with real students. Only one-sided posting errors in a single account are generated (no compound or two-sided errors, which need no Suspense).

## Language switch (2026-11-18)
One switch for the whole app is in and tested. Hindi pages: header, navigation, home, labs index, class map, practice screens, Crisis challenge and the six V1 skills. English-only (with a notice): ledger page, progress, teacher dashboard, lab pages, help, trainer, concept cards, rescue, projects, simulator, and the explanations inside labs. The Hindi is an **unreviewed draft** (D10). Concept cards still have their own Hinglish (Hindi in English letters) toggle.

## Not done / not verified (read before releasing)
* **AI tutor is not live.** Code, guard and tests exist (`apps/tutor-proxy`) but it was never run against the real API, is not deployed, and needs your API key and a host (D4). The app works fully without it.
* **No accounts, sync or central teacher view** (D5): teachers work from files students hand over. By design, nothing about minors leaves the device.
* **CI runs on GitHub** (observed Dec 2026). `main` went red on 2026-12-06 because a file became Prettier-clean but stayed in the baseline; fixed by the merge on this branch. Since Dec 2026 CI runs every browser suite (it had skipped 17).
* **Practice paper** (`#/paper`) is built and tested against the Class XII blueprint (34 questions, 20×1/6×3/3×4/5×6, unit marks, typology 32/24/24, internal choice in six). Every 6-mark question is now a single multi-step problem (16 step-wise generators in `questions-v4.ts`, each re-worked by hand in `questions-v4.test.ts`); some 3- and 4-mark questions are still *sets of linked smaller generated questions*, and some units repeat a question type with different numbers (the report counts both). The Class XI paper uses the official unit marks with the Class XII pattern and is labelled not official (D7). Marking scheme = engine answers, not an official CBSE scheme.
* **Dissolution** is a calculator, not a step-by-step realisation simulation. Animation controls exist only on the ledger page.
* **Directive items deliberately not done:** debenture *redemption* entries (not prescribed in 2026-27, D2); segment reports (listed only as a project aspect).
* **Hinglish/Hindi** covers concept cards, rule cards and the explanation text of 4 labs (draft, unreviewed); the other 26 labs are English.
* **Not verified:** axe on routes other than the V1 views, screen readers, Lighthouse, Safari/Firefox, real phones, a teacher's or accountant's review of wording and conventions, classes of 30+ student files.

## Study guide, practice paper, About page (2026-11-22)
* **Study guide** (`#/study`): all 54 syllabus topics have a page (notes, formats, steps, mistakes, how it is asked, a verified worked example on every topic (54 of 54; each figure is re-worked in `study-examples.test.ts` and `study.test.ts`), official outcomes, links to labs/practice, print). Original text; tests recompute every example and check excluded topics are not taught (`study.test.ts`, `e2e/web-app-study.cjs`). **Not reviewed by a subject teacher (D11).** Hindi (draft, unreviewed, D10): all 54 topic titles and the page chrome are Hindi; full Hindi notes exist for all 54 topics (`study-hi.ts` and `study-hi-b1..b3.ts`; tests prove the lists line up and that no number, rupee figure or ratio differs from the English). If a topic ever lacks Hindi notes, the page falls back to the English notes marked `lang="en"` with a notice.
* **Practice paper** (`#/paper`): see above (`paper.test.ts`, `e2e/web-app-paper.cjs`). Same number = same paper, shareable link, print view.
* **About and trust** (`#/about`): states what is official, what is ours, review status and data handling; counts come from code.
* Hindi for the practice paper: headings, instructions, marks, OR, scheme and report are Hindi; question text is Hindi only for the skills that already have it (V1), the rest is English with a notice. Not done: Notes library still has placeholder text and a client-side-only paywall (cannot protect content); a guided learning path; shared XP/badges for paper results.

## Fixes after the critic and student review (2026-11-22)
* **Progress restore** (`#/progress` → "Restore from a progress file"): the old control only previewed a file and never wrote anything, so a lost phone or cleared browser lost all progress. It now merges the file into the device (never replaces; the same attempt is never added twice; the device's own name is kept unless empty; XP and levels come back because they are computed from attempts). Tests: `progress-restore.test.ts` (hand-worked merge cases) and `e2e/web-app-restore.cjs`.
* **Practice paper never repeats a question**: before, identical questions appeared twice in 37 % (Class XII Option I), 96 % (Option II) and 81 % (Class XI) of papers; now 0 of 100 for each type, enforced by test. If a unit ever had too few distinct questions the repeat would be counted in the report and stated on the page.
* **"Linked" questions come from one topic**: before, 55 % of them mixed topics; now 100 % of Class XII and 97 % of Class XI do, and the report counts the Class XI exceptions and the page says so.
* Still open from the review: 6-mark slots are predictable (one generator per unit), Notes library is a sample with a browser-only paywall, first load on slow phones, 200 % zoom overflow on home and paper, format-based board questions (journal / ledger layout).

## Completeness review as a team of PGT teachers (2026-11-22)
* **Notes**: every sub-topic of the official matrix (276 in 54 topics) is now checked by `study-coverage.test.ts`. 50 were missing (for example depreciation causes, factors, depletion, amortisation and the SLM-vs-WDV differences; the cash-flow rules for overdraft, current investments and dividends; dissolution asset rules; the debenture write-off rule; incomplete-records features and limitations). They are in the new "Also in the official syllabus" section (`study-more.ts`, with Hindi in `study-more-hi.ts`; numbers checked unchanged).
* **Practice**: seven more step-wise problems for thin topics (`questions-v5.ts`): cash flow statement (two kinds, 6 marks), death of a partner, share issue with over-subscription, solvency ratios (answers from the engine), fixed and fluctuating capital, past adjustment, debentures at a discount or premium; each re-worked by hand in `questions-v5.test.ts`.
* **Papers**: Class XII Option I alternates between ratios and the cash flow statement as the Part B 6-mark question (same official unit marks); the exact-mix search now keeps the designed typology of each slot, which brought dissolution and guarantee back into the partnership 6-mark slots (they had been crowded out).
* The thin-practice gap noted here is closed by the Bloom bank below. Not teacher-reviewed (D11).

## Practice by Bloom's taxonomy (2026-11-22)
* **683 authored questions, all 54 topics** (`packages/curriculum/src/bloom.ts` and `src/bloom/*.ts`): per topic at least 2 Remember, 2 Understand, 3 Apply, 2 Analyse, 2 Evaluate and 1 Create, and 12 or more in all (total 109 R, 108 U, 196 A, 108 N, 108 E, 54 C). They are served as 162 practice skills, one per topic and CBSE band (RU = Remember+Understand, AP = Apply, AEC = Analyse+Evaluate+Create). The practice card shows the Bloom level. Every topic, including the theory-only ones and both project topics, now has practice at all three bands (together with the older numerical generators), so the rescue plan reaches level 5 for every topic.
* Tests: `test/bloom.test.ts` (every topic and level meets its minimum; unique questions; four distinct options; correct answer accepted and each wrong one rejected; every item reachable by seeds; no excluded topic; Hindi alignment), `e2e/web-app-bloom.cjs` (234 checks in the browser, including Hindi), plus the generic per-generator suite.
* **Hindi (draft, D10)**: all 683 Bloom questions are in Hindi (`src/bloom/hi-*.ts`, one file per level), with options kept in the same order as the English ones, every figure checked against the English, and no stray non-Devanagari script (`test/bloom.test.ts`). The Hindi has not been read by a Hindi reviewer; terms follow the existing study notes.
* **Answer-length cue reduced**: the correct option was the strictly longest in 71 % of items; after rewriting wrong options it is 25 % (a test caps it at 30 %). Remaining skew: the correct option is rarely the shortest of the four (about 10 % of items), because the wrong options were lengthened rather than the right ones shortened.
* **Honest limits**: these are auto-marked choice questions, so "Create" means choosing the best design, plan or entry, not constructing one; free construction is practised in the numerical generators and the paper. Not reviewed by a subject teacher (D11). Per-topic counts are small for exam stamina (12 to about 15 each); the numerical topics add thousands more from the generators.

## Chapter materials pipeline (2026-11-24)
* **What exists**: `tools/materials` (ingest from a file or a public Google Drive link, drop folder `incoming/`, catalogue, validate, remove, coverage), the `#/materials` page (all 54 chapters, filters, search, open/download), a "Notes and slides for this chapter" section on study pages, on-device upload (private, IndexedDB), the `materials-ingest` workflow, CI validation. Guide: `docs/MATERIALS_PIPELINE.md`.
* **Tests**: `packages/curriculum/test/materials.test.ts` (file rules, Drive link parsing, catalogue rules), `tools/materials/test/materials.test.mjs` (12 tests: zip reading on real zips, ingest, refusals, deterministic catalogue, tamper detection, incoming folder, Drive responses incl. the big-file page), `e2e/web-app-materials.cjs` (41 checks: listing, filters, real file download byte for byte, device add/refuse/reload/remove, not in the progress backup, axe).
* **Not verified**: live Google Drive (the sandbox cannot reach it, so Drive is tested on recorded responses); the GitHub workflow itself has not run (its tested parts are the CLI commands). No real material has been published yet: the library is empty until someone adds some.
* **Limits**: public site, so no protection for paid files; English-only page; search covers titles and summaries only; folders of Drive files are not supported.

## Owner decisions
D1 strangler stack (assumed) · D2 omit redemption (assumed) · D3 Option II after Option I (done) · **D4 deploy the tutor proxy and supply a key** · D5 backend/minors' data · D6 repository licence · D7 Class XI sample paper to validate against.

## Data & privacy
Progress is stored on the device (IndexedDB, memory fallback). Nothing is uploaded. The proxy receives only a question, a chapter name and engine figures — no names or progress. No API key exists anywhere in the repository.

## Question bank expansion (V2)
- Added 18 numerical generators (trading and P&L, closing capital, outstanding/prepaid, missing TB figure, purchases book, credit sales, error correction, fixed/fluctuating capitals, past adjustments, death of a partner, goodwill from capital, premium issue, paid-up capital, comparative and common-size, profitability and receivables ratios, investing/financing cash flows) and 20 concept banks (about 142 authored MCQs) for the theory chapters of Classes XI and XII.
- Tests: packages/curriculum/test/questions-v2.test.ts (hand-worked oracles) plus the generic per-generator suite; e2e/web-app-questions.cjs.
- Not yet: Hindi for V2 questions, questions for the two project clauses, and a PGT review pass of the MCQ wording.

## Question formats V3 (step-wise, case-based, assertion-reason)
- Added 6 step-wise numerical problems (depreciation and sale, admission goodwill, retirement, cash from operations, forfeiture and re-issue, adjusted profit), 6 case-based sets with computed options (equation, depreciation, BRS, admission, forfeiture, cash-flow classification) and 11 assertion-reason banks in the standard four-option format (concepts, errors, depreciation, BRS, adjustments, final accounts, admission, retirement, forfeiture, debentures, ratios, cash flow).
- Assertion-reason answers are derived from truth flags, never typed. Tests: packages/curriculum/test/questions-v3.test.ts, e2e/web-app-questions.cjs.
- NOT verified: the live CBSE 2026-27 sample paper could not be fetched (host returned 503), so the exact count and marks of each question type in the board paper are not encoded. The repo only relies on what the syllabus PDF states (typology 40/30/30). Compare these formats with the official sample paper and marking scheme before claiming board-paper parity.

## Nov 2026 upgrade (see docs/UX_AUDIT_AND_UPGRADE_2026-11.md)
| Feature | Test | Status |
|---|---|---|
| Visits earn no XP/streak; "Own Brain" needs ≥ half marks | `rewards.test.ts`, `simulators.test.ts`, `web-app-tlm.cjs` | Verified |
| Six-item navigation, all old URLs resolve | `web-routes.test.ts`, `web-app.cjs`, `web-app-tlm.cjs` | Verified |
| Classroom TLM kits (hand-worked set 7 + 1,000-seed independent re-aggregation) | `tlm.test.ts`, `web-app-tlm.cjs` (incl. A4 print visibility) | Verified; teacher review pending |
| Smartboard stage state machine | `machines.test.ts`, `web-app-tlm.cjs` | Verified |
| Error Detective | `detective.test.ts`, `web-app-tlm.cjs` | Verified; teacher review pending |
| QR-linked activities, Escape Room, Business simulation, Final-accounts journey | `web-app-bonus.cjs` (TLM QR), `web-app-escape.cjs`, `web-app-business.cjs`, `web-app-erp.cjs` (guided year to final accounts) | Built later (Dec 2026); see the sections below |

## Engagement week 1 (Dec 2026, see docs/ENGAGEMENT_PLAN_2027.md)
| Feature | Test | Status |
|---|---|---|
| Combo meter: +1 XP per consecutive fully-right answer (≤ 15 min apart), capped +5; resets on a wrong answer, never subtracts | `engagement.test.ts` (hand-worked 57, 180+35+10), `web-app-engagement.cjs` (98 XP) | Verified |
| Streak freeze: one per 7-day run, max 2 banked, bridges exactly one missed day | `engagement.test.ts` | Verified |
| Daily quests (weak topic ×2, answer 5, 3 clean): fixed per day from earlier attempts, +10 XP each, English + Hindi draft | `engagement.test.ts`, `web-app-engagement.cjs`, `web-app-lang.cjs` | Verified |
| Progress page: badge text keeps full contrast when not earned; goal bar has an accessible name | `web-app-engagement.cjs` (axe) | Verified |

## Engagement week 2: Daily Ledger Run (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| `#/run` (Challenge): warm-up (due revision skill, else next skill) → 5 Dr/Cr cards with combo → boss (XI: Error Detective case; XII: a non-RU board question, Option II excludes XII.3/XII.4) → reward + stop cue + tomorrow’s focus | `run.test.ts`, `web-app-run.cjs` | Verified |
| `DAILY_RUN` state machine: Next refused until the step is answered (sentence shown); extra round only after the reward | `machines.test.ts`, `web-app-run.cjs` | Verified |
| +15 XP daily-run bonus once per day; extra rounds earn only normal answer XP (no second bonus) | `run.test.ts`, `web-app-run.cjs` | Verified |
| Home: “Today’s run” card first on the Today strip, shows done after the run | `web-app-run.cjs` | Verified |
| Run page in Hindi | `trainer-generated.test.ts` (Hindi cards keep the amount and name, no English left), `web-app-run.cjs` (title, steps, refusal, speed cards, Hindi account names, feedback, axe) | Verified (draft Hindi). The warm-up and boss question is Hindi where the skill has a Hindi version, otherwise English with a notice; the Error Detective boss case is still English, with a notice |

## Engagement week 3: mystery voucher, chapter boss, QR on TLM (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| Mystery voucher (`#/voucher`): one per day, opens only after a fully-right answer; prize 5/10/15/20 XP fixed by the date (same for the class); one Board-mode bonus question from the student’s class/route; only the first answer counts | `bonus.test.ts` (hand-worked 18 + 19 + prize), `machines.test.ts`, `web-app-bonus.cjs` (locked refusal, lose path, win path) | Verified |
| Home voucher card (locked / ready / won / used), toasts on unlock and win | `web-app-bonus.cjs` | Verified |
| Chapter boss (`#/boss`, `#/boss/<unit>`): one RU + one AP + one AEC Board question per unit; ≥ 70 % stamps the unit, +25 XP once; retry = fresh set; unfinished try resumes; Option I/II units respected; no boss for project units | `bonus.test.ts` (hand-worked 45 + 26 + 30 + 25), `machines.test.ts`, `web-app-bonus.cjs` (lose and win paths, list, class-page links) | Verified |
| Real QR code for the student activity link on the TLM page and printed worksheet (not the answer key) | `web-app-bonus.cjs`: finder/timing patterns, BCH-valid format info, both copies agree, encodes the link | Verified structurally — not yet decoded by an independent scanner in CI (needs a decoder dev-dependency, awaiting approval) |
| Voucher and boss pages in Hindi | `web-app-bonus.cjs` (boss list, unit titles, stamp, fight counter, CBSE types, refusal, voucher result, axe) | Verified (draft Hindi); questions follow the run page rule (Hindi where the skill has it, else English with a notice) |
| Progress and rescue pages in Hindi | `extras.test.ts` (every rescue step’s instruction key exists in both languages and matches the English), `web-app-run.cjs` (progress, rescue index and steps, axe) | Verified (draft Hindi). Quest board and kingdom panels are Hindi too (badge names and their how-to stay English, marked lang="en"). Not yet Hindi: the review panel and mistake notes (recorded in English) |

## Engagement weeks 4–5: Ledger Kingdom + FSRS (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| Revision schedule now uses FSRS-6 (`packages/curriculum/src/fsrs.ts`, default weights, 90 % retention, no fuzz, no same-day steps) instead of SM-2 | `fsrs.test.ts`: stability, difficulty and interval match reference schedules from ts-fsrs 6.0.1 (run outside the repo) on 6 histories | Verified |
| Migration check: SM-2 kept as `sm2Cards`; both schedulers compared on the same histories (miss → 1 day, gaps grow when answered on time, lapses and hints never push a skill later) | `review.test.ts` | Verified |
| Grades from attempts: full marks no hint = Good, ≥ half or a hint = Hard, < half = Again (no Easy: students do not self-rate) | `review.test.ts` | Verified |
| Ledger Kingdom on My progress: one island per unit (route-aware, no project unit), topic tiles glow at level 3+, next island lit by half the tiles glowing or the boss beaten | `kingdom.test.ts`, `web-app-kingdom.cjs` | Verified |
| Fog never blocks content: every tile and boss link stays live | `web-app-kingdom.cjs` | Verified |
| Kingdom text in Hindi | `web-app-run.cjs` (kingdom panel, unit titles, fog sentences, boss links; no English in the panel chrome) | Verified (draft Hindi) |

## Engagement weeks 6–8: Accounting Escape Room (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| `#/escape/<room>`: five locks (journal → ledger → trial balance → suspense → final accounts), codes are engine amounts (`rectify`, `finalAccounts`) from the room's ten transactions | `escape.test.ts`: room 7 worked by hand; 300 rooms re-derived with plain integer arithmetic; all three posting errors occur; profit always positive | Verified |
| Lock opens only through the `ESCAPE_ROOM` machine; a wrong code is refused with a sentence; hint on request | `machines.test.ts`, `web-app-escape.cjs` | Verified |
| Each lock is one practice attempt (full mark only on the first right code), so missed locks join the revision queue and earn XP | `web-app-escape.cjs` | Verified |
| Same room number = same room (class play, shareable link); `#/escape` picks a room and puts its number in the address | `escape.test.ts`, `web-app-escape.cjs` | Verified |
| Mobile 390 px, no horizontal scroll; axe clean | `web-app-escape.cjs` | Verified |
| Escape Room in Hindi (DRAFT, unreviewed per D10): locks, hints, working, posting error, case-file transactions (TLM kit now carries Hindi text), page chrome; progress survives the language switch | `escape.test.ts` (Devanagari, no English words, same amounts), `web-app-lang.cjs`, `web-app-escape.cjs` | Verified (draft Hindi) |

## Engagement weeks 6–8: Run Your Own Business (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| `#/business`: six months of the student's own stationery shop; five decisions (capital, stock, price, helper, collection) change the transactions | `business.test.ts`: three businesses worked by hand; all 32 businesses re-derived with plain integer arithmetic (profit, balance-sheet total, cash and bank never negative, notebooks in = out + left) | Verified |
| Student journalises every transaction (debit and credit account); wrong entries refused with a specific sentence (swapped sides, half right, same account) via `BUSINESS_STORY` | `business.test.ts`, `machines.test.ts`, `web-app-business.cjs` | Verified |
| Year end: student values the closing stock at cost; the engine's `finalAccounts` prepares Trading, P&L and Balance Sheet from that ledger | `business.test.ts`, `web-app-business.cjs` (net profit ₹4,000 for the careful shop) | Verified |
| Live shop panel (cash, bank, notebooks, sales) | `web-app-business.cjs` | Verified |
| Saved on this device (IndexedDB) and resumes after reload; "Start over" clears it | `web-app-business.cjs` | Verified |
| Each month = one practice attempt (entries right first time / entries), so mistakes join revision and earn XP | `web-app-business.cjs` | Verified |
| Mobile 390 px, axe clean | `web-app-business.cjs` | Verified |
| Business story in Hindi (DRAFT, unreviewed per D10): months, choices, transactions, refusals, account names, journal lines, final-account labels | `business.test.ts` (all 32 businesses: Devanagari, no English words, same amounts), `web-app-lang.cjs`, `web-app-business.cjs` | Verified (draft Hindi) |
| Trading and P&L tables show the balancing rows (gross profit c/d, net profit to capital), so every side adds up to its total | `web-app-business.cjs` | Verified |
| Reload or language switch at the year end keeps the final accounts (restore fix) | `web-app-business.cjs` | Verified |
| Reward toasts (XP, quests, level) in Hindi | `web-app-arcs.cjs` (a Hindi toast after a Hindi answer) | Verified (draft Hindi; quest, level and badge names stay English) |

## Term 2: Class XII story arcs (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| `#/arc`: three seeded stories, four steps each. Admission (goodwill by super profit, AS 26 premium, revaluation, new partner's capital), Share issue (application money, pro-rata allotment, calls in arrears without interest, forfeiture), Ratio detective (current, quick, debt-equity, gross profit ratio). Every answer from engine functions | `arcs.test.ts`: story 1 of each worked by hand; 300 stories of each re-derived with integer arithmetic from the facts text the student reads | Verified |
| Every step names a Class XII syllabus clause of its unit; nothing outside the matrix (no interest on arrears, prescribed goodwill methods only) | `arcs.test.ts` | Verified |
| Ratio answers accepted as "2.25", "2.25 : 1", ".5", "40%" | `arcs.test.ts`, `web-app-arcs.cjs` | Verified |
| `STORY_ARC` machine: wrong answers refused with a sentence and retried; the last right answer solves the story | `machines.test.ts`, `web-app-arcs.cjs` | Verified |
| Each step = one practice attempt (full mark only on the first right answer), XP, revision queue | `web-app-arcs.cjs` | Verified |
| Hindi (DRAFT): stories, facts, tasks, hints, working, page; the place is kept across a language switch | `arcs.test.ts`, `web-app-lang.cjs`, `web-app-arcs.cjs` | Verified (draft Hindi) |
| Same story number = same story (shareable link); mobile 390 px; axe clean | `web-app-arcs.cjs` | Verified |
| Three more arcs (Dec 2026): A partner leaves (retirement on odd stories, death with profit to the date of death and the executor on even stories), Debenture day (issue at a discount, redeemable at a premium as terms only, interest on face value without TDS), Where did the cash go? (indirect method, five steps) | `arcs.test.ts`: story 1 (and death story 2) worked by hand; 300 stories each re-derived from the facts text; `web-app-arcs.cjs` plays each with the hand-worked answers | Verified |
| Every Class XII Part A/B unit now has a story arc (XII.1 ×2, XII.2 ×2, XII.3, XII.4) | `arcs.test.ts` (clause of its own unit) | Verified |

## Reward toasts in Hindi (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| XP, combo, quest, voucher, boss, freeze, goal, level and badge toasts use `tr()`; quest, level and badge NAMES stay English (marked `lang="en"`) | `web-app-arcs.cjs` (Hindi toast after a right answer), `web-app-engagement.cjs`, `web-app-bonus.cjs` | Verified (draft Hindi) |
| AI tutor browser suite (mock upstream) | `web-app-tutor.cjs` 8/8, `apps/tutor-proxy` unit tests | Verified (Dec 2026 run) |

## Term 2: Exam countdown (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| `#/countdown`: the student enters the date of their first board paper; the app never invents a date and points to the official CBSE website | `web-app-countdown.cjs` | Verified |
| Past, impossible or over-a-year-away dates refused with a sentence (English and draft Hindi); calendar arithmetic (Monday weeks, leap years, days left) | `countdown.test.ts` (dates worked by hand), `web-app-countdown.cjs` | Verified |
| One board-pattern paper per week: the same seed for every student in that Monday-to-Sunday week, for the student's class and route | `countdown.test.ts`, `web-app-countdown.cjs` | Verified |
| Error-pattern report from this device's attempts: marks % by unit for the last 28 days against the 28 days before, fully-right and hint rates, repeated mistakes, two focus units (linked to that unit's boss) | `countdown.test.ts` (hand-made attempts with known percentages), `web-app-countdown.cjs` (report from a real story arc) | Verified |
| Self-marked paper scores: whole marks within the paper total, stored in the `countdown` project on the device, never as attempts, so mastery is unchanged | `countdown.test.ts`, `web-app-countdown.cjs` (reload keeps them) | Verified |
| `EXAM_COUNTDOWN` machine: no score before a date; bad dates and scores refused with their sentence; the date can be removed | `machines.test.ts`, `web-app-countdown.cjs` | Verified |
| Hindi (DRAFT), mobile 390 px, axe clean | `web-app-countdown.cjs` | Verified (draft Hindi) |
| Scores are typed in by the student; the app does not check them against the marking scheme | — | Limitation (by design) |

## Term 2: League (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| `#/league`: this week's XP against last week's (Monday weeks), a fair pace check (last week up to the same weekday), XP still needed | `league.test.ts` (weeks worked by hand), `web-app-league.cjs` | Verified |
| League card: student-chosen nickname (2–12 letters/digits, never the name), this week's and last week's XP, two check letters; shown as a code and a QR | `league.test.ts` (check letters worked by hand), `web-app-league.cjs` (code re-derived independently) | Verified |
| Teacher board on the teacher's own device: paste many cards at once; mistyped cards and other weeks' cards left out, each with its sentence; one row per nickname; ranked by gain over each student's own last week; ties share a rank; kept on that device; can be cleared | `league.test.ts`, `machines.test.ts` (`LEAGUE_BOARD`), `web-app-league.cjs` | Verified |
| Nothing is uploaded: cards travel only as text or QR the student chooses to show | `web-app-league.cjs` (no network code on the page) | Verified |
| Hindi (DRAFT), mobile 390 px, axe clean | `web-app-league.cjs` | Verified (draft Hindi) |
| Cards are self-reported; the check letters catch typing slips, not deliberate edits | — | Limitation (stated on the page) |
| Camera scan on the teacher board with the browser's own BarcodeDetector (no library); offered only where the browser has it, otherwise paste | `web-app-league.cjs` (stand-in detector and camera stream) | Verified with a stand-in camera; real-device scan not tested in CI |

## Practice accounting software: My Accounts Office (Dec 2026)
Generic, unbranded computerised-accounting practice for XI (vouchers, ledgers, trial balance, final accounts) and XII Option II (Computerised Accounting). No third-party product's name, look or keys are copied.
| Feature | Test | Status |
|---|---|---|
| `#/erp`: create a company (name, financial year) or open a guided practice company; machine `ERP_BOOKS` refuses everything before a company exists | `erp.test.ts`, `machines.test.ts` (`ERP_BOOKS`), `web-app-erp.cjs` | Verified |
| Ledgers under 15 groups (capital, drawings, loans, creditors, fixed assets, stock, debtors, cash, bank, current assets, sales, purchases, direct/indirect expenses, indirect incomes) with opening balances; a ledger in the wrong group is refused with the reason | `erp.test.ts`, `web-app-erp.cjs` | Verified |
| Six voucher types (Contra, Payment, Receipt, Journal, Sales, Purchase) with the textbook rule of each; unbalanced, wrong-type, unknown-ledger, out-of-year vouchers refused with a sentence | `erp.test.ts`, `web-app-erp.cjs` | Verified |
| Guided year (18 tasks, seed-varied): feedback never reveals the answer; after a right voucher the reason is shown; tasks recorded as practice attempts (XI.2 / XI.3, XII.C for Option II) | `erp.test.ts` (seed 1 worked by hand: GP 45,000, NP 34,000, total assets 3,12,000; 200 seeds balance), `web-app-erp.cjs` (whole year re-derived from task texts) | Verified |
| Reports drawn only by the engine: day book, ledger account with running balance, trial balance, trading and P&L, balance sheet (with closing stock) | `erp.test.ts`, `web-app-erp.cjs` | Verified |
| Single-key shortcuts (C P R J S U, L K D A T F G, Esc) when not typing; saved on the device and kept across reload and language switch | `web-app-erp.cjs` | Verified |
| Hindi (DRAFT), mobile 390 px, axe clean | `web-app-erp.cjs` | Verified (draft Hindi) |
| GST, inventory items/units, cost centres, bank reconciliation and printing are not included | — | Limitation (outside the CBSE accounting syllabus or deferred) |

## Classroom-ready design, slice D1 (Dec 2026, see docs/DESIGN_CRITIQUE_2026_12.md)
| Feature | Evidence | Status |
|---|---|---|
| Type and page width grow with the screen (16 px at 1280, ≥ 19 px at 1920; projector ≥ 22 px), so a smart board is readable from the back of the room | `web-app-design.cjs` | Verified |
| Projector mode: header buttons visible (were white on white), page no longer squeezed to 1100 px | `web-app-design.cjs` | Verified |
| Home: one Today hub (run, voucher, review, quests), orphan-free workbench grid, icon tiles for play and practise (Accounts office first), duplicate lab list removed; 4,547 → ~3,600 px | `web-app-design.cjs`, every suite that clicks a Home button | Verified |
| Lab "Learn" tab in two columns on wide screens (idea + syllabus reference) | `web-app-design.cjs` | Verified |
| Hindi draft notice is a styled strip; Hindi start button wraps as one line of text | `web-app-design.cjs`, `web-app-lang.cjs` | Verified |
| Touch targets: topic pills, chips and kingdom tiles ≥ 36 px (44 px on touch screens); Accounts office menu one swipe strip on phones; Labs index wraps, heading counts the workbenches shown | `web-app-design.cjs` (21 checks), `web-app-polish.cjs` | Verified |
| Animated logo (`apps/web/src/logo.ts`): a student doing accounting on a computer inside a small universe. Ledger lines are written Dr / Cr, a tick shows the entry balances, a ₹ coin rises and becomes a new star; still under "reduce motion"; same drawing as the app icon | `web-app-design.cjs` | Verified |
| Bloom suite from the uploaded bilingual file: 89 Class XI MCQs (chapters 1–9) added to the Bloom bank under their syllabus clauses, Hindi alongside (draft, D10). C6Q2 left out (its closing-stock answer conflicts with the usual textbook treatment). Flagged for teacher review: C3Q7 (GST input/output set-off, beyond the 'characteristics' line of XI.1.gst) and C4Q5 (the 'as per NCERT' wording) | `packages/curriculum/test/bloom-suite.test.ts` (hand-worked oracles for 16 items), `e2e/web-app-bloom.cjs` (234 checks) | Verified in code and browser; not teacher-reviewed |
| Peer study (`#/explain`): record or choose a clip up to 60 s, automatic filter (contact details, rude words, off-topic, ten listed misconceptions), fixed 4-line rubric, points and badges only for approved clips, file hand-over between devices; optional AI check of the written script. No server upload, no chat | `packages/curriculum/test/peer.test.ts`, `e2e/web-app-peer.cjs` (19 checks, Chromium fake camera), `apps/tutor-proxy/server.test.mjs` | Verified in code and Chromium only. Not tried on real phones or iOS Safari, AI check not run against a live model, not teacher-reviewed. Design and limits: `docs/PEER_STUDY_DESIGN.md` |

## Weak-topic practice (Dec 2026)
| Feature | Evidence | Status |
|---|---|---|
| `#/weak`: per-topic mastery from this device's answers (recent answers count more, hints cost a quarter of a mark, little evidence is pulled towards 50 %), status weak / shaky / strong / not tried, the Bloom band (RU, AP, AEC) where marks are lost, and the student's most common slip | `packages/curriculum/test/weak-practice.test.ts` (mastery worked by hand) | Verified |
| 30- and 50-question sets built from the weak topics: 40 % RU, 30 % AP, 30 % AEC (12/9/9 and 20/15/15), at least 3 questions per weak topic, ordered from fundamentals to higher-order, no repeated question; missed numerical questions come back with new numbers and the engine recomputes the answer | `weak-practice.test.ts` (independent bigint oracle for depreciation), `apps/web/test/weak-page.test.ts` | Verified |
| Quick check (one Bloom question per topic) for a student with no answers yet; a set before any answers is refused with a sentence (`WEAK_PRACTICE` machine) | `weak-practice.test.ts`, `machines.test.ts`, `weak-page.test.ts` | Verified |
| Focus set for one topic; results by band and by topic with mastery before → after; topics under 60 % listed to practise again; an unfinished set is kept on this device and offered again | `weak-page.test.ts` (jsdom), `e2e/web-app-weak.cjs` | Verified in jsdom; browser suite runs in CI (Chromium was not available where this was built) |
| Bilingual view: the other language under each question, and Hindi beside English options; questions with no Hindi yet show a "key terms" line from the glossary | `weak-page.test.ts`, `weak-practice.test.ts` (`hindiTermsIn`) | Verified (draft Hindi, D10) |
| Numerical questions show Hindi key terms only, not a full Hindi stem | — | Limitation (Hindi for the numerical generators not written yet) |

## Accountant's Desk and credits (Dec 2026)
Real-world practice for Class XI: read a source document the way an office receives it, prepare the voucher, and match a bank statement with the cash book. Every figure is computed by the engine (`invoice`, `subsidiaryBooks`, `reconcile`); labels are English with Hindi in brackets.
| Feature | Test | Status |
|---|---|---|
| `#/desk`: seed-varied source documents (tax invoice, cash memo, debit note, credit note, receipt, cheque) for a Ranchi stationery firm; GST 5 % or 18 %, trade discount, CGST + SGST within Jharkhand, IGST to another state (from the GSTIN state codes) | `desk.test.ts` (bill figures against a hand bigint oracle; IGST only when state codes differ) | Verified |
| Student names the document, picks the voucher (debit, credit, transfer), writes the Dr/Cr lines and picks the amount in words; marked in 3 or 4 parts, lines in any order; an incomplete voucher is refused with a sentence | `desk.test.ts` (accounts worked by hand per document; marking; incomplete), `web-app-desk.cjs` | Unit tests verified; browser suite added to CI (could not run in the build sandbox: no browser download) |
| Amount in words in the Indian system (lakh, crore) with paise | `desk.test.ts` (e.g. 1,23,45,678 → "Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only") | Verified |
| `#/desk/bank`: cash book (bank column) beside a bank statement with running balance; student marks each row matched or why not (cheque not yet presented or credited, bank charges, interest, direct deposit, direct payment by the bank, dishonoured cheque) and gives the add and less totals; the BRS is then shown | `desk.test.ts` (BRS ends at the statement balance for 400 seeds; running balance stays positive; add/less directions), `web-app-desk.cjs` | Unit tests verified; browser suite added to CI |
| Attempts recorded for weak-topic practice (`XI.2.vouchers`, `XI.2.brs`) | `desk.test.ts` | Verified |
| Footer: "Acknowledgement: Shristi Kumari, Class XI (Student reviewer)" after the developer line; About page "Credits and acknowledgements" | `web-app-desk.cjs` | Browser suite added to CI |
| Reached from Home (a tile in the Simulate group since the Home regrouping below); not a card on the labs page, which keeps the phone labs page under its 6,500 px budget | `web-app-polish.cjs`, `web-app-desk.cjs` | Browser suites in CI |
| Petty cash, GST input tax credit set-off and printing vouchers are not included | — | Limitation |

## Chapter studio, Classes XI and XII (Dec 2026)
Every chapter gets a mind map and 25 questions, written to the CBSE 2026-27 syllabus clauses in `packages/curriculum/src/syllabus.ts` (no topic outside them). Labels and maps are English with Hindi in brackets (draft Hindi, D10). Questions were written and checked by hand, not generated; a subject teacher has not reviewed them yet.

| Feature | Test | Status |
|---|---|---|
| 23 chapters (XI: 10, XII: 13), every syllabus clause except the project work in exactly one chapter; Option II lists XII chapters 1 to 8 and Computerised Accounting | `chapters.test.ts` | Verified |
| 25 questions per chapter (575): at least 4 kinds, 2 assertion-reason, 1 true/false, 5 numerical or case based, 5 at each level; every clause of the chapter asked; three distinct wrong options; rupee figures in Indian grouping; reason for every answer; no repeats | `chapters.test.ts` | Content checks verified; answers checked by hand on a sample of numericals; teacher review pending |
| Mind map: 4 to 6 branches with Hindi, 2 to 4 points each; drawn map on wide screens, colour cards under 720 px | `chapters.test.ts`, `chapters-page.test.ts`, `web-app-chapters.cjs` | Unit and DOM tests verified; browser suite added to CI |
| Confidence-based marking (UCL scheme +3/−6, +2/−2, +1/0), calibration verdict, "sure but wrong" list; quiz in progress kept on leaving; refusal with a reason when no option is picked (`chapter-quiz` machine) | `chapters.test.ts` (hand-worked oracles), `machines.test.ts`, `chapters-page.test.ts`, `web-app-chapters.cjs` | Unit and DOM tests verified; browser suite added to CI |
| Blank-map recall (hide, reveal, mark; best kept; weak branches named) and 3-2-1 exit ticket (refused with a reason when incomplete; saved on this device only) | `chapters.test.ts`, `chapters-page.test.ts`, `web-app-chapters.cjs` | Unit and DOM tests verified; browser suite added to CI |

## Past Adjustments simulator, Class XII (Dec 2026)
Clause XII.1.past-adjustments (interest on capital, interest on drawings, salary, commission, profit-sharing ratio) had engine support (`pastAdjustment`) but no screen; the appropriation lab only computes the current year. Every figure comes from the engine: `appropriate` runs on the terms as applied and on the terms as they should have been, and `pastAdjustment` gives the net, checked against the row-by-row table. Labels are English with Hindi in brackets (draft Hindi, D10).
| Feature | Test | Status |
|---|---|---|
| `#/adjust` simulator: two or three partners, capitals, drawings, fixed or fluctuating capitals, net profit; "was done" against "should have been" for ratio, interest on capital, interest on drawings (6 months average), monthly salary and commission; the adjustment table (+ Cr / − Dr), net effect, credited-against-due bars per partner, who pays whom and the one adjusting entry (Current A/c when capitals are fixed, Capital A/c otherwise) update as the student types | `past-adjust.test.ts` (4 cases worked by hand: omitted items 12,000 Dr / 7,800 Dr / 19,800 Cr; wrong ratio 11,000; no deed 3,000; 12 % instead of 10 %), `adjust-page.test.ts` (jsdom), `web-app-adjust.cjs` | Unit and DOM tests verified; browser suite verified in CI on PR 55 (phone 360×780 and laptop 1366×768, 88 checks passed) |
| Five board patterns as presets and as generated questions: items left out, wrong ratio, wrong rate of interest, no partnership deed (Partnership Act 1932: interest and salary reversed, equal shares), commission with the ratio | `past-adjust.test.ts` (40 seeds per pattern: whole-rupee figures, net effects add to zero, at least one debit and one credit, Hindi text present) | Verified |
| Bad input refused with a sentence (ratio with the wrong number of parts, a part of zero, duplicate names, missing capital when interest is asked, no profit, a non-number); profit too small for the items is shown scaled down as the engine does | `past-adjust.test.ts`, `adjust-page.test.ts` | Verified |
| `#/adjust/practice`: a board question in English and Hindi; the student fills the table (Dr or Cr, then amounts), the net effect and the accounts for the entry, with a live preview of their entry; an incomplete answer is refused with a list; marked one step per row plus net effect and entry, each lost mark with the reason (reversed side, a full year of interest on drawings, one month of salary, capital accounts with fixed capitals, net effects not adding to zero); a three-step hint ladder; worked table and entry after marking | `past-adjust.test.ts` (perfect answer full marks; each named mistake), `adjust-page.test.ts` (perfect answer from the shown seed gets full marks; wrong accounts lose the entry mark), `web-app-adjust.cjs` | Unit and DOM tests verified; browser suite added to CI |
| Phone (360 px) and laptop (1366 px): no sideways page scroll, tables in scroll boxes | `web-app-adjust.cjs` | Browser suite added to CI, not yet run |
| Attempts recorded for weak-topic practice (skill `past-adjust`, clause `XII.1.past-adjustments`, mode BOARD); listed on the labs index (Class XII) for the clause | `labs.test.ts` | Verified |
| Not yet: interest on drawings with dates (product method), guarantee of profit inside a past adjustment, adjustments spread over more than one year, a Home tile | — | Limitation |

## अपना सवाल: Bring your own question (Dec 2026)
A checker for the student's OWN homework: they type the transactions of a question from their book and the answer they wrote, and see which line is wrong and why, with step marks. The correct entries are built from structured fields (never guessed from free text); every figure comes from the engine (`invoice`, `Ledger`, `finalAccounts`). Labels are English with Hindi in brackets (draft Hindi, D10). Everything typed stays on the device (localStorage `au.check.v1`).
| Feature | Test | Status |
|---|---|---|
| `#/check`: 18 Class XI transaction kinds (capital, cash/bank/credit purchases and sales with optional trade discount and GST, CGST + SGST or IGST, returns, expenses, incomes, assets bought, payments and receipts with discount, drawings in cash or goods, goods lost by fire / charity / free samples, bank deposits and withdrawals, loans, bad debts with part recovery, depreciation) | `homework.test.ts` (entries worked by hand; every kind balances; missing or impossible fields refused instead of guessed) | Verified |
| The student's entry compared account by account in any order and spelling ("Ram's A/c", "To Ram", "Return Inwards" = Sales Returns, Hindi names); each wrong line is marked wrong account / wrong side / wrong amount / missing / not needed with a reason (cash vs bank, party vs Creditors, no Goods A/c, asset vs Purchases, IGST vs CGST + SGST, value before GST, trade discount not recorded, party cleared by payment + discount); ½ mark per side of an entry | `homework.test.ts`, `check-page-dom.test.ts` | Verified |
| Worked example (Mohan's first month, 11 transactions, two planted mistakes): marks 19 of 22 halves; trial balance ₹1,41,500 each side; closing stock ₹8,000 → gross profit ₹19,000, net profit ₹16,100, balance sheet ₹1,14,100 | `homework.test.ts` (hand-worked), `check-page-dom.test.ts`, `web-app-check.cjs` | Unit and DOM tests verified; browser suite added to CI (could not run in the build sandbox: no browser download) |
| Ledger accounts (To / By, Sundries, balance c/d) and the trial balance from the correct entries; the student's trial balance checked balance by balance (½ each); cash going below zero is flagged as a sign of a mistyped question | `homework.test.ts` | Verified |
| "Why doesn't it tally?" (मिलान क्यों नहीं, `#/check/tb`): from a trial balance alone — wrong addition, a balance on the side its kind never has, an item of half the difference, swapped digits, a slid figure, an item equal to the difference, divisible-by-9 note; leads that would make the totals agree are marked | `homework.test.ts`, `check-page-dom.test.ts` | Verified |
| Final accounts with closing stock, outstanding / prepaid expenses, accrued / advance incomes, depreciation, further bad debts, provision for doubtful debts; the student's gross profit, net profit and balance-sheet total checked (1 mark each) with a lead when the difference equals one item; Trading, P&L and Balance Sheet shown | `homework.test.ts` (TB of ₹1,20,000 worked by hand: GP 28,000, NP 19,000, BS 75,000) | Verified |
| A transaction the checker does not know yet can be entered as "Something else": it is posted as the student wrote it and shown as not checked, never marked wrong | `homework.test.ts`, `check-page-dom.test.ts` | Verified |
| Attempts recorded for weak-topic practice (`XI.2.journal`, `XI.2.tb`, `XI.3.trading-pl`) | — | Wired, no dedicated test |
| Reached from Home: a row in the Practise list ("New: Bring your own question") | `web-app-check.cjs` | Browser suite added to CI |
| Not yet: opening balances and opening stock inside a journal question, closing stock already in the trial balance, sale of an asset at a profit or loss, GST on returns and on assets, cash discount on a sale, marking narrations, marking the format of ledger accounts and the balance sheet line by line | — | Limitation |

## Home regrouped (Dec 2026)
Home had six bands and about 40 buttons and links in mixed styles. Nothing is removed; every old destination is now in one of four groups, in this order: Simulate, Practise, Learn, Teach.
| Feature | Test | Status |
|---|---|---|
| Hero keeps the class pick, the accounting cycle and the live voucher, with two actions (Start here, Practise); the class map moved to Learn | `apps/web/test/home-page.test.ts` | Verified (jsdom) |
| Jump bar to the four groups (a scroll strip on phones), each group a labelled section; no new `<nav>`, so the header navigation stays the only one | `home-page.test.ts`, `e2e/web-app-home.cjs` | jsdom verified; browser suite added to CI (no browser download in the build sandbox) |
| Simulate: Accounts office, Accountant's Desk, Run your own shop and Visual simulators as tiles, then the workbench grid (a swipe rail on phones), with All labs and All workbenches in the group head | `home-page.test.ts`, `web-app-home.cjs`, `web-app-design.cjs` (tile rows counted in cells) | jsdom verified; browser suites in CI |
| Practise: Today hub, quick drill, then one list for question practice, the homework checker (अपना सवाल), weak-topic practice, rescue plan, Error Detective, Escape Room, Class XII stories, exam countdown and league | `home-page.test.ts`, existing `data-home-*` checks in each feature's suite | jsdom verified; browser suites in CI |
| "Continue where you left off" for a returning student: the latest practice skill, workbench, simulator, study clause, run or lab, up to two other recent items, and reviews due; a new student does not see it | `packages/curriculum/test/continue.test.ts` (order and dedupe worked by hand), `home-page.test.ts` | Verified (unit, jsdom) |
| Hindi headings, group subtitles and jump bar (unreviewed draft, D10) | `home-page.test.ts`, `web-app-home.cjs` | jsdom verified; browser suite in CI |
| Footer developer line and Shristi Kumari's acknowledgement unchanged | `web-app-desk.cjs` | Unchanged |

## Gap fixes, batch 1 (Dec 2026, from the December gap review)
Quick wins from the review: clearer practice topics, an exam clock, a way to report a mistake and a place to show teacher sign-off. Labels are English with Hindi in brackets (draft Hindi, D10).
| Feature | Test | Status |
|---|---|---|
| Practice topic list grouped by chapter (one group per syllabus topic of the student's class); every Bloom skill titled with its topic, no two skills of a topic share a title; question header shows the topic name and "1 mark" | `packages/curriculum/test/gaps-batch1.test.ts`, `apps/web/test/gaps-batch1.test.ts` (jsdom), `e2e/web-app-gaps-batch1.cjs` | Unit and jsdom verified; browser suite added to CI (no browser download in the build sandbox) |
| Sample-paper clock: Start / Pause / Resume / Reset as a declared state machine (`paper-timer`); time split by marks with 10 minutes to check (XII: 127 + 43 + 10 = 180, worked by hand); kept on the device per paper and restored after reload; time up shown at 0 | `gaps-batch1.test.ts` (plan, clock text, paused time, on-track boundaries, transitions), `apps/web/test/gaps-batch1.test.ts` (fake timers: countdown, pause freezes, restore, reset, time up), `web-app-gaps-batch1.cjs` | Unit and jsdom verified; browser suite added to CI |
| Report an error on practice, sample paper, study pages and the footer: kind, details (up to 500 characters), page, question code and seed, date; shared through the device's share sheet or copied; nothing is sent by the app | `gaps-batch1.test.ts` (exact report text, note limit, bilingual kinds), `apps/web/test/gaps-batch1.test.ts`, `web-app-gaps-batch1.cjs` | Unit and jsdom verified; browser suite added to CI |
| Teacher verification note on study pages, from `verification.ts` | `gaps-batch1.test.ts` (list empty until a signed review), `apps/web/test/gaps-batch1.test.ts` | Verified; no unit is marked checked yet |
| Not yet: student profiles and sharing work with a teacher, worksheets, Hindi teacher pages and the 116 English-only question types, Class XII TLM kits, loading pages on demand | — | Planned in later batches |

## Gap fixes, batch 5f (Dec 2026): Hindi for the last 20 Class XI question types
Last part of batch 5 from the Dec 11 review. Draft Hindi (D10): a qualified reviewer must sign it off.
| Feature | Test | Status |
|---|---|---|
| Hindi for the last 20 Class XI types: 9 multiple-choice banks (one Hindi item per English item, Hindi options shuffled with the English so the correct one sits where the English answer sits), 6 assertion-reason banks (one Hindi item per English item, answer option derived from the English truth flags), 2 step problems and 3 case studies (Devanagari, index-aligned, same amounts; worded options translated, amount options unchanged); no question type is left without Hindi; English questions unchanged (checked against the previous build for 60 seeds of every type in bank v3) | `packages/curriculum/test/hindi-batch5f.test.ts` (400 seeds per bank, 6 seeds per step and case type) | Verified (unit); wording not yet reviewed |
| Hindi Class XI paper and worksheet show no English notice | `e2e/web-app-paper.cjs`, `apps/web/test/teacher-hindi.test.ts` (jsdom) | jsdom verified; browser check runs in CI |
| Not yet | The outcome texts and remedial reasons in the class report are English | Later |

## Gap fixes, batch 5e (Dec 2026): Hindi for 25 Class XI question types
Fifth part of batch 5 from the Dec 11 review. Draft Hindi (D10): a qualified reviewer must sign it off.
| Feature | Test | Status |
|---|---|---|
| Hindi for 25 Class XI number and step-wise types (11 in bank v1, 7 in bank v2, 7 in bank v4): Devanagari stem, parts, hints and working, index-aligned; every amount in the English stem appears in the Hindi stem; every amount in each English working line appears in the matching Hindi line; every money answer appears in the Hindi working; English questions unchanged (checked against the previous build for 60 seeds of every type in every bank) | `packages/curriculum/test/hindi-batch5e.test.ts` (6 seeds each) | Verified (unit); wording not yet reviewed |
| Not yet | 20 question types are still English only, all Class XI (multiple-choice, case and assertion-reason); the outcome texts and remedial reasons in the class report are English | Planned in batch 5f |

## Gap fixes, batch 5d (Dec 2026): Hindi for the last 17 Class XII question types
Fourth part of batch 5 from the Dec 11 review. Draft Hindi (D10): a qualified reviewer must sign it off.
| Feature | Test | Status |
|---|---|---|
| Hindi for the 17 Class XII step-wise types in banks v4 and v5: Devanagari stem, parts, hints and working, index-aligned; every amount in the English stem appears in the Hindi stem; each step's answer appears in the matching Hindi working line; no Class XII type is left without Hindi; English questions unchanged (checked against the previous build for 60 seeds of every v4 and v5 type) | `packages/curriculum/test/hindi-batch5d.test.ts` (6 seeds each), `questions-v4.test.ts`, `questions-v5.test.ts` | Verified (unit); wording not yet reviewed |
| Not yet | 45 question types are still English only, all Class XI; the outcome texts and remedial reasons in the class report are English | Planned in batch 5e onward |

## Gap fixes, batch 5c (Dec 2026): Hindi for 13 more Class XII question types
Third part of batch 5 from the Dec 11 review. Draft Hindi (D10): a qualified reviewer must sign it off.
| Feature | Test | Status |
|---|---|---|
| Hindi for the 4 Class XII step-wise types: Devanagari stem, parts, hints and working, index-aligned; every amount in the English stem appears in the Hindi stem; every answer appears in the Hindi working | `packages/curriculum/test/hindi-batch5c.test.ts` (5 seeds each) | Verified (unit); wording not yet reviewed |
| Hindi for the 3 Class XII case types: Hindi options at the same places as the English ones (numbers and ratios unchanged, words translated); every cash-flow item and kind has Hindi | `hindi-batch5c.test.ts` (200 seeds each) | Verified (unit); wording not yet reviewed |
| Hindi for the 6 Class XII assertion-reason banks (38 items): one Hindi item per English item; the four options in Hindi in the same order; Hindi working opens with the Hindi answer; English questions unchanged (checked against the previous build for 60 seeds of every third-bank type) | `hindi-batch5c.test.ts` (400 seeds each), `packages/curriculum/test/questions-v3.test.ts` | Verified (unit); wording not yet reviewed |
| Not yet | 62 question types are still English only (Class XII in banks v4 and v5 first, then Class XI); the outcome texts and remedial reasons in the class report are English | Planned in batch 5d onward |

## Gap fixes, batch 5b (Dec 2026): Hindi for 22 more Class XII question types
Second part of batch 5 from the Dec 11 review. Draft Hindi (D10): a qualified reviewer must sign it off.
| Feature | Test | Status |
|---|---|---|
| Hindi for the 11 Class XII number types of the second bank: Devanagari stem, parts, hints and working; parts and hints index-aligned; every amount in the English stem appears in the Hindi stem; every answer appears in the Hindi working | `packages/curriculum/test/hindi-batch5b.test.ts` (5 seeds each) | Verified (unit); wording not yet reviewed |
| Hindi for the 11 Class XII concept banks (77 items): one Hindi item per English item; four distinct Hindi options; the Hindi correct option at the English answer's place; Hindi working names the Hindi answer; English questions unchanged | `hindi-batch5b.test.ts` (400 seeds each), `packages/curriculum/test/questions-v2.test.ts` | Verified (unit); wording not yet reviewed |
| Not yet | 75 question types are still English only (Class XII in banks v3 to v5 first, then Class XI); the outcome texts and remedial reasons in the class report are English | Planned in batch 5c onward |

## Gap fixes, batch 5a (Dec 2026): teacher pages in Hindi, Hindi worksheets, Hindi for 19 Class XII question types
First part of batch 5 from the Dec 11 review ("Hindi teacher pages and the 116 English-only question types"). Draft Hindi (D10): a qualified reviewer must sign it off.
| Feature | Test | Status |
|---|---|---|
| Teacher dashboard and worksheet page fully Hindi when Hindi is chosen (both on the translated-pages list); text from students' files, lab names and topics without a Hindi title kept English and marked `lang="en"`; English page unchanged | `apps/web/test/teacher-hindi.test.ts` (no English outside `lang="en"` before and after loading files; English headings unchanged; Hindi error), `e2e/web-app-lang.cjs` (no English left, axe, at the app's sizes) | jsdom verified; browser suite added to CI (no browser download in the build sandbox) |
| Worksheet items carry the question's Hindi; the Hindi page prints it, a choice's answer is the Hindi option at the same place; types with no Hindi print English with a note; own questions print as written | `packages/curriculum/test/worksheet.test.ts` (every item matches `makeQuestion`, index-aligned), `teacher-hindi.test.ts`, `e2e/web-app-lang.cjs` (a topic whose types all have Hindi prints all in Hindi) | Verified (unit, jsdom); browser suite added to CI |
| Hindi for the 19 Class XII types of the first bank: Devanagari stem, parts, hints and working; parts and hints index-aligned; every amount in the English stem appears in the Hindi stem; every answer appears in the Hindi working | `packages/curriculum/test/hindi-batch5.test.ts` (5 seeds each) | Verified (unit); wording not yet reviewed |
| Not yet | 97 question types are still English only (Class XII in banks v2 to v5 first, then Class XI); the outcome texts and remedial reasons in the class report are English | Planned in batch 5b onward |

## Gap fixes, batch 4 (Dec 2026): worksheets with answer keys, the teacher's own questions
Closes the "printable worksheet for any topic" and "own-question import" gaps from the Dec 11 review. Nothing is uploaded; own questions stay on the teacher's device. Headings bilingual; questions English (Hindi teacher pages are batch 5).
| Feature | Test | Status |
|---|---|---|
| Worksheet for chosen topics: topics in syllabus order, 1 to 10 per topic, different question types before repeats, 120 questions at most; every answer from the same generators as practice (engine-computed); money in Indian format, choice answers among their options | `packages/curriculum/test/worksheet.test.ts` (same set ⇒ same sheet, stems and marks match `makeQuestion`, refusals) | Verified (unit) |
| Set code reopens the same sheet; bad codes refused | `worksheet.test.ts`, `apps/web/test/worksheet-page.test.ts` | Verified (unit, jsdom) |
| Page: sheet and key previews, the student's sheet shows no answer, print worksheet / key / both on A4 (form and site header not printed) | `worksheet-page.test.ts`, `e2e/web-app-worksheet.cjs` (print media at phone and laptop sizes, axe) | jsdom verified; browser suite added to CI (no browser download in the build sandbox) |
| Own questions from CSV: quotes, line breaks, BOM and Hindi read correctly; unknown topic, empty question or answer, marks not 1 to 8, money that is not an amount, choice answer not an option, one option, unknown type and repeated rows each reported by line; repeats of saved questions counted, not added; template imports cleanly | `worksheet.test.ts` (hand-written rows) | Verified (unit) |
| Own questions arrive as drafts; only those the teacher marks checked go on a worksheet; remove needs a confirm; the list survives a reload; a damaged saved list is ignored; the author is not printed | `worksheet-page.test.ts`, `e2e/web-app-worksheet.cjs` | jsdom verified; browser suite added to CI |
| Not yet | Questions are English only on the sheet; own questions are one-part (money, short text or choice), no journal-entry own questions; a set code reproduces only the generated questions on another device | n/a |

## Gap fixes, batch 3 (Dec 2026): students on one device, send to teacher, bulk import
Closes the classroom-loop gap (B3 in docs/STUDENT_GAP_ANALYSIS.md) as far as it can go without a server: progress still never leaves the device unless the student sends the file. A short-code or sync hand-off is not built. Draft Hindi (D10).
| Feature | Test | Status |
|---|---|---|
| Several students on one device: add (empty or repeated names refused, 40 at most), switch (reload into that student's data), remove (first and active student cannot be removed; removes that student's database and saved keys only); the first student keeps the original database and keys | `apps/web/test/profiles-share.test.ts` (jsdom), `e2e/web-app-profiles.cjs` (two students keep their own names and attempt counts across a switch and back) | jsdom verified; browser suite added to CI (no browser download in the build sandbox) |
| Saved work scoped per student: crisis, homework checker, weak-topic set, paper clock, custom ledger accounts, lab inputs. Theme, projector mode and the notes plan stay device-wide | `profiles-share.test.ts` (scoped keys and removal) | jsdom verified |
| Send to my teacher: share sheet with the file on a phone, download with a message elsewhere, closing the sheet is not an error; file named student-class-date (Hindi names kept) | `profiles-share.test.ts`, `e2e/web-app-profiles.cjs` (phone: share sheet gets the file; laptop: download) | jsdom verified; browser suite added to CI |
| Teacher bulk import: many files, a folder or a drop; one student's files combined by saved name with each attempt counted once; a file loaded twice is not added again; unnamed and bad files pass through to the existing "skipped" list | `packages/curriculum/test/class-files.test.ts` (hand-worked), `profiles-share.test.ts`, `e2e/web-app-profiles.cjs` | Verified (unit); browser suite added to CI |
| Not yet | Two different students with the same saved name are combined (the page says so and asks for full names); no QR or short-code hand-off; the Teacher page is still English only (batch 5) | n/a |

## Gap fixes, batch 2 (Dec 2026): journal and ledger answers with step marks
A question part can now be answered the way the board asks: a journal entry or a ledger account, line by line (Dr/Cr, account, amount). Class XII first. Draft Hindi (D10); not reviewed by a subject teacher (D11).
| Feature | Test | Status |
|---|---|---|
| Step marking (चरण अंक): two points per expected line (side, amount) once the account is right, one point off for each extra line, marks rounded down to the half mark, never negative; lines in any order; narration not marked; loose account names ("Ram's Capital A/c" = "Capital A/c - Ram"), accepted other names and the Hindi name; accepted other entries (best one counts); amounts read as Money, never a float | `packages/curriculum/test/journal-answer.test.ts` (hand-worked: swapped side 5/6 ⇒ 1.5 of 2, missing line 4/6 ⇒ 1, extra line ⇒ 1.5, all wrong ⇒ 0) | Verified (unit) |
| Seven Class XII question types: premium for goodwill on admission, share application and allotment at a premium, forfeiture (with and without premium unpaid), debentures at a discount redeemable at a premium, retiring partner's goodwill through capitals, interest on capital (fixed or fluctuating), Revaluation account (ledger) | `journal-answer.test.ts` (40 seeds each: every entry balances, its own answer earns full marks, every line has a Hindi name; forfeiture and debenture amounts checked against hand-worked formulas and the engine) | Verified (unit) |
| Answer rows on the practice page and in daily run, boss and weak-topic cards: Dr/Cr, account (with suggestions), amount, add or remove a line; rows lock after a final answer; feedback gives the marks earned, the reason for each lost line in the page language, and the model entry as a table | `apps/web/test/journal-entry.test.ts` (jsdom), `e2e/web-app-journal-answers.cjs` (phone and laptop, axe) | jsdom verified; browser suite added to CI (no browser download in the build sandbox) |
| The sample paper can now include these questions; its marking scheme shows the entry line by line | existing paper tests unchanged and passing | Verified (unit) |

## Coach as tutor (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| Luca Pacioli coach answers syllabus questions in Bloom order (definition, example, check question), English or Hindi; below a confidence limit, or when asked to solve the learner's own figures, it says so and offers a pre-filled `mailto:` report | `packages/curriculum/test/bot.test.ts`, `e2e/web-app-bot.cjs` | Verified in code and Chromium. Topic matching is keyword-based, tried on a small question set; notes not teacher-reviewed (D11); the developer address is empty until the `DEVELOPER_EMAIL` repository variable is set |
| Voice input in the coach (Web Speech API); nothing listens until pressed; the browser may send audio to its maker, said on screen | `e2e/web-app-bot.cjs` (speech engine faked) | Not tried on a real microphone |

## Topic mind maps and flash cards (Dec 2026)
| Feature | Test | Status |
|---|---|---|
| `#/map`: every one of the 54 syllabus topics has a coloured tree mind map and 15 flash cards (Remember 3, Understand 3, Apply 3, Analyse 3, Evaluate 2, Create 1), English and Hindi; "known" marks stay on the device | `packages/curriculum/test/flash.test.ts`, `e2e/web-app-map.cjs` | Verified in code and Chromium. Content is re-used from the study notes and Bloom bank, not teacher-reviewed (D11); Hindi is a draft (D10) |

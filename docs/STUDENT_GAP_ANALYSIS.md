# Why a student still would not use this — a brutal, measured audit

**Date:** 2026-11-23 · **Code audited:** `main` @ `6ec4aad` (after PR #42) · **Lens:** a CBSE Class XI/XII student in
Bihar with a ₹8,000 Android phone, a 1–4 Mbps connection, an English-medium textbook and a Hindi-medium classroom.

This is not a wish list. Every claim below was measured on the built app (`apps/web/dist`, 360×640 @2×, headless
Chromium 158) or read out of the source, and the commands to reproduce each number are in
[Appendix A](#appendix-a--how-each-number-was-produced). Where I could not measure something (real students, real
phones), I say so rather than guess.

**One-line verdict:** it is an unusually well-engineered *exercise generator*; it is not yet a *course a student can
trust, be held to, or be taught from*. Three of those four words are the whole problem.

---

## 0. The student's funnel — where it actually breaks

A student does not evaluate the architecture. They hit five gates in order, and the app fails four of them.

| # | Gate (minute) | What the student needs | What happens | Verdict |
|---|---|---|---|---|
| 1 | 0:00 — open the link | A page in under ~3 s on a cheap phone | 2.4 MB of JS in **one** chunk (627 KB gzip) + 100 KB CSS + 200 KB fonts; Vite itself warns about the chunk size | **slow** |
| 2 | 0:30 — first question | Wording they can read | 116 of 288 practice skills are **English-only**; the app says so mid-question | **misses 40 %** |
| 3 | 6:00 — get something wrong | "Why exactly was I wrong?" | This part is genuinely good: misconception-specific distractors, hint ladder, worked solution | **works** |
| 4 | Day 3 — come back | A reason to return today | Nothing pushes, mails or messages; the "Today" panel only exists if they already opened the app | **silent** |
| 5 | Day 20 — prove progress | A mark the teacher will accept | Progress sits in this browser's IndexedDB; the teacher gets a JSON file if the student remembers to export it | **not credible** |

Everything below is the detail behind those five rows.

---

## 1. Blockers (a student cannot rely on the app for the exam)

### B1 · No subject teacher has verified the content — and the app admits it

- **What the student gets:** `STUDY_STATUS` is rendered on About and every Study page:
  *"Original revision notes, not yet reviewed by a subject teacher (D11). Check against your prescribed textbook."*
  The Hindi side is labelled *"draft, not yet reviewed"* in the same places (`i18n/en.ts` `draft.title`, `draft.body`).
- **Why it is fatal:** a board student's scarcest resource is *trust*. If the app itself says "check the textbook",
  the textbook wins and the app becomes a second screen of the same work. Worse, an unnoticed error teaches a wrong
  rule with confident, beautifully typeset working.
- **Benchmarks that take this seriously:** `oppia/oppia` (Apache-2.0, 7.0k★) ships lessons only as reviewed
  state-machines with per-misconception answer groups and a "refresher" branch; `openstax` books carry named reviewers
  and public errata. Anki decks live or die on provenance — the GPL CBSE deck in the earlier sweep was excluded
  precisely because its provenance is unknown.
- **The repo already keeps its own receipts:** `docs/ACCOUNTING_VALIDATION_REPORT.md` says the numbers are machine
  verified but *"a human accountant has not reviewed every lab's wording or every printed number"*. Students never see
  that document; they only see the banner.
- **Cheapest honest fix (S/M):** one subject-teacher review pass per unit, a `verifiedBy / verifiedOn` field shown on
  each Study page, and a visible *"Report an error on this page"* form that files a report (even if it only downloads a
  file or opens a pre-filled mailto).

### B2 · The app cannot grade the thing that carries the marks: format

- **Evidence:** `PartKind` is `MONEY | FRACTION | TEXT | CHOICE` (`packages/curriculum/src/questions.ts`). Across one
  generated question per skill the parts are **MONEY 223, CHOICE 230, TEXT 24, FRACTION 1** — and zero parts that are
  a journal entry, a ledger account, a trading account or a balance sheet.
- **Why it matters:** in the CBSE paper, 44 of Class XI's 80 theory marks are Accounting Process and 24 are Financial
  Statements. Those marks are earned for **layout**: Dr/Cr columns, "To/By", narration, closing stock on the credit
  side, working notes. The app's Build / Ledger / CAS pages *do* let a student post entries — and, crucially, **none of
  them records an attempt** (`grep recordAttempt apps/web/src/pages/{build,ledger,cas}.ts` → nothing), so the doing
  never touches mastery, XP or the review queue.
- **Benchmarks:** `beancount/beancount` (GPL-2.0) and `ledger/ledger` (BSD-3) prove that an exact-grammar grader over
  plain-text entries is tractable and testable; `oppia` shows typed-answer normalisation with partial credit. The
  engine in this repo already parses and balances entries — the missing piece is a `JOURNAL` part kind that feeds it.
- **Fix (M):** a `JOURNAL`/`ACCOUNT` part kind graded by the existing `Ledger` engine, with step marks (right accounts
  but swapped sides = 1 of 2; right amounts, wrong narration = 0 penalty, etc.). Without this the "board mode" number
  is an MCQ score wearing a board-exam coat.

### B3 · There is no classroom loop — progress is a file the student must remember to carry

- **Evidence:** `apps/web/src/store.ts` — *"Progress lives in IndexedDB on the student's device … Nothing here ever
  leaves the device."* Export is a manual button on `#/progress`; the teacher imports JSON files one at a time
  (`#/teacher`, `#/assignment`). Assignments are `.assignment.json` files shared over WhatsApp/Drive.
- **Why it is fatal in a real classroom:** 60 students × a 4-step handoff (export → send → teacher downloads → import)
  = nobody does it twice. A shared school computer mixes two students' attempts into one profile; a phone reset loses
  three months; a new phone starts at zero. The teacher's heat-map (`heatmap()` in `progress.ts`) is only as good as
  the files that arrive, which is to say: empty.
- **Benchmarks:** `actualbudget/actual` (MIT, 30.6k★) solves exactly this with a small CRDT package plus end-to-end
  encryption — the previous round already flagged it as blend step #5. Even a per-student profile switcher plus a
  QR/6-digit handoff would beat JSON files.
- **Fix (M):** (a) named profiles on one device, (b) one-tap "send my progress" that produces a short code/link, (c)
  later, the CRDT sync.

### B4 · "Learning by doing" covers 15 % of the syllabus, and the doing is not measured

- **Evidence (computed from `CLAUSES`, `SKILLS`, `SIMULATORS`, `CORE_SIMULATORS`, `CARDS`):** 54 clauses, 288 question
  generators, a study guide for **all 54**, but **46 of 54 clauses have no simulator or lab at all** — the labs cluster
  on journal, BRS, depreciation, trading account, admission, share issue, liquidity ratios and cash flow. There are
  **16 cards** in total for the whole two-year course.
- **And the labs that exist don't count:** no `recordAttempt` anywhere in `apps/web/src/pages/simulators.ts` or
  `apps/web/src/sim-labs/*`, so `sim-cycle`, the core simulators and their missions feed **none** of the five mastery
  levels. A student can play the flagship Play-button simulator for 20 minutes and their progress page will show
  nothing but a "seen" tick.
- **Benchmarks:** `oppia` records a state transition per learner action, so progress is a by-product of doing;
  `ts-fsrs` logs every review grade. Here the only scored surfaces are practice, cards, crisis, detective, trainer and
  TLM — the *text* and *quiz* surfaces.
- **Fix (S):** give `sim-labs/shell.ts` a `recordAttempt` with the mission's clause and difficulty, and let a completed
  mission satisfy level 3–4 for that clause.

### B5 · Hindi stops at the door

- **Evidence:** 172 of 288 skills generate a `hi` block; **116 do not** (`makeQuestion(skill, 42).hi === undefined`).
  The 116 include the highest-value Class XII skills: `dep-wdv`, `dep-slm`, `goodwill-avg`, `goodwill-super`,
  `admission-premium`, `forfeit`, `reissue`, `debenture-issue`, `ratio-*`, `cfo`, `comparative`, `common-size` — plus
  every MCQ in Unit 1. The UI is honest mid-question: *"This question is not yet available in Hindi; it is shown in
  English."*
- **Why it matters here:** for a Hindi-medium student the English-only questions are not "harder", they are a different
  task — decode the sentence, then do the accounting. And the theory notes are translated for **all 54 clauses**
  (`STUDY_HI` 54/54, ~220 KB of Hindi across `study-hi.ts`, `study-hi-b1..b3.ts` and `study-more-hi.ts`), which makes
  the gap worse rather than better: the app speaks Hindi while teaching and switches to English the moment it tests.
- **Benchmark:** Anki decks are routinely maintained per language; the earlier sweep's rule stands — translate the
  *generators* once (they are parameterised, so one translation covers unbounded questions) and have a teacher review
  the glossary.
- **Fix (M):** finish the 116 generator translations, then a reviewer pass. This is the single highest-value content
  task in the repo.

---

## 2. Serious (it works, but it does not make a better student)

### S1 · The clock does not exist

`PAPER_MINUTES = 180` is printed as a caption (`paper.time`) and enforced nowhere: no countdown, no auto-submit, no
per-question timing, no "you spent 11 minutes on a 3-mark question". Board mode is the mode students actually fear, and
it is the one the app times with nothing but a sentence. A student can score 70 % in "board mode" over six hours and
the mastery map will not know the difference. **Fix (S):** a real countdown with an auto-submit and a post-paper time
report.

### S2 · Spacing is SM-2, self-graded by multiple choice

`review.ts` re-implements SM-2 (ease 1.3–3.0, intervals 1/6/×ease) and derives the grade from `marks/outOf` minus one
for a hint. Two consequences:

1. **Guessing schedules like knowing.** Of the 230 `CHOICE` parts generated across the bank, **221 offer four options
   (a 25 % blind guess), 2 offer three, 4 offer only two (50 %)** — and a lucky guess earns a 5, the longest possible
   interval. Anki's entire design separates *recognition* (multiple choice) from *recall* (type it / say it).
2. **The reference moved on.** `ts-fsrs` (MIT, 897★) now defaults to **FSRS-7** with `requestRetention` ≈ 0.9 and fits
   its parameters to real review logs. This repo's own `review.ts` comment names the upgrade as "a later, deliberate
   step" — fair in 2024, expensive in 2026.

**Fix (M):** FSRS behind the existing `ReviewCard` shape; only typed answers (MONEY/TEXT/JOURNAL) get a real grade,
MCQ counts as exposure. The `Attempt` log already has everything FSRS needs.

### S3 · Nothing brings the student back

The Today panel is good — due reviews, streak, one next action (`review-ui.ts`). But it only exists if the student
opens the app. There is no notification, no WhatsApp nudge, no e-mail, no "your teacher assigned 5 questions" ping. The
service worker is offline-first (verified: the app reloads with the network off), which means the app works best for
students who never come back.

**Fix (S/M):** a local reminder via the Notification API on the review due date; later, an optional WhatsApp/Telegram
bot for assignment drops. Anki's daily due count is the *only* reason its retention numbers work.

### S4 · One 2.4 MB chunk for a phone on 2 Mbps

- `apps/web/dist/assets/index-*.js` = **2,423,263 bytes** (627 KB gzip), `index-*.css` = 100 KB, fonts ≈ 200 KB.
  Build output: `(!) Some chunks are larger than 1000 kB after minification` — rolldown produced **one** chunk.
- Arithmetic on the measured bytes: ~0.95 MB before the first question renders. On Chrome's "Slow 3G" (400 kbps) that
  is ~19 s of download alone; on "Fast 3G" (1.6 Mbps) ~5 s of download plus parse/exec of 2.4 MB on an entry-level
  CPU. **I could not complete a reliable throttled run here** (the CDP-throttled load did not settle within the tool
  timeout), so treat these as byte-count arithmetic, not measured LCP.
- Nothing is code-split by route: a Class XI student downloads all of Class XII's partnership, company and ratio
  content before their first journal entry.

**Fix (M):** dynamic-import each page (routes are already isolated in `main.ts`), split content modules per class, and
serve `Brotli` (Vite preview already produces the files; the host must send them).

### S5 · Mobile and accessibility: measured, not opinion

At 360×640, on the real built app:

| Page | axe violations (nodes) | Controls under 44×44 px |
|---|---|---|
| `#/progress` | **41** (14 colour-contrast, 24 `aria-allowed-role`, unnamed progressbar, unfocusable scroll region) | **32 of 52** |
| `#/class/XI` | 1 (`page-has-heading-one`) | **69 of 112** |
| `#/` (home) | 2 (heading-one, focusable scroll region) | 15 of 58 |
| `#/practice`, `#/ledger`, `#/sims`, `#/study/…`, `#/tlm`, `#/paper` | 1 each (`page-has-heading-one`) | 8–13 of 24–41 |
| `#/cas` | 2 (heading-one, 1 contrast) | 8 of 41 |

- **No page has an `<h1>`.** Every page starts at `h2`/`h3`; a screen-reader user hears a document with no title
  structure, and so does a crawler.
- **69 of 112 tap targets on the class page are below the 44 px minimum** — in a classroom, that is mistaps on the
  page a student uses most.
- Colour contrast failures concentrate on the progress page, i.e. exactly the page a student visits when they are
  already discouraged.

**Fix (S):** one `<h1>` per route (the router already knows the title), fix the contrast tokens, bump the tap-target
sizes in `styles.css`, and add `axe-core` to the e2e suite so this cannot regress. `oppia` runs accessibility and i18n
checks in CI for the same reason.

### S6 · Two surfaces ship empty, one ships a paywall

- `apps/web/public/materials/catalogue.json` → `"items": []`. The chapter-materials page a student might open is empty;
  the pipeline (`tools/materials`) added in the previous round has no content in it yet.
- `#/notes` gates the note library behind a **client-side** "Pro" unlock (`localStorage`), with the copy *"Start free;
  unlock the full library when you are ready."* For a student, a study app that metre-walls its own notes is a reason
  to leave; for a reviewer, a client-side check is not a paywall, it is a placeholder.

**Fix (S):** either publish notes freely (they are already written and untranslated-content is the real bottleneck) or
remove the page until there is something behind it.

### S7 · Class XII students never revise Class XI — and nothing raises the difficulty by itself

- **Prerequisites decay silently.** `nextSkill()` in `progress.ts` pools only `s.clause.startsWith(cls + '.')`, so a
  Class XII student who cannot pass a journal entry is never sent back to `XI.2.journal`; goodwill, admission and
  debentures all assume it. Accountancy is cumulative in a way that, say, a vocabulary app is not.
- **Difficulty is self-selected.** `Mode = 'BEGINNER' | 'PRACTICE' | 'BOARD'` is a switch the student sets; nothing
  promotes them after three clean 90 % attempts, and nothing demotes them after a collapse. In `oppia` the lesson
  itself decides the next state from the last answer; here the student does.
- **Fix (S/M):** a prerequisite edge on each Class XII clause (`XI.2.journal → XII.1.goodwill`) that pulls the earlier
  skill into the queue when the later one keeps failing, and a mode that follows recent accuracy.

### S8 · No way to tell anyone an answer is wrong

There is no error-report affordance anywhere in the question UI, and no aggregate view of which skills the *cohort*
fails (privacy by design is fine; no signal at all is not). With content that is self-declared unreviewed (B1) and a
question bank of 288 generated types, an undetected bad generator teaches the same wrong thing to every student who
sees it. **Fix (S):** a per-question "report" link that captures skill id + seed (both already in the model) and a
local, opt-in "this skill keeps failing" line for the teacher.

---

## 3. Smaller, still real

| # | Flaw | Evidence | Fix |
|---|---|---|---|
| T1 | Class XI Unit 1 theory is quiz-only; there is nothing to *do* with GST, vouchers or standards | coverage matrix: 6 clauses, 0 sims | 1 lab each (voucher sort, GST invoice) |
| T2 | 16 flashcards for 54 clauses; the review queue therefore runs dry quickly | `CARDS.length` = 16 | generate cards from the study guides' "remember" lines |
| T3 | Every question is a generated scenario; no actual CBSE past-paper text or sample-paper question appears verbatim | `questions.ts` header says stems are original | an "exam wording" variant per skill, reviewed once |
| T4 | Project work (20 marks) is a checklist, not the artefact the examiner marks | `#/project`, `project.ts` | accept a scanned/typed file and check its sections |
| T5 | Answers are checked exactly (no rounding tolerance); a correct ₹33.33 against ₹33.3333 is marked wrong | `checkAnswer` compares decimal strings | accept ±0.01 with a "rounding" note, as CBSE marking does |
| T6 | The app never asks the student to *explain* anything in words; every answer is a number or an option | `PartKind` union | one `TEXT` part per paper that accepts a rule sentence (keyword-scored, teacher-overridable) |
| T7 | No dark mode, no font-size control, no dyslexia-friendly spacing option | `styles.css` has no `prefers-color-scheme` block | one media query + a text-size toggle |
| T8 | No onboarding and no placement: class/route default silently, and *Challenge* always starts on the same Unit-1 skill | `state.ts` default profile; `practice.ts` `skillsHere[0]` | ask two questions on first run, start from `nextSkill()` |

---

## 4. What is genuinely strong (so the rest of this document is believable)

- **Answers are computed, never typed.** Every figure in every question comes from `packages/engine` with exact
  `Money` and explicit rounding. `docs/ACCOUNTING_VALIDATION_REPORT.md` is unusually candid about the limits: the
  Class XII sample paper is used as an oracle, **Class XI is validated by hand-worked cases only** (decision D7), and no
  professional accountant has reviewed the wording. That honesty is itself a strength — and it is also the reason B1
  is the first blocker, not a footnote.
- **Feedback is specific.** 272 of 288 skills carry distractors with a `mistake` and a `fix` ("You swapped the sides…"),
  plus a hint ladder and full working — the sort of thing most ed-tech never gets to.
- **Deterministic and auditable.** Seed-driven questions, 2314 curriculum tests, state machines for the UI, an honest
  `docs/` trail. The engineering discipline is well above the category.
- **Offline works**, no login, no tracking, IndexedDB with a visible fallback banner. In a low-connectivity school this
  matters more than any feature below.
- **Review, mastery levels and a marking scheme already exist** — the bones of a real course are in place; three of
  them are simply not connected to each other.

---

## 5. Scorecard (for a Bihar board student, today)

| Dimension | Grade | One-line reason |
|---|---|---|
| Content correctness / trust | **D** | self-declared "not yet reviewed"; no errata path |
| Syllabus coverage (breadth) | **A−** | all 54 clauses have notes + 4–7 question types |
| Practice realism (what the exam asks) | **D+** | numbers and MCQ only; no format grading, no clock |
| Feedback quality | **B+** | misconception-specific, but only on the quiz surface |
| Retention design | **C** | SM-2 + MCQ self-grading; no reminders |
| Motivation / habit | **C−** | streak and XP exist, nothing pushes the student back |
| Teacher loop | **D** | file-based, manual, unenforceable |
| Language access | **C** | Hindi UI 100 %, Hindi theory yes, Hindi questions 60 % |
| Mobile usability | **C** | 69/112 tap targets under 44 px on the class page |
| Performance on cheap phones | **C−** | 2.4 MB single chunk, no route splitting |
| Accessibility | **C−** | no `<h1>` anywhere; 41 axe nodes on the progress page |
| Honesty of claims | **B** | the docs are candid; the marketing copy ("learn by doing") overstates 8 of 54 clauses |

---

## 6. A student's first 20 minutes, as it actually plays out

1. **0:00** — opens the link on a Redmi 9A. White screen for ~5–8 s. (S4)
2. **0:40** — Home never asks anything: the profile silently defaults to **Class XI, Option I** (`apps/web/src/state.ts`
   line 3) and the name stays empty. A Class XII student is quietly given the wrong course until they find the toggle;
   nobody gets a diagnostic, so the app never knows what this student can already do.
3. **1:10** — Taps *Challenge*: `#/practice` (no skill in the URL) opens `skillsHere[0]`, i.e. always the same first
   skill of Unit 1, not the weakest one — `nextSkill()` only runs when the student presses *recommend*. The wording may
   be English. (B5, T8)
4. **2:30** — Gets the goodwill question wrong; the feedback names the mistake precisely. This is the moment the app
   wins. (strong)
5. **6:00** — Wants to *write* the journal entry the way the textbook does. The Diary-style builder accepts it, says
   "balanced", and then… nothing. It is not scored, not remembered, not in the review queue. (B2/B4)
6. **14:00** — Plays the cycle simulator: seven entries, trial balance agrees. Learns something real, and the progress
   page still shows zero attempts. (B4)
7. **19:00** — Closes the tab. No notification will ever come. (S3)
8. **Day 20** — Opens on a new phone: everything gone. Tells the teacher "sir, app mein sab udh gaya". The teacher, who
   has 60 students and a WhatsApp group, never had a dashboard to begin with. (B3)

The app is at its best between minute 2 and minute 6, and it loses the student at minute 6, minute 19 and day 20.

---

## 7. Fix order (impact ÷ effort), with the repositories that show the pattern

| P | Fix | Effort | Why first | Reference |
|---|---|---|---|---|
| P0 | Record attempts from the simulators and labs; wire missions to clauses | S | biggest "made it useful" gain per hour; no new concepts | `oppia` state transitions |
| P0 | A real clock on board mode and practice papers | S | the exam is timed; the app pretends otherwise | any mock-test product |
| P0 | One `<h1>` per route, tap targets ≥ 44 px, contrast tokens, axe in CI | S | measured, mechanical, unblocks a whole class of phones | `oppia` CI checks |
| P1 | A `JOURNAL` part kind graded by the existing `Ledger`, with step marks | M | closes the gap between "quizzes" and "accountancy" | `beancount`, `ledger` grammars |
| P1 | Finish the 116 Hindi question generators | M | Bihar-medium students are the majority of the market | one translation per generator |
| P1 | Named profiles + one-tap progress handoff (code/QR) | M | makes the teacher loop possible at all | `actualbudget/actual` CRDT |
| P2 | FSRS behind `ReviewCard`; typed answers only for scheduling | M | calibrated spacing instead of SM-2 guesses | `ts-fsrs` (MIT) |
| P2 | Route-level code splitting | M | first paint on 2 Mbps | `beancount` is a CLI; web needs splitting |
| P2 | Subject-teacher review pass + verified badge + report-an-error | M | trust | OpenStax errata model |
| P3 | Statement import lab, more cards, exam-wording variants | M/L | breadth after the bones hold | `hledger` CSV rules |

---

## 8. What "useful to a student" would mean, measurably

The app is ready for a real student when all of these are true — each is checkable in CI or by a teacher:

1. A Class XI student in Hindi can complete **one full week** without meeting an English-only question
   (`makeQuestion(skill, seed).hi` for every skill, asserted in a test).
2. Every scored surface records an attempt; the progress page's level for `XI.2.journal` moves after using **Build**,
   **Ledger** and the **cycle simulator** — not only after a quiz.
3. A two-mark journal question can be answered **as a journal entry**, with step marks and a CBSE-style marking line.
4. A board paper has a countdown, auto-submits, and reports time per mark.
5. A teacher can collect a whole class's results in **one action** — one code, one file, or one sync — and see the heat
   map without asking anyone to export anything.
6. `axe-core` reports **zero serious/critical** nodes on the six nav pages at 360 px; every route has one `<h1>`.
7. First question renders in **< 5 s** on Fast 3G with a 4× CPU throttle (measured, in CI).
8. Every Study page says who verified it and when; every question carries a working report link.

Until 1, 2 and 3 are true, the honest description of the product is *"a very good question generator with a free
textbook attached, aimed at a student who already reads English and already trusts the math."* That student exists —
they are just not the student this app says it is built for.

---

## Appendix A · How each number was produced

```bash
# content inventory (54 clauses, 288 skills, 18 simulators, 16 cards, coverage matrix)
# a throwaway vitest file in packages/curriculum/test/ importing from '../src'

# Hindi coverage of practice: 172 / 288
for (const s of SKILLS) makeQuestion(s.skill, 42).hi ? hi++ : missing.push(s.skill)

# parts across one seed per skill: MONEY 223 · CHOICE 230 · TEXT 24 · FRACTION 1
# bundle: 2,423,263 B JS (627 KB gzip), 100 KB CSS, Vite "chunks larger than 1000 kB" warning
npm run build && gzip -c apps/web/dist/assets/index-*.js | wc -c

# mobile + accessibility: 360×640 @2×, headless Chromium 158, axe-core 4 on the built dist
#   axe violation nodes per page and tap targets < 44×44 listed in §S5; offline reload succeeds (SW registered)
node /tmp/pw/audit.cjs   # same shape as e2e/web-app-*.cjs, run against apps/web/dist

# flaws read directly from source
grep -rn "recordAttempt" apps/web/src/pages apps/web/src/sim-labs      # build/ledger/cas/simulators absent
grep -n "PAPER_MINUTES" packages/curriculum/src/paper.ts               # 180, printed only
grep -n "STUDY_STATUS" packages/curriculum/src/study.ts                # "not yet reviewed by a subject teacher"
```

**What I could not measure:** real students, real budget phones, real 2 Mbps links, and whether a teacher would adopt
it. The throttled LCP run did not settle inside the sandbox timeout, so the performance statement is byte arithmetic
plus the build warning, not a measured LCP — treat S4 as "arithmetically bad", not "measured 8 s".

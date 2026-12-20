# Changelog

## Unreleased

### Fix: main checks and site build pass again after the anti-clone shield

- **Cause.** The anti-clone shield added 11 lines to the legacy `index.html`, so the saved fingerprint (हैश) in the
  generated `packages/curriculum/src/banks/legacy-v1.ts` no longer matched and one test failed `ci` and the Pages build.
- **Fix.** Re-ran `tools/extract-legacy-banks.mjs`: only the fingerprint and seven line numbers change; every question
  and the shield are unchanged. After any edit to the root `index.html`, re-run the generator in the same commit.
  Spec: `docs/specs/legacy-bank-hash.md`.

### Home: the cash-flow band now ends in the bank at both ends

- **The bank account is the only endpoint.** Each activity has two pipes of its own, and every pipe runs the whole way
  between that activity and the bank — nothing starts or stops in mid-air, and the drawing no longer needs a rail of
  its own. Cash either lands in the bank or leaves it.
- **Cash in runs down into the bank** (amber pipe, arrowhead at the bank pointing down); **cash out runs up out of the
  bank into the activity** (cyan pipe, arrowhead at the bank pointing up). Both arrowheads sit where the cash actually
  moves to or from, so the two directions can be read off the picture without animation.
- **Aligned with the labels.** Each pair of pipes hangs under its own activity's *cash in* / *cash out* pills, cash in
  on the left, cash out on the right, so the labels, the colours and the pipes say the same thing.
- **It reads with motion off.** The coins inside the pipes, the arrowheads, the couplings and the bank with its coin
  stack are all drawn; the animation only sets the coins moving. Everything is CSS and inline SVG icons — one
  `aria-hidden` motion node, no image, canvas or library, no rupee figures.
- **Space and layout.** The pipes are the flexible part, so the band fills the column under the accounting cycle
  instead of leaving a dead gap, and it sits a clear gap below the cycle rather than touching it. The band is capped,
  so opening a Home accordion never stretches it down the page. Phones fold the six pipes into two short hoses with
  the same two arrows; projector keeps paper panels and ink pipes; reduced motion stops all six flows.

### Gap fixes, batch 5f: Hindi (हिंदी) for the last 20 Class XI question types

- **Every question type now has Hindi.** The last 20 Class XI types are done: the nine multiple-choice banks
  (introduction, terms, concepts, basis of accounting, accounting standards, GST, vouchers, capital and revenue
  expenditure, marshalling), the six assertion-reason banks (concepts, errors, depreciation, bank reconciliation,
  adjustments, final accounts), the sale-of-a-machine and adjusted-profit step problems, and the accounting-equation,
  depreciation and bank-reconciliation case studies. Hindi options line up with the English ones; amounts and answers
  are the same; the English questions are unchanged.
- **Hindi Class XI papers and worksheets** no longer show the "some questions are in English" notice.
- **Still English:** the outcome texts and remedial reasons in the class report.

### Gap fixes, batch 5e: Hindi (हिंदी) for 25 Class XI question types

- **25 Class XI question types now have Hindi**: depreciation (WDV, straight line, sale of an asset), bank
  reconciliation, GST invoice, suspense account, provision for doubtful debts, statement of affairs, cash book,
  opening capital, gross and net profit, closing capital, outstanding and prepaid expenses, the missing trial balance
  figure, net purchases, credit sales, corrected profit, and the seven step-by-step Class XI board-style problems.
  Stem, parts, hints and working; the amounts and answers are the same as the English, and the English questions are
  unchanged.
- **Still English only:** 20 Class XI question types (the multiple-choice, case and assertion-reason ones).

### Gap fixes, batch 5d: Hindi (हिंदी) for the last 17 Class XII question types

- **Every Class XII question type now has Hindi.** The 17 added here are the step-by-step board-style problems:
  appropriation account, guarantee of profit, dissolution, admission with goodwill, retirement, death of a partner,
  past adjustments, fixed and fluctuating capitals, issue of shares with over-subscription, forfeiture and re-issue,
  debentures at a discount or premium, profitability and solvency ratios, the cash flow statement (two kinds) and the
  two spreadsheet schedules. Stem, step names, hints and working; the amounts and answers are the same as the English,
  and the English questions are unchanged.
- **Still English only:** 45 question types, all in Class XI.

### Gap fixes, batch 5c: Hindi (हिंदी) for 13 more Class XII question types

- **Hindi for the 4 step-wise questions:** goodwill on admission, amount due to a retiring partner, cash from
  operating activities and forfeiture with re-issue. Stem, step names, hints and working; the amounts and answers are
  the same as the English.
- **Hindi for the 3 case-based questions:** admission of a partner, forfeiture and re-issue, and classifying cash
  flows. The Hindi options are the English options at the same places, so the Hindi answer sits where the English
  answer sits.
- **Hindi for the 6 assertion-reason banks (38 items):** admission, retirement, forfeiture, debentures, ratios and cash
  flows, with the four standard options in Hindi in the same order. The English questions are unchanged.
- **Still English only:** 62 question types (Class XII in banks v4 and v5, then Class XI).

### Gap fixes, batch 5b: Hindi (हिंदी) for 22 more Class XII question types

- **Hindi for the 11 Class XII number questions of the second bank:** fixed and fluctuating capital, omitted partner's
  salary, profit up to death, goodwill from the new partner's capital, shares at a premium, paid-up capital, comparative
  and common-size statements, profitability ratios, receivables turnover, investing and financing cash flows. Stem,
  part names, hints and working; the amounts and answers are the same as the English.
- **Hindi for the 11 Class XII concept banks (77 multiple-choice questions):** partnership, companies and share
  capital, private placement and ESOP, disclosure of share capital, Schedule III heads, comparative and common-size
  statements, classifying cash flows, computerised accounting and spreadsheets. The Hindi options are shuffled with
  the English ones, so the Hindi answer sits where the English answer sits; the English questions are unchanged.
- **Still English only:** 75 question types (Class XII in banks v3 to v5, then Class XI).

### Gap fixes, batch 5a: teacher pages in Hindi (हिंदी में शिक्षक पृष्ठ), Hindi worksheets, Hindi for 19 Class XII question types

- **Teacher dashboard in Hindi:** with Hindi chosen in the header, the Teacher page (`#/teacher`) is fully Hindi: the
  assignment builder, loading the class, the student, topic, outcome, heat-map, remedial and mistake panels. What comes
  from the students' files (names, file names, mistakes, lab names) and topics without a Hindi title stay in English,
  marked as English for screen readers. The English page reads as before.
- **Worksheet page in Hindi:** the form, topic picker (Hindi topic and unit names), own-questions panel, messages and
  errors, and the printed sheet and key (name line, instructions, journal columns, headings) are Hindi.
- **Hindi questions on worksheets:** a question type that has a Hindi version prints in Hindi on the Hindi page, with
  the Hindi option as the answer to a choice question. A type with no Hindi yet prints in English, and the page says so.
  The teacher's own questions print as written.
- **Hindi for 19 Class XII question types** in the first question bank: guarantee of profit, interest on drawings,
  goodwill (average and super profit), sacrificing ratio, revaluation, admission premium, retirement goodwill,
  dissolution, pro-rata allotment, calls in advance, forfeiture, re-issue, debentures, liquidity, activity and solvency
  ratios, cash from operations, loan instalment. Stem, part names, hints and working; amounts are the same as the
  English. Draft Hindi until reviewed (D10).

### Gap fixes, batch 4: worksheets with answer keys (उत्तर कुंजी सहित वर्कशीट), the teacher's own questions

- **Worksheets for any topic:** a new page at Teacher → Worksheets (`#/teacher/worksheet`). Pick topics (Class XII
  first, grouped by unit), how many questions each (1 to 10) and a title. The sheet has a name line, instructions,
  questions grouped by topic with marks, answer lines, ruled journal tables and working space; the answer key lists
  every part's answer (money in Indian format) with the engine's working. Print the worksheet, the key or both on A4,
  or save as PDF from the print window. Different question types in a topic are used before any repeats.
- **Set code:** each sheet gets a code such as `W-4242-2-1f.20` (set number, count per topic, topics). Opening
  `#/teacher/worksheet/<code>` brings back the same questions, so a colleague or next year's class gets the same sheet.
- **The teacher's own questions (अपने प्रश्न):** download a CSV template (columns topic, question, answer, marks,
  type, options, explanation, author, with every topic code listed), fill it in a spreadsheet and import it. Each row
  is checked as it comes in (known topic, whole marks 1 to 8, an answer, a money answer that is an amount, a choice
  answer that is one of its options, no repeated question) and every bad row is reported by its line number. Good rows
  arrive as **drafts**: the teacher reads each one and marks it checked, and only checked questions go on a worksheet.
  Importing the same file twice adds nothing. The list stays on this device and can be saved back to CSV; the author
  is never printed on a student's sheet.

### Gap fixes, batch 3: students on one device (एक डिवाइस पर कई विद्यार्थी), send to teacher, bulk import

- **Who is learning? (कौन सीख रहा है?):** My Progress lists the students on this device. Add a student, switch with
  one tap (the page reloads into that student's data), or remove one with a confirm. Each student has their own
  IndexedDB database and their own copy of every saved-work key (crisis, homework checker, weak-topic set, paper clock,
  custom ledger accounts, lab inputs), so two students on a shared school computer never mix. The first student keeps
  the original database, so progress saved before this release stays where it was. With two or more students the
  header shows who is learning.
- **Send to my teacher (शिक्षक को भेजें):** one button on My Progress. On a phone the share sheet opens with the
  progress file attached (WhatsApp, email, Bluetooth); where the browser cannot share files it downloads the file and
  says to send it. The file is named after the student, class and date. The app still uploads nothing: the student
  chooses where the file goes.
- **Teacher bulk import:** the Teacher page takes every file at once, a whole folder, or files dropped on it. Several
  files from the same student (by saved name) become one row with each attempt counted once; a file loaded twice is
  not added again; the page says how many files and students are loaded.
- **Tests:** `packages/curriculum/test/class-files.test.ts` (6, hand-worked), `apps/web/test/profiles-share.test.ts`
  (jsdom, 10), browser suite `e2e/web-app-profiles.cjs` at phone and laptop sizes with axe, added to CI and
  `tools/check-all.sh`.

### Gap fixes, batch 2: journal and ledger answers with step marks (चरण अंक)

- **Answer the way the board asks:** a question part can now be a journal entry or a ledger account. The student fills
  rows (Dr/Cr, account, amount), adds or removes lines, and gets step marks: one point for the right side and one for
  the right amount on each line, one point off for an extra account, rounded down to the half mark. Narration is not
  marked, lines can come in any order, and "Ram's Capital A/c", "Capital A/c - Ram" or the Hindi name all count.
- **Seven Class XII question types:** premium for goodwill, share application and allotment at a premium, forfeiture,
  debentures at a discount redeemable at a premium, retiring partner's goodwill, interest on capital (fixed or
  fluctuating) and the Revaluation account. Every amount comes from the engine. Feedback names each wrong line
  (English or Hindi) and shows the model entry as a table.
- **Where:** the practice page, daily run, boss and weak-topic cards, and the sample paper.
- **Tests:** `packages/curriculum/test/journal-answer.test.ts` (20, hand-worked marking oracles and 40 seeds per type),
  `apps/web/test/journal-entry.test.ts` (jsdom, 4), browser suite `e2e/web-app-journal-answers.cjs` at phone and
  laptop sizes with axe, added to CI and `tools/check-all.sh`.

### Gap fixes, batch 1: quick wins from the December review

- **Practice topic list:** grouped by chapter, and the 162 thinking-skill questions now carry their topic name
  ("Issue of shares · Bloom: Apply") instead of a bare "Bloom · Apply". The question header shows the topic name, not
  its code, and "1 mark" instead of "1 marks".
- **Exam clock on the sample paper (प्रश्नपत्र घड़ी):** start, pause, resume and reset a 3-hour countdown with a
  suggested split by marks (Class XII: Part A 127 min, Part B 43 min, 10 min to check). It is kept on the device, so a
  reload carries on, and says when time is up.
- **Report an error (त्रुटि बताएँ):** on practice questions, the sample paper, study pages and the footer. It builds a
  short report with the page and the exact question (code and seed) that the student shares or copies to their teacher.
  The app sends nothing.
- **Teacher verification:** study pages show "Checked by … on …" once a unit is signed off
  (`packages/curriculum/src/verification.ts`, empty for now).
- **Tests:** `packages/curriculum/test/gaps-batch1.test.ts` (13), `apps/web/test/gaps-batch1.test.ts` (jsdom, 6),
  browser suite `e2e/web-app-gaps-batch1.cjs` at phone and laptop sizes, added to CI and `tools/check-all.sh`.

### Past Adjustments simulator (पिछली अवधि के समायोजन), Class XII

- **New `#/adjust`:** change what was done and what should have been done (ratio, interest on capital and drawings,
  salary, commission) and watch the adjustment table, each partner's net effect and the single adjusting entry update.
  Five presets load the board patterns, including a firm with no partnership deed.
- **New `#/adjust/practice`:** generated board questions marked step by step like the marking scheme, with the reason
  for every lost mark and a hint ladder. Attempts feed weak-topic practice.
- **Tests:** `packages/curriculum/test/past-adjust.test.ts` (hand-worked oracles), `apps/web/test/adjust-page.test.ts`
  (jsdom), browser suite `e2e/web-app-adjust.cjs` at phone and laptop sizes, added to CI and `tools/check-all.sh`.

### Accountant's Desk: source documents, vouchers and the bank statement

- **New `#/desk`:** a seed-varied tax invoice, cash memo, debit or credit note, receipt or cheque for a Ranchi
  stationery firm. The student names the document, picks the voucher, writes the Dr/Cr lines and the amount in words
  (Indian system). GST is CGST + SGST or IGST from the GSTIN state codes; every figure comes from the engine.
- **New `#/desk/bank`:** match a bank statement with the cash book row by row, give the add and less totals, then see
  the bank reconciliation statement.
- **Credits (Dec 2026):** the footer and About now credit three students in this order: Siddhi Keshri, Shristi Kumari, Chaitanya Anand. No school name is shown anywhere.
- **Credits:** the footer now acknowledges student reviewer Shristi Kumari (Class XI) after the
  developer line, and the About page has a Credits and acknowledgements section.
- **Tests:** 18 unit tests in `packages/curriculum/test/desk.test.ts` with hand-worked oracles; browser suite
  `e2e/web-app-desk.cjs` added to CI and `tools/check-all.sh`.

### Simulator & Visualiser: charts that explain, a theme you can force, and honest XP

- **A chart layer for the ten flagship labs** (`apps/web/src/sim-labs/viz.ts`): donut, waterfall, paired bars and
  ratio-versus-benchmark bars, drawn as plain SVG from numbers the engine has already computed. Every figure carries
  `role="img"` and an `aria-label` that spells out each value, so the picture is never the only way to read it.
- **Where the charts are:** Financial Analysis gets a capital-structure donut, four ratios against their CBSE
  rule-of-thumb ticks, previous-vs-current bars and an AS 3 waterfall (profit before tax → depreciation → working
  capital → tax → operating → investing → financing → net change); Final Accounts gets the gross → net profit
  waterfall; the BRS lab gets the reconciliation ladder from the book balance through each timing difference to the
  reconciled balance. Drag a slider and every bar moves with the number.
- **Light / Dark / Auto in the Display menu.** The stylesheet still follows the operating system, but a student can now
  force a theme for this device; the choice is remembered and never leaves the phone. The forced-dark rules are
  generated copies of the 26 system-dark blocks, so nothing has to be maintained twice by hand.
- **The Display menu was unusable on a phone.** It was anchored to a 33 px button in a crowded header and opened off
  the right edge of the screen (measured: panel at x = 156 with a 465 px right edge on a 360 px viewport). It is now
  viewport-anchored, and the theme buttons are 44 px targets that can actually be tapped.
- **Accessibility fixes found by the lab's own axe run:** each simulator page and the hub now start at `h1`; five
  `role="tablist"` groups that contained plain buttons became honest `role="group"` switchers with `aria-pressed`; the
  scrolling ratio dashboard is focusable. The sim-labs e2e now fails on any serious/critical violation, including these.
- **No more sideways scrolling at 360 px:** long “previous/next lab” pager labels wrapped instead of widening the page
  (partner, analysis and company labs measured 416 px on a 360 px screen; now 360).
- **Honest XP message:** a cleared mission said “+15 XP” while the rewards engine pays `XP_SIM_SOLVED` (10). The toast
  now reads the constant, so the number a student sees is the number the engine added.
- **Tests:** 14 new unit tests (`packages/curriculum/test/sim-viz.test.ts`) pin the chart readings — Indian grouping,
  percentages, negative deltas in the bad tone, lower-is-better ratios (debt-equity), empty data never printing `NaN` —
  plus the Auto → Light → Dark cycle and storage. The sim-labs e2e grew to 29 checks (charts, slider redraw, theme
  persistence, 360 px layout).

### A student's-eye audit: why the app is not yet useful, measured

`docs/STUDENT_GAP_ANALYSIS.md` answers the uncomfortable question honestly. Measured on the built app, not asserted:
**116 of 288 practice skills have no Hindi** (while study notes are translated 54/54), **46 of 54 clauses have no
simulator** and the simulators that exist record **no attempts**, the answer model has **no way to grade a journal
entry**, **no page has an `<h1>`**, the progress page carries **41 axe violations**, **69 of 112 tap targets** on the
class page are under 44 px, and the whole app ships as **one 2.4 MB chunk** (627 KB gzip). Board mode has a printed
"3 hours" and **no clock**. Fix order, benchmarks (`oppia`, `beancount`, `ts-fsrs`, `actualbudget/actual`) and a
definition of "useful" are in the document.

### Research sweep + the first blend: export the journal to Ledger / Beancount

- **Phase 2 of the repository research** (`docs/REPOSITORY_RESEARCH.md`): a second, licence-checked sweep for
  *interactive accounting learning* on GitHub. Headline: there is no credible open-source interactive accounting course
  to merge with — the dedicated repos are 0–2★ starters. The value is in adjacent, mature projects, ranked by
  impact ÷ effort: bank-statement import (rule → entry), plain-text export, FSRS, CRDT teacher sync.
- **The first blend is built**: `packages/curriculum/src/export.ts` writes the books as **Ledger/hledger** and
  **Beancount** text — plain decimals in `INR`, one posting per journal line, debit positive and credit negative, and
  account names mapped to `Assets:/Liabilities:/Equity:/Income:/Expenses:` paths. The `#/ledger` page grows
  *Download Ledger file* and *Download Beancount file*, so a teacher can open a student's journal in `hledger`, `fava`
  or `beancount-io` — and a CA-practice student can see the format real tools use.
- The export cannot hide an unbalanced entry: every entry's postings sum to `0.00` (asserted at every step of the cycle
  simulator); 8 unit tests cover the mapping, amounts, quoting, comments and stability; the labs e2e now also downloads
  both files and checks their contents.
- Licence position: nothing was imported. `ledger` is BSD-3 and `beancount` is GPL-2.0, so only their **formats** were
  read as specifications; `ts-fsrs` and Actual's CRDT package (both MIT) are the only reuse candidates in the backlog.

### The Play button is back: entry → journal → ledger → trial balance, in one picture

- **A new simulator, `#/sim/sim-cycle`** (Class XI · Accounting Process): Ravi's first week, seven ordinary entries.
  Each press of **▶ Play** posts ONE complete double entry into the real ledger engine and the same entry appears in
  three places at once — the **journal** (Dr/To lines with the narration), the **ledger** (debit side, credit side,
  closing balance) and the **trial balance** (two columns, totals at the foot). At every step the two totals agree, which
  is the lesson: the trial balance is a consequence of double entry, not a riddle you solve at the end.
- **Play is part of the engine, not a special page**: `Simulator.play = { control, everyMs }` tells the renderer which
  control to animate, and the button only moves that slider and fires its own `input` event — the picture, journal,
  ledger and trial balance are redrawn by exactly the same code as a student dragging it, so Pause can never leave the
  books half-posted. ▶ Play / ⏸ Pause / ↺ Play again, with a live "Entry 3 of 7" status, and the timer is cleared when
  the student leaves the page (`onDispose`).
- **`SimVisual.tables`** — a visual can now carry several collapsible working tables (journal, ledger, trial balance)
  instead of one; existing simulators are unchanged.
- Also fixed on the way: the simulator footer links (long chapter titles) pushed the page sideways at 320–390 px.
- Class XI's gallery now has **4 simulators**; the class map, home band and labs index link to the gallery as before.
- Tests: 5 new unit tests (the trial balance agrees at **every** step 0–7, the seven-entry totals ₹1,45,000 = ₹1,45,000,
  cash ₹87,000, the challenge names cash, empty book) and the sims e2e is now **53 checks** (Play runs by itself, Pause
  really stops, the slider ends at 7, all three books are on the page, zero difference, 320–390 px).

### Visual accounting, chapter by chapter — interactive simulators that pay for thinking

- **A gallery, not 32 new pages** (`#/sims`): simulators are data plus one pure `compute()` in
  `packages/curriculum/src/simulators.ts`; `apps/web/src/pages/simulators.ts` knows only how to draw a picture. A new
  chapter costs one entry and one test.
- **Eight simulators, each in its own syllabus chapter** — Class XI: depreciation (SLM vs WDV), bank reconciliation
  (walking one balance to the other), the accounting cycle (below), trading-to-P&L ladder; Class XII: admission of a partner, issue of shares
  (applications, pro-rata, refunds), cash flow (profit is not cash), current and quick ratios. The gallery groups them by
  syllabus unit, in syllabus order, and Class XII shows only the chapters of the chosen option — cash flow and ratio
  analysis disappear under Option II because they are not examined there.
- **Every page follows need → picture → challenge → reward**: a one-line `need` (why a student who can do the sum still
  gets this wrong), controls that redraw immediately, three "what to notice" points tied to the picture, an expandable
  working table, and **one** challenge whose answer is visible in the picture — never an unrelated quiz.
- **The picture is the report**: bars are plain HTML rows (no canvas, no chart library), each with the exact figure
  beside it, so it scales to 320 px, prints, and a screen reader hears the real numbers. Bar length is geometry only;
  every rupee figure comes from `Money`/`mulRatio` with `HALF_UP`.
- **Incentive, not decoration**: a solved challenge records `sim:<id>` (tab `example`) — first-seen XP, **+10 XP**
  (`XP_SIM_SOLVED`) once per simulator, and a new **Visual Thinker** badge at five solved (`SIM_BADGE_AT`); a toast
  confirms the badge. `Rewards` now reports `simsSolved`. The badge shelf grows 8 → 9 (`e2e/web-app-rewards.cjs`
  updated deliberately, not loosened).
- **Fixed on the way**: the depreciation challenge asked for the higher book value and marked *SLM* correct, but at 10%
  WDV leaves ₹72,900 against SLM's ₹70,000. The answer and its explanation now say WDV and show why the two curves
  cross later. A unit test pins the challenge to the picture it sits under.
- Tests: 12 unit tests (structure, controls that actually move the picture, chapter grouping, option filtering, the
  exact arithmetic, and the XP/badge rules) and `e2e/web-app-sims.cjs` (35 checks: gallery, live redraw, wrong answer
  earns nothing, solve → 20 XP, reload persistence, class/option filtering, badge shelf, axe, 390/360/320 px).
  Every other browser suite re-run: 0 failures.
- Limits recorded honestly: seven simulators do not cover all 54 topics; the pictures are illustrative chapter models,
  not question generators; the solved challenge is a *seen* event, so it earns XP but does not enter practice accuracy
  or the review queue.

### Accessibility and phone-width fixes — the V1 slice is green

- **Brand link** (`header .brand`) carried `aria-label="Accounting Universe — home"` while its visible text is the name *plus the tagline*, so axe flagged `label-content-name-mismatch` (serious, WCAG 2.5.3) on every page — the four failing axe checks in `e2e/web-app-v1.cjs`. The `aria-label` is gone; the link's accessible name is now its visible text, which is what the rule asks for.
- **Footer credit** (`.foot-credit`) was `white-space: nowrap` at every width: at 320px with 0.12em letter-spacing it made the page 6px wider than the screen. It now wraps below 720px (`overflow-wrap: anywhere`), which is the phone rule the header already followed.
- Result: `e2e/web-app-v1.cjs` — **68 passed, 0 failed** (was 63/5). Verified locally with Chromium 153 + Playwright; every other browser suite was re-run and passes (see release notes for the counts). CI's own Chromium build re-verifies on the next run.

### Learning by doing, part 1: spaced review + Journal Builder

- **Spaced review** (`packages/curriculum/src/review.ts`): every stored attempt is replayed through SM-2 to schedule the next revision. Nothing extra is stored, so the schedule cannot drift from real work and works offline. Public API: `reviewCards`, `dueReviews`, `upcomingReviews`, `reviewSummary`, `relativeDay`.
- **Home → “Today”**: due count, streak, daily goal and one obvious action (start the most overdue skill, or practise something new when nothing is due). Filled asynchronously; a storage failure leaves the rest of the page untouched.
- **My Progress → “What to review”**: overdue skills oldest-first with last score and lapse count, plus a seven-day forecast strip. Sits under the existing quest board.
- **Journal Builder** (`#/build`, `apps/web/src/pages/build.ts`): post the entry yourself — tap accounts, choose Dr/Cr, type amounts; live Dr/Cr totals must balance; marking compares the exact (account, side, amount) set, then explains every line with that account's rule. Eight curated Class XI cases, five compound.
- Case bank and marking are pure and tested (`packages/curriculum/src/journal.ts`): 24 tests prove every case balances, uses only real chart accounts, never repeats an account on one side, and that parsing/marking reject wrong amounts, wrong sides, missing and extra lines. 14 review tests use a hand-worked interval oracle (1 → 6 → 17 → 49 → 147 days).
- The builder is listed on the home page and the labs index (under Visual labs) and counts as interactive coverage for `XI.2.journal`.
- Research and next steps: `docs/REPOSITORY_RESEARCH.md` (Phase 1). Limits recorded honestly in `docs/RELEASE_READINESS.md`: SM-2 not FSRS; 8 cases only; the builder records a *seen* event, not an attempt (no XP yet); browser verification of the new panels pending.

### Phase 1 of the professional-site plan: look and message
- **Home** speaks to learners (no "bigint paise"), names one first step per class and Class XII option ("Start here: …"), shows a three-step "how a session works" row, has a door for teachers, and no longer puts decorative 3D shapes behind the text.
- **Labs index**: grouped by syllabus unit, searchable, with a "Class XI / Both classes" filter and a spoken result count; on a phone it is about half the old height (5,300 px, was 10,170).
- **Class map** leads with the topic title; the syllabus code is a quiet tag after it.
- **Icons**: one inline-SVG set (`icons.ts`) replaces emoji on the home, labs, class map, practice, ledger and Crisis screens (the ✓ ✗ marks in feedback text stay).
- **Header**: projector mode moved into a "Display" menu (a labelled switch, closes on Escape or outside click, remembered); the AI Tutor nav item is now "Help" and the page no longer talks about servers, API keys or decisions.
- Fixed on the way: breadcrumb stacked vertically on phones; low-contrast text on the selected class tile.
- Tests: `e2e/web-app-polish.cjs` (54 checks incl. axe and 390/360/320 px); existing tests updated only where the change is intended (nav label, Display menu, labs list needs "Both classes").
- Left in place, now unused: `apps/web/src/experience/heroScene.ts` (deleting it needs your approval).

### Phase 2 of the professional-site plan: one language switch
- The header button now switches the whole app, not just practice: `<html lang>` follows it, and the header, navigation, home page, labs index (incl. unit titles), class map and practice screens are in Devanagari (draft, unreviewed). 113 new strings in the existing EN/HI catalogue (key parity and Devanagari tests extended).
- **One** "Hindi draft, not yet reviewed" notice for the whole app (it used to repeat on every question block).
- Content that has no Hindi version yet (lab names and explanations, syllabus topic titles, non-V1 questions) stays English, is marked `lang="en"` for screen readers, and every page that is not translated (ledger, progress, teacher, labs, help, trainer, cards, projects, simulator) opens with a Hindi "this page is English-only for now" notice.
- Test: `e2e/web-app-lang.cjs` (65 checks): English unchanged, Hindi page chrome has no leftover English words (a text scan that skips only `lang="en"` content), single notice, English-only notices, remembered after reload, no sideways scroll at 390/360/320 px, axe in Hindi, switching back restores the exact English wording.

### GitHub Pages: one workflow, both apps
- `deploy-pages.yml` is now the only Pages workflow: new app at `/`, old single-file app at `/legacy/` (`tools/assemble-site.mjs`). `static.yml` (uploaded the whole repo, including backup files, and raced the app deploy) is removed.
- The service worker never answers `/legacy/`. Test: `e2e/web-app-site.cjs` (11 checks: legacy file byte-identical, no backups published, assembling without a build is refused, `/legacy/` reachable with the worker installed).

### Trial Balance Crisis — gamified what-if challenge (Class XI, clauses XI.2.tb and XI.2.errors)
- New page `#/crisis` (listed under Visual Labs): a month of transactions is posted correctly, one posting in one ledger account is spoiled
  (left out / wrong side / wrong amount) and the trial balance no longer agrees. Five steps: find the difference and the short side → audit the ledger
  accounts against the journal and name the wrong one → name the kind of error → pass the rectifying entry through Suspense → answer a what-if about an
  error the trial balance cannot reveal. Three lives (lost only for a wrong accusation or a wrong entry), XP with a ×1.5 streak, speed bonus, two badges,
  3D balance scale that levels only when the entry is right, English and Hindi (draft). XP and badges stay on the device.
- `packages/curriculum/src/crisis.ts` (scenario by the engine: `Money`, `suspenseFromTrialBalance`, `rectify`), `TB_CRISIS` state machine, 63 UI strings in the EN/HI catalogue.
- Tests: `crisis.test.ts` (13; plain-arithmetic oracles, corruption checks, hand-worked XP), `e2e/web-app-crisis.cjs` (35; the test plays from what is on screen, axe, 390 px).

### Audit of merged `main` (after PRs #6, #8, #9) — defects found and fixed
- `npm ci` failed on `main`: `three` was in `apps/web/package.json` but not in the root lockfile → lockfile regenerated.
- The web build failed on `main`: no types for `three` → `@types/three` added.
- `styles.css` was corrupted by an automatic merge (old palette fragments spliced into the redesign; `lightningcss` rejected it) → rebuilt from the redesign plus the V1 additions.
- The projector-mode button was created but never added to the page, and was white-on-white when shown → inserted into the header and styled.
- The redesign shortened the Class XII Option II explanation (dropped the Spreadsheet Lab) → original wording restored.
- Two axe colour-contrast failures on the gold `.eyebrow` label → darker in light mode; one unused-variable lint error and two unformatted files fixed.

### T0.1 (partial) — repo foundations
- npm workspaces (`packages/*`, `apps/*`) with one root `package-lock.json`; `npm ci && npm run check` works from a fresh checkout (verified in a clean copy: 378 + 222 + 12 tests, web build).
- ESLint 10 + typescript-eslint and Prettier 3 in `tools/lint` (outside the workspaces, see AGENTS.md). ESLint enforces AGENTS rule 1 in engine source (no `parseFloat`, `Math.round`, `toFixed`).
  Existing code was brought to zero lint errors (unused imports, needless escapes, an empty interface, one `let`→`const`; no behaviour change). Prettier runs as a ratchet over a 105-file baseline instead of reformatting the dense existing code.
- `.gitignore` added (`node_modules/`, `dist/`). Owner-approved afterwards: the tracked symlink `packages/curriculum/node_modules` is removed (D9) and `.github/workflows/ci.yml` is added (D12: install, lint, format, typecheck/unit tests, build, all browser suites incl. axe). NOT done: deleting the superseded per-package lockfiles.

### P0 — vertical V1 (Class XI: equation → rules → journal → ledger → trial balance), handoff T0.2–T0.8
- **Learning outcomes (T0.2):** `outcomes.ts` — the 77 official unit learning outcomes transcribed from the 2026-27 PDF, mapped to clauses
  (mapping pending academic review, D11). Shown on each lab's Learn tab. Gap recorded: `XI.3.incomplete` has no official outcome.
- **Legacy bank migration (T0.5):** `tools/extract-legacy-banks.mjs` reads `index.html` (read-only) into `banks/legacy-v1.ts`
  (m1 50, m2 69, m4 49, m5 25, TB 25 + 41, BAL 14). Every item is re-checked by the engine and an independently written account
  classification (`banks/accounts-xi.ts`, 106 names): 0 errors, 5 items held for review (inventory-model mix, F-4), 133 "why" sentences rule-checked.
- **Assessment (T0.3):** six new skills — `eq-impact` (RU), `eq-balance` (AP), `drcr-choose` (RU), `journal-entry` (AP),
  `ledger-balance` (AP), `tb-agree` (AEC); new part kind `CHOICE`; `typology` on every generator (existing 30 tagged AP as a proposal).
- **Feedback (T0.6):** every wrong account option in `drcr-choose`/`journal-entry` gets a rule-based explanation, including
  drawings-as-expense, furniture-as-purchases, personal-vs-nominal and swapped sides.
- **Hindi draft (T0.4):** Devanagari text for every V1 question, EN/HI UI catalogue (`i18n/en.ts`, `i18n/hi.ts`), NCERT-style glossary,
  header toggle saved in the profile, "Hindi draft — not yet reviewed" badge wherever Hindi appears (`HINDI_REVIEWED = false`, D10).
- **More V1 skills:** `ledger-side`, `tb-side` (RU), `journal-error`, `case-ledger` (AEC, linked-part case); Trainer draws on verified migrated scenes; fixed Hinglish card toggle changing the app language.
- **Teacher report by learning outcome (T0.7):** table + CSV on the teacher dashboard.
- **Review + accessibility (T0.8):** `docs/academic-review/` template and five UNSIGNED clause files; axe-core in the new `e2e/web-app-v1.cjs`;
  fixed a colour-contrast failure on `.eyebrow` labels (light theme).

### Added
- `docs/` Phase 0 discovery set (syllabus matrix, app audit, architecture, repository research, roadmap).
- `packages/engine` v0.1: exact `Money`, closed chart of accounts, validated + frozen journal, ledger with
  reversal, audit trail, trial balance, accounting equation, T-account rows. 63 tests.
- `e2e/legacy-smoke.cjs`, `e2e/legacy-simulator-regression.cjs`.
- `packages/engine` v0.2 (184 tests): exact `Fraction`/`allocate`; partnership (appropriation, guarantee, past adjustments,
  goodwill ×3, ratio change, admission, retirement/death, dissolution); company (allotment, calls, forfeiture, re-issue,
  debenture issue, Schedule III share-capital note); depreciation + disposal; BRS, rectification, suspense, statement of
  affairs, petty cash, invoice/GST; final accounts with adjustments; all syllabus ratios; comparative/common-size; indirect cash flow.
- `packages/curriculum` (185 tests): machine-readable syllabus (10 units / 54 topics with official limits), 24 seeded
  question generators whose answers are computed by the engine, hint ladder + distractor-based mistake detection,
  five-level mastery model, teacher class report + CSV (pure functions).
- `apps/web` (Vite + TypeScript, no framework): class selector and 8-item navigation; 18 labs plus the Journal → Ledger →
  Trial Balance page (play / pause / step / reset / speed, reduced-motion aware); Practice (Beginner / Practice / Board);
  My Progress (IndexedDB, export); Teacher dashboard (client-side aggregation of student-exported files); offline helper
  "AI tutor" (no LLM — see ROADMAP D4); service worker + manifest. `e2e/web-app.cjs`: 175 browser checks.

### Fixed (legacy `index.html`)
- **F-1** Simulator ledger accounts were untyped and accounts outside a 9-entry dictionary were mis-signed
  (Debtors −7,000; Purchases −4,000); Simulator balance sheet empty; "balanced" was 0 = 0; shared state bus
  ran on zeros. Types now come from `AcctEngine.classify`; pre-fix sessions are rebuilt from the journal;
  the M1 mirror no longer leaves stale balances.

### Explicit state machines (inventory + refactor, no behaviour removed)
- `Machine` kit in the engine (`machine.ts`: interpreter, `validateSpec`, `reachable`, `toMermaid`); 12 app machines declared as data in
  `packages/curriculum/src/machines.ts`; the ledger's reversal rule is now the `journal-entry` machine (same error texts, new `entryStatus()`).
- UI wired to them: ledger player, practice question, trainer, card checks, lab result, AI ask, CAS voucher + year, async pages, storage, boot/network.
  Everything is readable from the page (`data-machine`/`data-state`, `<html data-app data-net>`, `window.__AU__`).
- One route table replaces the duplicated router/header logic (proved equal to the old behaviour on 29 paths).
- `docs/STATE_MACHINES.md` (generated, test-enforced), `AGENTS.md`, `e2e/web-app-states.cjs`, `e2e/web-app-tutor.cjs`.
- Fixed while doing it: ledger timer kept running after leaving the page; Play dead after the story ended; hints clickable after answering;
  spinner could hang forever on a failed load; no warning when progress could not be saved; a Viewer could start the next year;
  forfeiture accepted with nothing unpaid; proxy limiter never evicted idle clients and its day rollover was untested.

### Completion pass (all syllabus topics now have a lab, a page or a concept card)
- Engine v0.3 (`extras.ts`, 209 tests, 10/10 mutants killed): calls in advance, two-column cash book, subsidiary books with
  GST, provision for doubtful debts / discount, reserve transfer, opening entry, exact loan/EMI schedule, Schedule III totals,
  fixed vs fluctuating capital, revaluation, Partnership Act 1932 default rules.
- Curriculum: 15 bilingual concept cards (English + Hinglish) with self-checks for every theory-only topic; 6 more practice
  skills (30 total); rescue plan; assignments / chapter tests as shareable files; teacher heat-map and remedial list.
- Web: 14 new labs (equation visualiser, cash book, subsidiary books, provisions & reserves, opening entry, partnership
  fundamentals, fixed vs fluctuating capital, revaluation, calls in advance, shares for non-cash consideration,
  Schedule III statements, spreadsheet lab …); Debit & Credit Trainer; Computerised Accounting Simulator (codification,
  validated vouchers, maker–checker, roles, closing / opening entries, backup & restore, persistence); Class XI and XII
  project assistants; rescue plan pages; assignment import; loading states; coverage figures now split interactive /
  cards-only / not built.
- `apps/tutor-proxy`: server-side AI tutor proxy with output guard (replies containing figures not supplied by the engine
  are withheld), cost limits and tests against a mock upstream. NOT tested against the live API; not deployed.
- `docs/ci/github-actions.example.yml`, `tools/check-all.sh`, `e2e/web-app-extra.cjs`.

### Found and fixed while completing it
- CAS "Restore backup" input was removed from the page by the first redraw (file picker unusable).
- Equation tanks always filled to 100% on both sides (no information) → now stacked segments showing composition; empty state added.
- Worked-example question table showed raw codes (`BUY_ASSET`) and collapsed multi-line input; CAS voucher-type menu truncated.

### Found and fixed while debugging the first app version
- "Reset to example" left stale values in fields the example does not define.
- Ledger, Practice pages had no page heading; tutor search box had no label (screen readers).
- Reversal entries printed the credit line before the debit line.
- Journal tables clipped the Credit column at desktop width; cash-flow working-capital rows had ambiguous wording;
  card chips stretched full width.

### Earlier (merged to main)
- Removed injected Cloudflare scripts; M1 goods-sold logic (Stock ↓ by cost, P&L ↑ by margin);
  depreciation lines no longer typed as assets; Final Accounts boss-fight double-count, wrong-line reduction and
  reset persistence; stale home-grid module labels.

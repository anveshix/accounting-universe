# Engagement plan: "healthy dopamine" study for CBSE Class XI–XII Accountancy

Status: PLAN (Dec 2026). Builds on what already ships (XP, levels, badges, streak, daily goal, spaced revision (FSRS since Dec 2026), Crisis, Detective, Classroom TLM).
Scope note: CBSE has **no Accountancy in Class IX/X**; this app stays Class XI + XII (2026-27 syllabus). A "Class X bridge" (basic book-keeping words) is optional, later.

## 1. Design rule: dopamine from *progress*, never from compulsion

| Use (drives learning) | Never use (drives addiction) |
|---|---|
| Reward right after a **correct** answer (prediction-error spike) | XP for opening pages, scrolling, time spent (removed in Nov 2026) |
| **Variable** bonus — but only on correct work, max 1/day | Loot boxes, random paid items, gambling look-alikes |
| Visible progress bars that *move* (mastery tile fills, map unlocks) | Infinite feed, autoplay "one more" with no end |
| Streak that **forgives** (earned freeze, weekly target) | Streak loss shaming, push spam, guilt copy |
| Clear **stop cue**: "Done for today ✓, see you tomorrow" | Late-night nudges, unbounded sessions |
| Compete with **your own last week**; class leaderboard opt-in, anonymous | Public rank shaming |

Every reward is derived from stored attempts (pure function, deterministic, tested) — same rule as `rewards.ts` today.

## 2. The core loop: "Daily Ledger Run" (5–8 minutes, one tap from Home)

```
① Warm-up recall (1 due SM-2/FSRS skill)  →  ② Speed round: 5 Dr/Cr cards with combo meter
→  ③ Boss case (Detective / mini-Crisis / one journal-to-ledger)  →  ④ Reward reveal
→  ⑤ Stop cue + tomorrow teaser ("Tomorrow: Bank Reconciliation boss")
```

* Built from existing parts: `review.ts` (①), trainer templates (②), `detective.ts` / `crisis.ts` (③), `rewards.ts` (④).
* One run = one daily goal. Finishing it is the main "win" of the day; a second run is allowed but earns no second bonus (anti-grind; shipped as: +15 XP once per day, extra rounds pay only normal answer XP).

## 3. Mechanics backlog (ranked by learning value ÷ effort)

| # | Mechanic | Why it teaches | Builds on | Effort |
|---|---|---|---|---|
| 1 | **Daily Ledger Run** (above) | Spaced retrieval + interleaving in one short habit | review, trainer, detective | M |
| 2 | **Combo meter** in speed rounds (×1→×2 for consecutive correct; resets on error, never negative) | Fluency on Dr/Cr rules; instant feedback | trainer | S |
| 3 | **Mastery map as a world** ("Ledger Kingdom": each syllabus unit an island; tiles glow at levels 3/4/5; next island unlocks at level 3) | Makes mastery visible; goal gradient | `progress.ts` levels | M |
| 4 | **Chapter boss** = 10-mark board-style question; beating it with ≥70 % stamps the island | Exam transfer | `paper.ts` generators | S |
| 5 | **Mystery voucher** (1/day, appears only after a correct answer, contains a bonus case worth extra XP) | Variable reward tied to practice | detective/trainer | S |
| 6 | **Earned streak freeze** (each 7-day streak earns one; weekly 5-of-7 target as alternative) | Keeps habit without anxiety | `rewards.ts` | S |
| 7 | **3 daily quests** auto-picked from weak skills ("Fix 2 depreciation mistakes") | Targets weaknesses, not favourites | `mistakeTally`, `summariseClauses` | S |
| 8 | **Run Your Own Business** story (a shop, month by month; each chapter adds a transaction type; year-end final accounts from the student's own ledger) | Whole-cycle understanding; relatable | engine `Ledger`, `finalAccounts` | L |
| 9 | **Accounting Escape Room** (5 locks: journal → ledger → TB → rectification → final accounts; each code is an engine-computed amount) | Multi-step reasoning under light pressure | tlm/detective kits | M |
| 10 | **Class XII arcs**: Partnership "Admission drama" (goodwill, revaluation, capital), Company "Share issue rush", Analysis "Ratio detective" | Same loop for XII | engine partnership/company/analysis | L |
| 11 | **Self vs last-week league** + optional anonymous class board (teacher code, nothing uploaded; shared by export file/QR) | Social motivation without shaming | progress export | M |
| 12 | **Sound + haptic feedback** (opt-in, short, off by default in projector mode; `prefers-reduced-motion` respected) | Sensory reinforcement | rewards-ui | S |
| 13 | **Exam countdown mode** (from Jan): board-pattern paper per week, error-pattern report | Board readiness | paper, outcome-report | M |

S = ≤1 day, M = 2–4 days, L = 1–2 weeks (each with tests + e2e).

## 4. GitHub research — what to use, what to only learn from

Searched Dec 2026 via GitHub search. License decides use: **MIT/Apache = may vendor with notice; GPL/AGPL = study ideas only, copy no code.**

| Repository | ★ | License | Verdict for this app |
|---|---|---|---|
| [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | 897 | MIT | **Adopt** to replace SM-2 in `review.ts` (better review timing; TS, no deps). Keep SM-2 tests as oracle during migration. |
| [nayuki/QR-Code-generator](https://github.com/nayuki/QR-Code-generator) | 6.8k | MIT | **Vendor** the single TypeScript file → real QR codes on TLM sheets (closes the Nov-2026 known limitation). Verify by decoding in e2e. |
| [GoogleChrome/workbox](https://github.com/GoogleChrome/workbox) | 13k | MIT | Consider only if the hand-written `sw.js` grows; not needed now. |
| [dequelabs/axe-core](https://github.com/dequelabs/axe-core) | 7.9k | MPL-2.0 | Already used in e2e. Keep. |
| [oppia/oppia](https://github.com/oppia/oppia) | 7k | Apache-2.0 | **Learn from**: "explorations" with misconception-specific feedback — model for Detective/Escape Room hints. |
| [ankitects/anki](https://github.com/ankitects/anki) | 33k | AGPL-3.0 | Ideas only (review UX, "again/hard/good"). No code. |
| [beancount/beancount](https://github.com/beancount/beancount) | 6.2k | GPL-2.0 | Ideas only (text ledger, balance assertions → "balance check" puzzle). Engine stays our own. |
| [h5p/h5p-php-library](https://github.com/h5p/h5p-php-library) | 156 | GPL-3.0 | Ideas only (drag-drop, matching activity types for TLM). |
| [Preptics/SkillTreeOSS](https://github.com/Preptics/SkillTreeOSS) | 15 | MIT | Reference for the skill-tree / world map (#3). |
| [accountancy-master/accountancy-master.github.io](https://github.com/accountancy-master/accountancy-master.github.io) | 0 | MIT | Same audience (CBSE XI–XII). Review their question formats; **do not import content without accounting re-check.** |
| [imranamindar-rgb/accounting-simulator](https://github.com/imranamindar-rgb/accounting-simulator), [nikmyl/adjusting-entries](https://github.com/nikmyl/adjusting-entries), [rashadalaa2000/journal-to-financial-statements](https://github.com/rashadalaa2000/journal-to-financial-statements) | 0 | none | No license = **cannot reuse**; glance for UX ideas only. |

Nothing found that should replace the exact-money engine or the syllabus data — those remain this repo's core advantage.

## 5. Delivery order (small vertical slices, each with unit + browser tests)

1. **Week 1 (DONE, Dec 2026)** — Combo meter (#2), earned streak freeze (#6), daily quests (#7): all pure functions in `packages/curriculum/src/rewards.ts` / new `quests.ts`, UI in `rewards-ui.ts`.
2. **Week 2 (DONE, Dec 2026)** — Daily Ledger Run (#1) as `#/run`, state machine `DAILY_RUN` in `machines.ts`; Home's first button becomes "Start today's run".
3. **Week 3 (DONE, Dec 2026)** — Mystery voucher (#5), chapter boss (#4: shipped as three Board questions, one per typology, instead of one 10-mark question), QR on TLM sheets (nayuki, vendored in `apps/web/src/vendor/`).
4. **Week 4–5 (DONE, Dec 2026)** — Ledger Kingdom map (#3) on My progress; FSRS migration behind a test that compares schedules (FSRS-6 written in-repo and checked against ts-fsrs reference schedules, so no new dependency).
5. **Week 6–8** — Escape Room (#9) DONE Dec 2026 as `#/escape/<room>` (five locks: journal, ledger, trial balance, suspense, final accounts; every code computed by the engine; machine `ESCAPE_ROOM`), then Run Your Own Business (#8) DONE Dec 2026 as `#/business` (six months of the student's stationery shop: a decision each month, the student journalises every transaction, the engine prepares the final accounts from that ledger; machine `BUSINESS_STORY`). Weeks 6–8 complete.
6. **Term 2** — Class XII arcs (#10) DONE Dec 2026 as `#/arc` (Admission drama, Share issue rush, Ratio detective, then A partner leaves, Debenture day, Where did the cash go?; four or five engine-computed steps each; machine `STORY_ARC`; English and draft Hindi), Exam countdown (#13) DONE Dec 2026 as `#/countdown` (student-entered date, one shared paper a week, 28-day error-pattern report, self-marked scores kept apart from mastery; machine `EXAM_COUNTDOWN`). League (#11) DONE Dec 2026 as `#/league` (self vs last week; optional nickname card as code/QR; teacher board on the teacher's device ranked by improvement; nothing uploaded; machine `LEAGUE_BOARD`). Term 2 complete.
7. **Practice accounting software** — DONE Dec 2026 as `#/erp` ("My Accounts Office": generic computerised-accounting practice; company, ledgers under groups, six voucher types, closing stock; engine-drawn day book, ledger, trial balance, final accounts; 18-task guided year; keyboard shortcuts; machine `ERP_BOOKS`; English and draft Hindi). No GST.

## 6. How we will know it works (all on-device; nothing leaves the phone)

* Day-7 return (runs completed on 3+ days of 7), review completion rate, accuracy on re-tested weak skills (comeback rate), median session length (target 5–12 min — longer is *not* better).
* Teacher view (already offline/export-based): class mistake tally before/after a unit.

## 7. Guard-rails kept from AGENTS.md

Money never a float; the engine computes every figure; syllabus limits are features; no feature claimed without a test; Hindi strings marked draft until reviewed; no new runtime dependency except the two MIT files above, each with a THIRD_PARTY_NOTICES entry.

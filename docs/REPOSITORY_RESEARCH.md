# Repository Research (Phase 0)

Method: shallow, blob-filtered clones of the default branch; read README, root file tree, licence text,
and specific files named below. **Depth is limited**: this is architecture reconnaissance, not a full
source audit. No third-party code was executed, copied, or vendored. Licences were read from the
`LICENSE`/`COPYING` file in each repo root (verified, not assumed).

## Summary

| # | Repository | Licence (verified) | Stack | Code reuse permitted? | Use as |
|---|---|---|---|---|---|
| 1 | `carolynf2/Educational_Accounting_Simulator` | **No licence file** at root | Vanilla HTML/JS | **No** (all rights reserved by default) | Learning-design reference only |
| 2 | `aleksfet/LedgerLab` | **No licence file** at root | Vanilla JS + Node `assert` tests | **No** | Structure/testing-pattern reference only |
| 3 | `ildrm/ledgerly-international-accounting-platform` | **MIT** (© 2026 Shahin ILDEREMI) | NestJS, Next.js, PostgreSQL, Drizzle, Vitest | Yes with notice — but little portable | Architecture decisions (ADRs) |
| 4 | `Gnucash/gnucash` | **GPL v2 or v3** | C/C++ | **No** (copyleft; would encumber this app) | Behavioural reference |
| 5 | `beancount/beancount` | **GPL v2** (`COPYING`) | Python | **No** | Validation-concept reference |
| 6 | `ledger/ledger` | **BSD-style** (John Wiegley; 3-clause text, confirm full wording before any reuse) | C++ | Possible with notice, but not useful here | Concept reference |
| 7 | `frappe/erpnext` | **GPL v3** | Python/Frappe | **No** | Workflow reference |

Where there is no licence, or the licence is copyleft, treat as **ideas only**: re-derive independently,
write new code, do not paste or transliterate.

## Per-repository findings

### 1. Educational_Accounting_Simulator — learning design
Files: `js/{transaction-engine,journal-system,ledger-manager,statements-builder,progress-tracker,document-manager,storage-manager,company-data}.js`.
Worth adopting (as concepts): a **virtual-company scenario spine** (three business types, ~30 days of
transactions) driving every step from source document → journal → ledger → TB → statements;
a `JournalSystem` with named validation rules (≥2 lines, debit/credit mutual exclusivity per row);
a `ProgressTracker` with skill mastery across ~15 concepts, achievements and *mistake-pattern
analysis*. Weakness to avoid: logic is entangled with DOM event binding (`bindEvents` in the same class as the rules).

### 2. LedgerLab — separation of logic from UI, and tests
Files: `journal-entry.js`, `depreciation.js`, `bank-reconciliation.js`, `cash-flow.js`, `income-statement.js`, `tests/*.test.js`.
Worth adopting: each calculator is a **pure module with no DOM** exporting an API, unit-tested in Node
with built-in `assert`; a single chart-of-accounts table is the source of truth for type and normal
side ("direction derived, never re-typed per transaction"); straight-line schedule with **final-year
true-up** so book value lands exactly on salvage. **Do not copy its money model**: it uses
`Math.round(v*100)/100` on binary floats — the exact pattern the directive forbids.

### 3. Ledgerly — the right principles
Read in full: `docs/adr/0003-exact-money.md` ("never use binary floating point"; amounts exact decimal,
rounding mode explicit, tests beyond JS safe-integer range) and `0004-immutable-ledger.md` ("posted
journals are immutable; correct errors with linked equal-and-opposite journals; reversal reasons/dates
first-class"). Also: modular monolith, tenancy, a feature-matrix doc tracking what is *verified*.
Adopt the **principles**; reject the infrastructure (Docker/Postgres/NestJS is unwarranted for an offline classroom tool).

### 4–6. GnuCash, Beancount, Ledger — correctness vocabulary
Not read at source depth. From structure/READMEs: account hierarchy, multi-split transactions, and
Beancount's separation of *parse → validate → report* with explicit balance assertions. Take the
idea of **balance assertions** (a student states "Cash should be ₹X now", the engine checks) as a
teaching device; GPL forbids reusing their code.

### 7. ERPNext — realistic scenarios
Not read at source depth. Useful only as a checklist for believable flows (purchase invoice → payment
entry → GL). GPL v3: ideas only. Caution: ERPNext's perpetual-inventory/GST machinery is far beyond the CBSE scope and must not leak into exam mode.

## Decisions taken from this research

1. **Exact money**: integer minor units (paise) in a `Money` type; explicit rounding policy; property tests. (Ledgerly ADR-0003)
2. **Immutable journal + reversal entries**, never edit/delete; correction = linked opposite entry. (ADR-0004)
3. **Pure, DOM-free calculators** with Node tests for every lab. (LedgerLab pattern)
4. **One chart of accounts** as the only classification source. (LedgerLab, GnuCash)
5. **Scenario spine** for the business simulator and **mistake-pattern tracking** for remediation. (EAS)
6. **Balance assertions** as a pedagogical device. (Beancount concept)
7. No code is copied from any repository.

## Risks

* Two reference repos have no licence → do not reuse code.
* Three are GPL → cannot be linked or copied into a non-GPL product.
* Reference repos' accounting scope (perpetual inventory, multi-currency, GST/VAT, IFRS) exceeds
  CBSE; importing their treatments would violate "prescribed topics only".

---

# Phase 1 (2026-11-23): learning science and hands-on UX

Question this round: *the content and the engine are unusually strong — what do the best learning products do that this
app still does not?* Method: GitHub search API (queries such as "double entry accounting game", "spaced repetition
scheduler", "virtual business simulation education") plus repo metadata (`stars`, `licence`, `archived`) read from the API
on 2026-11-23. **No third-party code was copied, vendored or executed.** Copyleft repositories are read as ideas only.

## What the search says about this niche

The accounting-learning-game category is thin: the highest-starred dedicated results are starter projects
(`accounting-tycoon-game`, `ACCOQUEST`, `accounting-battle`, all 0★). There is no credible open-source competitor doing
CBSE-scoped, marking-scheme-accurate practice. **The differentiator is not graphics; it is exact marking and a memory
model.** That is where effort should go. By contrast, the adjacent categories (spaced repetition, plain-text accounting,
local-first finance) are mature and worth learning from.

| Repository | ★ | Licence (API) | What it is good at | Taken this round | Code reuse |
|---|---:|---|---|---|---|
| `open-spaced-repetition/ts-fsrs` | 889 | MIT | A typed scheduler: reviews are scheduled from history, not from a static list | The **shape** of the model: per-skill card, due date, ease, lapses — re-derived as SM-2 and tested | No (independent implementation) |
| `open-spaced-repetition/fsrs4anki` | 4,144 | MIT | DSR memory model, retention targets, benchmarking | Reference for the next upgrade (see roadmap) | No |
| `actualbudget/actual` | 30,421 | MIT | Local-first data, undo, fast transaction entry | Local-first confirmation that "no server" is viable | No |
| `firefly-iii/firefly-iii` | 25,322 | AGPL-3.0 | Fast entry forms, split transactions, reconciliation | Split-entry ergonomics (compound entries) informed the builder | **No — AGPL** |
| `beancount/beancount`, `beancount/fava` | 6,200 / 2,610 | GPL-2.0 | Parse → validate → report; balance assertions with precise errors | "Balance assertion" as a future exercise type | **No — GPL** |
| `hledgerorg/hledger` | 4,834 | GPL-3.0 | Fast CLI queries over journals | Query ideas for the teacher report | **No — GPL** |
| `oppia/oppia` | 7,002 | Apache-2.0 | State-based lessons, answer groups, exploration before explanation | Validates the repo's existing `Machine` approach | No (Python/Angular) |
| `phetsims/joist` (PhET framework) | 10 | MIT | Simulation UI: one variable at a time, immediate visual consequence | "Show the consequence while typing" — the live Dr/Cr totals | No |
| `excalidraw/excalidraw` | 136,178 | MIT | Freeform canvas that feels instant | Inspiration for a future T-account scratchpad | No |
| `d3/d3`, `chartjs/Chart.js` | 113,996 / 67,819 | ISC / MIT | Charts | Not adopted: the app's inline SVG is enough and dependency-free | No |
| `Khan/khan-exercises` | 1,674 | none (archived) | Hint ladders, step hints | Confirms hints/worked steps already shipped here | No |

## What was built from this (this branch)

1. **Spaced review** — `packages/curriculum/src/review.ts`. Replays stored attempts through SuperMemo-2; returns due
   cards, a seven-day forecast and a summary. **Nothing new is stored**, so it cannot drift from real work and it works
   offline. 14 tests with a hand-worked interval oracle (1 → 6 → 17 → 49 → 147 days) and lapse/reset behaviour.
2. **“Today” panel on the home page** — due count, streak, daily goal, and one obvious action. A student who returns
   after two days now sees *what to do next*, instead of the same marketing hero.
3. **Review queue on My Progress** — the overdue list (oldest first, with last score and lapse count) and a seven-day
   forecast strip.
4. **Journal Builder** — `apps/web/src/pages/build.ts` at `#/build`, with its case bank in
   `packages/curriculum/src/journal.ts`. Students pick accounts, choose the side and type amounts; live Dr/Cr totals must
   balance; marking compares the exact multiset of (account, side, amount) and then explains every line with the
   account's rule. Eight curated Class XI entries, five of them compound. 24 tests prove every case balances, uses only
   real chart accounts, never repeats a line on one side, and that parsing/marking reject wrong amounts, wrong sides,
   missing and extra lines.

**Licence position:** all of the above is original code. AGPL/GPL projects were read for behaviour only; MIT/Apache
projects could have been vendored but were not needed.

## Ranked next steps (impact ÷ effort)

| # | Step | Why | Effort |
|---|---|---|---|
| 1 | Replace SM-2 with **FSRS** (`ts-fsrs`, MIT) behind the same `ReviewCard` interface | Better intervals once there is attempt volume; keeps the UI unchanged | S/M |
| 2 | **Business-simulation campaign** (Phase-0 decision 5): one company, 30 days, document → journal → ledger → TB → statements | The single biggest “learn by doing” gap; the engine already computes every step | L |
| 3 | **Balance-assertion exercises** (“state Cash after these entries”) | Cheap to build on the engine, hard to guess, excellent diagnostic | S/M |
| 4 | **Undo** for posting, plus clearer offline/storage cues (Actual Budget pattern) | Trust: students experiment more when mistakes are reversible | M |
| 5 | **T-account scratchpad** (hand-rolled SVG, Excalidraw-inspired feel) | Lets students draw before formal entries | M |
| 6 | Teacher-authored assignments from the existing skill bank (Oppia-style states) | Turns a dashboard into a workflow | L |

**Non-goals, deliberately:** AI-generated journal entries (the engine computes; the tutor only explains), perpetual
inventory/GST/multi-currency (outside CBSE 2026-27), cloud accounts (progress stays on the device).

> The audit that follows from this phase — what a student actually gets, measured, and where the app fails them —
> is `docs/STUDENT_GAP_ANALYSIS.md`.

# Phase 2 (2026-11-23): a second sweep for interactive accounting learning — what can actually be blended

Question this round: *which public repositories do interactive accounting **learning** (not just bookkeeping
software) well enough to improve this app, and what can be taken from each without licence trouble?*

Method: GitHub REST search (`gh api search/repositories`) with queries such as `topic:accounting topic:education`,
`topic:double-entry`, `accounting game`, `accounting simulator`, `accounting classroom`, `bookkeeping course`,
`topic:cbse`, plus direct metadata/README/licence checks on every shortlisted repository. All figures below were read
from the API on **2026-11-23** and will drift. **No third-party code was copied, vendored or executed**; copyleft
projects are read as behaviour and specification only.

## The honest headline

There is **no open-source interactive accounting-learning product to merge with**. The dedicated education repos are
starter projects: `aleksfet/LedgerLab` (1★), `Muhammad-Ridhwan-Hanafi/DEKRi-Lab` (0★, Rust, MIT),
`jiteshoffice1234-star/marcus` (1★, Flutter, "CA Final level"), `GustavoLino728/COMPET-SEFAZ` (2★). None has a question
bank, a marking scheme or a memory model worth importing. The mature work sits in three **adjacent** categories:
double-entry engines, local-first data, and plain-text accounting tools. That is where the value is.

That is also why "blend" here means *adopt a small number of libraries and formats*, not *fork an app*.

## Landscape (verified metadata, 2026-11-23)

| Repository | ★ | Stack | Licence | Status | What it is genuinely good at |
|---|---:|---|---|---|---|
| `actualbudget/actual` | 30,582 | TypeScript | **MIT** | active | Local-first data, undo, and a real **CRDT** merge package (`packages/crdt`) |
| `firefly-iii/firefly-iii` | 25,383 | PHP | AGPL-3.0 | active | Split transactions, reconciliation UX |
| `maybe-finance/maybe` | 54,177 | Ruby | AGPL-3.0 | **archived** 2025-07 | Polished net-worth UI (product shape, not accounting depth) |
| `midday-ai/midday` | 15,146 | TypeScript | AGPL-3.0 | active | Invoicing/receipts for freelancers |
| `akaunting/akaunting` | 10,357 | PHP | not OSI-permissive | active | Full accounting suite, multi-currency |
| `oppia/oppia` | 7,014 | Python | **Apache-2.0** | active | State-based lessons, "answer groups", authoring JSON, a11y-first pages |
| `beancount/beancount` | 6,221 | Python | GPL-2.0 | active | **Balance assertions** (`beancount/ops/balance.py`), precise errors |
| `ledger/ledger` | 6,079 | C++ | **BSD-3-Clause** | active | The plain-text journal format and its query language |
| `frappe/books` | 5,013 | TypeScript | AGPL-3.0 | **archived** 2026-10 | Offline desktop accounting **with India GST**; the voucher/ledger screens to study |
| `hledgerorg/hledger` | 4,842 | Haskell | GPL-3.0 | active | CSV **rules** format for statement import; fast reports |
| `django-ledger` | 1,399 | Python | GPL-3.0 | active | Statement/analysis engine structure |
| `beancount-io` (bex-co) | 808 | TypeScript | **MIT** | active | Mobile plain-text ledger UI |
| `deb-sig/double-entry-generator` | 741 | Go | **Apache-2.0** | active | Rule-based **bill → journal** importer (providers, rules, account mapping) |
| `blnkfinance/blnk` | 611 | Go | Apache-2.0 | active | Ledger-as-a-service API design |
| `rustledger/rustledger` | 442 | Rust | GPL-3.0 | active | Beancount-compatible engine (recent, fast) |
| `open-spaced-repetition/ts-fsrs` | 897 | TypeScript | **MIT** | active | FSRS scheduler, typed, offline |
| `Raagaception/…-12STD-CBSE-deck` | 109 | Anki | GPL-3.0 | active | A Class-12 CBSE deck — **content provenance unclear**, see below |

## What is actually blendable, in order of value ÷ effort

### 1. Bank-statement import lab — rules that turn a CSV into entries (effort M)
`deb-sig/double-entry-generator` (Apache-2.0) proves the model: **parse a bill → classify each row with ordered
rules → emit a balanced journal entry**. `hledger`'s CSV rules are the clearest specification of those rules
(date/description/amount columns, `if` conditions, account mapping, skip lines, currency).
Blend: a new pure module `packages/curriculum/src/import.ts` (parse `Date,Description,Amount` → `DraftEntry[]` with a
rule list and an "unmatched" bucket), a page `#/import` that shows the statement on the left and the generated journal
on the right, and a hand-off into the existing **BRS simulator** (`sim-brs`) and the ledger page.
This is a real skill no CBSE app has: *"the bank sent a file — what entries do you post?"*
Licence: our own implementation; the *rule shape* is a specification, not copied code.

### 2. Export the journal as Ledger / Beancount text (effort S)
`ledger/ledger` (BSD-3) and `beancount` (GPL-2.0) define two plain-text formats that teachers, CA-practice students and
`fava`/`hledger` users actually read. A **writer** is licence-free (formats are facts, and we would write our own code).
Blend: `packages/curriculum/src/export.ts` — `toLedger(entries, chart)` and `toBeancount(...)` — plus a "Download"
button on `#/ledger`, `#/cas` and the cycle simulator. Tests: write → re-read with our own tiny reader → the same
entries, and every exported entry balances. Value: interop credibility, print-ready files, a natural bridge to
balance assertions.

### 3. FSRS behind the existing review interface (effort S/M)
`ts-fsrs` (MIT, TypeScript, no native code) is the drop-in upgrade for the SM-2 scheduler in
`packages/curriculum/src/review.ts` (sm-2 is listed as a known limit in `RELEASE_READINESS.md`). Our `ReviewCard` shape
already matches (due, interval, ease/lapses); FSRS adds stability/difficulty and a retention target. Either import the
package or re-implement the small algorithm inside `review.ts` to stay dependency-free (MIT makes both legal).
Risk: the hand-worked interval oracle in `test/review.test.ts` must be replaced by FSRS's own reference vectors.

### 4. CRDT progress sync for the teacher workflow (effort L, spike first)
`actualbudget/actual`'s `packages/crdt` (MIT) is the only mature, small, TypeScript answer to *"two offline devices
edited the same progress"* — which is exactly the current teacher loop (assignment files passed by hand).
Blend: keep `attempts`/`seen`/`assignments` append-only and give each record a stable id + timestamp, then merge with a
CRDT (or an append-only set with deterministic ordering, which is enough for our data). Files: `apps/web/src/store.ts`,
a new `apps/web/src/sync.ts`, teacher dashboard import/export. Do a spike behind a flag; do not ship half a sync.

### 5. GST voucher screens as a reference only (effort S)
`frappe/books` is **archived** and **AGPL-3.0**: read it for how a GST-inclusive voucher is laid out for an Indian user
(CGST/SGST split, HSN, tax totals) — do not copy code. Our `xi-gst` lab could borrow the *layout*, not the source.

## What not to blend, and why

- **Whole ERPs** (`firefly-iii`, `akaunting`, `midday`, `maybe`, `ERPNext`): server-first, framework-heavy, and their
  domain (perpetual inventory, multi-currency, payroll) is outside CBSE 2026-27. Adopting one would replace this app
  rather than enhance it.
- **AGPL/GPL code** (`firefly-iii`, `maybe`, `frappe/books`, `beancount`, `hledger`, `django-ledger`, `rustledger`):
  reading for behaviour is fine; copying into this repository would relicense it. Keep them in the "specification only"
  column. MIT/Apache/BSD projects (Actual, ts-fsrs, ledger, beancount-io, double-entry-generator, blnk) may be reused
  with attribution if we ever need to.
- **The CBSE Anki deck**: 109★ but GPL-3.0 **and** the provenance of the questions is unknown; importing it would put
  unverified content in front of students. The SRS *idea* is already implemented here.
- **OpenStax *Principles of Accounting*** (not on GitHub; **CC BY 4.0**) is legally usable with attribution, but it is
  US GAAP: useful for "why" explanations, wrong for CBSE exam answers. Do not mix it into the question bank.
- **AI capture / "one sentence → journal"** (`beancount-io`, `moneyhelper`): conflicts with this app's premise that the
  engine computes and the student decides.

## Ranked next steps (impact ÷ effort)

| # | Step | Why now | Effort | Licence |
|---|---|---|---|---|
| 1 | **Ledger/Beancount export** from `#/ledger`, `#/cas`, `sim-cycle` | Small, self-contained, immediately useful to teachers; opens balance assertions later | S | original code |
| 2 | **Bank-statement import lab** (`import.ts` + `#/import`) | A whole skill the syllabus assumes and no app teaches; feeds `sim-brs` | M | original code (rule shape from Apache-2.0 / GPL specs) |
| 3 | **FSRS** behind `ReviewCard` | Removes a known limit; the UI does not change | S/M | MIT or re-implementation |
| 4 | **Balance-assertion exercises** ("state Cash after these entries") | Cheap on top of the engine, very diagnostic | S/M | original code |
| 5 | **CRDT/spike for teacher sync** | Only after assignments have real volume | L | MIT (Actual) if reused |

**Licence position for this round:** nothing was imported. The two items recommended for code reuse (Actual's CRDT
package, `ts-fsrs`) are MIT, so reuse would only need a NOTICE entry; everything else is either re-implemented from a
public specification or deliberately excluded.

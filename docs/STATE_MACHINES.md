# State machines

Every workflow in the app that has "a state and rules about what may happen next" is declared **once, as data**, in
`packages/curriculum/src/machines.ts` (kit: `packages/engine/src/machine.ts`). Everything below the marker is *generated*
from those declarations — do not edit it by hand (`UPDATE_DOCS=1 npx vitest run test/machines.test.ts` in `packages/curriculum`; a test fails if it is stale).

## Why (what this bought us)

| For | What changed |
|---|---|
| **Users** | Unavailable actions say *why* (before and after clicking). A question can only be answered once. The ledger story can be replayed. Leaving a page stops its animation. Failed loads offer *Try again* instead of a forever-spinner. If progress cannot be saved, a banner says so on every page. Impossible stories (forfeiting shares nobody failed to pay for) are explained instead of producing nonsense. |
| **Developers** | Rules live in one place and are drawn automatically (diagrams below). `validateSpec` rejects dead ends, unreachable states and missing docs. Random-walk tests prove no machine can leave its declared states. UI code asks `machine.can(event)` / `machine.why(event)` instead of re-deriving rules from booleans. |
| **Agents / automation** | Every machine is readable from the page: `data-machine` + `data-state` on its element, `<html data-app data-net>`, `<main data-route>`, `<article data-tab>`, and `window.__AU__.machines()` (ids, states and last transitions — state names only, no student data). Wait for a state instead of sleeping: `page.waitForSelector('[data-machine="ledger-player"][data-state="FINISHED"]')`. Refusals are returned as reasons, never exceptions. |

## Inventory — what was found by reading the code

**Made explicit (13)** — each was a cluster of booleans, timers, `hidden` flags or label swaps:

| Machine | Was hiding in | Defect the implicit version had |
|---|---|---|
| `ledger-player` | `timer`, `step`, button text | timer kept running after leaving the page; Play was a dead button after the story ended |
| `practice-question` | `done` flag, `nextBtn.hidden`, `disabled` on hint buttons | hints stayed clickable after answering; "already checked" was only a hidden guard |
| `trainer-round` | `answered` flag, `i`/`score` | — (rules now shared and tested) |
| `card-check` | `answered` set | — |
| `async-resource` | `loading()` placeholder + `void (async () => …)()` | a rejected load left a spinner forever; late results could write into a page the student had left |
| `storage` | `storageMode` variable, `dbp` promise | silent data loss: no warning outside the Home footer when IndexedDB was unavailable or a write failed |
| `app-boot`, `network` | `navigator.onLine` reads, ad-hoc render | nothing for automation to wait on |
| `cas-voucher` | role checks scattered across `enter/verify/reject` | messages duplicated in three places |
| `cas-year` | `closed` boolean, `year` counter | a Viewer could start the next year; three separate guards with different orders |
| `ai-ask` | none (no state) | double-asking possible; no distinct "withheld" outcome |
| `lab-run` | `.result` content only | nothing readable by tests |
| `share-lifecycle` (domain) | hand-written stage array in the lab | blank input was treated as "forfeited"; forfeiture without unpaid calls produced meaningless entries |
| `journal-entry` (engine) | `reversed` Map + two `if`s in `Ledger.reverse` | rule existed only as code paths; now a spec with the same error texts and a public `entryStatus()` |

**Made explicit, but not as a `Machine`:**
* **Navigation** — two parallel `if` chains (page and header highlight) must agree. Now one pure route table (`apps/web/src/routes.ts`); a test proves it equals the old behaviour on 29 paths.
* **Tutor proxy limiter** — `Map` + `day` + `today` variables. Now `apps/tutor-proxy/limits.mjs` (per-client OPEN↔THROTTLED, global OPEN↔CAPPED), tested with a fake clock: the UTC-midnight reset was untested before, and idle clients were never evicted (unbounded memory).

**Deliberately left alone, and why:**
* **Mastery level (0–5)** — *derived from the whole event history*, not stepped through events; order of reading and practising does not matter. A machine would change the meaning, so it stays a pure function (`levelFor`), tested.
* **Lab tabs, practice mode, class/route selectors** — free choice among options with no guards: settings, not workflows (tabs expose `data-tab`).
* **Project checklist, teacher file list** — sets that grow; no ordering rules.
* **Service worker (install → activate → fetch)** — lifecycle owned by the browser.
* **Engine calculators** (admission, retirement, dissolution…) — pure functions of inputs, no state over time.
* **Legacy `index.html`** (352 KB; its Simulator keeps `SIM` state and a rebuild flag, 36 timers) — shipped separately under the strangler plan; not touched. Its own implicit machines are a separate piece of work.

## How to add or change a machine

1. Edit the spec in `packages/curriculum/src/machines.ts` (states have a `doc`; guards are pure; give every refusal a `reason`/`blocked` text a student could read).
2. `cd packages/curriculum && UPDATE_DOCS=1 npx vitest run test/machines.test.ts && npx vitest run` — validity, random-walk and scenario tests run; this file regenerates.
3. In the UI: create `new Machine(SPEC, ctx)`, call `track(element, machine)` (and `onDispose(() => unregister(machine))`), and ask `can/why/send`. Show `why()` to the user; never hide an unavailable action silently.
4. Add a browser check to `e2e/web-app-states.cjs` that waits on the new `data-state`.

⚑ in a diagram = the transition has a guard.

<!-- BEGIN GENERATED -->

### `ledger-player` — UI

Play / pause / step / reset / speed for the Ravi story on the Journal → Ledger page. DISPOSE stops the timer when the student leaves the page.

Implemented in: `apps/web/src/pages/ledger.ts`

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> PLAYING: PLAY
  IDLE --> PAUSED: STEP
  IDLE --> IDLE: SPEED
  IDLE --> IDLE: RESET
  IDLE --> DISPOSED: DISPOSE
  PLAYING --> PAUSED: PAUSE
  PLAYING --> PAUSED: STEP
  PLAYING --> PLAYING: TICK
  PLAYING --> PLAYING: SPEED
  PLAYING --> FINISHED: DONE
  PLAYING --> IDLE: RESET
  PLAYING --> DISPOSED: DISPOSE
  PAUSED --> PLAYING: PLAY
  PAUSED --> PAUSED: STEP
  PAUSED --> PAUSED: SPEED
  PAUSED --> FINISHED: DONE
  PAUSED --> IDLE: RESET
  PAUSED --> DISPOSED: DISPOSE
  FINISHED --> PLAYING: REPLAY
  FINISHED --> FINISHED: SPEED
  FINISHED --> IDLE: RESET
  FINISHED --> DISPOSED: DISPOSE
  DISPOSED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `IDLE` | Nothing posted from the story yet. | `PLAY`→`PLAYING`, `STEP`→`PAUSED`, `SPEED`→`IDLE`, `RESET`→`IDLE`, `DISPOSE`→`DISPOSED` |
| `PLAYING` | A timer posts one transaction per tick. | `PAUSE`→`PAUSED`, `STEP`→`PAUSED`, `TICK`→`PLAYING`, `SPEED`→`PLAYING`, `DONE`→`FINISHED`, `RESET`→`IDLE`, `DISPOSE`→`DISPOSED` |
| `PAUSED` | Stopped part-way; Step moves one transaction at a time. | `PLAY`→`PLAYING`, `STEP`→`PAUSED`, `SPEED`→`PAUSED`, `DONE`→`FINISHED`, `RESET`→`IDLE`, `DISPOSE`→`DISPOSED` |
| `FINISHED` | All transactions of the story are posted. | `REPLAY`→`PLAYING`, `SPEED`→`FINISHED`, `RESET`→`IDLE`, `DISPOSE`→`DISPOSED` |
| `DISPOSED` (final) | The student left the page; the timer is cleared. | — |

### `practice-question` — UI

One generated question. Beginner mode lets a wrong answer be retried; every other mode ends at the first check. After SUBMITTED nothing but NEXT is possible, so an answer can never be recorded twice.

Implemented in: `apps/web/src/pages/practice.ts`

```mermaid
stateDiagram-v2
  [*] --> ANSWERING
  ANSWERING --> ANSWERING: HINT ⚑
  ANSWERING --> ANSWERING: STEP_SHOW ⚑
  ANSWERING --> RETRYING: SUBMIT_PARTIAL
  ANSWERING --> SUBMITTED: SUBMIT_FINAL
  RETRYING --> RETRYING: HINT ⚑
  RETRYING --> RETRYING: STEP_SHOW ⚑
  RETRYING --> RETRYING: SUBMIT_PARTIAL
  RETRYING --> SUBMITTED: SUBMIT_FINAL
  SUBMITTED --> ANSWERING: NEXT
```

| State | Meaning | Events |
|---|---|---|
| `ANSWERING` | Waiting for the first answer. Hints (and, in Beginner mode, steps) can be revealed. | `HINT`→`ANSWERING` ⚑, `STEP_SHOW`→`ANSWERING` ⚑, `SUBMIT_PARTIAL`→`RETRYING`, `SUBMIT_FINAL`→`SUBMITTED` |
| `RETRYING` | Beginner mode only: the last answer was wrong, try again. | `HINT`→`RETRYING` ⚑, `STEP_SHOW`→`RETRYING` ⚑, `SUBMIT_PARTIAL`→`RETRYING`, `SUBMIT_FINAL`→`SUBMITTED` |
| `SUBMITTED` | Final answer recorded; the full working is shown. | `NEXT`→`ANSWERING` |

### `trainer-round` — UI

A round of the Debit & Credit Trainer.

Implemented in: `apps/web/src/pages/trainer.ts`

```mermaid
stateDiagram-v2
  [*] --> ASKING
  ASKING --> ANSWERED: ANSWER ⚑
  ANSWERED --> ASKING: NEXT
  ANSWERED --> COMPLETE: FINISH
  COMPLETE --> ASKING: AGAIN
```

| State | Meaning | Events |
|---|---|---|
| `ASKING` | A transaction is shown; waiting for a debit and a credit account. | `ANSWER`→`ANSWERED` ⚑ |
| `ANSWERED` | Checked; the rule behind each side is shown. | `NEXT`→`ASKING`, `FINISH`→`COMPLETE` |
| `COMPLETE` | All questions done; the score is shown. | `AGAIN`→`ASKING` |

### `tb-crisis` — UI

The Trial Balance Crisis challenge: five steps, three lives.

Implemented in: `apps/web/src/pages/crisis.ts`

```mermaid
stateDiagram-v2
  [*] --> DIAGNOSE
  DIAGNOSE --> LOCATE: RIGHT
  DIAGNOSE --> DIAGNOSE: WRONG
  LOCATE --> CLASSIFY: RIGHT
  LOCATE --> LOCATE: WRONG ⚑
  LOCATE --> FAILED: OUT ⚑
  CLASSIFY --> RECTIFY: RIGHT
  CLASSIFY --> CLASSIFY: WRONG
  RECTIFY --> WHAT_IF: RIGHT
  RECTIFY --> RECTIFY: WRONG ⚑
  RECTIFY --> FAILED: OUT ⚑
  WHAT_IF --> CLEARED: ANSWER
  CLEARED --> DIAGNOSE: AGAIN
  FAILED --> DIAGNOSE: AGAIN
```

| State | Meaning | Events |
|---|---|---|
| `DIAGNOSE` | Find the difference between the totals and the short side (no lives at stake). | `RIGHT`→`LOCATE`, `WRONG`→`DIAGNOSE` |
| `LOCATE` | Audit the ledger accounts and name the one with the wrong posting (a wrong accusation costs a life). | `RIGHT`→`CLASSIFY`, `WRONG`→`LOCATE` ⚑, `OUT`→`FAILED` ⚑ |
| `CLASSIFY` | Name the kind of error (no lives at stake). | `RIGHT`→`RECTIFY`, `WRONG`→`CLASSIFY` |
| `RECTIFY` | Pass the rectifying entry through the Suspense Account (a wrong entry costs a life). | `RIGHT`→`WHAT_IF`, `WRONG`→`RECTIFY` ⚑, `OUT`→`FAILED` ⚑ |
| `WHAT_IF` | One critical-thinking question about a different error; any answer ends the challenge. | `ANSWER`→`CLEARED` |
| `CLEARED` | Books agree; XP, badges and the full solution are shown. | `AGAIN`→`DIAGNOSE` |
| `FAILED` | Out of lives; the full solution is shown. | `AGAIN`→`DIAGNOSE` |

### `card-check` — UI

A single self-check question on a concept card.

Implemented in: `apps/web/src/pages/cards.ts`

```mermaid
stateDiagram-v2
  [*] --> UNANSWERED
  UNANSWERED --> ANSWERED: ANSWER ⚑
  ANSWERED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `UNANSWERED` | Waiting for a choice. | `ANSWER`→`ANSWERED` ⚑ |
| `ANSWERED` (final) | Locked, explanation shown. | — |

### `async-resource` — UI

Used by every page that reads stored data. FAILED always offers Retry (a spinner can never hang forever); DISPOSED ignores results that arrive after the student left.

Implemented in: `apps/web/src/async.ts (progress, rescue, assignment pages)`

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> LOADING: LOAD
  IDLE --> DISPOSED: DISPOSE
  LOADING --> READY: RESOLVE
  LOADING --> FAILED: REJECT
  LOADING --> DISPOSED: DISPOSE
  READY --> LOADING: RELOAD
  READY --> DISPOSED: DISPOSE
  FAILED --> LOADING: RETRY
  FAILED --> DISPOSED: DISPOSE
  DISPOSED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `IDLE` | Not started. | `LOAD`→`LOADING`, `DISPOSE`→`DISPOSED` |
| `LOADING` | Spinner shown. | `RESOLVE`→`READY`, `REJECT`→`FAILED`, `DISPOSE`→`DISPOSED` |
| `READY` | Content shown. | `RELOAD`→`LOADING`, `DISPOSE`→`DISPOSED` |
| `FAILED` | Error message with a Retry button. | `RETRY`→`LOADING`, `DISPOSE`→`DISPOSED` |
| `DISPOSED` (final) | Page left; late results are dropped. | — |

### `storage` — UI

Progress is saved in IndexedDB on the device. If that is unavailable the app keeps working from memory and tells the student plainly that progress will be lost when the tab closes.

Implemented in: `apps/web/src/store.ts`

```mermaid
stateDiagram-v2
  [*] --> CONNECTING
  CONNECTING --> INDEXEDDB: OPENED
  CONNECTING --> MEMORY: UNAVAILABLE
  INDEXEDDB --> DEGRADED: WRITE_FAILED
  MEMORY --> [*]
  DEGRADED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `CONNECTING` | Opening IndexedDB. | `OPENED`→`INDEXEDDB`, `UNAVAILABLE`→`MEMORY` |
| `INDEXEDDB` | Normal: saved on this device. | `WRITE_FAILED`→`DEGRADED` |
| `MEMORY` (final) | IndexedDB unavailable (private mode / blocked): progress lasts until the tab closes. A banner says so. | — |
| `DEGRADED` (final) | IndexedDB opened but a write failed; some progress is only in memory. A banner says so. | — |

### `app-boot` — UI

Start-up of the web app. Automation should wait for READY (`<html data-app="ready">`) instead of sleeping.

Implemented in: `apps/web/src/main.ts`

```mermaid
stateDiagram-v2
  [*] --> BOOTING
  BOOTING --> READY: BOOTED
  BOOTING --> FAILED: CRASHED
  READY --> [*]
  FAILED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `BOOTING` | Opening storage, loading the saved profile. | `BOOTED`→`READY`, `CRASHED`→`FAILED` |
| `READY` (final) | First page rendered. | — |
| `FAILED` (final) | Start-up crashed; a message is shown. | — |

### `network` — UI

Browser connectivity. Everything in the app works offline; the header only tells the student.

Implemented in: `apps/web/src/main.ts`

```mermaid
stateDiagram-v2
  [*] --> ONLINE
  ONLINE --> OFFLINE: WENT_OFFLINE
  OFFLINE --> ONLINE: WENT_ONLINE
```

| State | Meaning | Events |
|---|---|---|
| `ONLINE` | Connected. | `WENT_OFFLINE`→`OFFLINE` |
| `OFFLINE` | No network; cached app keeps working. | `WENT_ONLINE`→`ONLINE` |

### `cas-voucher` — UI

Maker–checker: an Accountant enters a voucher, a different role (Checker) verifies and posts it. Posted vouchers are never edited or deleted.

Implemented in: `apps/web/src/pages/cas.ts`

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PENDING: SAVE ⚑
  PENDING --> POSTED: VERIFY ⚑
  PENDING --> SENT_BACK: SEND_BACK ⚑
  POSTED --> [*]
  SENT_BACK --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `DRAFT` | Being typed in the form. | `SAVE`→`PENDING` ⚑ |
| `PENDING` | Waiting in the verification queue; not in the books yet. | `VERIFY`→`POSTED` ⚑, `SEND_BACK`→`SENT_BACK` ⚑ |
| `POSTED` (final) | In the ledger (journal, ledger, trial balance, audit trail). | — |
| `SENT_BACK` (final) | Rejected by the checker; removed from the queue. | — |

### `cas-year` — UI

The accounting year: open for vouchers, then closed by a Checker (closing entries), then the next year opens with an opening entry. RESTORE_* is used when loading a saved or backed-up book.

Implemented in: `apps/web/src/pages/cas.ts`

```mermaid
stateDiagram-v2
  [*] --> OPEN
  OPEN --> CLOSED: CLOSE ⚑
  OPEN --> OPEN: RESTORE_OPEN
  OPEN --> CLOSED: RESTORE_CLOSED
  CLOSED --> OPEN: START_NEXT_YEAR ⚑
  CLOSED --> OPEN: RESTORE_OPEN
  CLOSED --> CLOSED: RESTORE_CLOSED
```

| State | Meaning | Events |
|---|---|---|
| `OPEN` | Vouchers can be entered and posted. | `CLOSE`→`CLOSED` ⚑, `RESTORE_OPEN`→`OPEN`, `RESTORE_CLOSED`→`CLOSED` |
| `CLOSED` | Closing entries posted; no more vouchers this year. | `START_NEXT_YEAR`→`OPEN` ⚑, `RESTORE_OPEN`→`OPEN`, `RESTORE_CLOSED`→`CLOSED` |

### `ai-ask` — UI

One question to the optional AI tutor. WITHHELD = the server refused to show a reply that contained a figure the engine did not supply. The core app never depends on this.

Implemented in: `apps/web/src/pages/tutor.ts`

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> ASKING: ASK ⚑
  ASKING --> ANSWERED: RESOLVE
  ASKING --> WITHHELD: WITHHOLD
  ASKING --> FAILED: REJECT
  ANSWERED --> ASKING: ASK ⚑
  WITHHELD --> ASKING: ASK ⚑
  FAILED --> ASKING: ASK ⚑
```

| State | Meaning | Events |
|---|---|---|
| `IDLE` | No question asked yet. | `ASK`→`ASKING` ⚑ |
| `ASKING` | Waiting for the server (20 s timeout). | `RESOLVE`→`ANSWERED`, `WITHHOLD`→`WITHHELD`, `REJECT`→`FAILED` |
| `ANSWERED` | Reply shown. | `ASK`→`ASKING` ⚑ |
| `WITHHELD` | Reply withheld by the output guard; the student is told why. | `ASK`→`ASKING` ⚑ |
| `FAILED` | Server unreachable or refused; the offline helper is still there. | `ASK`→`ASKING` ⚑ |

### `lab-run` — UI

The result area of a lab: nothing yet, a result, or an input/engine error explained in words.

Implemented in: `apps/web/src/pages/lab.ts`

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> OK: RUN_OK
  IDLE --> ERROR: RUN_ERROR
  OK --> OK: RUN_OK
  OK --> ERROR: RUN_ERROR
  OK --> IDLE: RESET
  ERROR --> OK: RUN_OK
  ERROR --> ERROR: RUN_ERROR
  ERROR --> IDLE: RESET
```

| State | Meaning | Events |
|---|---|---|
| `IDLE` | Not run yet. | `RUN_OK`→`OK`, `RUN_ERROR`→`ERROR` |
| `OK` | Result shown. | `RUN_OK`→`OK`, `RUN_ERROR`→`ERROR`, `RESET`→`IDLE` |
| `ERROR` | A message explains what to fix; the field is marked. | `RUN_OK`→`OK`, `RUN_ERROR`→`ERROR`, `RESET`→`IDLE` |

### `share-lifecycle` — domain

What can happen to an issue of shares: application → allotment → calls → paid, or unpaid → forfeited → re-issued. Syllabus limit: no interest on calls in arrears or advance.

Implemented in: `packages/curriculum/src/machines.ts → apps/web/src/labs/company.ts`

```mermaid
stateDiagram-v2
  [*] --> APPLICATION
  APPLICATION --> ALLOTMENT: ALLOT
  ALLOTMENT --> CALLS: CALL
  CALLS --> PAID: PAY_IN_FULL
  CALLS --> ARREARS: DEFAULT
  ARREARS --> PAID: PAY_ARREARS
  ARREARS --> FORFEITED: FORFEIT
  FORFEITED --> REISSUED: REISSUE
  PAID --> [*]
  REISSUED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `APPLICATION` | Application money received. | `ALLOT`→`ALLOTMENT` |
| `ALLOTMENT` | Shares allotted (pro-rata if over-subscribed); excess money adjusted or refunded. | `CALL`→`CALLS` |
| `CALLS` | Call money demanded on the allotted shares. | `PAY_IN_FULL`→`PAID`, `DEFAULT`→`ARREARS` |
| `PAID` (final) | Every instalment received. | — |
| `ARREARS` | Some shareholders did not pay a call (calls in arrears). | `PAY_ARREARS`→`PAID`, `FORFEIT`→`FORFEITED` |
| `FORFEITED` | Shares cancelled; amount received is kept in Share Forfeited A/c. | `REISSUE`→`REISSUED` |
| `REISSUED` (final) | Forfeited shares issued again; any gain goes to Capital Reserve. | — |

### `tlm-stage` — UI

The smartboard demonstration: the class predicts first, the teacher reveals, then moves on. The UI keeps the frame number; the machine decides what is allowed.

Implemented in: `apps/web/src/pages/tlm.ts`

```mermaid
stateDiagram-v2
  [*] --> PREDICT
  PREDICT --> REVEALED: REVEAL
  PREDICT --> PREDICT: BACK
  REVEALED --> PREDICT: HIDE
  REVEALED --> PREDICT: NEXT
  REVEALED --> SUMMARY: FINISH
  REVEALED --> PREDICT: BACK
  SUMMARY --> PREDICT: RESTART
  SUMMARY --> REVEALED: BACK
```

| State | Meaning | Events |
|---|---|---|
| `PREDICT` | A transaction is shown; the class predicts the debit and credit before the answer appears. | `REVEAL`→`REVEALED`, `BACK`→`PREDICT` |
| `REVEALED` | The answer and the reason are on the board. | `HIDE`→`PREDICT`, `NEXT`→`PREDICT`, `FINISH`→`SUMMARY`, `BACK`→`PREDICT` |
| `SUMMARY` | All frames shown; the ledger balances and the trial balance are on the board. | `RESTART`→`PREDICT`, `BACK`→`REVEALED` |

### `daily-run` — UI

The Daily Ledger Run: warm-up revision, a five-card speed round, one boss case, then the reward and a stop cue. Each step must be answered before moving on.

Implemented in: `apps/web/src/pages/run.ts`

```mermaid
stateDiagram-v2
  [*] --> WARMUP
  WARMUP --> SPEED: NEXT ⚑
  SPEED --> BOSS: NEXT ⚑
  BOSS --> REWARD: NEXT ⚑
  REWARD --> WARMUP: AGAIN
```

| State | Meaning | Events |
|---|---|---|
| `WARMUP` | One revision question: the skill most overdue for review (or the recommended next skill). | `NEXT`→`SPEED` ⚑ |
| `SPEED` | Five debit/credit cards in a row; consecutive right answers build a combo. | `NEXT`→`BOSS` ⚑ |
| `BOSS` | One harder case: an Error Detective case (Class XI) or a Board-mode question (Class XII). | `NEXT`→`REWARD` ⚑ |
| `REWARD` | Run complete: XP gained, quests, streak, tomorrow’s focus, and a clear “done for today”. | `AGAIN`→`WARMUP` |

### `mystery-voucher` — UI

Today’s mystery voucher: it opens only after a fully-right answer today; inside are one bonus question and a prize. Only the first answer counts.

Implemented in: `apps/web/src/pages/voucher.ts`

```mermaid
stateDiagram-v2
  [*] --> SEALED
  SEALED --> OPENED: OPEN ⚑
  OPENED --> DONE: ANSWER
  DONE --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `SEALED` | The envelope is closed. It unlocks after any fully-right answer today. | `OPEN`→`OPENED` ⚑ |
| `OPENED` | Prize and bonus question are showing. One try only. | `ANSWER`→`DONE` |
| `DONE` (final) | Answered: the prize is won (fully right) or not. A new voucher comes tomorrow. | — |

### `chapter-boss` — UI

A chapter boss: three Board-mode questions from one unit (one each of RU, AP, AEC). At least 70 % of the marks stamps the unit.

Implemented in: `apps/web/src/pages/boss.ts`

```mermaid
stateDiagram-v2
  [*] --> READY
  READY --> FIGHT: START
  FIGHT --> FIGHT: NEXT ⚑
  FIGHT --> RESULT: FINISH ⚑
  RESULT --> FIGHT: RETRY
```

| State | Meaning | Events |
|---|---|---|
| `READY` | The unit, the rules and the stamp status are shown. | `START`→`FIGHT` |
| `FIGHT` | One question at a time; each must be answered (right or wrong) before the next. | `NEXT`→`FIGHT` ⚑, `FINISH`→`RESULT` ⚑ |
| `RESULT` | Marks, percentage and whether the unit is stamped. A retry brings three new questions. | `RETRY`→`FIGHT` |

### `escape-room` — UI

The Escape Room: five locks in order (journal, ledger, trial balance, suspense, final accounts). A lock opens only with the right code; wrong codes can be retried.

Implemented in: `apps/web/src/pages/escape.ts`

```mermaid
stateDiagram-v2
  [*] --> LOCK1
  LOCK1 --> LOCK2: UNLOCK ⚑
  LOCK2 --> LOCK3: UNLOCK ⚑
  LOCK3 --> LOCK4: UNLOCK ⚑
  LOCK4 --> LOCK5: UNLOCK ⚑
  LOCK5 --> ESCAPED: UNLOCK ⚑
  ESCAPED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `LOCK1` | Journal lock: total of the entries in which Cash is debited. | `UNLOCK`→`LOCK2` ⚑ |
| `LOCK2` | Ledger lock: closing balance of the Bank account. | `UNLOCK`→`LOCK3` ⚑ |
| `LOCK3` | Trial balance lock: total of the debit column. | `UNLOCK`→`LOCK4` ⚑ |
| `LOCK4` | Suspense lock: the difference one posting error put in Suspense. | `UNLOCK`→`LOCK5` ⚑ |
| `LOCK5` | Final accounts lock: net profit for the month. | `UNLOCK`→`ESCAPED` ⚑ |
| `ESCAPED` (final) | All five locks open: the summary and a new room. | — |

### `business-story` — UI

Run Your Own Business: each month the student takes a decision, then journalises every transaction it causes; after month five they count the closing stock and the engine prepares the final accounts.

Implemented in: `apps/web/src/pages/business.ts`

```mermaid
stateDiagram-v2
  [*] --> DECIDE
  DECIDE --> BOOK: CHOOSE
  BOOK --> BOOK: POST ⚑
  BOOK --> DECIDE: NEXT_MONTH ⚑
  BOOK --> COUNT: YEAR_END ⚑
  COUNT --> CLOSED: COUNT ⚑
  CLOSED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `DECIDE` | A new month: the story and two choices. | `CHOOSE`→`BOOK` |
| `BOOK` | Journalise the month’s transactions, one at a time. | `POST`→`BOOK` ⚑, `NEXT_MONTH`→`DECIDE` ⚑, `YEAR_END`→`COUNT` ⚑ |
| `COUNT` | Count the notebooks left and value the closing stock at cost. | `COUNT`→`CLOSED` ⚑ |
| `CLOSED` (final) | The final accounts of the student’s own business. | — |

### `story-arc` — UI

A Class XII story arc: four steps in order; a step is passed only with the right answer (wrong answers can be retried); the right answer on the last step solves the story.

Implemented in: `apps/web/src/pages/arcs.ts`

```mermaid
stateDiagram-v2
  [*] --> STEP
  STEP --> STEP: ANSWER ⚑
  STEP --> SOLVED: FINISH ⚑
  SOLVED --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `STEP` | One step of the story: a task, a hint on request, an answer box. | `ANSWER`→`STEP` ⚑, `FINISH`→`SOLVED` ⚑ |
| `SOLVED` (final) | Every step answered: the summary, the working and a new story. | — |

### `exam-countdown` — UI

The exam countdown: the student enters the date of their first board paper (from the official date sheet); then the days left, one practice paper a week and self-marked scores. Nothing is counted toward mastery.

Implemented in: `apps/web/src/pages/countdown.ts`

```mermaid
stateDiagram-v2
  [*] --> NO_DATE
  NO_DATE --> COUNTING: SET_DATE ⚑
  COUNTING --> COUNTING: SET_DATE ⚑
  COUNTING --> NO_DATE: CLEAR
  COUNTING --> COUNTING: LOG_SCORE ⚑
```

| State | Meaning | Events |
|---|---|---|
| `NO_DATE` | No exam date yet: the date box and a link to the official date sheet. | `SET_DATE`→`COUNTING` ⚑ |
| `COUNTING` | Days left, this week’s paper, the error-pattern report and the self-marked scores. | `SET_DATE`→`COUNTING` ⚑, `CLEAR`→`NO_DATE`, `LOG_SCORE`→`COUNTING` ⚑ |

### `league-board` — UI

The class league board on the teacher’s device: students’ league cards are pasted in (nothing is uploaded) and ranked by improvement over each student’s own last week.

Implemented in: `apps/web/src/pages/league.ts`

```mermaid
stateDiagram-v2
  [*] --> EMPTY
  EMPTY --> RANKED: ADD ⚑
  RANKED --> RANKED: ADD ⚑
  RANKED --> EMPTY: CLEAR
```

| State | Meaning | Events |
|---|---|---|
| `EMPTY` | No cards yet: a box to paste cards into. | `ADD`→`RANKED` ⚑ |
| `RANKED` | The ranked board; more cards can be added, or the board cleared for a new week. | `ADD`→`RANKED` ⚑, `CLEAR`→`EMPTY` |

### `erp-books` — UI

The practice accounting software: a company is created, then ledgers (under groups) and vouchers are accepted only when valid; reports are always drawn by the engine from what was accepted.

Implemented in: `apps/web/src/pages/erp.ts`

```mermaid
stateDiagram-v2
  [*] --> NO_COMPANY
  NO_COMPANY --> OPEN: CREATE ⚑
  OPEN --> OPEN: ADD_LEDGER ⚑
  OPEN --> OPEN: ACCEPT ⚑
  OPEN --> OPEN: SET_STOCK ⚑
  OPEN --> NO_COMPANY: CLOSE_COMPANY
```

| State | Meaning | Events |
|---|---|---|
| `NO_COMPANY` | No company yet: the create-company form, or a guided practice company. | `CREATE`→`OPEN` ⚑ |
| `OPEN` | The company is open: create ledgers, enter vouchers, read the reports. | `ADD_LEDGER`→`OPEN` ⚑, `ACCEPT`→`OPEN` ⚑, `SET_STOCK`→`OPEN` ⚑, `CLOSE_COMPANY`→`NO_COMPANY` |

### `peer-recorder` — UI

One explanation. SAVE is refused while the automatic filter has any reason to block it.

Implemented in: `apps/web/src/pages/peer.ts`

```mermaid
stateDiagram-v2
  [*] --> EMPTY
  EMPTY --> RECORDING: START
  EMPTY --> READY: CHOOSE
  RECORDING --> READY: STOP
  RECORDING --> EMPTY: DISCARD
  READY --> SAVED: SAVE ⚑
  READY --> EMPTY: DISCARD
  READY --> READY: CHOOSE
  SAVED --> EMPTY: AGAIN
```

| State | Meaning | Events |
|---|---|---|
| `EMPTY` | Nothing recorded yet. | `START`→`RECORDING`, `CHOOSE`→`READY` |
| `RECORDING` | Camera or microphone is on; it stops by itself at 60 seconds. | `STOP`→`READY`, `DISCARD`→`EMPTY` |
| `READY` | A clip is waiting with its script. | `SAVE`→`SAVED` ⚑, `DISCARD`→`EMPTY`, `CHOOSE`→`READY` |
| `SAVED` | Kept on this device, waiting for a classmate to review it. | `AGAIN`→`EMPTY` |

### `peer-review` — UI

A classmate scores one clip on the fixed rubric. There is no comment box.

Implemented in: `apps/web/src/pages/peer.ts`

```mermaid
stateDiagram-v2
  [*] --> OPEN
  OPEN --> DONE: SUBMIT ⚑
  DONE --> [*]
```

| State | Meaning | Events |
|---|---|---|
| `OPEN` | Watching and scoring. | `SUBMIT`→`DONE` ⚑ |
| `DONE` (final) | The review is recorded and cannot be changed. | — |

### `weak-practice` — UI

Weak-topic practice: the weak topics found from the student’s answers, then a 30- or 50-question set (or the quick check) answered one question at a time, then the results by topic and band.

Implemented in: `apps/web/src/pages/weak.ts`

```mermaid
stateDiagram-v2
  [*] --> CHOOSE
  CHOOSE --> PRACTISE: START ⚑
  PRACTISE --> PRACTISE: NEXT ⚑
  PRACTISE --> RESULTS: FINISH ⚑
  PRACTISE --> RESULTS: STOP
  RESULTS --> CHOOSE: AGAIN
```

| State | Meaning | Events |
|---|---|---|
| `CHOOSE` | Weak topics are shown; the student picks a 30- or 50-question set, one topic, or the quick check. | `START`→`PRACTISE` ⚑ |
| `PRACTISE` | One question at a time; each answer is recorded at once, so the weak-topic picture updates as the student works. | `NEXT`→`PRACTISE` ⚑, `FINISH`→`RESULTS` ⚑, `STOP`→`RESULTS` |
| `RESULTS` | Score by topic and by band, mastery before and after, and the topics to practise again. | `AGAIN`→`CHOOSE` |

### `chapter-quiz` — UI

Chapter studio quiz: 25 questions, each answered with a confidence level (confidence-based marking), then the score, the calibration chart and the confident mistakes.

Implemented in: `apps/web/src/pages/chapters.ts`

```mermaid
stateDiagram-v2
  [*] --> ANSWERING
  ANSWERING --> CHECKED: CHECK ⚑
  CHECKED --> ANSWERING: NEXT ⚑
  CHECKED --> RESULTS: FINISH ⚑
  RESULTS --> ANSWERING: AGAIN
```

| State | Meaning | Events |
|---|---|---|
| `ANSWERING` | The student picks an option, then checks it by choosing how sure they are (sure, think so, guessing). | `CHECK`→`CHECKED` ⚑ |
| `CHECKED` | Right or wrong is shown with the marks for that confidence level and the reason. | `NEXT`→`ANSWERING` ⚑, `FINISH`→`RESULTS` ⚑ |
| `RESULTS` | Score, confidence-based marks, calibration by confidence level and the questions answered "sure" but wrong. | `AGAIN`→`ANSWERING` |

### `paper-timer` — UI

The exam clock on a practice paper: start, pause, resume, time up. The start time is kept on this device, so a reload does not reset the clock.

Implemented in: `apps/web/src/pages/paper.ts`

```mermaid
stateDiagram-v2
  [*] --> READY
  READY --> RUNNING: START
  READY --> READY: RESET
  RUNNING --> PAUSED: PAUSE
  RUNNING --> RUNNING: TICK
  RUNNING --> TIME_UP: EXPIRE
  RUNNING --> READY: RESET
  PAUSED --> RUNNING: RESUME
  PAUSED --> READY: RESET
  TIME_UP --> READY: RESET
```

| State | Meaning | Events |
|---|---|---|
| `READY` | The clock has not started; the time plan per part is shown. | `START`→`RUNNING`, `RESET`→`READY` |
| `RUNNING` | Counting down; the line under the clock says which part you should be on now. | `PAUSE`→`PAUSED`, `TICK`→`RUNNING`, `EXPIRE`→`TIME_UP`, `RESET`→`READY` |
| `PAUSED` | Stopped for a break; paused time is not counted. | `RESUME`→`RUNNING`, `RESET`→`READY` |
| `TIME_UP` | Three hours are over: put the pen down and mark the paper with the marking scheme. | `RESET`→`READY` |

### `tutor-mic` — UI

Voice input for the guide. The words go into the question box; nothing is asked until the learner presses Ask.

Implemented in: `apps/web/src/coach/ui.ts`

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> LISTENING: SPEAK
  LISTENING --> IDLE: END
```

| State | Meaning | Events |
|---|---|---|
| `IDLE` | Microphone off. | `SPEAK`→`LISTENING` |
| `LISTENING` | The browser is turning speech into text. | `END`→`IDLE` |

### `flash-card` — UI

One flash card: try to answer, turn it over, then say whether you knew it.

Implemented in: `apps/web/src/pages/map.ts`

```mermaid
stateDiagram-v2
  [*] --> FRONT
  FRONT --> BACK: FLIP
  FRONT --> FRONT: MOVE
  BACK --> FRONT: FLIP
  BACK --> BACK: MARK
  BACK --> FRONT: MOVE
```

| State | Meaning | Events |
|---|---|---|
| `FRONT` | Question showing. | `FLIP`→`BACK`, `MOVE`→`FRONT` |
| `BACK` | Answer showing. | `FLIP`→`FRONT`, `MARK`→`BACK`, `MOVE`→`FRONT` |

<!-- END GENERATED -->

/**
 * Every state machine in the app, declared as DATA (see packages/engine/src/machine.ts).
 * Pure: no DOM, no storage. The web app interprets these specs; tests verify them; `docs/STATE_MACHINES.md` is generated from them.
 * The strings in `reason` / `blocked` are exactly what a user sees when an action is unavailable — keep them kind and specific.
 */
import { Machine, type MachineSpec } from '../../engine/src';

type Role = 'ACCOUNTANT' | 'CHECKER' | 'VIEWER';
const ONLY = (what: string) => `Only a Checker can ${what}. Switch role.`;

// ───────────────────────── Journal → Ledger → Trial Balance: the animated story ─────────────────────────
export type PlayerState = 'IDLE' | 'PLAYING' | 'PAUSED' | 'FINISHED' | 'DISPOSED';
export type PlayerEvent = 'PLAY' | 'PAUSE' | 'STEP' | 'TICK' | 'DONE' | 'SPEED' | 'RESET' | 'REPLAY' | 'DISPOSE';
const FINISHED_MSG = 'The story is finished — press Replay or Reset.';
export const LEDGER_PLAYER: MachineSpec<PlayerState, PlayerEvent> = {
  id: 'ledger-player', doc: 'Play / pause / step / reset / speed for the Ravi story on the Journal → Ledger page. DISPOSE stops the timer when the student leaves the page.', initial: 'IDLE',
  states: {
    IDLE: { doc: 'Nothing posted from the story yet.', on: { PLAY: 'PLAYING', STEP: 'PAUSED', SPEED: 'IDLE', RESET: 'IDLE', DISPOSE: 'DISPOSED' }, blocked: { PAUSE: 'Nothing is playing yet.' } },
    PLAYING: { doc: 'A timer posts one transaction per tick.', on: { PAUSE: 'PAUSED', STEP: 'PAUSED', TICK: 'PLAYING', SPEED: 'PLAYING', DONE: 'FINISHED', RESET: 'IDLE', DISPOSE: 'DISPOSED' } },
    PAUSED: { doc: 'Stopped part-way; Step moves one transaction at a time.', on: { PLAY: 'PLAYING', STEP: 'PAUSED', SPEED: 'PAUSED', DONE: 'FINISHED', RESET: 'IDLE', DISPOSE: 'DISPOSED' }, blocked: { PAUSE: 'Already paused.' } },
    FINISHED: { doc: 'All transactions of the story are posted.', on: { REPLAY: 'PLAYING', SPEED: 'FINISHED', RESET: 'IDLE', DISPOSE: 'DISPOSED' }, blocked: { PLAY: FINISHED_MSG, STEP: FINISHED_MSG, PAUSE: FINISHED_MSG } },
    DISPOSED: { doc: 'The student left the page; the timer is cleared.', final: true },
  },
};

// ───────────────────────── Practice: one question ─────────────────────────
export type QuestionState = 'ANSWERING' | 'RETRYING' | 'SUBMITTED';
export type QuestionEvent = 'HINT' | 'STEP_SHOW' | 'SUBMIT_PARTIAL' | 'SUBMIT_FINAL' | 'NEXT';
export interface QuestionCtx { mode: 'BEGINNER' | 'PRACTICE' | 'BOARD'; hintsLeft: number; stepsLeft: number }
const hintOk = (c: QuestionCtx) => c.mode !== 'BOARD' && c.hintsLeft > 0;
const hintWhy = (c: QuestionCtx) => (c.mode === 'BOARD' ? 'Hints are off in Board mode (exam conditions).' : 'No more hints for this question.');
const stepOk = (c: QuestionCtx) => c.mode === 'BEGINNER' && c.stepsLeft > 0;
const stepWhy = (c: QuestionCtx) => (c.mode !== 'BEGINNER' ? 'Step-by-step help is only in Beginner mode.' : 'You have seen every step.');
const ALREADY = 'Already checked — read the working below, then go to the next question.';
const open = { HINT: { to: 'ANSWERING', guard: hintOk, reason: hintWhy }, STEP_SHOW: { to: 'ANSWERING', guard: stepOk, reason: stepWhy }, SUBMIT_PARTIAL: 'RETRYING', SUBMIT_FINAL: 'SUBMITTED' } as const;
export const PRACTICE_QUESTION: MachineSpec<QuestionState, QuestionEvent, QuestionCtx> = {
  id: 'practice-question', doc: 'One generated question. Beginner mode lets a wrong answer be retried; every other mode ends at the first check. After SUBMITTED nothing but NEXT is possible, so an answer can never be recorded twice.', initial: 'ANSWERING',
  states: {
    ANSWERING: { doc: 'Waiting for the first answer. Hints (and, in Beginner mode, steps) can be revealed.', on: open },
    RETRYING: { doc: 'Beginner mode only: the last answer was wrong, try again.', on: { ...open, HINT: { to: 'RETRYING', guard: hintOk, reason: hintWhy }, STEP_SHOW: { to: 'RETRYING', guard: stepOk, reason: stepWhy } } },
    SUBMITTED: { doc: 'Final answer recorded; the full working is shown.', on: { NEXT: 'ANSWERING' }, blocked: { SUBMIT_PARTIAL: ALREADY, SUBMIT_FINAL: ALREADY, HINT: 'The full working is already shown.', STEP_SHOW: 'The full working is already shown.' } },
  },
};

// ───────────────────────── Debit & Credit Trainer ─────────────────────────
export type TrainerState = 'ASKING' | 'ANSWERED' | 'COMPLETE';
export type TrainerEvent = 'ANSWER' | 'NEXT' | 'FINISH' | 'AGAIN';
export const TRAINER_ROUND: MachineSpec<TrainerState, TrainerEvent, { hasBoth: boolean }> = {
  id: 'trainer-round', doc: 'A round of the Debit & Credit Trainer.', initial: 'ASKING',
  states: {
    ASKING: { doc: 'A transaction is shown; waiting for a debit and a credit account.', on: { ANSWER: { to: 'ANSWERED', guard: c => c.hasBoth, reason: 'Choose an account for both the debit and the credit side.' } } },
    ANSWERED: { doc: 'Checked; the rule behind each side is shown.', on: { NEXT: 'ASKING', FINISH: 'COMPLETE' }, blocked: { ANSWER: 'Already answered — go to the next question.' } },
    COMPLETE: { doc: 'All questions done; the score is shown.', on: { AGAIN: 'ASKING' } },
  },
};

// ───────────────────────── Trial Balance Crisis (what-if challenge) ─────────────────────────
export type CrisisState = 'DIAGNOSE' | 'LOCATE' | 'CLASSIFY' | 'RECTIFY' | 'WHAT_IF' | 'CLEARED' | 'FAILED';
export type CrisisEvent = 'RIGHT' | 'WRONG' | 'OUT' | 'ANSWER' | 'AGAIN';
const NO_LIVES = 'No lives left — look at the solution, then try a new crisis.', HAS_LIVES = 'You still have lives left — try again.';
export const TB_CRISIS: MachineSpec<CrisisState, CrisisEvent, { lives: number }> = {
  id: 'tb-crisis', doc: 'The Trial Balance Crisis challenge: five steps, three lives.', initial: 'DIAGNOSE',
  states: {
    DIAGNOSE: { doc: 'Find the difference between the totals and the short side (no lives at stake).', on: { RIGHT: 'LOCATE', WRONG: 'DIAGNOSE' } },
    LOCATE: { doc: 'Audit the ledger accounts and name the one with the wrong posting (a wrong accusation costs a life).', on: { RIGHT: 'CLASSIFY', WRONG: { to: 'LOCATE', guard: c => c.lives > 0, reason: NO_LIVES }, OUT: { to: 'FAILED', guard: c => c.lives <= 0, reason: HAS_LIVES } } },
    CLASSIFY: { doc: 'Name the kind of error (no lives at stake).', on: { RIGHT: 'RECTIFY', WRONG: 'CLASSIFY' } },
    RECTIFY: { doc: 'Pass the rectifying entry through the Suspense Account (a wrong entry costs a life).', on: { RIGHT: 'WHAT_IF', WRONG: { to: 'RECTIFY', guard: c => c.lives > 0, reason: NO_LIVES }, OUT: { to: 'FAILED', guard: c => c.lives <= 0, reason: HAS_LIVES } } },
    WHAT_IF: { doc: 'One critical-thinking question about a different error; any answer ends the challenge.', on: { ANSWER: 'CLEARED' } },
    CLEARED: { doc: 'Books agree; XP, badges and the full solution are shown.', on: { AGAIN: 'DIAGNOSE' }, blocked: { RIGHT: 'This crisis is already solved — start a new one.', WRONG: 'This crisis is already solved — start a new one.' } },
    FAILED: { doc: 'Out of lives; the full solution is shown.', on: { AGAIN: 'DIAGNOSE' }, blocked: { RIGHT: NO_LIVES, WRONG: NO_LIVES } },
  },
};

// ───────────────────────── Concept card: one self-check question ─────────────────────────
export type CheckState = 'UNANSWERED' | 'ANSWERED';
export const CARD_CHECK: MachineSpec<CheckState, 'ANSWER', { hasChoice: boolean }> = {
  id: 'card-check', doc: 'A single self-check question on a concept card.', initial: 'UNANSWERED',
  states: {
    UNANSWERED: { doc: 'Waiting for a choice.', on: { ANSWER: { to: 'ANSWERED', guard: c => c.hasChoice, reason: 'Choose an answer first.' } } },
    ANSWERED: { doc: 'Locked, explanation shown.', final: true, blocked: { ANSWER: 'Already answered.' } },
  },
};

// ───────────────────────── Anything loaded asynchronously (IndexedDB, files) ─────────────────────────
export type AsyncState = 'IDLE' | 'LOADING' | 'READY' | 'FAILED' | 'DISPOSED';
export type AsyncEvent = 'LOAD' | 'RESOLVE' | 'REJECT' | 'RETRY' | 'RELOAD' | 'DISPOSE';
export const ASYNC_RESOURCE: MachineSpec<AsyncState, AsyncEvent> = {
  id: 'async-resource', doc: 'Used by every page that reads stored data. FAILED always offers Retry (a spinner can never hang forever); DISPOSED ignores results that arrive after the student left.', initial: 'IDLE',
  states: {
    IDLE: { doc: 'Not started.', on: { LOAD: 'LOADING', DISPOSE: 'DISPOSED' } },
    LOADING: { doc: 'Spinner shown.', on: { RESOLVE: 'READY', REJECT: 'FAILED', DISPOSE: 'DISPOSED' } },
    READY: { doc: 'Content shown.', on: { RELOAD: 'LOADING', DISPOSE: 'DISPOSED' } },
    FAILED: { doc: 'Error message with a Retry button.', on: { RETRY: 'LOADING', DISPOSE: 'DISPOSED' } },
    DISPOSED: { doc: 'Page left; late results are dropped.', final: true },
  },
};

// ───────────────────────── Where progress is stored ─────────────────────────
export type StorageState = 'CONNECTING' | 'INDEXEDDB' | 'MEMORY' | 'DEGRADED';
export type StorageEvent = 'OPENED' | 'UNAVAILABLE' | 'WRITE_FAILED';
export const STORAGE: MachineSpec<StorageState, StorageEvent> = {
  id: 'storage', doc: 'Progress is saved in IndexedDB on the device. If that is unavailable the app keeps working from memory and tells the student plainly that progress will be lost when the tab closes.', initial: 'CONNECTING',
  states: {
    CONNECTING: { doc: 'Opening IndexedDB.', on: { OPENED: 'INDEXEDDB', UNAVAILABLE: 'MEMORY' } },
    INDEXEDDB: { doc: 'Normal: saved on this device.', on: { WRITE_FAILED: 'DEGRADED' } },
    MEMORY: { doc: 'IndexedDB unavailable (private mode / blocked): progress lasts until the tab closes. A banner says so.', final: true },
    DEGRADED: { doc: 'IndexedDB opened but a write failed; some progress is only in memory. A banner says so.', final: true },
  },
};

// ───────────────────────── App shell ─────────────────────────
export const APP_BOOT: MachineSpec<'BOOTING' | 'READY' | 'FAILED', 'BOOTED' | 'CRASHED'> = {
  id: 'app-boot', doc: 'Start-up of the web app. Automation should wait for READY (`<html data-app="ready">`) instead of sleeping.', initial: 'BOOTING',
  states: { BOOTING: { doc: 'Opening storage, loading the saved profile.', on: { BOOTED: 'READY', CRASHED: 'FAILED' } }, READY: { doc: 'First page rendered.', final: true }, FAILED: { doc: 'Start-up crashed; a message is shown.', final: true } },
};
export const NETWORK: MachineSpec<'ONLINE' | 'OFFLINE', 'WENT_OFFLINE' | 'WENT_ONLINE'> = {
  id: 'network', doc: 'Browser connectivity. Everything in the app works offline; the header only tells the student.', initial: 'ONLINE',
  states: { ONLINE: { doc: 'Connected.', on: { WENT_OFFLINE: 'OFFLINE' } }, OFFLINE: { doc: 'No network; cached app keeps working.', on: { WENT_ONLINE: 'ONLINE' } } },
};

// ───────────────────────── Computerised Accounting Simulator ─────────────────────────
export type VoucherState = 'DRAFT' | 'PENDING' | 'POSTED' | 'SENT_BACK';
export type VoucherEvent = 'SAVE' | 'VERIFY' | 'SEND_BACK';
export interface VoucherCtx { role: Role; yearClosed: boolean }
export const CAS_VOUCHER: MachineSpec<VoucherState, VoucherEvent, VoucherCtx> = {
  id: 'cas-voucher', doc: 'Maker–checker: an Accountant enters a voucher, a different role (Checker) verifies and posts it. Posted vouchers are never edited or deleted.', initial: 'DRAFT',
  states: {
    DRAFT: { doc: 'Being typed in the form.', on: { SAVE: { to: 'PENDING', guard: c => c.role === 'ACCOUNTANT' && !c.yearClosed, reason: c => (c.role !== 'ACCOUNTANT' ? 'Your role cannot enter vouchers. Switch to Accountant.' : 'The year is closed. Start the next year before entering vouchers.') } } },
    PENDING: { doc: 'Waiting in the verification queue; not in the books yet.', on: { VERIFY: { to: 'POSTED', guard: c => c.role === 'CHECKER', reason: ONLY('verify and post') }, SEND_BACK: { to: 'SENT_BACK', guard: c => c.role === 'CHECKER', reason: 'Only a Checker can reject.' } } },
    POSTED: { doc: 'In the ledger (journal, ledger, trial balance, audit trail).', final: true },
    SENT_BACK: { doc: 'Rejected by the checker; removed from the queue.', final: true },
  },
};
export type YearState = 'OPEN' | 'CLOSED';
export type YearEvent = 'CLOSE' | 'START_NEXT_YEAR' | 'RESTORE_OPEN' | 'RESTORE_CLOSED';
export interface YearCtx { role: Role; pending: number }
export const CAS_YEAR: MachineSpec<YearState, YearEvent, YearCtx> = {
  id: 'cas-year', doc: 'The accounting year: open for vouchers, then closed by a Checker (closing entries), then the next year opens with an opening entry. RESTORE_* is used when loading a saved or backed-up book.', initial: 'OPEN',
  states: {
    OPEN: { doc: 'Vouchers can be entered and posted.', on: { CLOSE: { to: 'CLOSED', guard: c => c.role === 'CHECKER' && c.pending === 0, reason: c => (c.role !== 'CHECKER' ? 'Only a Checker can close the year.' : 'Verify or reject all pending vouchers first.') }, RESTORE_OPEN: 'OPEN', RESTORE_CLOSED: 'CLOSED' }, blocked: { START_NEXT_YEAR: 'Close the year first.' } },
    CLOSED: { doc: 'Closing entries posted; no more vouchers this year.', on: { START_NEXT_YEAR: { to: 'OPEN', guard: c => c.role === 'CHECKER', reason: 'Only a Checker can start the next year.' }, RESTORE_OPEN: 'OPEN', RESTORE_CLOSED: 'CLOSED' }, blocked: { CLOSE: 'This year is already closed.' } },
  },
};

// ───────────────────────── AI tutor request ─────────────────────────
export type AskState = 'IDLE' | 'ASKING' | 'ANSWERED' | 'WITHHELD' | 'FAILED';
export type AskEvent = 'ASK' | 'RESOLVE' | 'WITHHOLD' | 'REJECT';
const ask = { to: 'ASKING', guard: (c: { hasQuestion: boolean }) => c.hasQuestion, reason: 'Type your question first.' } as const;
export const AI_ASK: MachineSpec<AskState, AskEvent, { hasQuestion: boolean }> = {
  id: 'ai-ask', doc: 'One question to the optional AI tutor. WITHHELD = the server refused to show a reply that contained a figure the engine did not supply. The core app never depends on this.', initial: 'IDLE',
  states: {
    IDLE: { doc: 'No question asked yet.', on: { ASK: ask } },
    ASKING: { doc: 'Waiting for the server (20 s timeout).', on: { RESOLVE: 'ANSWERED', WITHHOLD: 'WITHHELD', REJECT: 'FAILED' }, blocked: { ASK: 'Still thinking — one question at a time.' } },
    ANSWERED: { doc: 'Reply shown.', on: { ASK: ask } },
    WITHHELD: { doc: 'Reply withheld by the output guard; the student is told why.', on: { ASK: ask } },
    FAILED: { doc: 'Server unreachable or refused; the offline helper is still there.', on: { ASK: ask } },
  },
};

// ───────────────────────── A lab: run result ─────────────────────────
export type RunState = 'IDLE' | 'OK' | 'ERROR';
export const LAB_RUN: MachineSpec<RunState, 'RUN_OK' | 'RUN_ERROR' | 'RESET'> = {
  id: 'lab-run', doc: 'The result area of a lab: nothing yet, a result, or an input/engine error explained in words.', initial: 'IDLE',
  states: { IDLE: { doc: 'Not run yet.', on: { RUN_OK: 'OK', RUN_ERROR: 'ERROR' } }, OK: { doc: 'Result shown.', on: { RUN_OK: 'OK', RUN_ERROR: 'ERROR', RESET: 'IDLE' } }, ERROR: { doc: 'A message explains what to fix; the field is marked.', on: { RUN_OK: 'OK', RUN_ERROR: 'ERROR', RESET: 'IDLE' } } },
};

// ───────────────────────── Share issue lifecycle (domain) ─────────────────────────
export type ShareState = 'APPLICATION' | 'ALLOTMENT' | 'CALLS' | 'PAID' | 'ARREARS' | 'FORFEITED' | 'REISSUED';
export type ShareEvent = 'ALLOT' | 'CALL' | 'PAY_IN_FULL' | 'DEFAULT' | 'PAY_ARREARS' | 'FORFEIT' | 'REISSUE';
export const SHARE_LIFECYCLE: MachineSpec<ShareState, ShareEvent> = {
  id: 'share-lifecycle', doc: 'What can happen to an issue of shares: application → allotment → calls → paid, or unpaid → forfeited → re-issued. Syllabus limit: no interest on calls in arrears or advance.', initial: 'APPLICATION',
  states: {
    APPLICATION: { doc: 'Application money received.', on: { ALLOT: 'ALLOTMENT' } },
    ALLOTMENT: { doc: 'Shares allotted (pro-rata if over-subscribed); excess money adjusted or refunded.', on: { CALL: 'CALLS' } },
    CALLS: { doc: 'Call money demanded on the allotted shares.', on: { PAY_IN_FULL: 'PAID', DEFAULT: 'ARREARS' }, blocked: { FORFEIT: 'Shares can only be forfeited after a call was not paid.' } },
    PAID: { doc: 'Every instalment received.', final: true },
    ARREARS: { doc: 'Some shareholders did not pay a call (calls in arrears).', on: { PAY_ARREARS: 'PAID', FORFEIT: 'FORFEITED' }, blocked: { REISSUE: 'Shares can only be re-issued after they have been forfeited.' } },
    FORFEITED: { doc: 'Shares cancelled; amount received is kept in Share Forfeited A/c.', on: { REISSUE: 'REISSUED' } },
    REISSUED: { doc: 'Forfeited shares issued again; any gain goes to Capital Reserve.', final: true },
  },
};
export interface ShareFacts { readonly arrears: boolean; readonly forfeited: boolean; readonly reissued: boolean }
export type StageState = 'done' | 'skip' | 'issue';
/** Runs the share story through the machine (so an impossible story such as "re-issue without forfeiture" is refused) and returns the six lifecycle stages the lab draws. */
export function shareStages(f: ShareFacts): { name: string; state: StageState }[] {
  const m = new Machine(SHARE_LIFECYCLE), run = (e: ShareEvent) => { const r = m.send(e); if (!r.ok) throw new RangeError(r.reason); };
  run('ALLOT'); run('CALL');
  if (f.arrears) { run('DEFAULT'); if (f.forfeited) run('FORFEIT'); if (f.reissued) run('REISSUE'); }
  else { if (f.forfeited || f.reissued) throw new RangeError('Shares can only be forfeited after a call was not paid.'); run('PAY_IN_FULL'); }
  return [
    { name: 'Application', state: 'done' }, { name: 'Allotment', state: 'done' }, { name: 'Call', state: 'done' },
    { name: 'Payment status', state: f.arrears ? 'issue' : 'done' }, { name: 'Forfeiture', state: f.forfeited ? 'issue' : 'skip' }, { name: 'Re-issue', state: f.reissued ? 'done' : 'skip' },
  ];
}

// ───────────────────────── Daily Ledger Run: one short session a day ─────────────────────────
export type DailyRunState = 'WARMUP' | 'SPEED' | 'BOSS' | 'REWARD';
export type DailyRunEvent = 'NEXT' | 'AGAIN';
const ANSWER_FIRST = 'Answer this step first. A wrong answer still counts, and you will see the working.';
export const DAILY_RUN: MachineSpec<DailyRunState, DailyRunEvent, { answered: boolean }> = {
  id: 'daily-run', doc: 'The Daily Ledger Run: warm-up revision, a five-card speed round, one boss case, then the reward and a stop cue. Each step must be answered before moving on.', initial: 'WARMUP',
  states: {
    WARMUP: { doc: 'One revision question: the skill most overdue for review (or the recommended next skill).', on: { NEXT: { to: 'SPEED', guard: c => c.answered, reason: ANSWER_FIRST } }, blocked: { AGAIN: 'Finish this run first.' } },
    SPEED: { doc: 'Five debit/credit cards in a row; consecutive right answers build a combo.', on: { NEXT: { to: 'BOSS', guard: c => c.answered, reason: 'Answer all five cards first.' } }, blocked: { AGAIN: 'Finish this run first.' } },
    BOSS: { doc: 'One harder case: an Error Detective case (Class XI) or a Board-mode question (Class XII).', on: { NEXT: { to: 'REWARD', guard: c => c.answered, reason: ANSWER_FIRST } }, blocked: { AGAIN: 'Finish this run first.' } },
    REWARD: { doc: 'Run complete: XP gained, quests, streak, tomorrow’s focus, and a clear “done for today”.', on: { AGAIN: 'WARMUP' }, blocked: { NEXT: 'Today’s run is complete. Start one more round, or come back tomorrow.' } },
  },
};

// ───────────────────────── Mystery voucher (one per day, opens only after real work) ─────────────────────────
export type MysteryVoucherState = 'SEALED' | 'OPENED' | 'DONE';
export type MysteryVoucherEvent = 'OPEN' | 'ANSWER';
export const MYSTERY_VOUCHER: MachineSpec<MysteryVoucherState, MysteryVoucherEvent, { unlocked: boolean }> = {
  id: 'mystery-voucher', doc: 'Today’s mystery voucher: it opens only after a fully-right answer today; inside are one bonus question and a prize. Only the first answer counts.', initial: 'SEALED',
  states: {
    SEALED: { doc: 'The envelope is closed. It unlocks after any fully-right answer today.', on: { OPEN: { to: 'OPENED', guard: c => c.unlocked, reason: 'Get one answer fully right today first. The voucher opens only after real work.' } }, blocked: { ANSWER: 'Open the voucher first.' } },
    OPENED: { doc: 'Prize and bonus question are showing. One try only.', on: { ANSWER: 'DONE' }, blocked: { OPEN: 'The voucher is already open.' } },
    DONE: { doc: 'Answered: the prize is won (fully right) or not. A new voucher comes tomorrow.', final: true, on: {}, blocked: { OPEN: 'Today’s voucher is used. A new one appears tomorrow.', ANSWER: 'Today’s voucher is already answered. Only the first answer counts.' } },
  },
};

// ───────────────────────── Chapter boss (three Board questions, 70 % stamps the unit) ─────────────────────────
export type ChapterBossState = 'READY' | 'FIGHT' | 'RESULT';
export type ChapterBossEvent = 'START' | 'NEXT' | 'FINISH' | 'RETRY';
export const CHAPTER_BOSS: MachineSpec<ChapterBossState, ChapterBossEvent, { answered: boolean; last: boolean }> = {
  id: 'chapter-boss', doc: 'A chapter boss: three Board-mode questions from one unit (one each of RU, AP, AEC). At least 70 % of the marks stamps the unit.', initial: 'READY',
  states: {
    READY: { doc: 'The unit, the rules and the stamp status are shown.', on: { START: 'FIGHT' }, blocked: { NEXT: 'Start the fight first.', FINISH: 'Start the fight first.', RETRY: 'Start the fight first.' } },
    FIGHT: { doc: 'One question at a time; each must be answered (right or wrong) before the next.', on: { NEXT: { to: 'FIGHT', guard: c => c.answered && !c.last, reason: 'Answer this question first. A wrong answer still counts, and you will see the working.' }, FINISH: { to: 'RESULT', guard: c => c.answered && c.last, reason: 'Answer all three questions first.' } }, blocked: { START: 'This fight is already on.', RETRY: 'Finish this fight first.' } },
    RESULT: { doc: 'Marks, percentage and whether the unit is stamped. A retry brings three new questions.', on: { RETRY: 'FIGHT' }, blocked: { START: 'This fight is over. Try again for new questions.', NEXT: 'This fight is over. Try again for new questions.', FINISH: 'This fight is over. Try again for new questions.' } },
  },
};

// ───────────────────────── Accounting Escape Room (five locks, codes computed by the engine) ─────────────────────────
export type EscapeRoomState = 'LOCK1' | 'LOCK2' | 'LOCK3' | 'LOCK4' | 'LOCK5' | 'ESCAPED';
export type EscapeRoomEvent = 'UNLOCK';
const WRONG_CODE = 'That code does not open this lock. Check your working, read the hint if you need it, and try again.';
export const ESCAPE_ROOM: MachineSpec<EscapeRoomState, EscapeRoomEvent, { correct: boolean }> = {
  id: 'escape-room', doc: 'The Escape Room: five locks in order (journal, ledger, trial balance, suspense, final accounts). A lock opens only with the right code; wrong codes can be retried.', initial: 'LOCK1',
  states: {
    LOCK1: { doc: 'Journal lock: total of the entries in which Cash is debited.', on: { UNLOCK: { to: 'LOCK2', guard: c => c.correct, reason: WRONG_CODE } } },
    LOCK2: { doc: 'Ledger lock: closing balance of the Bank account.', on: { UNLOCK: { to: 'LOCK3', guard: c => c.correct, reason: WRONG_CODE } } },
    LOCK3: { doc: 'Trial balance lock: total of the debit column.', on: { UNLOCK: { to: 'LOCK4', guard: c => c.correct, reason: WRONG_CODE } } },
    LOCK4: { doc: 'Suspense lock: the difference one posting error put in Suspense.', on: { UNLOCK: { to: 'LOCK5', guard: c => c.correct, reason: WRONG_CODE } } },
    LOCK5: { doc: 'Final accounts lock: net profit for the month.', on: { UNLOCK: { to: 'ESCAPED', guard: c => c.correct, reason: WRONG_CODE } } },
    ESCAPED: { doc: 'All five locks open: the summary and a new room.', final: true, on: {}, blocked: { UNLOCK: 'You have already escaped. Start a new room for new numbers.' } },
  },
};

// ───────────────────────── Run Your Own Business: six months of the student's shop ─────────────────────────
export type BusinessState = 'DECIDE' | 'BOOK' | 'COUNT' | 'CLOSED';
export type BusinessEvent = 'CHOOSE' | 'POST' | 'NEXT_MONTH' | 'YEAR_END' | 'COUNT';
export const BUSINESS_STORY: MachineSpec<BusinessState, BusinessEvent, { correct: boolean; left: number; last: boolean }> = {
  id: 'business-story', doc: 'Run Your Own Business: each month the student takes a decision, then journalises every transaction it causes; after month five they count the closing stock and the engine prepares the final accounts.', initial: 'DECIDE',
  states: {
    DECIDE: { doc: 'A new month: the story and two choices.', on: { CHOOSE: 'BOOK' }, blocked: { POST: 'Take this month’s decision first.', NEXT_MONTH: 'Take this month’s decision first.', YEAR_END: 'Take this month’s decision first.' } },
    BOOK: {
      doc: 'Journalise the month’s transactions, one at a time.',
      on: {
        POST: { to: 'BOOK', guard: c => c.left > 0 && c.correct, reason: c => (c.left === 0 ? 'Every transaction of this month is posted.' : 'That entry is not right yet. Read the note and try again.') },
        NEXT_MONTH: { to: 'DECIDE', guard: c => c.left === 0 && !c.last, reason: c => (c.left > 0 ? `Post the ${c.left} remaining transaction${c.left > 1 ? 's' : ''} of this month first.` : 'This was the last month: go to the year end.') },
        YEAR_END: { to: 'COUNT', guard: c => c.left === 0 && c.last, reason: c => (c.left > 0 ? `Post the ${c.left} remaining transaction${c.left > 1 ? 's' : ''} of this month first.` : 'The year end comes after the last month.') },
      },
      blocked: { CHOOSE: 'This month’s decision is already taken.' },
    },
    COUNT: { doc: 'Count the notebooks left and value the closing stock at cost.', on: { COUNT: { to: 'CLOSED', guard: c => c.correct, reason: 'That is not the value of the closing stock. Notebooks left × cost price (₹40).' } } },
    CLOSED: { doc: 'The final accounts of the student’s own business.', final: true, on: {}, blocked: { COUNT: 'The stock is counted. Start a new business to play again.', POST: 'The books are closed.' } },
  },
};

// ───────────────────────── Class XII story arcs ─────────────────────────
export type StoryArcState = 'STEP' | 'SOLVED';
export type StoryArcEvent = 'ANSWER' | 'FINISH';
const WRONG_ARC = 'That is not the answer. Check your working, open the hint if you need it, and try again.';
export const STORY_ARC: MachineSpec<StoryArcState, StoryArcEvent, { correct: boolean; last: boolean }> = {
  id: 'story-arc', doc: 'A Class XII story arc: four steps in order; a step is passed only with the right answer (wrong answers can be retried); the right answer on the last step solves the story.', initial: 'STEP',
  states: {
    STEP: {
      doc: 'One step of the story: a task, a hint on request, an answer box.',
      on: {
        ANSWER: { to: 'STEP', guard: c => c.correct && !c.last, reason: c => (c.correct ? 'This is the last step: its answer solves the story.' : WRONG_ARC) },
        FINISH: { to: 'SOLVED', guard: c => c.correct && c.last, reason: c => (c.correct ? 'There are more steps before the end of the story.' : WRONG_ARC) },
      },
    },
    SOLVED: { doc: 'Every step answered: the summary, the working and a new story.', final: true, on: {}, blocked: { ANSWER: 'The story is solved. Start a new story for new numbers.', FINISH: 'The story is solved. Start a new story for new numbers.' } },
  },
};

// ───────────────────────── Exam countdown ─────────────────────────
export type ExamCountdownState = 'NO_DATE' | 'COUNTING';
export type ExamCountdownEvent = 'SET_DATE' | 'CLEAR' | 'LOG_SCORE';
/** `problem` is null when the date (or the self-marked score) being sent is usable, else the sentence to show. */
export const EXAM_COUNTDOWN: MachineSpec<ExamCountdownState, ExamCountdownEvent, { problem: string | null }> = {
  id: 'exam-countdown', doc: 'The exam countdown: the student enters the date of their first board paper (from the official date sheet); then the days left, one practice paper a week and self-marked scores. Nothing is counted toward mastery.', initial: 'NO_DATE',
  states: {
    NO_DATE: {
      doc: 'No exam date yet: the date box and a link to the official date sheet.',
      on: { SET_DATE: { to: 'COUNTING', guard: c => c.problem === null, reason: c => c.problem ?? '' } },
      blocked: { CLEAR: 'There is no exam date to clear.', LOG_SCORE: 'Set your exam date first; the weekly papers count down to it.' },
    },
    COUNTING: {
      doc: 'Days left, this week’s paper, the error-pattern report and the self-marked scores.',
      on: {
        SET_DATE: { to: 'COUNTING', guard: c => c.problem === null, reason: c => c.problem ?? '' },
        CLEAR: 'NO_DATE',
        LOG_SCORE: { to: 'COUNTING', guard: c => c.problem === null, reason: c => c.problem ?? '' },
      },
    },
  },
};

// ───────────────────────── League: anonymous class board ─────────────────────────
export type LeagueBoardState = 'EMPTY' | 'RANKED';
export type LeagueBoardEvent = 'ADD' | 'CLEAR';
/** `problem` is null when the pasted card(s) can go on the board, else the sentence to show. */
export const LEAGUE_BOARD: MachineSpec<LeagueBoardState, LeagueBoardEvent, { problem: string | null }> = {
  id: 'league-board', doc: 'The class league board on the teacher’s device: students’ league cards are pasted in (nothing is uploaded) and ranked by improvement over each student’s own last week.', initial: 'EMPTY',
  states: {
    EMPTY: { doc: 'No cards yet: a box to paste cards into.', on: { ADD: { to: 'RANKED', guard: c => c.problem === null, reason: c => c.problem ?? '' } }, blocked: { CLEAR: 'The board is already empty.' } },
    RANKED: { doc: 'The ranked board; more cards can be added, or the board cleared for a new week.', on: { ADD: { to: 'RANKED', guard: c => c.problem === null, reason: c => c.problem ?? '' }, CLEAR: 'EMPTY' } },
  },
};

// ───────────────────────── Practice accounting software ─────────────────────────
export type ErpBooksState = 'NO_COMPANY' | 'OPEN';
export type ErpBooksEvent = 'CREATE' | 'ADD_LEDGER' | 'ACCEPT' | 'SET_STOCK' | 'CLOSE_COMPANY';
const ERP_FIRST = 'Create the company first: its name and the first day of its financial year.';
/** `problem` is null when what is being sent (company, ledger, voucher, closing stock) is valid, else the sentence to show. */
export const ERP_BOOKS: MachineSpec<ErpBooksState, ErpBooksEvent, { problem: string | null }> = {
  id: 'erp-books', doc: 'The practice accounting software: a company is created, then ledgers (under groups) and vouchers are accepted only when valid; reports are always drawn by the engine from what was accepted.', initial: 'NO_COMPANY',
  states: {
    NO_COMPANY: {
      doc: 'No company yet: the create-company form, or a guided practice company.',
      on: { CREATE: { to: 'OPEN', guard: c => c.problem === null, reason: c => c.problem ?? '' } },
      blocked: { ADD_LEDGER: ERP_FIRST, ACCEPT: ERP_FIRST, SET_STOCK: ERP_FIRST, CLOSE_COMPANY: 'There is no company open.' },
    },
    OPEN: {
      doc: 'The company is open: create ledgers, enter vouchers, read the reports.',
      on: {
        ADD_LEDGER: { to: 'OPEN', guard: c => c.problem === null, reason: c => c.problem ?? '' },
        ACCEPT: { to: 'OPEN', guard: c => c.problem === null, reason: c => c.problem ?? '' },
        SET_STOCK: { to: 'OPEN', guard: c => c.problem === null, reason: c => c.problem ?? '' },
        CLOSE_COMPANY: 'NO_COMPANY',
      },
      blocked: { CREATE: 'A company is already open. Close it first to start another.' },
    },
  },
};

// ───────────────────────── Classroom TLM: teacher-led smartboard stage ─────────────────────────
export type TlmStageState = 'PREDICT' | 'REVEALED' | 'SUMMARY';
export type TlmStageEvent = 'REVEAL' | 'HIDE' | 'NEXT' | 'FINISH' | 'BACK' | 'RESTART';
export const TLM_STAGE: MachineSpec<TlmStageState, TlmStageEvent> = {
  id: 'tlm-stage', doc: 'The smartboard demonstration: the class predicts first, the teacher reveals, then moves on. The UI keeps the frame number; the machine decides what is allowed.', initial: 'PREDICT',
  states: {
    PREDICT: { doc: 'A transaction is shown; the class predicts the debit and credit before the answer appears.', on: { REVEAL: 'REVEALED', BACK: 'PREDICT' }, blocked: { NEXT: 'Let the class predict first, then reveal the answer.', FINISH: 'Reveal this answer before finishing.', HIDE: 'The answer is not showing yet.' } },
    REVEALED: { doc: 'The answer and the reason are on the board.', on: { HIDE: 'PREDICT', NEXT: 'PREDICT', FINISH: 'SUMMARY', BACK: 'PREDICT' }, blocked: { REVEAL: 'The answer is already showing.' } },
    SUMMARY: { doc: 'All frames shown; the ledger balances and the trial balance are on the board.', on: { RESTART: 'PREDICT', BACK: 'REVEALED' }, blocked: { REVEAL: 'Every answer has been revealed.', NEXT: 'That was the last frame — restart or go back.' } },
  },
};

/** Registry used by tests and by the generated documentation. */
// ───────────────────────── Flash cards ─────────────────────────
export type FlashState = 'FRONT' | 'BACK';
export type FlashEvent = 'FLIP' | 'MARK' | 'MOVE';
export const FLASH_CARD: MachineSpec<FlashState, FlashEvent> = {
  id: 'flash-card', doc: 'One flash card: try to answer, turn it over, then say whether you knew it.', initial: 'FRONT',
  states: {
    FRONT: { doc: 'Question showing.', on: { FLIP: 'BACK', MOVE: 'FRONT' }, blocked: { MARK: 'Turn the card over and compare your answer first.' } },
    BACK: { doc: 'Answer showing.', on: { FLIP: 'FRONT', MARK: 'BACK', MOVE: 'FRONT' } },
  },
};

// ───────────────────────── Tutor: the microphone ─────────────────────────
export const TUTOR_MIC: MachineSpec<'IDLE' | 'LISTENING', 'SPEAK' | 'END'> = {
  id: 'tutor-mic', doc: 'Voice input for the guide. The words go into the question box; nothing is asked until the learner presses Ask.', initial: 'IDLE',
  states: {
    IDLE: { doc: 'Microphone off.', on: { SPEAK: 'LISTENING' } },
    LISTENING: { doc: 'The browser is turning speech into text.', on: { END: 'IDLE' }, blocked: { SPEAK: 'Already listening.' } },
  },
};

// ───────────────────────── Peer study: record a 60-second explanation, and review a classmate's ─────────────────────────
export type RecorderState = 'EMPTY' | 'RECORDING' | 'READY' | 'SAVED';
export type RecorderEvent = 'START' | 'STOP' | 'CHOOSE' | 'DISCARD' | 'SAVE' | 'AGAIN';
export const PEER_RECORDER: MachineSpec<RecorderState, RecorderEvent, { blocks: number }> = {
  id: 'peer-recorder', doc: 'One explanation. SAVE is refused while the automatic filter has any reason to block it.', initial: 'EMPTY',
  states: {
    EMPTY: { doc: 'Nothing recorded yet.', on: { START: 'RECORDING', CHOOSE: 'READY' }, blocked: { SAVE: 'Record or choose a clip first.', STOP: 'Nothing is being recorded.' } },
    RECORDING: { doc: 'Camera or microphone is on; it stops by itself at 60 seconds.', on: { STOP: 'READY', DISCARD: 'EMPTY' }, blocked: { SAVE: 'Stop the recording first.' } },
    READY: { doc: 'A clip is waiting with its script.', on: { SAVE: { to: 'SAVED', guard: c => c.blocks === 0, reason: 'The filter has blocked this clip. Fix the reasons listed and try again.' }, DISCARD: 'EMPTY', CHOOSE: 'READY' } },
    SAVED: { doc: 'Kept on this device, waiting for a classmate to review it.', on: { AGAIN: 'EMPTY' }, blocked: { SAVE: 'Already saved.' } },
  },
};
export type PeerReviewState = 'OPEN' | 'DONE';
export interface PeerReviewCtx { watched: boolean; complete: boolean; own: boolean; named: boolean }
const reviewReady = (c: PeerReviewCtx) => c.watched && c.complete && c.named && !c.own;
const reviewWhy = (c: PeerReviewCtx) =>
  !c.named ? 'Type your name first.' : c.own ? 'You cannot review your own explanation. Ask a classmate.' : !c.watched ? 'Watch or listen to the whole clip first.' : 'Give a score on every line of the rubric.';
export const PEER_REVIEW: MachineSpec<PeerReviewState, 'SUBMIT', PeerReviewCtx> = {
  id: 'peer-review', doc: 'A classmate scores one clip on the fixed rubric. There is no comment box.', initial: 'OPEN',
  states: {
    OPEN: { doc: 'Watching and scoring.', on: { SUBMIT: { to: 'DONE', guard: reviewReady, reason: reviewWhy } } },
    DONE: { doc: 'The review is recorded and cannot be changed.', final: true, blocked: { SUBMIT: 'This clip is already reviewed.' } },
  },
};

// ───────────────────────── Weak-topic practice (find weak topics → 30 / 50 question set → results) ─────────────────────────
export type WeakPracticeState = 'CHOOSE' | 'PRACTISE' | 'RESULTS';
export type WeakPracticeEvent = 'START' | 'NEXT' | 'FINISH' | 'STOP' | 'AGAIN';
export interface WeakPracticeCtx { ready: boolean; answered: boolean; last: boolean }
const ANSWER_THIS = 'Answer this question first. A wrong answer still counts, and you will see the working.';
export const WEAK_PRACTICE: MachineSpec<WeakPracticeState, WeakPracticeEvent, WeakPracticeCtx> = {
  id: 'weak-practice', doc: 'Weak-topic practice: the weak topics found from the student’s answers, then a 30- or 50-question set (or the quick check) answered one question at a time, then the results by topic and band.', initial: 'CHOOSE',
  states: {
    CHOOSE: { doc: 'Weak topics are shown; the student picks a 30- or 50-question set, one topic, or the quick check.', on: { START: { to: 'PRACTISE', guard: c => c.ready, reason: 'There are no answers to work from yet — take the quick check first.' } }, blocked: { NEXT: 'Choose a set first.', FINISH: 'Choose a set first.', STOP: 'No set is running.' } },
    PRACTISE: {
      doc: 'One question at a time; each answer is recorded at once, so the weak-topic picture updates as the student works.',
      on: {
        NEXT: { to: 'PRACTISE', guard: c => c.answered && !c.last, reason: c => (c.answered ? 'That was the last question — see your results.' : ANSWER_THIS) },
        FINISH: { to: 'RESULTS', guard: c => c.answered && c.last, reason: c => (c.answered ? 'There are more questions in this set.' : ANSWER_THIS) },
        STOP: 'RESULTS',
      },
      blocked: { START: 'A set is already running — finish it or end it first.' },
    },
    RESULTS: { doc: 'Score by topic and by band, mastery before and after, and the topics to practise again.', on: { AGAIN: 'CHOOSE' }, blocked: { NEXT: 'This set is finished — start a new one.', FINISH: 'This set is finished — start a new one.' } },
  },
};

export type ChapterQuizState = 'ANSWERING' | 'CHECKED' | 'RESULTS';
export type ChapterQuizEvent = 'CHECK' | 'NEXT' | 'FINISH' | 'AGAIN';
export interface ChapterQuizCtx { chosen: boolean; last: boolean }
export const CHAPTER_QUIZ: MachineSpec<ChapterQuizState, ChapterQuizEvent, ChapterQuizCtx> = {
  id: 'chapter-quiz', doc: 'Chapter studio quiz: 25 questions, each answered with a confidence level (confidence-based marking), then the score, the calibration chart and the confident mistakes.', initial: 'ANSWERING',
  states: {
    ANSWERING: { doc: 'The student picks an option, then checks it by choosing how sure they are (sure, think so, guessing).', on: { CHECK: { to: 'CHECKED', guard: c => c.chosen, reason: 'Pick an option first, then say how sure you are.' } }, blocked: { NEXT: 'Check this answer first.', FINISH: 'Check this answer first.', AGAIN: 'The quiz is still running.' } },
    CHECKED: {
      doc: 'Right or wrong is shown with the marks for that confidence level and the reason.',
      on: { NEXT: { to: 'ANSWERING', guard: c => !c.last, reason: 'That was the last question — see your results.' }, FINISH: { to: 'RESULTS', guard: c => c.last, reason: 'There are more questions in this chapter.' } },
      blocked: { CHECK: 'Already checked — go to the next question.' },
    },
    RESULTS: { doc: 'Score, confidence-based marks, calibration by confidence level and the questions answered "sure" but wrong.', on: { AGAIN: 'ANSWERING' }, blocked: { CHECK: 'The quiz is finished — start again.', NEXT: 'The quiz is finished — start again.', FINISH: 'The quiz is finished — start again.' } },
  },
};

// ───────────────────────── Practice paper: the 3-hour clock ─────────────────────────
export type PaperTimerState = 'READY' | 'RUNNING' | 'PAUSED' | 'TIME_UP';
export type PaperTimerEvent = 'START' | 'PAUSE' | 'RESUME' | 'TICK' | 'EXPIRE' | 'RESET';
export const PAPER_TIMER: MachineSpec<PaperTimerState, PaperTimerEvent> = {
  id: 'paper-timer', doc: 'The exam clock on a practice paper: start, pause, resume, time up. The start time is kept on this device, so a reload does not reset the clock.', initial: 'READY',
  states: {
    READY: { doc: 'The clock has not started; the time plan per part is shown.', on: { START: 'RUNNING', RESET: 'READY' }, blocked: { PAUSE: 'The clock has not started yet.', RESUME: 'The clock has not started yet — press Start.' } },
    RUNNING: { doc: 'Counting down; the line under the clock says which part you should be on now.', on: { PAUSE: 'PAUSED', TICK: 'RUNNING', EXPIRE: 'TIME_UP', RESET: 'READY' }, blocked: { START: 'The clock is already running.', RESUME: 'The clock is already running.' } },
    PAUSED: { doc: 'Stopped for a break; paused time is not counted.', on: { RESUME: 'RUNNING', RESET: 'READY' }, blocked: { START: 'The clock is paused — press Resume.', PAUSE: 'Already paused.' } },
    TIME_UP: { doc: 'Three hours are over: put the pen down and mark the paper with the marking scheme.', on: { RESET: 'READY' }, blocked: { START: 'Time is up — press Reset to start again.', PAUSE: 'Time is up.', RESUME: 'Time is up — press Reset to start again.' } },
  },
};

export const MACHINES = [
  { spec: LEDGER_PLAYER, where: 'apps/web/src/pages/ledger.ts', kind: 'UI' }, { spec: PRACTICE_QUESTION, where: 'apps/web/src/pages/practice.ts', kind: 'UI' }, { spec: TRAINER_ROUND, where: 'apps/web/src/pages/trainer.ts', kind: 'UI' },
  { spec: TB_CRISIS, where: 'apps/web/src/pages/crisis.ts', kind: 'UI' },
  { spec: CARD_CHECK, where: 'apps/web/src/pages/cards.ts', kind: 'UI' }, { spec: ASYNC_RESOURCE, where: 'apps/web/src/async.ts (progress, rescue, assignment pages)', kind: 'UI' }, { spec: STORAGE, where: 'apps/web/src/store.ts', kind: 'UI' },
  { spec: APP_BOOT, where: 'apps/web/src/main.ts', kind: 'UI' }, { spec: NETWORK, where: 'apps/web/src/main.ts', kind: 'UI' }, { spec: CAS_VOUCHER, where: 'apps/web/src/pages/cas.ts', kind: 'UI' }, { spec: CAS_YEAR, where: 'apps/web/src/pages/cas.ts', kind: 'UI' },
  { spec: AI_ASK, where: 'apps/web/src/pages/tutor.ts', kind: 'UI' }, { spec: LAB_RUN, where: 'apps/web/src/pages/lab.ts', kind: 'UI' }, { spec: SHARE_LIFECYCLE, where: 'packages/curriculum/src/machines.ts → apps/web/src/labs/company.ts', kind: 'domain' },
  { spec: TLM_STAGE, where: 'apps/web/src/pages/tlm.ts', kind: 'UI' },
  { spec: DAILY_RUN, where: 'apps/web/src/pages/run.ts', kind: 'UI' },
  { spec: MYSTERY_VOUCHER, where: 'apps/web/src/pages/voucher.ts', kind: 'UI' },
  { spec: CHAPTER_BOSS, where: 'apps/web/src/pages/boss.ts', kind: 'UI' },
  { spec: ESCAPE_ROOM, where: 'apps/web/src/pages/escape.ts', kind: 'UI' },
  { spec: BUSINESS_STORY, where: 'apps/web/src/pages/business.ts', kind: 'UI' },
  { spec: STORY_ARC, where: 'apps/web/src/pages/arcs.ts', kind: 'UI' },
  { spec: EXAM_COUNTDOWN, where: 'apps/web/src/pages/countdown.ts', kind: 'UI' },
  { spec: LEAGUE_BOARD, where: 'apps/web/src/pages/league.ts', kind: 'UI' },
  { spec: ERP_BOOKS, where: 'apps/web/src/pages/erp.ts', kind: 'UI' },
  { spec: PEER_RECORDER, where: 'apps/web/src/pages/peer.ts', kind: 'UI' },
  { spec: PEER_REVIEW, where: 'apps/web/src/pages/peer.ts', kind: 'UI' },
  { spec: WEAK_PRACTICE, where: 'apps/web/src/pages/weak.ts', kind: 'UI' },
  { spec: CHAPTER_QUIZ, where: 'apps/web/src/pages/chapters.ts', kind: 'UI' },
  { spec: PAPER_TIMER, where: 'apps/web/src/pages/paper.ts', kind: 'UI' },
  { spec: TUTOR_MIC, where: 'apps/web/src/coach/ui.ts', kind: 'UI' },
  { spec: FLASH_CARD, where: 'apps/web/src/pages/map.ts', kind: 'UI' },
] as const;

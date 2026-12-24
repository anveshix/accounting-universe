import { describe, expect, it } from 'vitest';
import { readFileSync, writeFileSync } from 'node:fs';
import { Machine, toMermaid, validateSpec, targetsOf, type MachineSpec } from '../../engine/src';
import { CHAPTER_QUIZ, ERP_BOOKS, LEAGUE_BOARD, EXAM_COUNTDOWN, STORY_ARC, BUSINESS_STORY, ESCAPE_ROOM, CHAPTER_BOSS, MYSTERY_VOUCHER, DAILY_RUN, TLM_STAGE, AI_ASK, ASYNC_RESOURCE, CARD_CHECK, CAS_VOUCHER, CAS_YEAR, LAB_RUN, LEDGER_PLAYER, MACHINES, NETWORK, PRACTICE_QUESTION, SHARE_LIFECYCLE, STORAGE, TRAINER_ROUND, shareStages, type QuestionCtx } from '../src';

describe('every machine in the registry', () => {
  it('is well-formed: known targets, reachable states, no dead ends, documented', () => { for (const { spec } of MACHINES) expect(validateSpec(spec as MachineSpec<string, string, unknown>), spec.id).toEqual([]); });
  it('has a unique id', () => { expect(new Set(MACHINES.map(m => m.spec.id)).size).toBe(MACHINES.length); });
  it('random event walks never leave the declared states, and a refused event never changes state', () => {
    let seed = 99; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
    const ctxFor: Record<string, () => unknown> = {
      'practice-question': () => ({ mode: (['BEGINNER', 'PRACTICE', 'BOARD'] as const)[Math.floor(rnd() * 3)], hintsLeft: Math.floor(rnd() * 3), stepsLeft: Math.floor(rnd() * 3) }),
      'trainer-round': () => ({ hasBoth: rnd() < 0.5 }), 'tb-crisis': () => ({ lives: Math.floor(rnd() * 4) }), 'card-check': () => ({ hasChoice: rnd() < 0.5 }), 'ai-ask': () => ({ hasQuestion: rnd() < 0.5 }), 'daily-run': () => ({ answered: rnd() < 0.5 }), 'mystery-voucher': () => ({ unlocked: rnd() < 0.5 }), 'chapter-boss': () => ({ answered: rnd() < 0.5, last: rnd() < 0.5 }), 'escape-room': () => ({ correct: rnd() < 0.5 }), 'story-arc': () => ({ correct: rnd() < 0.5, last: rnd() < 0.3 }), 'exam-countdown': () => ({ problem: rnd() < 0.5 ? null : 'The exam date must be after today.' }), 'league-board': () => ({ problem: rnd() < 0.5 ? null : 'That is not a league card.' }), 'erp-books': () => ({ problem: rnd() < 0.5 ? null : 'The voucher does not balance.' }), 'business-story': () => ({ correct: rnd() < 0.5, left: Math.floor(rnd() * 3), last: rnd() < 0.3 }),
      'peer-recorder': () => ({ blocks: Math.floor(rnd() * 2) }), 'peer-review': () => ({ watched: rnd() < 0.7, complete: rnd() < 0.7, own: rnd() < 0.3, named: rnd() < 0.7 }),
      'cas-voucher': () => ({ role: (['ACCOUNTANT', 'CHECKER', 'VIEWER'] as const)[Math.floor(rnd() * 3)], yearClosed: rnd() < 0.3 }),
      'cas-year': () => ({ role: (['ACCOUNTANT', 'CHECKER', 'VIEWER'] as const)[Math.floor(rnd() * 3)], pending: Math.floor(rnd() * 3) }),
      'weak-practice': () => ({ ready: rnd() < 0.5, answered: rnd() < 0.5, last: rnd() < 0.5 }),
      'chapter-quiz': () => ({ chosen: rnd() < 0.5, last: rnd() < 0.5 }),
    };
    for (const { spec } of MACHINES) {
      const s = spec as MachineSpec<string, string, unknown>, names = Object.keys(s.states), events = [...new Set(names.flatMap(n => targetsOf(s.states[n]!).map(t => t.event)))];
      const m = new Machine(s, undefined as unknown);
      for (let i = 0; i < 3000; i++) {
        if (ctxFor[s.id]) m.ctx = ctxFor[s.id]!();
        const before = m.state, r = m.send(events[Math.floor(rnd() * events.length)]!);
        expect(names, s.id).toContain(m.state); if (!r.ok) { expect(m.state, s.id).toBe(before); expect(r.reason, `${s.id}: refusal without a reason`).toBeTruthy(); }
      }
    }
  });
});

describe('ledger player', () => {
  it('the story: play → ticks → done → finished; Play is refused with a clear reason; Replay works', () => {
    const m = new Machine(LEDGER_PLAYER);
    expect(m.send('PLAY').to).toBe('PLAYING'); m.send('TICK'); m.send('TICK'); expect(m.send('DONE').to).toBe('FINISHED');
    expect(m.why('PLAY')).toBe('The story is finished — press Replay or Reset.'); expect(m.why('STEP')).toMatch(/finished/);
    expect(m.send('REPLAY').to).toBe('PLAYING'); expect(m.send('RESET').to).toBe('IDLE');
  });
  it('a manual Step while playing pauses playback (as before); pausing when idle is refused', () => {
    const m = new Machine(LEDGER_PLAYER); expect(m.why('PAUSE')).toBe('Nothing is playing yet.');
    m.send('PLAY'); expect(m.send('STEP').to).toBe('PAUSED'); expect(m.send('PLAY').to).toBe('PLAYING');
  });
  it('DISPOSE is possible from every live state and then nothing else is (the timer-leak fix)', () => {
    for (const path of [[], ['PLAY'], ['PLAY', 'PAUSE'], ['PLAY', 'DONE']] as const) {
      const m = new Machine(LEDGER_PLAYER); path.forEach(e => m.send(e)); expect(m.send('DISPOSE').to).toBe('DISPOSED'); expect(m.isFinal()).toBe(true);
      for (const e of ['PLAY', 'STEP', 'TICK', 'REPLAY'] as const) expect(m.can(e)).toBe(false);
    }
  });
});

describe('practice question', () => {
  const ctx = (o: Partial<QuestionCtx> = {}): QuestionCtx => ({ mode: 'PRACTICE', hintsLeft: 2, stepsLeft: 3, ...o });
  it('beginner: a wrong answer can be retried; the final answer ends it and can never be recorded twice', () => {
    const m = new Machine(PRACTICE_QUESTION, ctx({ mode: 'BEGINNER' }));
    expect(m.send('SUBMIT_PARTIAL').to).toBe('RETRYING'); expect(m.send('SUBMIT_PARTIAL').to).toBe('RETRYING'); expect(m.send('SUBMIT_FINAL').to).toBe('SUBMITTED');
    const again = m.send('SUBMIT_FINAL'); expect(again.ok).toBe(false); expect(again.reason).toMatch(/Already checked/);
    expect(m.why('HINT')).toBe('The full working is already shown.'); expect(m.send('NEXT').to).toBe('ANSWERING');
  });
  it('hints: not in Board mode, not when used up; steps: Beginner only', () => {
    expect(new Machine(PRACTICE_QUESTION, ctx({ mode: 'BOARD' })).why('HINT')).toBe('Hints are off in Board mode (exam conditions).');
    expect(new Machine(PRACTICE_QUESTION, ctx({ hintsLeft: 0 })).why('HINT')).toBe('No more hints for this question.');
    expect(new Machine(PRACTICE_QUESTION, ctx()).why('STEP_SHOW')).toBe('Step-by-step help is only in Beginner mode.');
    expect(new Machine(PRACTICE_QUESTION, ctx({ mode: 'BEGINNER', stepsLeft: 0 })).why('STEP_SHOW')).toBe('You have seen every step.');
    expect(new Machine(PRACTICE_QUESTION, ctx()).can('HINT')).toBe(true);
  });
  it('non-beginner modes have no RETRYING path that the UI uses, but the spec stays permissive (the UI decides when a wrong answer ends the question)', () => {
    const m = new Machine(PRACTICE_QUESTION, ctx()); expect(m.send('SUBMIT_FINAL').to).toBe('SUBMITTED');
  });
});

describe('trainer, card check, ai ask, lab run', () => {
  it('trainer: needs both accounts; one answer per question; finish and play again', () => {
    const m = new Machine(TRAINER_ROUND, { hasBoth: false }); expect(m.why('ANSWER')).toBe('Choose an account for both the debit and the credit side.');
    m.ctx.hasBoth = true; m.send('ANSWER'); expect(m.why('ANSWER')).toMatch(/Already answered/); m.send('FINISH'); expect(m.send('AGAIN').to).toBe('ASKING');
  });
  it('card check: choose first; locked after', () => {
    const m = new Machine(CARD_CHECK, { hasChoice: false }); expect(m.why('ANSWER')).toBe('Choose an answer first.'); m.ctx.hasChoice = true; m.send('ANSWER'); expect(m.why('ANSWER')).toBe('Already answered.');
  });
  it('ai ask: a question is required; one at a time; every outcome allows asking again', () => {
    const m = new Machine(AI_ASK, { hasQuestion: false }); expect(m.why('ASK')).toBe('Type your question first.'); m.ctx.hasQuestion = true;
    m.send('ASK'); expect(m.why('ASK')).toBe('Still thinking — one question at a time.');
    for (const e of ['RESOLVE', 'WITHHOLD', 'REJECT'] as const) { const x = new Machine(AI_ASK, { hasQuestion: true }); x.send('ASK'); x.send(e); expect(x.can('ASK'), e).toBe(true); }
  });
  it('lab run: ok ↔ error freely, reset to idle', () => { const m = new Machine(LAB_RUN); m.send('RUN_ERROR'); m.send('RUN_OK'); expect(m.state).toBe('OK'); expect(m.send('RESET').to).toBe('IDLE'); });
});

describe('async resource, storage, boot, network', () => {
  it('async: loading → ready; failure offers retry; late results after leaving are refused', () => {
    const m = new Machine(ASYNC_RESOURCE); m.send('LOAD'); m.send('REJECT'); expect(m.can('RETRY')).toBe(true); m.send('RETRY'); m.send('DISPOSE'); expect(m.send('RESOLVE').ok).toBe(false);
    const ok = new Machine(ASYNC_RESOURCE); ok.send('LOAD'); ok.send('RESOLVE'); expect(ok.send('RELOAD').to).toBe('LOADING');
  });
  it('storage: opened → indexeddb → degraded on a failed write; unavailable → memory (both are final and flagged for a banner)', () => {
    const a = new Machine(STORAGE); a.send('OPENED'); expect(a.state).toBe('INDEXEDDB'); a.send('WRITE_FAILED'); expect(a.state).toBe('DEGRADED'); expect(a.isFinal()).toBe(true);
    const b = new Machine(STORAGE); b.send('UNAVAILABLE'); expect(b.state).toBe('MEMORY');
  });
  it('network toggles', () => { const m = new Machine(NETWORK); m.send('WENT_OFFLINE'); expect(m.state).toBe('OFFLINE'); m.send('WENT_ONLINE'); expect(m.state).toBe('ONLINE'); });
});

describe('Computerised Accounting Simulator machines — the exact messages the UI shows', () => {
  it('voucher: only an Accountant enters, only a Checker verifies or sends back, and not in a closed year', () => {
    const m = new Machine(CAS_VOUCHER, { role: 'VIEWER', yearClosed: false });
    expect(m.why('SAVE')).toBe('Your role cannot enter vouchers. Switch to Accountant.');
    m.ctx.role = 'ACCOUNTANT'; m.ctx.yearClosed = true; expect(m.why('SAVE')).toBe('The year is closed. Start the next year before entering vouchers.');
    m.ctx.yearClosed = false; expect(m.send('SAVE').to).toBe('PENDING');
    expect(m.why('VERIFY')).toBe('Only a Checker can verify and post. Switch role.'); expect(m.why('SEND_BACK')).toBe('Only a Checker can reject.');
    m.ctx.role = 'CHECKER'; expect(m.send('VERIFY').to).toBe('POSTED'); expect(m.isFinal()).toBe(true);
  });
  it('year: close needs a Checker and an empty queue; then it cannot be closed twice; next year needs a Checker', () => {
    const y = new Machine(CAS_YEAR, { role: 'ACCOUNTANT', pending: 0 });
    expect(y.why('CLOSE')).toBe('Only a Checker can close the year.'); y.ctx.role = 'CHECKER'; y.ctx.pending = 2; expect(y.why('CLOSE')).toBe('Verify or reject all pending vouchers first.');
    expect(y.why('START_NEXT_YEAR')).toBe('Close the year first.'); y.ctx.pending = 0; expect(y.send('CLOSE').to).toBe('CLOSED');
    expect(y.why('CLOSE')).toBe('This year is already closed.'); y.ctx.role = 'VIEWER'; expect(y.why('START_NEXT_YEAR')).toBe('Only a Checker can start the next year.');
    y.ctx.role = 'CHECKER'; expect(y.send('START_NEXT_YEAR').to).toBe('OPEN');
  });
  it('restoring a saved book can land in either state from either state', () => {
    for (const from of [[], ['CLOSE']] as const) for (const e of ['RESTORE_OPEN', 'RESTORE_CLOSED'] as const) { const y = new Machine(CAS_YEAR, { role: 'CHECKER', pending: 0 }); from.forEach(x => y.send(x)); expect(y.can(e)).toBe(true); }
  });
});

describe('share lifecycle (domain) — stages drawn by the Share Capital lab', () => {
  it('fully paid', () => { expect(shareStages({ arrears: false, forfeited: false, reissued: false }).map(s => s.state)).toEqual(['done', 'done', 'done', 'done', 'skip', 'skip']); });
  it('arrears only', () => { expect(shareStages({ arrears: true, forfeited: false, reissued: false }).map(s => s.state)).toEqual(['done', 'done', 'done', 'issue', 'skip', 'skip']); });
  it('arrears → forfeited', () => { expect(shareStages({ arrears: true, forfeited: true, reissued: false }).map(s => s.state)).toEqual(['done', 'done', 'done', 'issue', 'issue', 'skip']); });
  it('arrears → forfeited → re-issued', () => { expect(shareStages({ arrears: true, forfeited: true, reissued: true }).map(s => s.state)).toEqual(['done', 'done', 'done', 'issue', 'issue', 'done']); });
  it('impossible stories are refused', () => {
    expect(() => shareStages({ arrears: false, forfeited: true, reissued: false })).toThrow(/after a call was not paid/);
    expect(() => shareStages({ arrears: true, forfeited: false, reissued: true })).toThrow();       // cannot re-issue what was never forfeited
  });
  it('the machine itself matches the syllabus story', () => { expect(Object.keys(SHARE_LIFECYCLE.states)).toEqual(['APPLICATION', 'ALLOTMENT', 'CALLS', 'PAID', 'ARREARS', 'FORFEITED', 'REISSUED']); });
});

// ───────── generated documentation: docs/STATE_MACHINES.md stays in step with the specs ─────────
const DOC = new URL('../../../docs/STATE_MACHINES.md', import.meta.url), BEGIN = '<!-- BEGIN GENERATED -->', END = '<!-- END GENERATED -->';
export function generate(): string {
  const parts: string[] = [];
  for (const { spec, where, kind } of MACHINES) {
    const s = spec as MachineSpec<string, string, unknown>;
    parts.push(`### \`${s.id}\` — ${kind === 'domain' ? 'domain' : 'UI'}\n\n${s.doc}\n\nImplemented in: \`${where}\`\n\n\`\`\`mermaid\n${toMermaid(s)}\n\`\`\`\n`);
    parts.push(`| State | Meaning | Events |\n|---|---|---|\n${Object.entries(s.states).map(([n, st]) => `| \`${n}\`${st.final ? ' (final)' : ''} | ${st.doc ?? ''} | ${targetsOf(st).map(t => `\`${t.event}\`→\`${t.to}\`${t.guarded ? ' ⚑' : ''}`).join(', ') || '—'} |`).join('\n')}\n`);
  }
  return parts.join('\n');
}
describe('docs/STATE_MACHINES.md', () => {
  it('is generated from the specs (run `UPDATE_DOCS=1 npx vitest run test/machines.test.ts` to refresh it)', () => {
    const file = readFileSync(DOC, 'utf8'), a = file.indexOf(BEGIN), b = file.indexOf(END);
    expect(a).toBeGreaterThan(-1); expect(b).toBeGreaterThan(a);
    const next = file.slice(0, a + BEGIN.length) + '\n\n' + generate() + '\n' + file.slice(b);
    if (process.env.UPDATE_DOCS === '1') writeFileSync(DOC, next);
    else expect(file, 'docs/STATE_MACHINES.md is out of date — run UPDATE_DOCS=1 npx vitest run test/machines.test.ts').toBe(next);
  });
  it('smartboard stage: predict first, then reveal, then move on; refusals explain themselves', () => {
    const m = new Machine(TLM_STAGE);
    expect(m.why('NEXT')).toMatch(/predict first/); expect(m.send('REVEAL').to).toBe('REVEALED');
    expect(m.why('REVEAL')).toBe('The answer is already showing.'); expect(m.send('HIDE').to).toBe('PREDICT');
    m.send('REVEAL'); expect(m.send('FINISH').to).toBe('SUMMARY'); expect(m.why('NEXT')).toMatch(/last frame/);
    expect(m.send('BACK').to).toBe('REVEALED'); m.send('FINISH'); expect(m.send('RESTART').to).toBe('PREDICT');
  });
  it('daily run: every step must be answered before moving on; the reward step offers one more round', () => {
    const m = new Machine(DAILY_RUN, { answered: false });
    expect(m.why('NEXT')).toMatch(/Answer this step first/); expect(m.send('NEXT').ok).toBe(false); expect(m.state).toBe('WARMUP');
    m.ctx.answered = true; expect(m.send('NEXT').to).toBe('SPEED');
    m.ctx.answered = false; expect(m.why('NEXT')).toBe('Answer all five cards first.');
    m.ctx.answered = true; m.send('NEXT'); expect(m.send('NEXT').to).toBe('REWARD');
    expect(m.why('NEXT')).toMatch(/complete/); expect(m.send('AGAIN').to).toBe('WARMUP');
  });
  it('mystery voucher: stays sealed until a fully-right answer today; one answer only', () => {
    const m = new Machine(MYSTERY_VOUCHER, { unlocked: false });
    expect(m.send('OPEN').ok).toBe(false); expect(m.why('OPEN')).toMatch(/fully right today first/); expect(m.why('ANSWER')).toBe('Open the voucher first.');
    m.ctx.unlocked = true; expect(m.send('OPEN').to).toBe('OPENED'); expect(m.send('ANSWER').to).toBe('DONE');
    expect(m.why('ANSWER')).toMatch(/Only the first answer counts/); expect(m.why('OPEN')).toMatch(/tomorrow/);
  });
  it('escape room: a wrong code is refused with a sentence and can be retried; five right codes escape', () => {
    const m = new Machine(ESCAPE_ROOM, { correct: false });
    expect(m.send('UNLOCK').ok).toBe(false); expect(m.why('UNLOCK')).toMatch(/does not open this lock/); expect(m.state).toBe('LOCK1');
    m.ctx.correct = true; for (const s of ['LOCK2', 'LOCK3', 'LOCK4', 'LOCK5', 'ESCAPED']) expect(m.send('UNLOCK').to).toBe(s);
    expect(m.why('UNLOCK')).toMatch(/already escaped/);
  });
  it('business story: decide, post every entry, then next month or year end; wrong entries and stock are refused', () => {
    const m = new Machine(BUSINESS_STORY, { correct: false, left: 2, last: false });
    expect(m.why('POST')).toMatch(/decision first/); expect(m.send('CHOOSE').to).toBe('BOOK');
    expect(m.send('POST').ok).toBe(false); expect(m.why('NEXT_MONTH')).toMatch(/2 remaining transactions/);
    m.ctx.correct = true; expect(m.send('POST').to).toBe('BOOK'); m.ctx.left = 0;
    expect(m.why('YEAR_END')).toMatch(/after the last month/); expect(m.send('NEXT_MONTH').to).toBe('DECIDE');
    m.send('CHOOSE'); m.ctx.last = true; expect(m.why('NEXT_MONTH')).toMatch(/last month/); expect(m.send('YEAR_END').to).toBe('COUNT');
    m.ctx.correct = false; expect(m.why('COUNT')).toMatch(/Notebooks left/); m.ctx.correct = true; expect(m.send('COUNT').to).toBe('CLOSED');
  });
  it('story arc: a wrong answer is refused and retried; the last step finishes; a solved story refuses more answers', () => {
    const m = new Machine(STORY_ARC, { correct: false, last: false });
    expect(m.send('ANSWER').ok).toBe(false); expect(m.why('ANSWER')).toMatch(/not the answer/);
    m.ctx.correct = true; expect(m.why('FINISH')).toMatch(/more steps/); expect(m.send('ANSWER').to).toBe('STEP');
    m.ctx.last = true; expect(m.why('ANSWER')).toMatch(/last step/); expect(m.send('FINISH').to).toBe('SOLVED');
    expect(m.why('ANSWER')).toMatch(/already|solved/);
  });
  it('exam countdown: a bad date is refused with its sentence; scores only after a date; clearing goes back', () => {
    const m = new Machine(EXAM_COUNTDOWN, { problem: 'The exam date must be after today.' as string | null });
    expect(m.why('LOG_SCORE')).toMatch(/exam date first/); expect(m.why('CLEAR')).toMatch(/no exam date/);
    expect(m.send('SET_DATE').ok).toBe(false); expect(m.why('SET_DATE')).toBe('The exam date must be after today.');
    m.ctx.problem = null; expect(m.send('SET_DATE').to).toBe('COUNTING');
    m.ctx.problem = 'The paper is out of 80, so you cannot score more than 80.'; expect(m.send('LOG_SCORE').ok).toBe(false); expect(m.state).toBe('COUNTING');
    m.ctx.problem = null; expect(m.send('LOG_SCORE').to).toBe('COUNTING'); expect(m.send('CLEAR').to).toBe('NO_DATE');
  });
  it('league board: a bad card is refused with its sentence; good cards rank; the board can be cleared', () => {
    const m = new Machine(LEAGUE_BOARD, { problem: 'That is not a league card.' as string | null });
    expect(m.why('CLEAR')).toMatch(/already empty/); expect(m.send('ADD').ok).toBe(false); expect(m.why('ADD')).toBe('That is not a league card.');
    m.ctx.problem = null; expect(m.send('ADD').to).toBe('RANKED'); expect(m.send('ADD').to).toBe('RANKED'); expect(m.send('CLEAR').to).toBe('EMPTY');
  });
  it('practice software: nothing before a company; invalid ledgers and vouchers refused with their sentence; closing returns to start', () => {
    const m = new Machine(ERP_BOOKS, { problem: null as string | null });
    expect(m.why('ACCEPT')).toMatch(/Create the company first/); expect(m.why('CLOSE_COMPANY')).toMatch(/no company/);
    expect(m.send('CREATE').to).toBe('OPEN'); expect(m.why('CREATE')).toMatch(/already open/);
    m.ctx.problem = 'The voucher does not balance.'; expect(m.send('ACCEPT').ok).toBe(false); expect(m.why('ACCEPT')).toBe('The voucher does not balance.');
    m.ctx.problem = null; expect(m.send('ADD_LEDGER').to).toBe('OPEN'); expect(m.send('ACCEPT').to).toBe('OPEN'); expect(m.send('SET_STOCK').to).toBe('OPEN');
    expect(m.send('CLOSE_COMPANY').to).toBe('NO_COMPANY');
  });
  it('chapter boss: answer each question before the next; finish only on the last; retry gives a new fight', () => {
    const m = new Machine(CHAPTER_BOSS, { answered: false, last: false });
    expect(m.why('NEXT')).toBe('Start the fight first.'); expect(m.send('START').to).toBe('FIGHT');
    expect(m.send('NEXT').ok).toBe(false); expect(m.why('NEXT')).toMatch(/Answer this question first/);
    m.ctx.answered = true; expect(m.send('NEXT').to).toBe('FIGHT'); expect(m.send('FINISH').ok).toBe(false);
    m.ctx.last = true; expect(m.send('NEXT').ok).toBe(false); expect(m.send('FINISH').to).toBe('RESULT');
    expect(m.why('FINISH')).toMatch(/fight is over/); expect(m.send('RETRY').to).toBe('FIGHT');
  });
});

describe('chapter quiz', () => {
  it('needs an option before CHECK, then moves to the next question or the results', () => {
    const m = new Machine(CHAPTER_QUIZ, { chosen: false, last: false });
    expect(m.send('CHECK').reason).toBe('Pick an option first, then say how sure you are.');
    m.ctx.chosen = true;
    expect(m.send('CHECK').to).toBe('CHECKED');
    expect(m.why('FINISH')).toBe('There are more questions in this chapter.');
    expect(m.send('NEXT').to).toBe('ANSWERING');
    m.ctx.last = true;
    m.send('CHECK');
    expect(m.send('FINISH').to).toBe('RESULTS');
    expect(m.send('AGAIN').to).toBe('ANSWERING');
  });
});

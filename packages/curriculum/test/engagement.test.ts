import { describe, expect, it } from 'vitest';
import { COMBO_CAP, QUEST_XP, computeRewards, questClause, questsFor, rewardDelta, type Attempt } from '../src';

const DAY = 86400000,
  MIN = 60000,
  T0 = Date.UTC(2026, 0, 10, 6); // 06:00 UTC, so +minutes stay on the same UTC day
const at = (o: Partial<Attempt> = {}): Attempt => ({
  t: T0,
  skill: 's',
  clause: 'XI.2.journal',
  seed: 1,
  mode: 'BEGINNER',
  marks: 1,
  outOf: 1,
  hintsUsed: 1,
  mistakes: [],
  correctParts: 1,
  parts: 1,
  ...o,
});
// hintsUsed 1 => base XP per answer = 20 - 2 = 18, no perfect bonus (keeps the arithmetic below easy to check by hand)
const R = (attempts: Attempt[], now = T0 + 12 * 60 * MIN) => computeRewards({ attempts, seen: [], now, tzOffsetMin: 0 });

describe('combo meter', () => {
  it('hand-worked: 3 right answers 1 minute apart = 18 + (18+1) + (18+2) = 57 (no quest finished: 3 < 5 answers, 0 hint-free)', () => {
    const r = R([at(), at({ t: T0 + MIN }), at({ t: T0 + 2 * MIN })]);
    expect(r.combo).toBe(3);
    expect(r.xp).toBe(57);
  });
  it('a wrong answer resets the combo and never subtracts XP; a 16-minute pause also resets it', () => {
    expect(R([at(), at({ t: T0 + MIN, marks: 0 }), at({ t: T0 + 2 * MIN })]).combo).toBe(1);
    expect(R([at(), at({ t: T0 + MIN, marks: 0 })]).xp).toBe(18);
    expect(R([at(), at({ t: T0 + 16 * MIN })]).combo).toBe(1);
  });
  it(`the bonus is capped at +${COMBO_CAP} per answer`, () => {
    const a = Array.from({ length: 10 }, (_, k) => at({ t: T0 + k * MIN, clause: `XI.9.x${k}` }));
    // 10 answers: bonuses 0,1,2,3,4,5,5,5,5,5 = 35; base 10 x 18 = 180; quest "answer 5" done = +10
    expect(R(a).xp).toBe(180 + 35 + QUEST_XP);
    expect(R(a).bestCombo).toBe(10);
  });
});

describe('streak freeze', () => {
  const day = (n: number) => at({ t: T0 + n * DAY, clause: `XI.9.d${n}` });
  it('7 days in a row earns one freeze; one missed day is then bridged and the streak continues', () => {
    const seven = [0, 1, 2, 3, 4, 5, 6].map(day);
    expect(R(seven, T0 + 6 * DAY).freezes).toBe(1);
    const r = R([...seven, day(8)], T0 + 8 * DAY); // day 7 missed
    expect(r).toMatchObject({ streak: 8, freezesUsed: 1, freezes: 0 });
  });
  it('without a freeze a missed day breaks the streak (old behaviour kept)', () => {
    expect(R([day(0), day(1), day(3)], T0 + 3 * DAY)).toMatchObject({ streak: 1, freezesUsed: 0 });
  });
  it('a banked freeze keeps the streak alive for one extra day, and says so', () => {
    const seven = [0, 1, 2, 3, 4, 5, 6].map(day);
    expect(R(seven, T0 + 8 * DAY)).toMatchObject({ streak: 7, freezeProtecting: true });
    expect(R(seven, T0 + 9 * DAY).streak).toBe(0);
  });
  it('two missed days are never bridged', () => {
    const seven = [0, 1, 2, 3, 4, 5, 6].map(day);
    expect(R([...seven, day(9)], T0 + 9 * DAY).streak).toBe(1);
  });
  it('at most two freezes are banked', () => {
    const many = Array.from({ length: 28 }, (_, n) => day(n));
    expect(R(many, T0 + 27 * DAY).freezes).toBe(2);
  });
});

describe('daily quests', () => {
  it('weak clause = lowest recent accuracy under 60 % among clauses answered twice', () => {
    const prior = [
      at({ clause: 'XI.2.brs', marks: 0 }),
      at({ clause: 'XI.2.brs', marks: 1 }),
      at({ clause: 'XI.2.ledger', marks: 0 }),
      at({ clause: 'XI.2.ledger', marks: 0 }),
      at({ clause: 'XI.2.tb' }),
    ];
    expect(questClause(prior)).toEqual({ clause: 'XI.2.ledger', why: 'weak' });
    expect(questClause([])).toEqual({ clause: 'XI.2.rules', why: 'start' });
    expect(questClause([at({ clause: 'XI.2.tb', t: 1 }), at({ clause: 'XI.2.brs', t: 2 })])).toEqual({ clause: 'XI.2.tb', why: 'stale' });
  });
  it('progress counts only today; each quest pays once, at the answer that completes it', () => {
    const q = questsFor([], [at({ clause: 'XI.2.rules', hintsUsed: 0 }), at({ clause: 'XI.2.rules', hintsUsed: 0, t: T0 + 20 * MIN }), at({ t: T0 + 40 * MIN, hintsUsed: 0 })]);
    expect(q.map(x => [x.id, x.progress, x.done])).toEqual([
      ['weak', 2, true],
      ['count', 3, false],
      ['clean', 3, true],
    ]);
    expect(q[0]!.doneAt).toBe(T0 + 20 * MIN);
    expect(q[2]!.doneAt).toBe(T0 + 40 * MIN);
  });
  it('hand-worked: quests add 10 XP each to the total and the delta reports the quest just finished', () => {
    const a1 = at({ clause: 'XI.2.rules', hintsUsed: 0 }),
      a2 = at({ clause: 'XI.2.rules', hintsUsed: 0, t: T0 + 20 * MIN });
    // each answer: 20 + 5 perfect = 25; 20 minutes apart = no combo; quest "weak" (2 on Rules) done on a2 = +10 → 60
    expect(R([a1, a2]).xp).toBe(60);
    const d = rewardDelta({ attempts: [a1], seen: [], now: a2.t, tzOffsetMin: 0 }, a2);
    expect(d.xp).toBe(35);
    expect(d.questsJustDone.map(q => q.id)).toEqual(['weak']);
  });
  it('a day’s quests do not change when answers are added during that day', () => {
    const prior = [at({ clause: 'XI.2.ledger', marks: 0, t: T0 - DAY }), at({ clause: 'XI.2.ledger', marks: 0, t: T0 - DAY + 1 })];
    const before = questsFor(prior, [])[0]!,
      after = questsFor(prior, [at({ clause: 'XI.2.brs', marks: 0 }), at({ clause: 'XI.2.brs', marks: 0, t: T0 + 1 })])[0]!;
    expect(before.clause).toBe('XI.2.ledger');
    expect(after.clause).toBe('XI.2.ledger');
  });
});

import { describe, expect, it } from 'vitest';
import {
  BOSS_SEED_BASE,
  BOSS_XP,
  QUEST_XP,
  VOUCHER_PRIZES,
  VOUCHER_SEED_BASE,
  SKILLS,
  bossPassed,
  bossPlan,
  bossRecord,
  bossUnits,
  computeRewards,
  decodeBossSeed,
  makeQuestion,
  rewardDelta,
  settleVoucher,
  voucherFor,
  voucherPrize,
  voucherSeed,
  type Attempt,
} from '../src';

const MIN = 60000,
  DAY_KEY = '2026-01-10',
  T0 = Date.UTC(2026, 0, 10, 6);
// BEGINNER, 1 hint => 18 XP for a fully-right answer, no perfect bonus (hand-checkable)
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
const R = (attempts: Attempt[]) => computeRewards({ attempts, seen: [], now: T0 + 12 * 60 * MIN, tzOffsetMin: 0 });

describe('mystery voucher', () => {
  it('one seed per day, outside every ordinary seed range and outside the boss range', () => {
    expect(voucherSeed('2026-01-10') - voucherSeed('2026-01-09')).toBe(1);
    expect(voucherSeed(DAY_KEY)).toBeGreaterThanOrEqual(VOUCHER_SEED_BASE);
    expect(decodeBossSeed(voucherSeed(DAY_KEY))).toBeNull();
  });
  it('prize is fixed by the date and over a year takes every value 5/10/15/20', () => {
    expect(voucherPrize(DAY_KEY)).toBe(voucherPrize(DAY_KEY));
    const seen = new Set<number>();
    for (let d = 0; d < 365; d++) seen.add(voucherPrize(new Date(Date.UTC(2026, 0, 1) + d * 86400000).toISOString().slice(0, 10)));
    expect([...seen].sort((a, b) => a - b)).toEqual([...VOUCHER_PRIZES]);
  });
  it('locked until a fully-right answer; a voucher answer given before the unlock does not count', () => {
    const vs = voucherSeed(DAY_KEY);
    expect(settleVoucher(DAY_KEY, []).unlockedAt).toBeNull();
    expect(settleVoucher(DAY_KEY, [at({ marks: 0 })]).unlockedAt).toBeNull();
    const early = settleVoucher(DAY_KEY, [at({ seed: vs }), at({ t: T0 + MIN })]);
    expect(early.unlockedAt).toBe(T0 + MIN);
    expect(early.answer).toBeNull();
    expect(early.won).toBe(0);
  });
  it('only the FIRST voucher answer counts: wrong then right wins nothing', () => {
    const vs = voucherSeed(DAY_KEY);
    const v = settleVoucher(DAY_KEY, [at(), at({ t: T0 + MIN, seed: vs, marks: 0 }), at({ t: T0 + 2 * MIN, seed: vs })]);
    expect(v.answer?.marks).toBe(0);
    expect(v.won).toBe(0);
  });
  it('hand-worked XP: right answer 18, voucher answer 1 minute later 18 + combo 1 + prize', () => {
    const vs = voucherSeed(DAY_KEY),
      prize = voucherPrize(DAY_KEY);
    const r = R([at(), at({ t: T0 + MIN, seed: vs })]);
    expect(r.xp).toBe(18 + 19 + prize);
    expect(r.vouchersWon).toBe(1);
    expect(r.voucherToday).toEqual({ unlocked: true, answered: true, won: prize });
    // the delta reports the unlock on the first answer and the prize on the voucher answer
    const input = { attempts: [] as Attempt[], seen: [], now: T0 + 12 * 60 * MIN, tzOffsetMin: 0 };
    expect(rewardDelta(input, at()).voucherUnlocked).toBe(true);
    expect(rewardDelta({ ...input, attempts: [at()] }, at({ t: T0 + MIN, seed: vs })).voucherWon).toBe(prize);
  });
  it('the bonus question is an Applying question from the student’s own class and route, and it builds', () => {
    for (const [cls, route] of [
      ['XI', 'OPTION_I_ANALYSIS'],
      ['XII', 'OPTION_I_ANALYSIS'],
      ['XII', 'OPTION_II_COMPUTERISED'],
    ] as const) {
      for (let d = 0; d < 30; d++) {
        const day = new Date(Date.UTC(2026, 5, 1) + d * 86400000).toISOString().slice(0, 10);
        const v = voucherFor({ day, today: [], cls, route });
        const s = SKILLS.find(x => x.skill === v.skill)!;
        expect(s.typology).toBe('AP');
        expect(s.clause.startsWith(cls + '.')).toBe(true);
        if (route === 'OPTION_II_COMPUTERISED') expect(/^XII\.[34]\./.test(s.clause)).toBe(false);
        if (cls === 'XII' && route === 'OPTION_I_ANALYSIS') expect(s.clause.startsWith('XII.C.')).toBe(false);
        expect(makeQuestion(v.skill, v.seed).marks).toBeGreaterThan(0);
      }
    }
  });
});

describe('chapter boss', () => {
  it('units with a boss: no project units; route decides XII.3/XII.4 vs XII.C', () => {
    expect(bossUnits('XI', 'OPTION_I_ANALYSIS').map(u => u.id)).toEqual(['XI.1', 'XI.2', 'XI.3']);
    expect(bossUnits('XII', 'OPTION_I_ANALYSIS').map(u => u.id)).toEqual(['XII.1', 'XII.2', 'XII.3', 'XII.4']);
    expect(bossUnits('XII', 'OPTION_II_COMPUTERISED').map(u => u.id)).toEqual(['XII.1', 'XII.2', 'XII.C']);
    expect(() => bossPlan('XI.P', 0)).toThrow();
  });
  it('every boss try is one RU, one AP and one AEC question from the unit; every question builds; seeds decode back', () => {
    for (const u of [...bossUnits('XI', 'OPTION_I_ANALYSIS'), ...bossUnits('XII', 'OPTION_I_ANALYSIS'), ...bossUnits('XII', 'OPTION_II_COMPUTERISED')]) {
      for (let t = 0; t < 4; t++) {
        const p = bossPlan(u.id, t);
        expect(p.items.map(i => i.typology)).toEqual(['RU', 'AP', 'AEC']);
        p.items.forEach((it, k) => {
          const s = SKILLS.find(x => x.skill === it.skill)!;
          expect(s.clause.startsWith(u.id + '.')).toBe(true);
          expect(s.typology).toBe(it.typology);
          expect(it.seed).toBeGreaterThanOrEqual(BOSS_SEED_BASE);
          expect(decodeBossSeed(it.seed)).toEqual({ unitId: u.id, tryNo: t, k });
          expect(makeQuestion(it.skill, it.seed).marks).toBeGreaterThan(0);
        });
      }
    }
    expect(decodeBossSeed(123456)).toBeNull();
  });
  it('pass mark is 70 %: 7/10 and 6/8 pass, 69/100 and 5/8 fail', () => {
    expect(bossPassed(7, 10)).toBe(true);
    expect(bossPassed(6, 8)).toBe(true);
    expect(bossPassed(69, 100)).toBe(false);
    expect(bossPassed(5, 8)).toBe(false);
    expect(bossPassed(0, 0)).toBe(false);
  });

  const fight = (tryNo: number, marks: [number, number][], t0: number): Attempt[] =>
    bossPlan('XI.2', tryNo).items.map((it, k) => {
      const [m, o] = marks[k]!;
      return at({ t: t0 + k * 20 * MIN, skill: it.skill, seed: it.seed, mode: 'BOARD', hintsUsed: 0, marks: m, outOf: o, clause: 'XI.2.brs' });
    });

  it('a failed try (5/8) does not stamp; the next try is fresh; an unfinished try is resumed', () => {
    const a = fight(
      0,
      [
        [1, 1],
        [2, 3],
        [2, 4],
      ],
      T0,
    );
    const rec = bossRecord(a, 'XI.2');
    expect(rec.tries[0]).toMatchObject({ marks: 5, outOf: 8, complete: true, passed: false });
    expect(rec.stampedAt).toBeNull();
    expect(rec.nextTry).toBe(1);
    expect(
      bossRecord(
        fight(
          1,
          [
            [1, 1],
            [1, 3],
            [0, 4],
          ],
          T0,
        ).slice(0, 2),
        'XI.2',
      ).nextTry,
    ).toBe(1);
  });
  it('only the first answer to a boss question counts, and a seed answered with the wrong skill is ignored', () => {
    const a = fight(
      0,
      [
        [1, 1],
        [2, 3],
        [2, 4],
      ],
      T0,
    );
    const again = { ...a[2]!, t: T0 + 3 * 60 * MIN, marks: 4 };
    expect(bossRecord([...a, again], 'XI.2').stampedAt).toBeNull();
    expect(bossRecord([{ ...a[0]!, skill: 'not-the-boss-skill' }], 'XI.2').tries).toEqual([]);
  });
  it('hand-worked XP: BOARD answers 1/1, 2/3, 3/4 (20 min apart) = 45 + 26 + 30, plus the 25 XP stamp; a second pass pays no second stamp', () => {
    // 1/1: frac 20, x2 (BOARD) = 40, +5 perfect = 45 · 2/3: frac floor(40/3)=13, x2 = 26 · 3/4: frac 15, x2 = 30 · total 6/8 = 75 % >= 70 %
    const a = fight(
      0,
      [
        [1, 1],
        [2, 3],
        [3, 4],
      ],
      T0,
    );
    const r = R(a);
    expect(r.stamps).toEqual(['XI.2']);
    expect(r.xp).toBe(45 + 26 + 30 + BOSS_XP);
    const b = fight(
      1,
      [
        [1, 1],
        [2, 3],
        [3, 4],
      ],
      T0 + 2 * 60 * MIN,
    );
    // 6 answers that day also complete the 'answer 5' quest (+QUEST_XP)
    expect(R([...a, ...b]).xp).toBe(2 * (45 + 26 + 30) + BOSS_XP + QUEST_XP);
    const before = { attempts: a.slice(0, 2), seen: [], now: T0 + 12 * 60 * MIN, tzOffsetMin: 0 };
    expect(rewardDelta(before, a[2]!).stamped).toBe('XI.2');
  });
});

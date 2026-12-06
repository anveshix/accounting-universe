import { describe, expect, it } from 'vitest';
import { RUN_LAB, RUN_SPEED_COUNT, RUN_XP, SKILLS, computeRewards, dueReviews, planRun, type Attempt } from '../src';

const DAY = 86400000,
  T0 = Date.UTC(2026, 11, 3, 6);
const at = (o: Partial<Attempt> = {}): Attempt => ({
  t: T0 - 3 * DAY,
  skill: 'tb-agree',
  clause: 'XI.2.tb',
  seed: 9,
  mode: 'PRACTICE',
  marks: 0,
  outOf: 1,
  hintsUsed: 0,
  mistakes: [],
  correctParts: 0,
  parts: 1,
  ...o,
});
const plan = (o: Partial<Parameters<typeof planRun>[0]> = {}) => planRun({ attempts: [], now: T0, day: '2026-12-03', cls: 'XI', route: 'OPTION_I_ANALYSIS', ...o });

describe('Daily Ledger Run plan', () => {
  it('same day + round → same run; another round → fresh questions', () => {
    expect(plan()).toEqual(plan());
    const r1 = plan({ round: 1 });
    expect(r1.speed.map(s => s.text)).not.toEqual(plan().speed.map(s => s.text));
    expect(r1.warmup.seed).not.toBe(plan().warmup.seed);
  });
  it(`speed round has ${RUN_SPEED_COUNT} distinct debit/credit cards`, () => {
    const p = plan();
    expect(p.speed).toHaveLength(RUN_SPEED_COUNT);
    expect(new Set(p.speed.map(s => s.text)).size).toBe(RUN_SPEED_COUNT);
  });
  it('warm-up is the overdue revision skill when there is one, else the recommended next skill', () => {
    const history = [at()]; // a wrong answer 3 days ago: SM-2 brings it back the next day, so it is overdue now
    expect(dueReviews(history, T0).map(c => c.skill)).toContain('tb-agree');
    expect(plan({ attempts: history }).warmup).toMatchObject({ skill: 'tb-agree', why: 'due' });
    expect(plan().warmup.why).toBe('next');
    expect(SKILLS.some(s => s.skill === plan().warmup.skill)).toBe(true);
  });
  it('Class XI boss is an Error Detective case; Class XII boss is a non-recall question from the class (and the route)', () => {
    expect(plan().boss.kind).toBe('detective');
    for (const route of ['OPTION_I_ANALYSIS', 'OPTION_II_COMPUTERISED'] as const) {
      for (let d = 1; d <= 28; d++) {
        const b = plan({ cls: 'XII', route, day: `2027-02-${String(d).padStart(2, '0')}` }).boss;
        expect(b.kind).toBe('question');
        if (b.kind !== 'question') continue;
        const s = SKILLS.find(x => x.skill === b.skill)!;
        expect(s.clause.startsWith('XII.')).toBe(true);
        expect(s.typology).not.toBe('RU');
        if (route === 'OPTION_II_COMPUTERISED') expect(/^XII\.[34]\./.test(s.clause)).toBe(false);
      }
    }
  });
  it('tomorrow’s focus is the weak topic from the history', () => {
    const weak = [at({ clause: 'XI.2.brs', skill: 'brs-x' }), at({ clause: 'XI.2.brs', skill: 'brs-x', t: T0 - DAY })];
    expect(plan({ attempts: weak }).tomorrow.clause).toBe('XI.2.brs');
  });
});

describe('run reward', () => {
  const R = (seen: { lab: string; tab: 'example' | 'learn' | 'try'; t: number }[], now = T0) => computeRewards({ attempts: [], seen, now, tzOffsetMin: 0 });
  it(`hand-worked: the first completed run of a day pays ${RUN_XP}; a second run that day pays nothing extra; next day pays again`, () => {
    expect(R([{ lab: RUN_LAB, tab: 'example', t: T0 }]).xp).toBe(RUN_XP);
    expect(
      R([
        { lab: RUN_LAB, tab: 'example', t: T0 },
        { lab: RUN_LAB, tab: 'example', t: T0 + 1000 },
      ]).xp,
    ).toBe(RUN_XP);
    const two = R(
      [
        { lab: RUN_LAB, tab: 'example', t: T0 },
        { lab: RUN_LAB, tab: 'example', t: T0 + DAY },
      ],
      T0 + DAY,
    );
    expect(two).toMatchObject({ xp: 2 * RUN_XP, runToday: true, runsDone: 2, streak: 2 });
  });
  it('starting a run (try) is a visit and pays nothing', () => {
    expect(R([{ lab: RUN_LAB, tab: 'try', t: T0 }])).toMatchObject({ xp: 0, runToday: false });
  });
});

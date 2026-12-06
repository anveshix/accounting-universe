import { describe, expect, it } from 'vitest';
import { FSRS6_WEIGHTS, fsrsInterval, fsrsStep, retrievability, type FsrsGrade, type MemoryState } from '../src/fsrs';

/**
 * Independent oracle: schedules produced by the reference implementation ts-fsrs 6.0.1 (MIT), run OUTSIDE this repo with
 * DefaultScheduler({ version: 'FSRS-6', desiredRetention: 0.9, enableShortTerm: false, enableFuzz: false }).
 * Each row: [day of the review, grade, stability after, difficulty after, model interval in days (model.nextInterval)].
 */
const REF: Record<string, [number, FsrsGrade, number, number, number][]> = {
  goodChain: [
    [0, 3, 2.3065, 2.11810397, 2],
    [3, 3, 13.82690327, 2.11121424, 14],
    [14, 3, 49.9744847, 2.1043314, 50],
    [60, 3, 167.55785062, 2.09745544, 168],
  ],
  failRecover: [
    [0, 3, 2.3065, 2.11810397, 2],
    [3, 1, 0.63685069, 7.39450274, 1],
    [4, 3, 2.44661061, 7.38233661, 2],
    [8, 3, 8.16597, 7.37018264, 8],
  ],
  hardThenGood: [
    [0, 2, 1.2931, 5.11217071, 1],
    [1, 2, 3.24941173, 6.74045952, 3],
    [4, 3, 9.03413846, 6.72894743, 9],
    [15, 3, 25.56417009, 6.71744685, 26],
  ],
  againStart: [
    [0, 1, 0.212, 6.4133, 1],
    [1, 1, 0.10088579, 8.80630447, 1],
    [2, 3, 0.68320684, 8.79272653, 1],
    [5, 3, 2.75114424, 8.77916217, 3],
  ],
  sameDay: [
    [0, 3, 2.3065, 2.11810397, 2],
    [0, 3, 2.3065, 2.11121424, 2],
    [0, 1, 0.52348156, 7.39223814, 1],
    [1, 3, 2.26038836, 7.38007427, 2],
  ],
  late: [
    [0, 3, 2.3065, 2.11810397, 2],
    [40, 3, 40.72042271, 2.11121424, 41],
    [41, 1, 2.37610003, 7.39223814, 2],
    [43, 2, 4.49693385, 8.25407453, 4],
  ],
};

describe('FSRS-6 matches the reference implementation', () => {
  for (const [name, rows] of Object.entries(REF)) {
    it(name, () => {
      let st: MemoryState | null = null,
        last = 0;
      for (const [day, g, S, D, ivl] of rows) {
        st = fsrsStep(st, day - last, g);
        last = day;
        expect(st.stability).toBeCloseTo(S, 6);
        expect(st.difficulty).toBeCloseTo(D, 6);
        expect(fsrsInterval(st.stability)).toBe(ivl);
      }
    });
  }
});

describe('FSRS-6 basics (hand-checkable)', () => {
  it('21 default weights; first-review stability is w0..w3 for Again..Easy', () => {
    expect(FSRS6_WEIGHTS).toHaveLength(21);
    expect([1, 2, 3, 4].map(g => fsrsStep(null, 0, g as FsrsGrade).stability)).toEqual([0.212, 1.2931, 2.3065, 8.2956]);
  });
  it('recall probability is 1 at day 0 and 0.9 after exactly one stability', () => {
    expect(retrievability(0, 5)).toBe(1);
    expect(retrievability(5, 5)).toBeCloseTo(0.9, 6);
    expect(retrievability(10, 5)).toBeLessThan(0.9);
  });
  it('at 90 % retention the interval is the stability rounded, never under 1 day', () => {
    expect(fsrsInterval(13.8)).toBe(14);
    expect(fsrsInterval(0.2)).toBe(1);
  });
});

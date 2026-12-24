import { describe, expect, it } from 'vitest';
import { activityOfSeen, recentActivities, type Attempt, type Seen } from '../src';

const att = (skill: string, t: number): Attempt => ({ t, skill, clause: 'XI.2.journal', seed: 1, mode: 'PRACTICE', marks: 1, outOf: 1, hintsUsed: 0, mistakes: [], correctParts: 1, parts: 1 });
const seen = (lab: string, t: number): Seen => ({ lab, tab: 'try', t });

describe('continue where you left off', () => {
  it('reads every seen-record shape the app writes', () => {
    expect(activityOfSeen(seen('sim-core:partnership-lab:CHALLENGE', 5))).toEqual({ kind: 'workbench', id: 'partnership-lab', t: 5 });
    expect(activityOfSeen(seen('sim-core:equation-lab', 6))).toEqual({ kind: 'workbench', id: 'equation-lab', t: 6 });
    expect(activityOfSeen(seen('sim:sim-cycle', 7))).toEqual({ kind: 'sim', id: 'sim-cycle', t: 7 });
    expect(activityOfSeen(seen('study:XI.2.journal', 8))).toEqual({ kind: 'study', id: 'XI.2.journal', t: 8 });
    expect(activityOfSeen(seen('daily-run', 9))).toEqual({ kind: 'run', id: 'daily-run', t: 9 });
    expect(activityOfSeen(seen('card:accrual', 10))).toEqual({ kind: 'lab', id: 'card:accrual', t: 10 });
    expect(activityOfSeen(seen('xi-ledger', 11))).toEqual({ kind: 'lab', id: 'xi-ledger', t: 11 });
    expect(activityOfSeen(seen('sim-core:', 12))).toBeNull();
    expect(activityOfSeen(seen('', 13))).toBeNull();
  });

  it('lists distinct activities newest first, keeping each one at its latest time', () => {
    const a = [att('gst', 100), att('dep-wdv', 300), att('gst', 500)];
    const s = [seen('xi-ledger', 200), seen('xi-ledger', 400), seen('sim-core:depreciation-lab:BASIC', 450), seen('sim-core:depreciation-lab:ADVANCED', 250)];
    expect(recentActivities(a, s).map(x => `${x.kind}:${x.id}@${x.t}`)).toEqual(['practice:gst@500', 'workbench:depreciation-lab@450', 'lab:xi-ledger@400', 'practice:dep-wdv@300']);
  });

  it('respects the limit and is empty for a new learner', () => {
    expect(recentActivities([], [])).toEqual([]);
    const a = [att('a', 1), att('b', 2), att('c', 3)];
    expect(recentActivities(a, [], 2).map(x => x.id)).toEqual(['c', 'b']);
    expect(recentActivities(a, [], 0)).toEqual([]);
  });
});

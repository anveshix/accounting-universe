import { describe, expect, it } from 'vitest';
import { kingdomFor, type ClauseSummary, type Level } from '../src';

const sum = (clause: string, level: Level): ClauseSummary => ({ clause, level, attempts: level ? 3 : 0, accuracy: level ? 0.8 : null, weak: false });
const XI1 = ['XI.1.intro', 'XI.1.terms', 'XI.1.concepts', 'XI.1.basis', 'XI.1.standards', 'XI.1.gst']; // 6 topics, counted from the syllabus PDF matrix
const K = (summaries: ClauseSummary[], stamps: string[] = [], cls: 'XI' | 'XII' = 'XI', route: 'OPTION_I_ANALYSIS' | 'OPTION_II_COMPUTERISED' = 'OPTION_I_ANALYSIS') =>
  kingdomFor({ summaries, stamps, cls, route });

describe('Ledger Kingdom', () => {
  it('Class XI: three islands (no project unit) with 6, 12 topic tiles for units 1 and 2; only the first is lit for a new learner', () => {
    const k = K([]);
    expect(k.map(i => i.unitId)).toEqual(['XI.1', 'XI.2', 'XI.3']);
    expect(k[0]!.tiles.map(t => t.clause)).toEqual(XI1);
    expect(k[1]!.tiles).toHaveLength(12);
    expect(k.map(i => i.lit)).toEqual([true, false, false]);
    expect(k[1]!.fogReason).toMatch(/3 of 6/);
  });
  it('half the previous island at level 3+ lights the next one (3 of 6 yes, 2 of 6 no); level 2 does not glow', () => {
    expect(K(XI1.slice(0, 3).map(c => sum(c, 3)))[1]!.lit).toBe(true);
    expect(K([...XI1.slice(0, 2).map(c => sum(c, 5)), sum(XI1[2]!, 2)])[1]!.lit).toBe(false);
    expect(K(XI1.slice(0, 3).map(c => sum(c, 4)))[0]!.glowing).toBe(3);
  });
  it('beating the previous island’s boss also lights the next island; each island depends only on the one before', () => {
    const k = K([], ['XI.1']);
    expect(k.map(i => [i.lit, i.stamped])).toEqual([
      [true, true],
      [true, false],
      [false, false],
    ]);
  });
  it('Class XII follows the route: Option II has Partnership, Companies, Computerised Accounting', () => {
    expect(K([], [], 'XII', 'OPTION_II_COMPUTERISED').map(i => i.unitId)).toEqual(['XII.1', 'XII.2', 'XII.C']);
    expect(K([], [], 'XII').map(i => i.unitId)).toEqual(['XII.1', 'XII.2', 'XII.3', 'XII.4']);
  });
});

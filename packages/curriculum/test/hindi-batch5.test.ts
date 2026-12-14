import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { GENERATORS, makeQuestion } from '../src';

/** Gap fixes, batch 5: Hindi for the Class XII question types of the first bank. Hindi is a draft until reviewed (decision D10). */
const DEV = /[ऀ-ॿ]/;
const XII = GENERATORS.filter(g => g.clause.startsWith('XII.'));

describe('Hindi for the first bank’s Class XII question types', () => {
  it('covers all of them', () => {
    expect(XII.length).toBe(19);
    expect(XII.filter(g => !makeQuestion(g.skill, 1).hi).map(g => g.skill)).toEqual([]);
  });

  it.each(XII.map(g => [g.skill] as const))('%s: Hindi is Devanagari, index-aligned, and carries the same amounts', skill => {
    for (const seed of [1, 7, 42, 1234, 99999]) {
      const q = makeQuestion(skill, seed);
      const hi = q.hi!;
      expect(DEV.test(hi.stem), q.id).toBe(true);
      expect(hi.parts.length, q.id).toBe(q.parts.length);
      expect(hi.hints.length, q.id).toBe(q.hints.length);
      for (const s of [...hi.parts, ...hi.hints, ...hi.working]) expect(DEV.test(s), `${q.id}: ${s}`).toBe(true);
      expect(hi.working.length, q.id).toBeGreaterThan(0);
      // every rupee amount in the English question appears in the Hindi one
      const amounts = (s: string) => new Set(s.match(/₹\d+(?:,\d+)*(?:\.\d+)?/g) ?? []);
      for (const a of amounts(q.stem)) expect(hi.stem, `${q.id}: ${a}`).toContain(a);
      // every answer is shown in the Hindi working, so the Hindi solution reaches the same figures
      for (const p of q.parts) expect(hi.working.join(' '), `${q.id}: ${p.label}`).toContain(p.kind === 'MONEY' ? Money.parse(p.answer).format() : p.answer);
    }
  });
});

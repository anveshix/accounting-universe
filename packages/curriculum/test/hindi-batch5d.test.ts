import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { ALL_GENERATORS, makeQuestion } from '../src';
import { V4_GENERATORS } from '../src/questions-v4';
import { V5_GENERATORS } from '../src/questions-v5';

/** Gap fixes, batch 5d: Hindi for the last Class XII question types (banks v4 and v5). Hindi is a draft until reviewed (decision D10). */
const DEV = /[ऀ-ॿ]/;
const XII = [...V4_GENERATORS, ...V5_GENERATORS].filter(g => g.clause.startsWith('XII.'));
// these banks write whole rupees without “.00”
const rupees = (answer: string) => Money.parse(answer).format().replace(/\.00$/, '');

describe('Hindi for the last Class XII question types', () => {
  it('covers all 17 of them, so every Class XII type now has Hindi', () => {
    expect(XII.length).toBe(17);
    expect(ALL_GENERATORS.filter(g => g.clause.startsWith('XII.') && !makeQuestion(g.skill, 1).hi).map(g => g.skill)).toEqual([]);
  });

  it.each(XII.map(g => [g.skill] as const))('%s: Hindi is Devanagari, index-aligned, and carries the same amounts and answers', skill => {
    for (const seed of [1, 7, 42, 1234, 99999, 31337]) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!;
      expect(hi.parts.length, q.id).toBe(q.parts.length);
      expect(hi.hints.length, q.id).toBe(q.hints.length);
      expect(hi.working.length, q.id).toBe(q.working.length);
      for (const s of [hi.stem, ...hi.parts, ...hi.hints, ...hi.working]) expect(DEV.test(s), `${q.id}: ${s}`).toBe(true);
      for (const a of q.stem.match(/₹-?\d+(?:,\d+)*(?:\.\d+)?/g) ?? []) expect(hi.stem, `${q.id}: ${a}`).toContain(a);
      q.parts.forEach((p, i) => expect(hi.working[i], `${q.id}: ${p.label}`).toContain(p.kind === 'MONEY' ? rupees(p.answer) : p.answer));
    }
  });
});

import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { ALL_GENERATORS, makeQuestion } from '../src';

/** Gap fixes, batch 5e: Hindi for 25 Class XI question types (banks v1, v2 numeric and v4). Hindi is a draft until reviewed (decision D10). */
const DEV = /[ऀ-ॿ]/;
const AMOUNT = /₹-?\d+(?:,\d+)*(?:\.\d+)?/g;
const V1 = ['dep-wdv', 'dep-slm', 'disposal', 'brs', 'gst', 'suspense', 'pdd', 'soa', 'pdd-provision', 'cashbook', 'opening-capital'];
const V2 = ['gp-np', 'closing-capital', 'outstanding-prepaid', 'tb-missing', 'purchases-book', 'credit-sales', 'corrected-profit'];
const V4 = ['step-trading-pl-full', 'step-brs-full', 'step-provision-full', 'step-cashbook-full', 'step-dep-wdv-full', 'step-balance-sheet-full', 'step-incomplete-full'];
// bank v1 keeps “.00”; banks v2 and v4 write whole rupees without it
const shown = (skill: string, answer: string) => (V1.includes(skill) ? Money.parse(answer).format() : Money.parse(answer).format().replace(/\.00$/, ''));

describe('Hindi for 25 Class XI question types', () => {
  it('leaves only the 20 types planned for the next batch without Hindi', () => {
    const left = ALL_GENERATORS.filter(g => !makeQuestion(g.skill, 1).hi).map(g => g.skill);
    expect(left.length).toBe(20);
    for (const s of [...V1, ...V2, ...V4]) expect(left).not.toContain(s);
    expect(ALL_GENERATORS.filter(g => !makeQuestion(g.skill, 1).hi).every(g => g.clause.startsWith('XI.'))).toBe(true);
  });

  it.each([...V1, ...V2, ...V4].map(s => [s] as const))('%s: Hindi is Devanagari, index-aligned, and carries the same amounts and answers', skill => {
    for (const seed of [1, 7, 42, 1234, 99999, 31337]) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!;
      expect(hi, q.id).toBeDefined();
      expect(hi.parts.length, q.id).toBe(q.parts.length);
      expect(hi.hints.length, q.id).toBe(q.hints.length);
      expect(hi.working.length, q.id).toBe(q.working.length);
      for (const s of [hi.stem, ...hi.parts, ...hi.hints, ...hi.working]) expect(DEV.test(s), `${q.id}: ${s}`).toBe(true);
      for (const a of q.stem.match(AMOUNT) ?? []) expect(hi.stem, `${q.id}: ${a}`).toContain(a);
      q.working.forEach((w, i) => {
        for (const a of w.match(AMOUNT) ?? []) expect(hi.working[i], `${q.id}: ${a}`).toContain(a);
      });
      const all = hi.working.join('\n');
      for (const p of q.parts) if (p.kind === 'MONEY') expect(all, `${q.id}: ${p.label}`).toContain(shown(skill, p.answer));
    }
  });
});

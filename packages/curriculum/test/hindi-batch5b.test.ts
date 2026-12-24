import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { makeQuestion } from '../src';
import { V2_GENERATORS } from '../src/questions-v2';
import { V2_MCQ_HI } from '../src/questions-v2-hi';

/** Gap fixes, batch 5b: Hindi for the second bank’s Class XII question types. Hindi is a draft until reviewed (decision D10). */
const DEV = /[ऀ-ॿ]/;
const XII = V2_GENERATORS.filter(g => g.clause.startsWith('XII.'));
const NUMERIC = XII.filter(g => !g.skill.startsWith('mcq-'));
const MCQ = XII.filter(g => g.skill.startsWith('mcq-'));
// the second bank writes whole rupees without “.00”
const rupees = (answer: string) => Money.parse(answer).format().replace(/\.00$/, '');

describe('Hindi for the second bank’s Class XII question types', () => {
  it('covers all 22 of them', () => {
    expect(XII.length).toBe(22);
    expect(NUMERIC.length).toBe(11);
    expect(MCQ.length).toBe(11);
    expect(XII.filter(g => !makeQuestion(g.skill, 1).hi).map(g => g.skill)).toEqual([]);
  });

  it.each(NUMERIC.map(g => [g.skill] as const))('%s: Hindi is Devanagari, index-aligned, and carries the same amounts', skill => {
    for (const seed of [1, 7, 42, 1234, 99999]) {
      const q = makeQuestion(skill, seed);
      const hi = q.hi!;
      expect(DEV.test(hi.stem), q.id).toBe(true);
      expect(hi.parts.length, q.id).toBe(q.parts.length);
      expect(hi.hints.length, q.id).toBe(q.hints.length);
      for (const s of [...hi.parts, ...hi.hints, ...hi.working]) expect(DEV.test(s), `${q.id}: ${s}`).toBe(true);
      const amounts = (s: string) => new Set(s.match(/₹-?\d+(?:,\d+)*(?:\.\d+)?/g) ?? []);
      for (const a of amounts(q.stem)) expect(hi.stem, `${q.id}: ${a}`).toContain(a);
      for (const p of q.parts) expect(hi.working.join(' '), `${q.id}: ${p.label}`).toContain(p.kind === 'MONEY' ? rupees(p.answer) : p.answer);
    }
  });

  it.each(MCQ.map(g => [g.skill] as const))('%s: every item has Hindi, and the Hindi options line up with the English ones', skill => {
    const hiBank = V2_MCQ_HI[skill]!;
    const stems = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const q = makeQuestion(skill, seed);
      stems.add(q.stem);
      const hi = q.hi!,
        p = q.parts[0]!,
        opts = hi.options![0]!;
      expect(opts.length, q.id).toBe(4);
      expect(new Set(opts).size, q.id).toBe(4);
      const item = hiBank.find(x => x[0] === hi.stem)!;
      expect(item, q.id).toBeDefined();
      // the Hindi correct option sits where the English answer sits
      expect(opts[p.options!.indexOf(p.answer)], q.id).toBe(item[1]);
      expect(hi.working[0], q.id).toContain(item[1]);
      for (const s of [hi.stem, ...hi.hints, ...hi.working]) expect(DEV.test(s), `${q.id}: ${s}`).toBe(true);
    }
    // one Hindi item for every English item, no more and no fewer
    expect(stems.size, skill).toBe(hiBank.length);
  });

  it('keeps the English questions as they were', () => {
    const q = makeQuestion('mcq-partnership', 3);
    expect(q.parts[0]!.options).toContain(q.parts[0]!.answer);
    expect(q.parts[0]!.options!.every(o => !DEV.test(o))).toBe(true);
  });
});

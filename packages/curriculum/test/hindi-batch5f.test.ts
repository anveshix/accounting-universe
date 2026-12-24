import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { ALL_GENERATORS, makeQuestion } from '../src';
import { V2_MCQ_HI } from '../src/questions-v2-hi';
import { AR_OPTIONS_HI, V3_AR_HI } from '../src/questions-v3-hi';

/** Gap fixes, batch 5f: Hindi for the last 20 Class XI question types. Hindi is a draft until reviewed (decision D10). */
const DEV = /[ऀ-ॿ]/;
const AMOUNT = /₹-?\d+(?:,\d+)*(?:\.\d+)?/g;
const MCQ = ['mcq-intro', 'mcq-terms', 'mcq-concepts', 'mcq-basis', 'mcq-standards', 'mcq-gst', 'mcq-vouchers', 'mcq-expenditure', 'mcq-marshalling'];
const AR = ['ar-concepts', 'ar-errors', 'ar-depreciation', 'ar-brs', 'ar-adjustments', 'ar-final-accounts'];
const STEP = ['step-dep-sale', 'step-adjusted-profit'];
const CASE = ['case-equation', 'case-dep', 'case-brs'];
const rupees = (answer: string) => Money.parse(answer).format().replace(/\.00$/, '');

describe('Hindi for the last 20 Class XI question types', () => {
  it('leaves no question type without Hindi', () => {
    expect([...MCQ, ...AR, ...STEP, ...CASE].length).toBe(20);
    expect(ALL_GENERATORS.filter(g => !makeQuestion(g.skill, 1).hi).map(g => g.skill)).toEqual([]);
  });

  it.each(MCQ.map(s => [s] as const))('%s: every item has Hindi, and the Hindi options line up with the English ones', skill => {
    const hiBank = V2_MCQ_HI[skill]!;
    const stems = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!,
        p = q.parts[0]!,
        opts = hi.options![0]!;
      stems.add(q.stem);
      expect(opts.length, q.id).toBe(4);
      expect(new Set(opts).size, q.id).toBe(4);
      const item = hiBank.find(x => x[0] === hi.stem)!;
      expect(item, q.id).toBeDefined();
      expect(opts[p.options!.indexOf(p.answer)], q.id).toBe(item[1]);
      // an option may be a term kept as is (such as IGST), so options only have to exist
      for (const o of opts) expect(o, q.id).toBeTruthy();
      for (const s of [hi.stem, ...hi.hints, ...hi.working]) expect(DEV.test(s!), `${q.id}: ${s}`).toBe(true);
    }
    expect(stems.size, skill).toBe(hiBank.length);
  });

  it.each(AR.map(s => [s] as const))('%s: every item has Hindi, and the answer means the same in both', skill => {
    const hiBank = V3_AR_HI[skill]!;
    const stems = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!,
        p = q.parts[0]!;
      stems.add(q.stem);
      expect(hi.options![0]).toEqual([...AR_OPTIONS_HI]);
      expect(hi.working[0]!.startsWith(AR_OPTIONS_HI[p.options!.indexOf(p.answer)]!), q.id).toBe(true);
      expect(
        hiBank.some(x => hi.stem.includes(x[0]) && hi.stem.includes(x[1])),
        q.id,
      ).toBe(true);
    }
    expect(stems.size, skill).toBe(hiBank.length);
  });

  it.each([...STEP, ...CASE].map(s => [s] as const))('%s: Hindi is Devanagari, index-aligned, and carries the same amounts', skill => {
    for (const seed of [1, 7, 42, 1234, 99999, 31337]) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!;
      expect(hi.parts.length, q.id).toBe(q.parts.length);
      expect(hi.hints.length, q.id).toBe(q.hints.length);
      expect(hi.working.length, q.id).toBe(q.working.length);
      for (const s of [hi.stem, ...hi.parts, ...hi.hints, ...hi.working]) expect(DEV.test(s), `${q.id}: ${s}`).toBe(true);
      for (const a of q.stem.match(AMOUNT) ?? []) expect(hi.stem, `${q.id}: ${a}`).toContain(a);
      q.working.forEach((w, i) => {
        for (const a of w.match(AMOUNT) ?? []) expect(hi.working[i], `${q.id}: ${a}`).toContain(a);
      });
      const all = hi.working.join('\n');
      q.parts.forEach((p, i) => {
        if (p.kind === 'MONEY') expect(all, `${q.id}: ${p.label}`).toContain(rupees(p.answer));
        if (p.options) {
          const ho = hi.options![i]!;
          expect(ho.length, q.id).toBe(p.options.length);
          // amounts stay as they are; worded options are translated
          p.options.forEach((o, j) => expect(o.startsWith('₹') ? ho[j] === o : DEV.test(ho[j]!), `${q.id}: ${o}`).toBe(true));
        }
      });
    }
  });

  it('keeps English options free of Hindi', () => {
    for (const s of [...MCQ, ...AR, ...CASE])
      for (const p of makeQuestion(s, 5).parts)
        expect(
          (p.options ?? []).every(o => !DEV.test(o)),
          s,
        ).toBe(true);
  });
});

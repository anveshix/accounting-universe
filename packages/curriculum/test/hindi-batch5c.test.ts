import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import { makeQuestion } from '../src';
import { V3_GENERATORS } from '../src/questions-v3';
import { AR_OPTIONS_HI, CFS_KIND_HI, CFS_TEXT_HI, V3_AR_HI } from '../src/questions-v3-hi';

/** Gap fixes, batch 5c: Hindi for the third bank’s Class XII question types. Hindi is a draft until reviewed (decision D10). */
const DEV = /[ऀ-ॿ]/;
const XII = V3_GENERATORS.filter(g => g.clause.startsWith('XII.'));
const STEP = XII.filter(g => g.skill.startsWith('step-'));
const CASE = XII.filter(g => g.skill.startsWith('case-'));
const AR = XII.filter(g => g.skill.startsWith('ar-'));
// the third bank writes whole rupees without “.00”
const rupees = (answer: string) => Money.parse(answer).format().replace(/\.00$/, '');
const SEEDS = [1, 7, 42, 1234, 99999];

describe('Hindi for the third bank’s Class XII question types', () => {
  it('covers all 13 of them', () => {
    expect(XII.length).toBe(13);
    expect([STEP.length, CASE.length, AR.length]).toEqual([4, 3, 6]);
    expect(XII.filter(g => !makeQuestion(g.skill, 1).hi).map(g => g.skill)).toEqual([]);
  });

  it.each(XII.map(g => [g.skill] as const))('%s: Hindi is Devanagari and index-aligned', skill => {
    for (const seed of SEEDS) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!;
      expect(hi.parts.length, q.id).toBe(q.parts.length);
      expect(hi.hints.length, q.id).toBe(q.hints.length);
      expect(hi.working.length, q.id).toBe(q.working.length);
      for (const s of [hi.stem, ...hi.parts, ...hi.hints, ...hi.working]) expect(DEV.test(s), `${q.id}: ${s}`).toBe(true);
    }
  });

  it.each(STEP.map(g => [g.skill] as const))('%s: carries the same amounts and every answer', skill => {
    for (const seed of SEEDS) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!;
      for (const a of q.stem.match(/₹-?\d+(?:,\d+)*(?:\.\d+)?/g) ?? []) expect(hi.stem, `${q.id}: ${a}`).toContain(a);
      for (const p of q.parts) expect(hi.working.join(' '), `${q.id}: ${p.label}`).toContain(p.kind === 'MONEY' ? rupees(p.answer) : p.answer);
    }
  });

  it.each(CASE.map(g => [g.skill] as const))('%s: Hindi options line up with the English ones', skill => {
    for (let seed = 1; seed <= 200; seed++) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!;
      q.parts.forEach((p, i) => {
        const opts = hi.options![i]!;
        expect(opts.length, q.id).toBe(p.options!.length);
        expect(new Set(opts).size, q.id).toBe(opts.length);
        p.options!.forEach((o, j) => {
          // numbers and ratios stay as they are; words are translated
          if (/[a-z]{3}/i.test(o)) expect(DEV.test(opts[j]!), `${q.id}: ${o}`).toBe(true);
          else expect(opts[j], q.id).toBe(o);
        });
      });
    }
  });

  it('case-cfs: every pool item and kind has Hindi', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const q = makeQuestion('case-cfs', seed);
      q.parts.forEach((p, i) => {
        const text = p.label.replace(/^Q\d+\. Classify: /, '');
        expect(CFS_TEXT_HI[text], text).toBeDefined();
        expect(q.hi!.parts[i]).toContain(CFS_TEXT_HI[text]!);
        expect(q.hi!.working[i]).toContain(CFS_KIND_HI[p.answer]!);
      });
    }
  });

  it.each(AR.map(g => [g.skill] as const))('%s: every item has Hindi, and the answer means the same in both', skill => {
    const hiBank = V3_AR_HI[skill]!;
    const stems = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const q = makeQuestion(skill, seed),
        hi = q.hi!,
        p = q.parts[0]!;
      stems.add(q.stem);
      expect(hi.options![0]).toEqual([...AR_OPTIONS_HI]);
      const k = p.options!.indexOf(p.answer);
      expect(hi.working[0]!.startsWith(AR_OPTIONS_HI[k]!), q.id).toBe(true);
      expect(
        hiBank.some(x => hi.stem.includes(x[0]) && hi.stem.includes(x[1])),
        q.id,
      ).toBe(true);
    }
    expect(stems.size, skill).toBe(hiBank.length);
  });

  it('keeps English options free of Hindi', () => {
    for (const g of XII)
      for (const p of makeQuestion(g.skill, 5).parts)
        expect(
          (p.options ?? []).every(o => !DEV.test(o)),
          g.skill,
        ).toBe(true);
  });
});

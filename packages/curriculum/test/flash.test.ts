import { describe, expect, it } from 'vitest';
import { CARDS_PER_TOPIC, flashCards, mindTree } from '../src/flash';
import { CLAUSES } from '../src/syllabus';

const tally = (xs: string[]) => xs.reduce<Record<string, number>>((t, x) => ((t[x] = (t[x] ?? 0) + 1), t), {});

describe('flash cards', () => {
  it('every syllabus topic has 15 different cards in the same Bloom mix, English and Hindi', () => {
    for (const c of CLAUSES)
      for (const lang of ['en', 'hi'] as const) {
        const cards = flashCards(c.id, lang);
        expect(cards, c.id).toHaveLength(CARDS_PER_TOPIC);
        expect(tally(cards.map(x => x.level)), c.id).toEqual({ REMEMBER: 3, UNDERSTAND: 3, APPLY: 3, ANALYSE: 3, EVALUATE: 2, CREATE: 1 });
        expect(new Set(cards.map(x => x.front)).size, c.id).toBe(CARDS_PER_TOPIC);
        for (const card of cards) expect(card.front && card.back.length && card.back.every(Boolean), card.id).toBeTruthy();
      }
  });
  it('bank cards show four choices that include the answer, and the answer is not always first', () => {
    const cards = CLAUSES.flatMap(c => flashCards(c.id)).filter(x => x.options);
    expect(cards).toHaveLength(54 * 11);
    for (const x of cards) {
      expect(new Set(x.options).size, x.id).toBe(4);
      expect(x.options, x.id).toContain(x.back[0]);
    }
    expect(cards.filter(x => x.options![0] === x.back[0]).length).toBeLessThan(cards.length / 2);
  });
  it('unknown topics get nothing', () => {
    expect(flashCards('XI.9.none')).toEqual([]);
    expect(mindTree('XI.9.none')).toBeUndefined();
  });
});

describe('mind tree', () => {
  it('every topic has a root and coloured branches with leaves', () => {
    for (const c of CLAUSES) {
      const t = mindTree(c.id)!;
      expect(t.root).toBe(c.title);
      expect(t.branches.length, c.id).toBeGreaterThanOrEqual(3);
      expect(t.branches.every(b => b.leaves.length > 0)).toBe(true);
    }
  });
  it('depreciation carries its four hand-checked formulas, and Hindi labels', () => {
    expect(mindTree('XI.2.depreciation')!.branches.find(b => b.key === 'formats')!.leaves).toContain('SLM: (Cost − Scrap value) ÷ Life');
    expect(mindTree('XI.2.depreciation', 'hi')!.branches[0]!.label).toBe('ज़रूरी बातें');
  });
});

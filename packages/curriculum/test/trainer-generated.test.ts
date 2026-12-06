import { describe, expect, it } from 'vitest';
import { starterChartClassXI } from '../../engine/src';
import { TRAINER_HI, TRAINER_TEMPLATES, generateTrainerItems } from '../src/trainer';

describe('generated trainer questions', () => {
  const chart = starterChartClassXI();
  it('every template uses accounts that exist, on opposite sides', () => {
    for (const t of TRAINER_TEMPLATES) { expect(chart.has(t.dr), t.dr).toBe(true); expect(chart.has(t.cr), t.cr).toBe(true); expect(t.dr).not.toBe(t.cr); }
  });
  it('produces 1500 distinct questions, reproducible from the seed', () => {
    const a = generateTrainerItems(1500, 7); expect(a).toHaveLength(1500); expect(new Set(a.map(x => x.text)).size).toBe(1500);
    expect(generateTrainerItems(1500, 7)).toEqual(a); expect(generateTrainerItems(50, 8)).not.toEqual(generateTrainerItems(50, 7));
  });
  it('hand-checked wording: debtor receipt names the person and the Indian-format amount', () => {
    const q = generateTrainerItems(1500, 3).find(x => x.dr === 'cash' && x.cr === 'debtors')!;
    expect(q.text).toMatch(/^Received ₹[\d,]+ in cash from [A-Z][a-z]+, a debtor\.$/);
  });
  it('draft Hindi: one per template, same amount, the same person in Devanagari, never English left behind', () => {
    expect(TRAINER_HI).toHaveLength(TRAINER_TEMPLATES.length);
    for (const q of generateTrainerItems(600, 11)) {
      const amt = /₹([\d,]+)/.exec(q.text)![1]!;
      expect(q.hi!.text).toContain(`₹${amt}`);
      expect(q.hi!.text + q.hi!.why).not.toMatch(/[A-Za-z]/);
      expect(/[A-Z][a-z]+(?=,| for| a debtor)/.test(q.text) ? /[\u0900-\u097F]+/.test(q.hi!.text) : true).toBe(true);
    }
    const q = generateTrainerItems(1500, 3).find(x => x.dr === 'cash' && x.cr === 'debtors')!;
    expect(q.hi!.text).toMatch(/^देनदार [\u0900-\u097F]+ से ₹[\d,]+ नकद प्राप्त किए।$/);
  });
});

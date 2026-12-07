import { describe, expect, it } from 'vitest';
import { BLOOM_BANK, BAND_OF, bloomHindi, bloomLevelOf } from '../src/bloom';
import { SUITE } from '../src/bloom/suite';
import { CLAUSES } from '../src/syllabus';

// Hand-worked oracles (independent of the suite's own explanations): item id → the correct option text.
const ORACLE: Record<string, string> = {
  // 2% cash discount on net invoice ₹60,000 − 10% = ₹54,000 → ₹1,080
  C1Q4: '₹1,080',
  // Credit purchase → Creditors ₹90,000; credit sale → Debtors ₹1,60,000; laptop at cost → Drawings ₹30,000
  C1Q10: '(i) ₹90,000 | (ii) ₹1,60,000 | (iii) ₹30,000',
  // Net profit: sales 3,50,000 − accrual expenses (1,60,000 − 15,000 + 25,000) = 1,80,000
  C2Q5: '₹1,80,000',
  // Closing capital 3,10,000 − 60,000 = 2,50,000; profit = 2,50,000 + 20,000 − 30,000 − 1,80,000 = 60,000
  C3Q10: '₹60,000',
  // Cash book overdraft Cr 15,000; receipts 25,000 + 7,000; payments 11,000 → Dr balance 6,000
  C4Q10: 'Debit Balance ₹6,000',
  // Pass Book 28,000 + 2,000 + 6,000 = 36,000
  C5Q6: '₹36,000',
  // Amended CB 40,000 + 3,000 − 1,000 = 42,000; Pass Book 42,000 + (10,000 − 6,000) = 46,000
  C5Q10: '(a) ₹42,000 | (b) ₹46,000',
  // Purchases Dr 5,000 (undercast) and Returns Inward Cr 1,800: 3,200 + 1,800 − 5,000 = 0
  C6Q10: 'Nil (₹0) — Closed',
  // Pooja: Dr 5,400 needed + Cr 4,500 posted to reverse = 9,900
  C6Q7: '₹9,900',
  // WDV 10% of 1,00,000 → 90,000 → 81,000; sold 75,000 → loss 6,000
  C7Q10: 'Loss ₹6,000',
  // SLM 10% of 60,000 = 6,000 a year; 2.5 years = 15,000; BV 45,000; sold 42,000 → loss 3,000
  C7Q5: 'Loss ₹3,000',
  // Gross profit 25% on cost = 20% on sales: 3,00,000 × 20% = 60,000; COGS 2,40,000
  C8Q6: 'COGS ₹2,40,000; Gross Profit ₹60,000',
  // Commission = 10% of (NP before commission − commission) → 1,10,000 × 10/110 = 10,000
  C9Q6: '₹10,000',
  // Commission 10% of 96,000 (before commission) = 9,600; 96,000 − 9,600 = 86,400
  C9Q10: '₹86,400',
  // Prepaid: 12,000 for 1 Oct 2025–30 Sep 2026; 6 months each side = 6,000
  C9Q3: 'P&L ₹6,000; Prepaid ₹6,000',
  // Net debtors 50,000 × 5% = 2,500; P&L: 1,500 + 2,000 + 2,500 − 3,000 = 3,000
  C9Q5: '₹3,000',
};

describe('Bloom suite (Class XI chapters 1–9)', () => {
  it('holds the 89 items (90 in the upload, C6Q2 left out) with unique ids', () => {
    expect(SUITE.length).toBe(89);
    expect(new Set(SUITE.map(s => s.id)).size).toBe(89);
    expect(SUITE.some(s => s.id === 'C6Q2')).toBe(false);
  });

  it('every item sits on a real syllabus clause and in the chapter it was authored for', () => {
    const ids = new Set(CLAUSES.map(c => c.id));
    const chapterUnit: Record<number, string> = { 1: 'XI.1', 2: 'XI.1', 3: 'XI.2', 4: 'XI.2', 5: 'XI.2', 6: 'XI.2', 7: 'XI.2', 8: 'XI.3', 9: 'XI.3' };
    for (const s of SUITE) {
      expect(ids.has(s.clause), s.id).toBe(true);
      // GST sits in Unit 1 (theory) but its simple calculation is taught in Unit 2 (docs/CBSE_2026_27_SYLLABUS_MATRIX.md), so chapters 2–3 may use XI.1.gst.
      if (s.clause === 'XI.1.gst') continue;
      expect(s.clause.startsWith(chapterUnit[s.ch]! + '.'), `${s.id} ${s.clause}`).toBe(true);
    }
  });

  it('appears in the bank after the authored items, so existing Hindi keys stay aligned', () => {
    for (const s of SUITE) {
      const bank = BLOOM_BANK[s.clause]!;
      const idx = bank.findIndex(x => x === s.item);
      expect(idx, s.id).toBeGreaterThanOrEqual(0);
      expect(bloomHindi(s.clause, idx), s.id).toEqual(s.hi);
    }
  });

  it('each item has four distinct options, the correct one among them, and Hindi with three wrong options', () => {
    for (const s of SUITE) {
      const [code, q, correct, wrong, why] = s.item;
      expect('RUANEC').toContain(code);
      const opts = [correct, ...wrong];
      expect(new Set(opts).size, s.id).toBe(4);
      expect(q.length, s.id).toBeGreaterThan(12);
      expect(why.length, s.id).toBeGreaterThan(5);
      expect(s.hi[2]).toHaveLength(3);
      expect(s.hi[1].length, s.id).toBeGreaterThan(0);
    }
  });

  it('maps the upload Bloom levels onto the app levels (no Create items in the upload)', () => {
    const levels = new Set(SUITE.map(s => bloomLevelOf(s.item[0])));
    expect([...levels].sort()).toEqual(['ANALYSE', 'APPLY', 'EVALUATE', 'REMEMBER', 'UNDERSTAND']);
    expect(BAND_OF[bloomLevelOf(SUITE.find(s => s.id === 'C1Q4')!.item[0])]).toBe('AP');
  });

  it('matches the hand-worked oracles', () => {
    for (const [id, want] of Object.entries(ORACLE)) {
      const s = SUITE.find(x => x.id === id);
      expect(s, id).toBeDefined();
      expect(s!.item[2], id).toBe(want);
    }
  });
});

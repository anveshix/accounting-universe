import { describe, expect, it } from 'vitest';
import { Money } from '../../engine/src';
import {
  ALL_GENERATORS,
  checkAnswer,
  entryAccountKey,
  entryPart,
  entryText,
  makeQuestion,
  markJournal,
  parseEntryText,
  partMarks,
  readEntryAmount,
  serialiseLines,
  type JLine,
  type Part,
} from '../src';

const L = (account: string, side: 'DR' | 'CR', rupees: number, extra: Partial<JLine> = {}): JLine => ({ account, side, amount: Money.rupees(rupees).toString(), ...extra });
// Hand-worked entry: 10,000 shares, ₹5 allotment face + ₹2 premium ⇒ 70,000 = 50,000 + 20,000.
const ALLOT: JLine[] = [L('Share Allotment A/c', 'DR', 70000), L('Share Capital A/c', 'CR', 50000), L('Securities Premium A/c', 'CR', 20000)];
const part = (marks = 2, extra: Partial<Part> = {}): Part => ({ ...entryPart('Allotment due', 'JOURNAL', ALLOT, marks), ...extra });

describe('account names are matched loosely', () => {
  it('ignores A/c, possessives, To/By, case and word order', () => {
    const k = entryAccountKey("Ram's Capital A/c");
    expect(entryAccountKey('Capital A/c - Ram')).toBe(k);
    expect(entryAccountKey('To Ram Capital Account')).toBe(k);
    expect(entryAccountKey('ram capital')).toBe(k);
    expect(entryAccountKey('Equity Share Capital A/c')).toBe(entryAccountKey('Share Capital A/c'));
    expect(entryAccountKey('Share Allotment A/c')).not.toBe(entryAccountKey('Share Capital A/c'));
  });
  it('reads amounts as students type them, never as a float', () => {
    expect(readEntryAmount('₹1,20,000')?.toString()).toBe('120000.00');
    expect(readEntryAmount('Rs. 2,500.50')?.toString()).toBe('2500.50');
    expect(readEntryAmount('twelve')).toBeNull();
    expect(readEntryAmount('')).toBeNull();
  });
});

describe('reading a typed entry', () => {
  it('reads the textbook journal layout', () => {
    expect(parseEntryText('Share Allotment A/c Dr 70,000\nTo Share Capital A/c 50,000\nTo Securities Premium A/c 20,000')).toEqual([
      { side: 'DR', account: 'Share Allotment A/c', amount: '70,000' },
      { side: 'CR', account: 'Share Capital A/c', amount: '50,000' },
      { side: 'CR', account: 'Securities Premium A/c', amount: '20,000' },
    ]);
  });
  it('reads ledger sides from To (debit) and By (credit)', () => {
    expect(parseEntryText('To Stock A/c 5000\nBy Building A/c 20000', 'LEDGER').map(l => l.side)).toEqual(['DR', 'CR']);
  });
  it('round-trips the on-screen rows', () => {
    const rows = [
      { side: 'DR' as const, account: 'Bank A/c', amount: '500' },
      { side: '' as const, account: '', amount: '' },
      { side: 'CR' as const, account: 'Share Application A/c', amount: '500' },
    ];
    expect(parseEntryText(serialiseLines(rows))).toEqual([rows[0], rows[2]]);
  });
});

describe('step marks on a journal entry', () => {
  it('a fully correct entry earns full marks, in any order and with any narration', () => {
    const m = markJournal(part(), parseEntryText('To Securities Premium 20000\nShare Allotment Dr 70000\nTo Equity Share Capital 50000'));
    expect(m).toMatchObject({ marks: 2, points: 6, maxPoints: 6, balanced: true });
    expect(m.verdicts.every(v => v.kind === 'OK')).toBe(true);
  });
  // hand-worked: 3 lines = 6 points; premium on the wrong side loses 1 point ⇒ 5/6 × 2 = 1.67 ⇒ rounded down to 1.5
  it('the right account on the wrong side keeps its amount point', () => {
    const m = markJournal(part(), [
      { side: 'DR', account: 'Share Allotment A/c', amount: '70000' },
      { side: 'CR', account: 'Share Capital A/c', amount: '50000' },
      { side: 'DR', account: 'Securities Premium A/c', amount: '20000' },
    ]);
    expect(m.points).toBe(5);
    expect(m.marks).toBe(1.5);
    expect(m.verdicts.find(v => v.kind === 'WRONG_SIDE')?.why.en).toMatch(/Securities Premium A\/c should be credited/);
    expect(m.verdicts.find(v => v.kind === 'WRONG_SIDE')?.why.hi).toMatch(/जमा होना चाहिए/);
    expect(m.balanced).toBe(false);
  });
  // hand-worked: premium missing ⇒ 4/6 × 2 = 1.33 ⇒ 1
  it('a missing line earns nothing for that line', () => {
    const m = markJournal(part(), parseEntryText('Share Allotment Dr 70000\nTo Share Capital 50000'));
    expect(m.points).toBe(4);
    expect(m.marks).toBe(1);
    expect(m.verdicts.map(v => v.kind)).toEqual(['OK', 'OK', 'MISSING']);
  });
  // hand-worked: all correct (6) but one extra line (−1) ⇒ 5/6 × 2 ⇒ 1.5
  it('an extra account costs one point', () => {
    const m = markJournal(part(), parseEntryText('Share Allotment Dr 70000\nTo Share Capital 50000\nTo Securities Premium 20000\nTo Bank 1000'));
    expect(m.points).toBe(5);
    expect(m.marks).toBe(1.5);
    expect(m.verdicts.at(-1)?.kind).toBe('EXTRA');
  });
  it('a wrong amount keeps the side point', () => {
    const m = markJournal(part(), parseEntryText('Share Allotment Dr 70000\nTo Share Capital 70000\nTo Securities Premium 20000'));
    expect(m.verdicts[1]).toMatchObject({ kind: 'WRONG_AMOUNT', points: 1 });
  });
  it('marks are never negative and an empty box earns nothing', () => {
    expect(markJournal(part(), parseEntryText('To Bank 1\nTo Cash 2\nTo Goodwill 3')).marks).toBe(0);
    expect(partMarks(part(), '')).toBe(0);
  });
  it('an accepted other name and an accepted other entry both earn full marks', () => {
    const p = entryPart('Cash', 'JOURNAL', [L('Cash A/c', 'DR', 100, { also: ['Bank A/c'] }), L('Premium for Goodwill A/c', 'CR', 100)], 1);
    expect(partMarks(p, 'Bank A/c Dr 100\nTo Premium for Goodwill 100')).toBe(1);
    const alt = entryPart('Alt', 'JOURNAL', [L('X A/c', 'DR', 100), L('Y A/c', 'CR', 100)], 1, { alts: [[L('X A/c', 'DR', 100), L('Z A/c', 'CR', 60), L('W A/c', 'CR', 40)]] });
    expect(partMarks(alt, 'X Dr 100\nTo Z 60\nTo W 40')).toBe(1);
    expect(checkAnswer(alt, 'X Dr 100\nTo Z 60\nTo W 40')).toBe(true);
  });
  it('accepts the Hindi account name for a line', () => {
    const p = entryPart('Hi', 'JOURNAL', [L('Share Allotment A/c', 'DR', 700, { hi: 'अंश आबंटन खाता' }), L('Share Capital A/c', 'CR', 700, { hi: 'अंश पूँजी खाता' })], 1);
    expect(partMarks(p, 'अंश आबंटन खाता Dr 700\nTo अंश पूँजी खाता 700')).toBe(1);
  });
  it('refuses to build an expected entry that does not balance', () => {
    expect(() => entryPart('Bad', 'JOURNAL', [L('X A/c', 'DR', 100), L('Y A/c', 'CR', 90)], 1)).toThrow(/does not balance/);
  });
  it('writes entries in the textbook layout', () => {
    expect(entryText(ALLOT, 'JOURNAL')).toBe('Share Allotment A/c Dr ₹70,000\nTo Share Capital A/c ₹50,000\nTo Securities Premium A/c ₹20,000');
    expect(entryText([L('Stock A/c', 'DR', 5000), L('Building A/c', 'CR', 5000)], 'LEDGER')).toBe('Dr: To Stock A/c ₹5,000\nCr: By Building A/c ₹5,000');
  });
});

const JE = ALL_GENERATORS.filter(g => g.skill.startsWith('je-'));
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

describe('journal and ledger questions (Class XII)', () => {
  it('has the seven planned skills, all Class XII', () => {
    expect(JE.map(g => g.skill).sort()).toEqual(['je-adm-premium', 'je-deb-issue', 'je-forfeit', 'je-int-capital', 'je-retire-goodwill', 'je-revaluation-ledger', 'je-share-allot']);
    for (const g of JE) expect(g.clause.startsWith('XII.'), g.skill).toBe(true);
  });
  it('every expected entry and every accepted other entry balances, and its own answer earns full marks', () => {
    for (const g of JE)
      for (const seed of SEEDS) {
        const q = makeQuestion(g.skill, seed);
        for (const p of q.parts) {
          expect(p.kind === 'JOURNAL' || p.kind === 'LEDGER', `${q.id} ${p.label}`).toBe(true);
          for (const e of [p.entry!, ...(p.alts ?? [])]) {
            const sum = (s: 'DR' | 'CR') => e.filter(l => l.side === s).reduce((a, l) => a + Money.parse(l.amount).paise, 0n);
            expect(sum('DR'), q.id).toBe(sum('CR'));
            expect(partMarks(p, entryText(e, p.kind as 'JOURNAL' | 'LEDGER')), `${q.id} ${p.label}`).toBe(p.marks);
            for (const l of e) expect(Money.parse(l.amount).paise % 100n, q.id).toBe(0n);
          }
          expect(partMarks(p, p.answer)).toBe(p.marks);
          expect(checkAnswer(p, p.answer)).toBe(true);
        }
        expect(q.hi?.parts.length, q.id).toBe(q.parts.length);
        expect(q.hi?.hints.length, q.id).toBe(q.hints.length);
        for (const p of q.parts) for (const l of p.entry!) expect(l.hi, `${q.id} ${l.account}`).toBeTruthy();
      }
  });
  // hand-worked oracles for one seed of each money-heavy skill
  it('forfeiture: share capital debited with the called-up face value, premium only if it was not received', () => {
    for (const seed of SEEDS) {
      const q = makeQuestion('je-forfeit', seed);
      const e = q.parts[0]!.entry!;
      const s = Number(/holding (\d+) shares/.exec(q.stem)![1]);
      const sc = e.find(l => l.account === 'Share Capital A/c')!;
      expect(Money.parse(sc.amount).toString()).toBe(Money.rupees(s * 10).toString());
      const missed = /did not pay the allotment/.test(q.stem);
      expect(
        e.some(l => l.account === 'Securities Premium A/c'),
        q.id,
      ).toBe(missed);
    }
  });
  it('debentures: loss on issue = discount + premium on redemption, debentures at face value', () => {
    for (const seed of SEEDS) {
      const q = makeQuestion('je-deb-issue', seed);
      const [, count, rate, disc, red] = /issued (\d+) (\d+)% debentures of ₹100 each at a discount of (\d+)%, redeemable at a premium of (\d+)%/.exec(q.stem)!.map(Number);
      const e = q.parts[1]!.entry!;
      const amt = (a: string) => Money.parse(e.find(l => l.account === a)!.amount).toString();
      expect(amt(`${rate}% Debentures A/c`)).toBe(Money.rupees(count! * 100).toString());
      expect(amt('Loss on Issue of Debentures A/c')).toBe(Money.rupees(count! * (disc! + red!)).toString());
      expect(amt('Debenture Application & Allotment A/c')).toBe(Money.rupees(count! * (100 - disc!)).toString());
    }
  });
  it('a journal answer typed with the sides swapped earns the amount points only', () => {
    const q = makeQuestion('je-adm-premium', 3);
    const p = q.parts[0]!;
    const swapped = p.entry!.map(l => ({ side: (l.side === 'DR' ? 'CR' : 'DR') as 'DR' | 'CR', account: l.account, amount: l.amount }));
    expect(markJournal(p, swapped).points).toBe(2);
  });
});

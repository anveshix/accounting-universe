import { describe, expect, it } from 'vitest';
import { Money } from '@accounting-universe/engine';
import { fraction, money, moneyList, namedAmounts, num, optMoney, percent, percentExact, ratio, splitAmounts, whole } from '../src/inputs';
import { InputError } from '../src/spec';

/** The web layer parses student input into the engine's exact Money. These tests lock that contract. */
describe('money input parsing', () => {
  it('parses Indian-formatted amounts with ₹ and commas into exact paise', () => {
    expect(money({ a: '₹1,25,000' }, 'a').equals(Money.rupees(125000))).toBe(true);
    expect(money({ a: '25000' }, 'a').toString()).toBe('25000.00');
    expect(money({ a: '1,25,000.50' }, 'a').toString()).toBe('125000.50');
  });

  it('0.1 + 0.2 entered by a student is exact (no float drift)', () => {
    const a = money({ a: '0.10' }, 'a');
    const b = money({ a: '0.20' }, 'a');
    expect(a.add(b).equals(Money.parse('0.30'))).toBe(true);
  });

  it('rejects bad amounts with an InputError naming the field', () => {
    for (const bad of ['abc', '1.234', '1,000.50.6', '-5', '₹', '']) {
      expect(() => money({ a: bad }, 'a')).toThrow(InputError);
    }
    expect(() => money({ a: 'abc' }, 'a')).toThrow(/not a valid amount/);
  });

  it('optMoney allows a blank value as zero', () => {
    expect(optMoney({ a: '' }, 'a').isZero()).toBe(true);
    expect(optMoney({ a: '100' }, 'a').toString()).toBe('100.00');
  });

  it('moneyList splits on commas, semicolons and new lines but keeps grouping commas', () => {
    expect(splitAmounts('1,000\n2,500;300')).toEqual(['1,000', '2,500', '300']);
    expect(splitAmounts('1,25,000, 50,000')).toEqual(['1,25,000', '50,000']);
    const list = moneyList({ a: '100, 200.50, 300' }, 'a');
    expect(list.map(m => m.toString())).toEqual(['100.00', '200.50', '300.00']);
    expect(() => moneyList({ a: '' }, 'a', 'Amounts', 1)).toThrow(InputError);
  });

  it('namedAmounts reads "Name : amount" lines', () => {
    const named = namedAmounts({ a: 'Rent : 5000\nLight : 800.50' }, 'a');
    expect(named).toEqual([
      { name: 'Rent', amount: Money.rupees(5000) },
      { name: 'Light', amount: Money.parse('800.50') },
    ]);
    expect(() => namedAmounts({ a: 'no amount here' }, 'a')).toThrow(InputError);
  });
});

describe('whole / percent / percentExact / ratio / fraction', () => {
  it('whole validates range and rejects non-digits', () => {
    expect(whole({ n: '5' }, 'n', 'Years')).toBe(5);
    expect(() => whole({ n: '5.5' }, 'n', 'Years')).toThrow(InputError);
    expect(() => whole({ n: '999' }, 'n', 'Years', 1, 10)).toThrow(/between/);
  });

  it('percent is a whole-number percentage as bigint', () => {
    expect(percent({ p: '12' }, 'p', 'Rate')).toBe(12n);
    expect(() => percent({ p: '12.5' }, 'p', 'Rate')).toThrow(InputError);
    expect(() => percent({ p: '101' }, 'p', 'Rate')).toThrow(/more than 100/);
  });

  it('percentExact keeps decimals as an exact Fraction', () => {
    const { f, text } = percentExact({ p: '12.5' }, 'p', 'Rate');
    expect(text).toBe('12.5');
    expect(f.toString()).toBe('1/8');
    const { f: f2 } = percentExact({ p: '7.25' }, 'p', 'Rate');
    expect(f2.toString()).toBe('29/400');
    expect(() => percentExact({ p: '100.01' }, 'p', 'Rate')).toThrow(InputError);
  });

  it('ratio splits "3:2:5" into exact fractions that sum to 1', () => {
    const shares = ratio({ r: '3:2:5' }, 'r', 'Ratio');
    expect(shares.map(s => s.toString())).toEqual(['3/10', '1/5', '1/2']);
    expect(() => ratio({ r: '3:2' }, 'r', 'Ratio', 3)).toThrow(/exactly 3/);
    expect(() => ratio({ r: '0:0' }, 'r', 'Ratio')).toThrow(/all zeros/);
  });

  it('fraction parses a share of profit strictly between 0 and 1', () => {
    expect(fraction({ f: '1/4' }, 'f', 'Share').toString()).toBe('1/4');
    expect(fraction({ f: '2/5' }, 'f', 'Share').toString()).toBe('2/5');
    expect(() => fraction({ f: '5/4' }, 'f', 'Share')).toThrow(InputError); // >= 1 is invalid as a share of profit
    expect(() => fraction({ f: '1/0' }, 'f', 'Share')).toThrow(InputError);
  });
});

describe('num is display-only geometry, never accounting', () => {
  it('converts Money to a plain number for chart geometry', () => {
    expect(num(Money.parse('12.50'))).toBe(12.5);
  });
});

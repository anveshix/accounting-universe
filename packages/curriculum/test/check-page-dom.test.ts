// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { exampleQuestion } from '../src';
import { checkPage } from '../../../apps/web/src/pages/check';
import { state } from '../../../apps/web/src/state';

/** The #/check page end to end in a DOM: the worked example is marked as worked by hand, and every step renders. */
const KEY = 'au.check.v1';
const click = (root: ParentNode, sel: string) => {
  const el = root.querySelector(sel) as HTMLElement | null;
  if (!el) throw new Error(`missing ${sel}`);
  el.click();
};
const broken = (el: HTMLElement) => /undefined|NaN|\[object/.test(el.textContent ?? '');

describe('#/check page', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
    state.lang = 'en';
  });

  it('loads the example, marks the two mistakes, then checks the final accounts', () => {
    const page = checkPage();
    document.body.appendChild(page);
    expect(page.querySelectorAll('.hw-txn').length).toBe(1);
    click(page, '[data-example]');
    expect(page.querySelectorAll('.hw-txn').length).toBe(11);
    (page.querySelector('form.hw-form') as HTMLFormElement).requestSubmit();
    expect(page.querySelector('[data-score]')?.getAttribute('data-score')).toBe('19/22');
    expect(page.querySelector('[data-entry="5"]')?.getAttribute('data-status')).toBe('PARTLY');
    expect(page.querySelector('[data-entry="8"]')?.getAttribute('data-status')).toBe('WRONG');
    expect(page.querySelector('[data-entry="8"]')?.textContent).toMatch(/28,000/);
    expect(page.querySelectorAll('.hw-ledger').length).toBe(13); // Ravi and Seema close at zero but are still ledger accounts
    expect(broken(page)).toBe(false);

    // empty trial balance: nothing right yet, and no crash
    click(page, '[data-check-tb]');
    expect(page.querySelector('[data-tb-score]')?.getAttribute('data-tb-score')).toBe('0/11');
  });

  it('final accounts from saved answers: 3 out of 3', () => {
    const txns = exampleQuestion().map(t => ({ party: '', discount: '', recovered: '', tradePercent: '', gstPercent: '', interState: false, date: '', ...t }));
    localStorage.setItem(KEY, JSON.stringify({ v: 1, txns, own: [], tb: [], closing: '8000', adjs: [], gp: '19000', gpLoss: false, np: '16,100', npLoss: false, bs: '114100' }));
    const page = checkPage();
    document.body.appendChild(page);
    (page.querySelector('form.hw-form') as HTMLFormElement).requestSubmit();
    click(page, '[data-check-fa="books"]');
    expect(page.querySelector('[data-fa-score]')?.getAttribute('data-fa-score')).toBe('3/3');
    expect(page.querySelectorAll('.hw-fa').length).toBe(3);
    expect(broken(page)).toBe(false);
  });

  it('“my trial balance doesn’t tally” finds Drawings on the wrong side, then offers final accounts once it agrees', () => {
    const own = [
      { account: 'Capital', debit: '', credit: '40000' },
      { account: 'Cash', debit: '30000', credit: '' },
      { account: 'Purchases', debit: '20000', credit: '' },
      { account: 'Sales', debit: '', credit: '15000' },
      { account: 'Drawings', debit: '', credit: '5000' },
    ];
    localStorage.setItem(KEY, JSON.stringify({ v: 1, txns: [], own }));
    let page = checkPage('tb');
    document.body.appendChild(page);
    click(page, '[data-find]');
    expect(page.querySelector('[data-tally]')?.getAttribute('data-tally')).toBe('differs');
    const first = page.querySelector('[data-finding]');
    expect(first?.getAttribute('data-finding')).toBe('WRONG_SIDE');
    expect(first?.getAttribute('data-strength')).toBe('fixes');
    expect(page.querySelector('[data-check-fa="own"]')).toBeNull();

    own[4] = { account: 'Drawings', debit: '5000', credit: '' };
    localStorage.setItem(KEY, JSON.stringify({ v: 1, txns: [], own }));
    document.body.innerHTML = '';
    page = checkPage('tb');
    document.body.appendChild(page);
    click(page, '[data-find]');
    expect(page.querySelector('[data-tally]')?.getAttribute('data-tally')).toBe('agrees');
    expect(page.querySelector('[data-check-fa="own"]')).not.toBeNull();
  });

  it('Hindi mode keeps both languages', () => {
    state.lang = 'hi';
    const page = checkPage();
    document.body.appendChild(page);
    const text = page.textContent ?? '';
    expect(text).toMatch(/अपना सवाल/);
    expect(text).toMatch(/\(Bring your own question\)/);
  });
});

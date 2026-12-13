// @vitest-environment jsdom
import { paQuestion, type PaQuestion } from '@accounting-universe/curriculum';
import { beforeEach, describe, expect, it } from 'vitest';
import { adjustPage } from '../src/pages/adjust';
import { state } from '../src/state';
import { resetAll } from '../src/store';

/** Drives the Past Adjustments page in a DOM. The browser suite e2e/web-app-adjust.cjs covers the same flow in Chromium at phone and laptop sizes. */
const val = (t: string | null | undefined) => {
  const m = /(Dr|Cr|नाम|जमा)?\s*₹([\d,]+(?:\.\d\d)?)/.exec(t ?? '');
  if (!m) return 0;
  const n = Number(m[2]!.replace(/,/g, ''));
  return m[1] === 'Dr' || m[1] === 'नाम' ? -n : n;
};
const netSum = (root: HTMLElement) => [...root.querySelectorAll('[data-adjust-table] tr[data-row="NET"] td')].map(td => val(td.textContent)).reduce((a, b) => a + b, 0);
const type = (el: HTMLInputElement | null, v: string) => {
  el!.value = v;
  el!.dispatchEvent(new Event('input', { bubbles: true }));
};

describe('Past Adjustments simulator', () => {
  beforeEach(async () => {
    await resetAll();
    localStorage.clear();
    state.lang = 'en';
    document.body.innerHTML = '';
  });

  it('shows the table, the net effect and a balanced entry, and follows every preset', () => {
    const root = adjustPage();
    document.body.append(root);
    const out = root.querySelector('.adjust-out')!;
    expect(out.getAttribute('data-state')).toBe('READY');
    // preset OMITTED (seed 7): the table matches the engine's solution for the same question
    const q = paQuestion(7, 'OMITTED');
    const names = [...root.querySelectorAll('[data-adjust-table] thead th')].slice(1).map(th => th.textContent);
    expect(names).toEqual(q.case.partners.map(p => p.name));
    const net = [...root.querySelectorAll('[data-adjust-table] tr[data-row="NET"] td')].map(td => val(td.textContent));
    expect(net).toEqual(q.case.partners.map(p => Number(q.solution.net[p.id]!.paise / 100n)));
    expect(netSum(root)).toBe(0);
    const tot = [...root.querySelectorAll('[data-adjust-entry] .adjust-total td')].map(t => t.textContent);
    expect(tot[0]).toBe(tot[1]);
    for (const id of ['OMITTED', 'RATIO', 'RATE', 'NO_DEED', 'COMMISSION']) {
      root.querySelector<HTMLButtonElement>(`[data-preset="${id}"]`)!.click();
      expect(out.getAttribute('data-state')).toBe('READY');
      expect(netSum(root)).toBe(0);
    }
    expect(root.textContent).not.toMatch(/undefined|NaN|\[object/);
  });

  it('items left out: a different profit leaves the adjustment unchanged; a new correct ratio changes it', () => {
    const root = adjustPage();
    document.body.append(root);
    const table = () => root.querySelector('[data-adjust-table]')!.textContent;
    const before = table();
    type(root.querySelector<HTMLInputElement>('[data-profit]'), '360000');
    expect(root.querySelector('.adjust-out')!.getAttribute('data-state')).toBe('READY');
    expect(table()).toBe(before);
    const ratio = root.querySelector<HTMLInputElement>('[data-should-ratio]')!.value.trim() === '5:3:2' ? '1:2:3' : '5:3:2';
    type(root.querySelector<HTMLInputElement>('[data-should-ratio]'), ratio);
    expect(table()).not.toBe(before);
    expect(netSum(root)).toBe(0);
  });

  it('refuses a bad figure with a sentence and recovers', () => {
    const root = adjustPage();
    document.body.append(root);
    type(root.querySelector<HTMLInputElement>('[data-profit]'), 'abc');
    expect(root.querySelector('.adjust-out')!.getAttribute('data-state')).toBe('INVALID');
    expect(root.querySelector('[data-adjust-error]')!.textContent).toMatch(/amount in rupees/);
    type(root.querySelector<HTMLInputElement>('[data-should-ratio]'), '3:2');
    type(root.querySelector<HTMLInputElement>('[data-profit]'), '300000');
    expect(root.querySelector('[data-adjust-error]')!.textContent).toMatch(/one number for each of the 3 partners/);
    type(root.querySelector<HTMLInputElement>('[data-should-ratio]'), '3:2:1');
    expect(root.querySelector('.adjust-out')!.getAttribute('data-state')).toBe('READY');
  });

  it('two partners and fluctuating capitals: two columns, capital accounts; same terms both sides: nothing to adjust', () => {
    const root = adjustPage();
    document.body.append(root);
    root.querySelector<HTMLButtonElement>('[data-preset="RATIO"]')!.click();
    const three = root.querySelector<HTMLInputElement>('[data-three]')!;
    three.checked = false;
    three.dispatchEvent(new Event('change'));
    expect(root.querySelectorAll('[data-adjust-table] thead th').length).toBe(3);
    expect(root.querySelector<HTMLInputElement>('[data-should-ratio]')!.value.split(':')).toHaveLength(2);
    const fixed = root.querySelector<HTMLInputElement>('[data-fixed]')!;
    fixed.checked = false;
    fixed.dispatchEvent(new Event('change'));
    expect(root.querySelector('[data-adjust-entry]')!.textContent).toMatch(/Capital A\/c/);
    type(root.querySelector<HTMLInputElement>('[data-done-ratio]'), root.querySelector<HTMLInputElement>('[data-should-ratio]')!.value);
    type(root.querySelector<HTMLInputElement>('[data-done-ioc]'), root.querySelector<HTMLInputElement>('[data-should-ioc]')!.value);
    expect(root.querySelector('[data-adjust-nil]')).not.toBeNull();
    expect(root.querySelector('[data-adjust-entry]')).toBeNull();
  });

  it('Hindi: heading in Hindi with the English term, Dr and Cr as नाम and जमा', () => {
    state.lang = 'hi';
    const root = adjustPage();
    document.body.append(root);
    expect(root.querySelector('.labhead h2')!.textContent).toMatch(/पिछली अवधि.*Past Adjustments/);
    const cells = [...root.querySelectorAll('[data-adjust-table] tr[data-row="NET"] td')].map(td => td.textContent);
    expect(cells.every(c => /^(नाम|जमा) ₹/.test(c ?? ''))).toBe(true);
    expect(cells.map(val).reduce((a, b) => a + b, 0)).toBe(0);
  });
});

describe('Past Adjustments board practice', () => {
  beforeEach(async () => {
    await resetAll();
    localStorage.clear();
    state.lang = 'en';
    document.body.innerHTML = '';
  });

  const fill = (root: HTMLElement, q: PaQuestion, wrongAccount = false) => {
    const ids = q.case.partners.map(p => p.id);
    const set = (sel: string, v: string) => {
      const el = root.querySelector<HTMLInputElement | HTMLSelectElement>(sel)!;
      el.value = v;
    };
    const side = (paise: bigint) => (paise < 0n ? 'DR' : 'CR');
    for (const r of q.solution.rows) {
      for (const i of ids) {
        const m = r.amount[i]!;
        set(`[data-amt="${r.kind}-${i}"]`, (m.abs().paise / 100n).toString());
        if (r.kind === 'PROFIT' && !m.isZero()) set(`[data-side="PROFIT-${i}"]`, side(m.paise));
      }
      if (r.kind !== 'PROFIT') set(`[data-side="${r.kind}"]`, side(ids.map(i => r.amount[i]!).find(m => !m.isZero())!.paise));
    }
    for (const i of ids) {
      set(`[data-amt="NET-${i}"]`, (q.solution.net[i]!.abs().paise / 100n).toString());
      set(`[data-side="NET-${i}"]`, side(q.solution.net[i]!.paise));
    }
    const right = q.solution.account === 'Current' ? 'CURRENT' : 'CAPITAL';
    set('[data-account]', wrongAccount ? (right === 'CURRENT' ? 'CAPITAL' : 'CURRENT') : right);
  };
  const shown = (root: HTMLElement) => {
    const sec = root.querySelector<HTMLElement>('.adjust-question')!;
    return paQuestion(Number(sec.dataset.seed), sec.dataset.template as PaQuestion['template']);
  };

  it('refuses an empty answer with reasons, gives hints, then marks a perfect answer in full', () => {
    const root = adjustPage('practice');
    document.body.append(root);
    const form = root.querySelector<HTMLFormElement>('form.adjust-form')!;
    form.requestSubmit();
    expect(root.querySelector('.adjust-mark [role="alert"]')!.textContent).toMatch(/fill/);
    expect(form.getAttribute('data-state')).toBeNull();
    root.querySelector<HTMLButtonElement>('[data-hint]')!.click();
    expect(root.querySelector('.adjust-hints')!.textContent).toMatch(/Hint 1/);
    const q = shown(root);
    fill(root, q);
    form.requestSubmit();
    expect(form.getAttribute('data-state')).toBe('SOLVED');
    const [got, outOf] = root.querySelector('[data-score]')!.getAttribute('data-score')!.split('/');
    expect(got).toBe(outOf);
    expect(root.querySelector('.adjust-mark [data-adjust-entry]')).not.toBeNull();
    expect(root.textContent).not.toMatch(/undefined|NaN|\[object/);
  });

  it('the wrong accounts lose the entry mark with the reason, and the next question starts fresh', () => {
    const root = adjustPage('practice');
    document.body.append(root);
    fill(root, shown(root), true);
    const form = root.querySelector<HTMLFormElement>('form.adjust-form')!;
    form.requestSubmit();
    expect(form.getAttribute('data-state')).toBe('REVIEW');
    const entry = root.querySelector('.adjust-parts li[data-part="ENTRY"]')!;
    expect(entry.getAttribute('data-ok')).toBe('false');
    expect(entry.textContent).toMatch(/Current Accounts|Capital Accounts/);
    root.querySelector<HTMLButtonElement>('[data-next]')!.click();
    expect(root.querySelector('form.adjust-form')!.getAttribute('data-state')).toBeNull();
    expect(root.querySelector('.adjust-parts')).toBeNull();
  });
});

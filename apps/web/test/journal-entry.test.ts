// @vitest-environment jsdom
import { makeQuestion } from '@accounting-universe/curriculum';
import { beforeEach, describe, expect, it } from 'vitest';
import { entryFeedback, entryInput } from '../src/entry-input';
import { practicePage } from '../src/pages/practice';
import { questionCard } from '../src/pages/run';
import { state } from '../src/state';
import { attempts, resetAll } from '../src/store';

/** Journal and ledger answers (gap fixes, batch 2) in a DOM. e2e/web-app-journal-answers.cjs covers the same flow in Chromium at phone and laptop sizes. */
const type = (el: HTMLInputElement | HTMLSelectElement, v: string) => {
  el.value = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
const flush = () => new Promise(r => setTimeout(r, 30));

describe('journal entry answers', () => {
  beforeEach(async () => {
    await resetAll();
    localStorage.clear();
    state.lang = 'en';
    state.profile = { cls: 'XII', route: 'OPTION_I_ANALYSIS', name: '' };
    document.body.innerHTML = '';
  });

  it('the answer box reads its rows as text, adds and removes lines, and locks every row', () => {
    const q = makeQuestion('je-share-allot', 7);
    const box = entryInput(q.parts[2]!, 'x');
    document.body.append(box);
    expect(box.querySelectorAll('.entry-row')).toHaveLength(2);
    expect(box.value).toBe('');
    box.querySelector<HTMLButtonElement>('[data-entry-add]')!.click();
    expect(box.querySelectorAll('.entry-row')).toHaveLength(3);
    const acc = box.querySelectorAll<HTMLInputElement>('[data-entry-account]'),
      amt = box.querySelectorAll<HTMLInputElement>('[data-entry-amount]');
    type(acc[0]!, 'Share Allotment A/c');
    type(amt[0]!, '100');
    expect(box.value).toBe('DR\tShare Allotment A/c\t100');
    box.querySelectorAll<HTMLButtonElement>('.entry-remove')[2]!.click();
    expect(box.querySelectorAll('.entry-row')).toHaveLength(2);
    box.value = q.parts[2]!.answer;
    expect(box.querySelectorAll('.entry-row')).toHaveLength(q.parts[2]!.entry!.length);
    box.disabled = true;
    expect([...box.querySelectorAll('input')].every(i => i.matches(':disabled'))).toBe(true);
    // every row control has its own name for screen readers
    for (const c of box.querySelectorAll('input, select')) expect(c.getAttribute('aria-label')).toBeTruthy();
  });

  it('feedback gives step marks, says which line is wrong and shows the model entry', () => {
    const q = makeQuestion('je-share-allot', 7);
    const p = q.parts[2]!;
    const [allot, capital, premium] = p.entry!;
    const wrong = `DR\t${allot!.account}\t${allot!.amount}\nCR\t${capital!.account}\t${capital!.amount}\nDR\t${premium!.account}\t${premium!.amount}`;
    const fb = entryFeedback(p, wrong);
    expect(fb.getAttribute('data-marks')).toBe('1.5/2');
    expect(fb.querySelector('[data-verdict="WRONG_SIDE"]')?.textContent).toMatch(/Securities Premium A\/c should be credited/);
    expect(fb.querySelectorAll('[data-entry-model] tbody tr')).toHaveLength(3);
    state.lang = 'hi';
    const hi = entryFeedback(p, wrong);
    expect(hi.textContent).toMatch(/जमा होना चाहिए/);
    expect(hi.textContent).toMatch(/प्रतिभूति प्रीमियम खाता/);
  });

  it('practice page: a journal topic shows answer rows and records step marks', async () => {
    const root = practicePage();
    document.body.append(root);
    const sel = root.querySelector<HTMLSelectElement>('#skillsel')!;
    expect([...sel.options].some(o => o.value === 'je-forfeit')).toBe(true);
    sel.value = 'je-forfeit';
    sel.dispatchEvent(new Event('change'));
    const box = root.querySelector<HTMLFieldSetElement & { value: string }>('fieldset.entry-input')!;
    expect(box).toBeTruthy();
    expect(box.getAttribute('aria-labelledby')).toBe('ans-0-label');
    expect(root.querySelector('#ans-0-label')).toBeTruthy();
    // board mode makes the first answer final
    root.querySelector<HTMLButtonElement>('[role="radio"]:nth-child(3)')!.click();
    const box2 = root.querySelector<HTMLFieldSetElement & { value: string }>('fieldset.entry-input')!;
    box2.value = 'Share Capital A/c Dr 1\nTo Share Forfeited A/c 1';
    root.querySelector<HTMLFormElement>('article form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    expect(root.querySelector('[data-entry-feedback]')).toBeTruthy();
    expect(root.querySelector('[data-entry-model]')).toBeTruthy();
    const a = (await attempts()).at(-1)!;
    expect(a.skill).toBe('je-forfeit');
    expect(a.outOf).toBe(3);
    expect(a.marks).toBeGreaterThanOrEqual(0);
    expect(a.marks).toBeLessThan(3);
    expect((a.marks * 2) % 1).toBe(0);
  });

  it('run question card: the full model answer earns full marks', async () => {
    const q = makeQuestion('je-revaluation-ledger', 11);
    let got: [number, number] | null = null;
    const card = questionCard(q, 'BOARD', (m, n) => (got = [m, n]));
    document.body.append(card);
    const box = card.querySelector<HTMLFieldSetElement & { value: string }>('fieldset.entry-input')!;
    expect(box.getAttribute('data-entry-kind')).toBe('LEDGER');
    box.value = q.parts[0]!.answer;
    card.dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    expect(got).toEqual([4, 4]);
    expect(card.getAttribute('data-state')).toBe('RIGHT');
  });
});

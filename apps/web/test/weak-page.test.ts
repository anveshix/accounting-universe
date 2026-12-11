// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { resetAll } from '../src/store';
import { state } from '../src/state';
import { weakPage } from '../src/pages/weak';

/** Drives the weak-topic page in a DOM: refusal, quick check, results, a 30-question set, bilingual text and resuming. The browser suite e2e/web-app-weak.cjs covers the same flow in Chromium. */
const tick = () => new Promise(r => setTimeout(r, 0));
async function until<T>(f: () => T | null | undefined, n = 200): Promise<T> {
  for (let i = 0; i < n; i++) {
    const v = f();
    if (v) return v;
    await tick();
  }
  throw new Error('timed out');
}
const stageOf = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-machine="weak-practice"]')!;
const click = (el: Element | null) => (el as HTMLElement).click();

async function answer(root: HTMLElement): Promise<void> {
  const form = await until(() => root.querySelector<HTMLFormElement>('form.run-q:not([data-marks])'));
  for (const s of form.querySelectorAll('select')) s.value = [...s.options].map(o => o.value).find(Boolean)!;
  for (const i of form.querySelectorAll<HTMLInputElement>('input[type="text"]')) i.value = '0';
  form.requestSubmit();
  await until(() => form.getAttribute('data-marks'));
  click(root.querySelector('[data-weak-next]'));
}

describe('weak-topic practice page', () => {
  beforeEach(async () => {
    await resetAll();
    localStorage.clear();
    state.lang = 'en';
    state.profile = { cls: 'XI', route: 'OPTION_I_ANALYSIS', name: '' };
    document.body.innerHTML = '';
  });

  it('refuses a set before any answers, runs the quick check, then builds a bilingual, resumable 30-question set', async () => {
    let root = weakPage();
    document.body.append(root);
    await until(() => root.querySelector('[data-weak-start="30"]'));
    expect(stageOf(root).dataset['state']).toBe('CHOOSE');
    expect(root.querySelector('[data-weak-empty]')).not.toBeNull();

    click(root.querySelector('[data-weak-start="30"]'));
    expect(stageOf(root).dataset['state']).toBe('CHOOSE');
    expect(root.querySelector<HTMLElement>('[role="alert"]')!.hidden).toBe(false);

    click(root.querySelector('[data-weak-start="quick"]'));
    expect(stageOf(root).dataset['state']).toBe('PRACTISE');
    const n = Number(root.querySelector('[data-weak-q]')!.textContent!.match(/of (\d+)/)![1]);
    expect(n).toBe(24);
    click(root.querySelector('[data-weak-next]')); // not answered yet
    expect(root.querySelector('[data-weak-q]')!.getAttribute('data-weak-q')).toBe('1');
    for (let i = 0; i < n; i++) await answer(root);
    expect(stageOf(root).dataset['state']).toBe('RESULTS');
    await until(() => root.querySelectorAll('.weak-after li[data-weak-topic]').length === 24);
    expect(root.textContent).not.toMatch(/undefined|NaN|\[object/);

    click(root.querySelector('button[data-weak-again]'));
    await until(() => root.querySelector('[data-weak-status]'));
    expect(root.querySelector('[data-weak-empty]')).toBeNull();

    click(root.querySelector('[data-weak-start="30"]'));
    expect(root.querySelector('[data-weak-q]')!.textContent).toContain('of 30');
    let bilingual = 0;
    for (let i = 0; i < 6; i++) {
      if (root.querySelector('[data-bilingual]')) bilingual++;
      await answer(root);
    }
    expect(bilingual).toBeGreaterThanOrEqual(4);

    // Leaving and coming back offers the unfinished set.
    root.remove();
    root = weakPage();
    document.body.append(root);
    const resume = await until(() => root.querySelector('[data-weak-resume]'));
    expect(resume.textContent).toContain('question 7 of 30');
    click(resume.querySelector('button.primary'));
    expect(root.querySelector('[data-weak-q]')!.getAttribute('data-weak-q')).toBe('7');
    click(root.querySelector('[data-weak-stop]'));
    expect(stageOf(root).dataset['state']).toBe('RESULTS');
    expect(root.querySelector('[data-weak-result]')!.getAttribute('data-weak-result')).toMatch(/^\d+\/\d+$/);
  }, 60_000);

  it('shows the Hindi page in Devanagari', async () => {
    state.lang = 'hi';
    const root = weakPage();
    document.body.append(root);
    await until(() => root.querySelector('[data-weak-start="50"]'));
    expect(root.querySelector('h2')!.textContent).toMatch(/[ऀ-ॿ]/);
    expect(root.querySelector('[data-weak-start="50"]')!.textContent).toMatch(/[ऀ-ॿ]/);
  });
});
